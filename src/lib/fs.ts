import { reportDiagnostic } from "./telemetry";
import { blobDel, blobGet, blobSet, idbDel, idbEntries, idbSet } from "./persist";
import { parseId3, type AudioTags } from "./id3";
import { extOf, guessArtistAlbum, kindOfExt, titleFromFileName, uid } from "./format";
import type { MediaItem, RootHandleRecord } from "./types";

/* ------------------------------------------------------------------ */
/* Capability detection + typed access to the File System Access API   */
/* ------------------------------------------------------------------ */

interface PickerWindow extends Window {
  showDirectoryPicker?: (options?: { id?: string; mode?: "read" | "readwrite" }) => Promise<FileSystemDirectoryHandle>;
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    id?: string;
    types?: { description?: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandle[]>;
  showSaveFilePicker?: (options?: { suggestedName?: string }) => Promise<FileSystemFileHandle>;
}

interface PermissionCapable {
  queryPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: "read" | "readwrite" }) => Promise<PermissionState>;
}

interface AsyncDir extends FileSystemDirectoryHandle {
  values(): AsyncIterable<FileSystemHandle>;
  entries(): AsyncIterable<[string, FileSystemHandle]>;
}

const pickerWindow = (): PickerWindow => window as unknown as PickerWindow;

export function fsAccessSupported(): boolean {
  return typeof window !== "undefined" && typeof pickerWindow().showDirectoryPicker === "function";
}

export function saveFilePickerSupported(): boolean {
  return typeof window !== "undefined" && typeof pickerWindow().showSaveFilePicker === "function";
}

/* ------------------------------------------------------------------ */
/* Handle registry (rootId -> FileSystemHandle)                        */
/* ------------------------------------------------------------------ */

export type RootEntry = FileSystemHandle | File;

const registry = new Map<string, RootEntry>();

export function getRootHandle(rootId?: string): RootEntry | undefined {
  return rootId ? registry.get(rootId) : undefined;
}

export function knownRootIds(): string[] {
  return [...registry.keys()];
}

export function isFileHandleLike(entry: RootEntry): entry is FileSystemHandle {
  return typeof (entry as FileSystemHandle).kind === "string";
}

export async function permissionOf(handle: RootEntry): Promise<RootHandleRecord["permission"]> {
  if (!isFileHandleLike(handle)) return "granted";
  const capable = handle as unknown as PermissionCapable;
  if (typeof capable.queryPermission !== "function") return "granted";
  try {
    const state = await capable.queryPermission({ mode: "read" });
    return state === "granted" ? "granted" : state === "denied" ? "denied" : "prompt";
  } catch {
    return "prompt";
  }
}

export async function requestPermissionOf(handle: RootEntry): Promise<RootHandleRecord["permission"]> {
  if (!isFileHandleLike(handle)) return "granted";
  const capable = handle as unknown as PermissionCapable;
  try {
    if (typeof capable.requestPermission === "function") {
      const state = await capable.requestPermission({ mode: "read" });
      return state === "granted" ? "granted" : state === "denied" ? "denied" : "prompt";
    }
  } catch {
    /* ignore */
  }
  return permissionOf(handle);
}

export async function persistRoot(record: RootHandleRecord, handle: RootEntry): Promise<void> {
  registry.set(record.id, handle);
  if (isFileHandleLike(handle)) await idbSet("handles", record.id, handle);
}

/** Fallback path for browsers without the File System Access API: the File
 *  object lives in memory for this session and is never copied to disk. */
export function registerTransientFile(record: RootHandleRecord, file: File): void {
  registry.set(record.id, file);
}

export async function forgetRoot(id: string): Promise<void> {
  registry.delete(id);
  await idbDel("handles", id);
}

export async function restoreRoots(): Promise<RootHandleRecord[]> {
  const stored = await idbEntries<FileSystemHandle>("handles");
  const out: RootHandleRecord[] = [];
  for (const { key, value } of stored) {
    if (!value) continue;
    registry.set(key, value);
    out.push({
      id: key,
      name: (value as FileSystemHandle).name ?? key,
      kind: value.kind === "directory" ? "directory" : "file",
      permission: await permissionOf(value),
      addedAt: Date.now(),
      autoAccess: true,
    });
  }
  return out;
}

export async function refreshPermissions(records: RootHandleRecord[], request = false): Promise<RootHandleRecord[]> {
  const out: RootHandleRecord[] = [];
  for (const record of records) {
    const handle = registry.get(record.id);
    if (!handle) {
      out.push({ ...record, permission: "denied" });
      continue;
    }
    const permission = request ? await requestPermissionOf(handle) : await permissionOf(handle);
    out.push({ ...record, permission });
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Pickers                                                             */
/* ------------------------------------------------------------------ */

export async function pickDirectory(): Promise<{ record: RootHandleRecord; handle: FileSystemDirectoryHandle } | null> {
  const win = pickerWindow();
  if (typeof win.showDirectoryPicker !== "function") {
    reportDiagnostic("FS_UNSUPPORTED_API", { meta: { api: "showDirectoryPicker" } });
    return null;
  }
  try {
    const handle = await win.showDirectoryPicker({ id: "use-player-library", mode: "read" });
    const record: RootHandleRecord = {
      id: uid("root"),
      name: handle.name,
      kind: "directory",
      permission: "granted",
      addedAt: Date.now(),
      autoAccess: true,
    };
    await persistRoot(record, handle);
    return { record, handle };
  } catch (error) {
    if ((error as DOMException)?.name !== "AbortError") {
      reportDiagnostic("FS_PERMISSION_DENIED", { message: String(error), meta: { phase: "pickDirectory" } });
    }
    return null;
  }
}

export async function pickFileHandles(): Promise<{ record: RootHandleRecord; handle: FileSystemFileHandle }[]> {
  const win = pickerWindow();
  if (typeof win.showOpenFilePicker !== "function") {
    reportDiagnostic("FS_UNSUPPORTED_API", { meta: { api: "showOpenFilePicker" } });
    return [];
  }
  try {
    const handles = await win.showOpenFilePicker({ multiple: true, id: "use-player-files" });
    const out: { record: RootHandleRecord; handle: FileSystemFileHandle }[] = [];
    for (const handle of handles) {
      const record: RootHandleRecord = {
        id: uid("root"),
        name: handle.name,
        kind: "file",
        permission: "granted",
        addedAt: Date.now(),
        autoAccess: true,
      };
      await persistRoot(record, handle);
      out.push({ record, handle });
    }
    return out;
  } catch (error) {
    if ((error as DOMException)?.name !== "AbortError") {
      reportDiagnostic("FS_PERMISSION_DENIED", { message: String(error), meta: { phase: "pickFiles" } });
    }
    return [];
  }
}

/** Fallback for browsers without the File System Access API. */
export function pickFilesViaInput(): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    input.style.position = "fixed";
    input.style.left = "-9999px";
    input.addEventListener("change", () => {
      resolve(input.files ? Array.from(input.files) : []);
      input.remove();
    });
    document.body.appendChild(input);
    input.click();
  });
}

/* ------------------------------------------------------------------ */
/* Reading files back from their handles                               */
/* ------------------------------------------------------------------ */

export async function resolveItemFile(item: MediaItem): Promise<File> {
  if (item.source === "url") throw new Error("Remote item has no local file");
  const root = getRootHandle(item.rootId);
  if (!root) {
    reportDiagnostic("FS_HANDLE_LOST", { message: `No handle registered for ${item.rootId}`, meta: { itemId: item.id } });
    throw new Error("HANDLE_LOST");
  }
  try {
    if (!isFileHandleLike(root)) return root;
    if (root.kind === "file") return await (root as FileSystemFileHandle).getFile();
    let dir = root as FileSystemDirectoryHandle;
    const path = item.path ?? [item.fileName];
    for (const segment of path.slice(0, -1)) {
      dir = await dir.getDirectoryHandle(segment);
    }
    const fileHandle = await dir.getFileHandle(path[path.length - 1]);
    return await fileHandle.getFile();
  } catch (error) {
    reportDiagnostic("FS_FILE_UNAVAILABLE", { message: String(error), meta: { itemId: item.id, fileName: item.fileName } });
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Metadata probing                                                    */
/* ------------------------------------------------------------------ */

const MEDIA_PROBE_TIMEOUT = 8000;

function probeWithElement<T extends HTMLMediaElement>(
  file: File,
  tag: "audio" | "video",
): Promise<{ duration: number; width: number; height: number }> {
  return new Promise((resolve) => {
    const el = document.createElement(tag) as T;
    const url = URL.createObjectURL(file);
    let settled = false;
    const finish = (result: { duration: number; width: number; height: number }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      el.removeAttribute("src");
      try {
        el.load();
      } catch {
        /* ignore */
      }
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const timer = window.setTimeout(() => finish({ duration: 0, width: 0, height: 0 }), MEDIA_PROBE_TIMEOUT);
    el.preload = "metadata";
    el.muted = true;
    el.addEventListener("loadedmetadata", () => {
      const video = el as unknown as HTMLVideoElement;
      finish({
        duration: Number.isFinite(el.duration) ? el.duration : 0,
        width: video.videoWidth ?? 0,
        height: video.videoHeight ?? 0,
      });
    });
    el.addEventListener("error", () => finish({ duration: 0, width: 0, height: 0 }));
    el.src = url;
  });
}

export async function readAudioTags(file: File): Promise<AudioTags | null> {
  try {
    const head = await file.slice(0, Math.min(file.size, 1024 * 512)).arrayBuffer();
    return parseId3(new Uint8Array(head));
  } catch (error) {
    reportDiagnostic("ID3_PARSE_FAILED", { message: String(error), meta: { fileName: file.name } });
    return null;
  }
}

export async function probeImage(file: File): Promise<{ width: number; height: number }> {
  try {
    if ("createImageBitmap" in window) {
      const bitmap = await createImageBitmap(file);
      const size = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
      return size;
    }
  } catch {
    /* fall through to <img> probing */
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
      URL.revokeObjectURL(url);
    };
    img.src = url;
  });
}

export async function createThumbnail(file: File | Blob, kind: "image" | "video", max = 420): Promise<Blob | null> {
  try {
    let source: CanvasImageSource | null = null;
    let width = max;
    let height = max;
    let cleanup = () => undefined as void;

    if (kind === "image") {
      try {
        const bitmap = await createImageBitmap(file);
        source = bitmap;
        width = bitmap.width;
        height = bitmap.height;
        cleanup = () => bitmap.close();
      } catch {
        source = null;
      }
      if (!source) {
        source = await new Promise<HTMLImageElement | null>((resolve) => {
          const url = URL.createObjectURL(file);
          const img = new Image();
          img.onload = () => {
            resolve(img);
            URL.revokeObjectURL(url);
          };
          img.onerror = () => {
            resolve(null);
            URL.revokeObjectURL(url);
          };
          img.src = url;
        });
        if (source) {
          const img = source as HTMLImageElement;
          width = img.naturalWidth;
          height = img.naturalHeight;
        }
      }
    } else {
      const video = document.createElement("video");
      const url = URL.createObjectURL(file);
      video.muted = true;
      video.preload = "metadata";
      await new Promise<void>((resolve) => {
        const done = () => resolve();
        video.addEventListener("loadeddata", () => done(), { once: true });
        video.addEventListener("error", () => done(), { once: true });
        window.setTimeout(done, 4000);
        video.src = url;
      });
      try {
        if (Number.isFinite(video.duration) && video.duration > 1) {
          video.currentTime = Math.min(3, video.duration * 0.1);
          await new Promise<void>((resolve) => {
            video.addEventListener("seeked", () => resolve(), { once: true });
            window.setTimeout(resolve, 3000);
          });
        }
      } catch {
        /* ignore */
      }
      if (video.videoWidth > 0) {
        source = video;
        width = video.videoWidth;
        height = video.videoHeight;
        cleanup = () => {
          video.removeAttribute("src");
          video.load();
          URL.revokeObjectURL(url);
        };
      } else {
        URL.revokeObjectURL(url);
      }
    }

    if (!source) return null;
    const scale = Math.min(1, max / Math.max(width, height || 1));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    cleanup();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), "image/jpeg", 0.74),
    );
    canvas.width = 0;
    canvas.height = 0;
    return blob;
  } catch (error) {
    reportDiagnostic("FS_THUMBNAIL_FAILED", { message: String(error) });
    return null;
  }
}

/* ------------------------------------------------------------------ */
/* Directory scanning                                                  */
/* ------------------------------------------------------------------ */

export interface ScannedFile {
  rootId: string;
  path: string[];
  folderPath: string;
  file: File;
}

export interface ScanCallbacks {
  onProgress?: (info: { current: string; processed: number }) => void;
  shouldStop?: () => boolean;
  maxFiles?: number;
}

async function pool<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;
  const runners = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return results;
}

export { pool };

/** Walk a directory handle (recursive) collecting media descriptors. */
export async function scanDirectory(
  rootId: string,
  handle: FileSystemDirectoryHandle,
  callbacks: ScanCallbacks,
): Promise<ScannedFile[]> {
  const out: ScannedFile[] = [];
  const maxFiles = callbacks.maxFiles ?? 20000;
  let processed = 0;
  let cancelled = false;

  const walk = async (dir: FileSystemDirectoryHandle, prefix: string[]) => {
    if (cancelled) return;
    let iterator: AsyncIterable<[string, FileSystemHandle]>;
    try {
      iterator = (dir as AsyncDir).entries();
    } catch (error) {
      reportDiagnostic("FS_DIR_READ_FAILED", { message: String(error), meta: { dir: dir.name } });
      return;
    }
    try {
      for await (const [name, child] of iterator) {
        if (cancelled || out.length >= maxFiles) return;
        if (name.startsWith(".")) continue;
        if (child.kind === "directory") {
          if (["node_modules", "$RECYCLE.BIN", "System Volume Information"].includes(name)) continue;
          await walk(child as FileSystemDirectoryHandle, [...prefix, name]);
        } else if (child.kind === "file") {
          const ext = extOf(name);
          const kind = kindOfExt(ext);
          if (kind === "other" && !["lrc", "srt", "vtt", "json"].includes(ext)) continue;
          try {
            const file = await (child as FileSystemFileHandle).getFile();
            out.push({ rootId, path: [...prefix, name], folderPath: prefix.join(" / ") || "/", file });
            processed += 1;
            if (callbacks.onProgress && processed % 4 === 0) {
              callbacks.onProgress({ current: name, processed });
            }
            if (callbacks.shouldStop?.()) cancelled = true;
          } catch (error) {
            reportDiagnostic("FS_FILE_UNAVAILABLE", { message: String(error), meta: { fileName: name } });
          }
        }
      }
    } catch (error) {
      reportDiagnostic("FS_DIR_READ_FAILED", { message: String(error), meta: { dir: dir.name } });
    }
  };

  await walk(handle, []);
  return out;
}

export interface BuildOptions {
  onProgress?: (info: { current: string; processed: number; total: number }) => void;
  shouldStop?: () => boolean;
}

/** Turn scanned files into library items (tags, duration, thumbnails, covers). */
export async function buildLibraryItems(scanned: ScannedFile[], options: BuildOptions = {}): Promise<MediaItem[]> {
  const total = scanned.length;
  let processed = 0;
  const items = await pool(scanned, 3, async (entry) => {
    const ext = extOf(entry.file.name);
    const kind = kindOfExt(ext);
    const item: MediaItem = {
      id: uid("m"),
      name: titleFromFileName(entry.file.name),
      fileName: entry.file.name,
      kind,
      ext,
      size: entry.file.size,
      duration: 0,
      addedAt: Date.now(),
      source: "file",
      rootId: entry.rootId,
      path: entry.path,
      folderPath: entry.folderPath,
    };

    try {
      if (kind === "audio" || kind === "video") {
        const [tags, probed] = await Promise.all([
          kind === "audio" ? readAudioTags(entry.file) : Promise.resolve(null),
          probeWithElement<HTMLMediaElement>(entry.file, kind === "audio" ? "audio" : "video"),
        ]);
        item.duration = probed.duration;
        if (kind === "audio" && tags) {
          if (tags.title) item.name = tags.title;
          item.artist = tags.artist;
          item.album = tags.album;
          item.genre = tags.genre;
          item.year = tags.year;
          if (tags.picture) await blobSet(`cover:${item.id}`, tags.picture);
        } else if (kind === "audio") {
          const guessed = guessArtistAlbum(entry.file.name);
          item.artist = guessed.artist ?? "فنان غير معروف";
          item.name = guessed.title || item.name;
        }
        if (kind === "video") {
          item.width = probed.width;
          item.height = probed.height;
          const thumb = await createThumbnail(entry.file, "video", 480);
          if (thumb) await blobSet(`thumb:${item.id}`, thumb);
        }
      } else if (kind === "image") {
        const size = await probeImage(entry.file);
        item.width = size.width;
        item.height = size.height;
        const thumb = await createThumbnail(entry.file, "image", 480);
        if (thumb) await blobSet(`thumb:${item.id}`, thumb);
      }
    } catch (error) {
      reportDiagnostic("FS_METADATA_FAILED", { message: String(error), meta: { fileName: entry.file.name } });
    }

    processed += 1;
    if (options.onProgress && (processed % 3 === 0 || processed === total)) {
      options.onProgress({ current: entry.file.name, processed, total });
    }
    return item;
  });
  return items;
}

/* ------------------------------------------------------------------ */
/* Blob helpers                                                        */
/* ------------------------------------------------------------------ */

export async function saveCover(itemId: string, blob: Blob): Promise<string> {
  const key = `cover:${itemId}`;
  await blobSet(key, blob);
  return key;
}

export async function getBlob(key?: string): Promise<Blob | undefined> {
  if (!key) return undefined;
  return blobGet(key);
}

export async function removeItemBlobs(itemId: string): Promise<void> {
  await blobDel(`thumb:${itemId}`);
  await blobDel(`cover:${itemId}`);
}

export async function removeBlob(key: string): Promise<void> {
  await blobDel(key);
}

/* Object URL pool ---------------------------------------------------- */

const urlPool = new Map<string, { url: string; refs: number }>();

export function acquireUrl(key: string, blob: Blob): string {
  const existing = urlPool.get(key);
  if (existing) {
    existing.refs += 1;
    return existing.url;
  }
  const url = URL.createObjectURL(blob);
  urlPool.set(key, { url, refs: 1 });
  return url;
}

export function releaseUrl(key: string): void {
  const entry = urlPool.get(key);
  if (!entry) return;
  entry.refs -= 1;
  if (entry.refs <= 0) {
    URL.revokeObjectURL(entry.url);
    urlPool.delete(key);
  }
}

export function releaseAllUrls(): void {
  for (const [key, entry] of urlPool) {
    URL.revokeObjectURL(entry.url);
    urlPool.delete(key);
  }
}

export async function saveBlobToDisk(blob: Blob, fileName: string): Promise<boolean> {
  try {
    const win = pickerWindow();
    if (typeof win.showSaveFilePicker === "function") {
      const handle = await win.showSaveFilePicker({ suggestedName: fileName });
      const writable = await handle.createWritable();
      await writable.write(blob);
      await writable.close();
      return true;
    }
  } catch (error) {
    if ((error as DOMException)?.name === "AbortError") return false;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
  return true;
}
