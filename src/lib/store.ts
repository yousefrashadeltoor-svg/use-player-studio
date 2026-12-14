import { create } from "zustand";
import type {
  ChatMessage,
  DiagnosticEntry,
  MediaItem,
  Playlist,
  RootHandleRecord,
  ScanProgress,
  Settings,
  ThemeId,
  ToastItem,
  ViewId,
} from "./types";
import { DEFAULT_SETTINGS, mixOf, themeOf } from "./themes";
import { filterOf } from "./filters";
import { clamp, extOf, formatBytes, kindOfExt, sanitizeFileName, titleFromFileName, uid } from "./format";
import {
  blobGet,
  blobSet,
  blobDel,
  idbGet,
  idbSet,
  requestPersistentStorage,
  storageEstimate,
  opfsAvailable,
} from "./persist";
import {
  buildLibraryItems,
  createThumbnail,
  fsAccessSupported,
  getRootHandle,
  permissionOf,
  persistRoot,
  pickDirectory,
  pickFileHandles,
  pickFilesViaInput,
  registerTransientFile,
  removeItemBlobs,
  requestPermissionOf,
  resolveItemFile,
  restoreRoots,
  saveBlobToDisk,
  saveCover,
  scanDirectory,
  type ScannedFile,
} from "./fs";
import { audioEngine } from "./audioEngine";
import { exportImage } from "./videoExport";
import { writeId3ToBlob } from "./id3";
import { detectPlatform, estimateSize, guessKindFromUrl, type LinkFormat, type LinkMeta } from "./links";
import { explainDiagnostic, onDiagnostic, recentDiagnostics, reportDiagnostic } from "./telemetry";
import { explainCode } from "./diagnostics";
import { runAgent, type AgentChoice, type AgentCommand, type AgentResult, type AgentSnapshot, type PendingContext } from "./ai/engine";
import { getDocumentController, getVideoController } from "./controllers";

/* ------------------------------------------------------------------ */
/* State shapes                                                        */
/* ------------------------------------------------------------------ */

export interface AudioState {
  queue: string[];
  index: number;
  currentId: string | null;
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  repeat: "off" | "all" | "one";
  shuffle: boolean;
  sleepAt: number | null;
  buffering: boolean;
  remote: boolean;
}

export interface VideoState {
  id: string | null;
  open: boolean;
  mini: boolean;
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  rate: number;
  brightness: number;
  filter: string;
  showSuggest: boolean;
  embedUrl: string | null;
}

export interface AssistantState {
  messages: ChatMessage[];
  thinking: boolean;
  pending: PendingContext | null;
  choices: AgentChoice[] | null;
  sending: boolean;
  lastImage: { name: string; dataUrl: string } | null;
}

interface AppState {
  hydrated: boolean;
  view: ViewId;
  library: MediaItem[];
  playlists: Playlist[];
  roots: RootHandleRecord[];
  settings: Settings;
  scan: ScanProgress;
  toasts: ToastItem[];
  diagnostics: DiagnosticEntry[];
  storage: { usage: number; quota: number; persisted: boolean; opfs: boolean; fsAccess: boolean };
  audio: AudioState;
  video: VideoState;
  doc: { id: string | null; page: number; zoom: number };
  image: { id: string | null; filter: string; zoom: number; ocrText: string; ocrBusy: boolean };
  assistant: AssistantState;
  search: string;
  swReady: boolean;
  recent: string[];
}

interface AppActions {
  hydrate: () => Promise<void>;
  setView: (view: ViewId) => void;
  setSearch: (value: string) => void;
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  pushToast: (toast: Omit<ToastItem, "id">) => string;
  dismissToast: (id: string) => void;
  refreshStorage: () => Promise<void>;
  requestPersist: () => Promise<void>;
  refreshRootPermissions: (request?: boolean) => Promise<void>;
  detachRoot: (id: string) => Promise<void>;
  // library
  addDirectory: () => Promise<void>;
  addFiles: () => Promise<void>;
  attachDirectoryHandle: (handle: FileSystemDirectoryHandle, record?: RootHandleRecord) => Promise<void>;
  importDroppedFiles: (files: File[]) => Promise<void>;
  importLink: (url: string, meta?: Partial<LinkMeta>) => Promise<MediaItem | null>;
  updateItem: (id: string, patch: Partial<MediaItem>) => void;
  deleteItem: (id: string) => void;
  purgeItem: (id: string) => Promise<void>;
  restoreItem: (id: string) => void;
  emptyTrash: () => Promise<void>;
  toggleFavorite: (id: string) => void;
  setCover: (target: { kind: "item" | "playlist"; id: string }, blob: Blob) => Promise<void>;
  // playlists
  createPlaylist: (name: string, itemIds?: string[], description?: string) => Playlist;
  updatePlaylist: (id: string, patch: Partial<Playlist>) => void;
  deletePlaylist: (id: string) => void;
  duplicatePlaylist: (id: string, name?: string) => Playlist | null;
  addToPlaylist: (id: string, itemIds: string[]) => void;
  removeFromPlaylist: (id: string, itemId: string) => void;
  reorderPlaylist: (id: string, itemIds: string[]) => void;
  // audio
  playItem: (id: string, queue?: string[]) => Promise<void>;
  playCollection: (ids: string[], startIndex?: number, shuffle?: boolean) => Promise<void>;
  togglePlay: () => Promise<void>;
  pauseAudio: () => void;
  resumeAudio: () => Promise<void>;
  next: (auto?: boolean) => Promise<void>;
  prev: () => Promise<void>;
  seek: (seconds: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (value: number) => void;
  setMuted: (muted: boolean) => void;
  cycleRepeat: () => void;
  toggleShuffle: () => void;
  setSleepTimer: (minutes: number) => void;
  // video / doc / image
  openItem: (id: string) => Promise<void>;
  openVideo: (id: string) => void;
  closeVideo: () => void;
  setVideoMini: (mini: boolean) => void;
  openDocument: (id: string) => void;
  openImage: (id: string) => void;
  setActiveFilter: (filterId: string) => void;
  setBrightness: (value: number) => void;
  // export
  exportItem: (id: string, options?: { format?: string; withFilter?: boolean }) => Promise<void>;
  // assistant
  sendMessage: (text: string, image?: { name: string; blob: Blob }) => Promise<void>;
  chooseOption: (choice: AgentChoice) => Promise<void>;
  clearChat: () => void;
  explainError: (code: string) => Promise<void>;
}

export type AppStore = AppState & AppActions;

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

let chatImageBlob: Blob | null = null;
let chatImageName: string | undefined;
let engineWired = false;
let sleepTicker: ReturnType<typeof setInterval> | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

const initialScan: ScanProgress = {
  active: false,
  phase: "idle",
  current: "",
  processed: 0,
  total: 0,
  added: 0,
  skipped: 0,
  startedAt: 0,
};

function scheduleSave(get: () => AppStore): void {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const state = get();
    void idbSet("kv", "library", state.library);
    void idbSet("kv", "playlists", state.playlists);
    void idbSet("kv", "settings", state.settings);
    void idbSet("kv", "roots", state.roots);
    void idbSet("kv", "chat", state.assistant.messages.slice(-40));
  }, 450);
}

async function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => resolve("");
    reader.readAsDataURL(blob);
  });
}

async function shrinkImage(blob: Blob, max = 640): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(blob);
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return blob;
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const out = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.86));
    canvas.width = 0;
    canvas.height = 0;
    return out ?? blob;
  } catch {
    return blob;
  }
}

/* ------------------------------------------------------------------ */
/* Store                                                               */
/* ------------------------------------------------------------------ */

export const useApp = create<AppStore>()((set, get) => {
  const save = () => scheduleSave(get);

  const updateItemInternal = (id: string, patch: Partial<MediaItem>) => {
    set((state) => ({
      library: state.library.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
    save();
  };

  /* -------------------------- audio internals ------------------------- */

  const sourceFor = async (item: MediaItem): Promise<{ url: string; remote: boolean }> => {
    if (item.source === "url" && item.url) {
      return { url: item.url, remote: true };
    }
    const file = await resolveItemFile(item);
    return { url: URL.createObjectURL(file), remote: false };
  };

  const updateMediaSession = (item: MediaItem | null) => {
    if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
    try {
      if (!item) {
        navigator.mediaSession.metadata = null;
        return;
      }
      const artwork: MediaImage[] = [];
      void (async () => {
        const cover = await blobGet(`cover:${item.id}`);
        const thumb = cover ?? (await blobGet(`thumb:${item.id}`));
        if (thumb) {
          const src = URL.createObjectURL(thumb);
          artwork.push({ src, sizes: "512x512", type: thumb.type || "image/jpeg" });
        }
        navigator.mediaSession.metadata = new MediaMetadata({
          title: item.name,
          artist: item.artist ?? "USE PLAYER",
          album: item.album ?? "",
          artwork,
        });
      })();
    } catch {
      /* ignore */
    }
  };

  const playResolvedItem = async (item: MediaItem, statePatch: Partial<AudioState> = {}) => {
    const video = getVideoController();
    if (get().video.open) {
      video?.pause();
      set((state) => ({ video: { ...state.video, playing: false } }));
    }
    try {
      const { url, remote } = await sourceFor(item);
      const engine = audioEngine();
      engine.setVolume(get().audio.volume);
      engine.setMuted(get().audio.muted);
      engine.setRate(get().settings.audioRate);
      engine.setEq(get().settings.eqEnabled, get().settings.eqGains);
      await engine.load({ url, remote, autoplay: true });
      set((state) => ({
        audio: {
          ...state.audio,
          currentId: item.id,
          playing: true,
          time: 0,
          duration: item.duration || 0,
          remote,
          buffering: true,
          ...statePatch,
        },
      }));
      updateMediaSession(item);
    } catch (error) {
      get().pushToast({
        title: "تعذر تشغيل الملف",
        message: `${item.name} — ${(error as Error)?.message ?? ""}`,
        tone: "error",
        code: "ERR-2001",
      });
    }
  };

  const wireEngine = () => {
    if (engineWired || typeof window === "undefined") return;
    engineWired = true;
    const engine = audioEngine();
    engine.on("timeupdate", () => {
      set((state) => ({ audio: { ...state.audio, time: engine.time } }));
    });
    engine.on("durationchange", () => {
      set((state) => ({ audio: { ...state.audio, duration: engine.duration || state.audio.duration, buffering: false } }));
    });
    engine.on("canplay", () => {
      set((state) => ({ audio: { ...state.audio, buffering: false } }));
    });
    engine.on("play", () => {
      set((state) => ({ audio: { ...state.audio, playing: true } }));
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
    });
    engine.on("pause", () => {
      set((state) => ({ audio: { ...state.audio, playing: false } }));
      if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
    });
    engine.on("ended", () => {
      void get().next(true);
    });
    engine.on("error", (message) => {
      set((state) => ({ audio: { ...state.audio, playing: false } }));
      get().pushToast({ title: "خطأ في الصوت", message, tone: "error", code: "ERR-2001" });
    });

    if (sleepTicker) clearInterval(sleepTicker);
    sleepTicker = setInterval(() => {
      const { sleepAt } = get().audio;
      if (sleepAt && Date.now() >= sleepAt) {
        audioEngine().pause();
        set((state) => ({ audio: { ...state.audio, sleepAt: null, playing: false } }));
        get().pushToast({ title: "مؤقت النوم", message: "تم إيقاف التشغيل تلقائياً 😴", tone: "info" });
      }
    }, 4000);

    if ("mediaSession" in navigator) {
      try {
        navigator.mediaSession.setActionHandler("play", () => void get().resumeAudio());
        navigator.mediaSession.setActionHandler("pause", () => get().pauseAudio());
        navigator.mediaSession.setActionHandler("previoustrack", () => void get().prev());
        navigator.mediaSession.setActionHandler("nexttrack", () => void get().next());
        navigator.mediaSession.setActionHandler("seekbackward", () => get().seekBy(-10));
        navigator.mediaSession.setActionHandler("seekforward", () => get().seekBy(10));
        navigator.mediaSession.setActionHandler("seekto", (details) => {
          if (typeof details.seekTime === "number") get().seek(details.seekTime);
        });
      } catch {
        /* ignore unsupported handlers */
      }
    }
  };

  /* --------------------------- library import ------------------------- */

  const ingestScanned = async (scanned: ScannedFile[], existing: MediaItem[]) => {
    const seenKeys = new Set(existing.map((item) => `${item.rootId}:${(item.path ?? []).join("/")}`));
    const fresh = scanned.filter((entry) => !seenKeys.has(`${entry.rootId}:${entry.path.join("/")}`));
    set((state) => ({
      scan: { ...state.scan, active: true, phase: "tagging", total: fresh.length, processed: 0, current: "", added: 0 },
    }));
    if (!fresh.length) {
      set((state) => ({ scan: { ...state.scan, active: false, phase: "done" } }));
      get().pushToast({ title: "مفيش ملفات جديدة", message: "كل الملفات كانت مفهرسة بالفعل ✅", tone: "info" });
      return;
    }
    const items = await buildLibraryItems(fresh, {
      onProgress: ({ current, processed, total }) => {
        set((state) => ({ scan: { ...state.scan, phase: "thumbs", current, processed, total, added: processed } }));
      },
      shouldStop: () => false,
    });
    set((state) => ({
      library: [...state.library, ...items],
      scan: { ...state.scan, active: false, phase: "done", added: items.length, current: "", processed: items.length, total: items.length },
    }));
    save();
    get().pushToast({
      title: "تمت الفهرسة",
      message: `أضفنا ${items.length} ملف — المكتبة جاهزة 🎧`,
      tone: "success",
    });
  };

  return {
    hydrated: false,
    view: "home",
    library: [],
    playlists: [],
    roots: [],
    settings: { ...DEFAULT_SETTINGS },
    scan: { ...initialScan },
    toasts: [],
    diagnostics: [],
    storage: { usage: 0, quota: 0, persisted: false, opfs: false, fsAccess: false },
    audio: {
      queue: [],
      index: -1,
      currentId: null,
      playing: false,
      time: 0,
      duration: 0,
      volume: DEFAULT_SETTINGS.audioVolume,
      muted: false,
      repeat: "off",
      shuffle: false,
      sleepAt: null,
      buffering: false,
      remote: false,
    },
    video: {
      id: null,
      open: false,
      mini: false,
      playing: false,
      time: 0,
      duration: 0,
      volume: 1,
      muted: false,
      rate: 1,
      brightness: 1,
      filter: "none",
      showSuggest: true,
      embedUrl: null,
    },
    doc: { id: null, page: 1, zoom: 1 },
    image: { id: null, filter: "none", zoom: 1, ocrText: "", ocrBusy: false },
    assistant: { messages: [], thinking: false, pending: null, choices: null, sending: false, lastImage: null },
    search: "",
    swReady: false,
    recent: [],

    hydrate: async () => {
      if (get().hydrated) return;
      const [storedLibrary, storedPlaylists, storedSettings, storedChat, restored] = await Promise.all([
        idbGet<MediaItem[]>("kv", "library"),
        idbGet<Playlist[]>("kv", "playlists"),
        idbGet<Settings>("kv", "settings"),
        idbGet<ChatMessage[]>("kv", "chat"),
        restoreRoots(),
      ]);
      const settings: Settings = { ...DEFAULT_SETTINGS, ...(storedSettings ?? {}) };
      const refreshedRoots = await Promise.all(
        restored.map(async (record) => {
          const handle = getRootHandle(record.id);
          return { ...record, permission: handle ? await permissionOf(handle) : "denied" };
        }),
      );
      set({
        library: storedLibrary ?? [],
        playlists: storedPlaylists ?? [],
        settings,
        roots: refreshedRoots,
        assistant: {
          messages: storedChat ?? [],
          thinking: settings.aiThinking,
          pending: null,
          choices: null,
          sending: false,
          lastImage: null,
        },
        audio: { ...get().audio, volume: settings.audioVolume },
        video: { ...get().video, volume: settings.videoDefaultVolume, filter: "none" },
        image: { ...get().image, filter: "none" },
      });
      wireEngine();
      audioEngine().setEq(settings.eqEnabled, settings.eqGains);
      onDiagnostic((entry) => {
        set((state) => {
          const others = state.diagnostics.filter((item) => item.code !== entry.code);
          return { diagnostics: [entry, ...others].slice(0, 120) };
        });
        if (entry.severity === "error" || entry.severity === "fatal") {
          get().pushToast({ title: entry.title, message: entry.message, tone: "error", code: entry.code });
        }
      });
      set({ diagnostics: recentDiagnostics().slice(0, 120) });
      await get().refreshStorage();
      set({ hydrated: true });
    },

    setView: (view) => {
      set({ view });
      save();
    },
    setSearch: (value) => set({ search: value }),

    setSetting: (key, value) => {
      const next = { ...get().settings, [key]: value } as Settings;
      set({ settings: next });
      const engine = audioEngine();
      if (key === "audioVolume") {
        engine.setVolume(Number(value));
        set((state) => ({ audio: { ...state.audio, volume: Number(value) } }));
      }
      if (key === "audioRate") engine.setRate(Number(value));
      if (key === "eqEnabled" || key === "eqGains") engine.setEq(next.eqEnabled, next.eqGains);
      if (key === "aiThinking") set((state) => ({ assistant: { ...state.assistant, thinking: Boolean(value) } }));
      save();
    },

    pushToast: (toast) => {
      const id = uid("toast");
      const item: ToastItem = { id, timeout: 5200, ...toast };
      set((state) => ({ toasts: [...state.toasts.slice(-3), item] }));
      const timeout = item.timeout ?? 5200;
      if (timeout > 0) {
        setTimeout(() => get().dismissToast(id), timeout);
      }
      return id;
    },
    dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),

    refreshStorage: async () => {
      const est = await storageEstimate();
      set({
        storage: {
          usage: est.usage,
          quota: est.quota,
          persisted: est.persisted,
          opfs: opfsAvailable(),
          fsAccess: fsAccessSupported(),
        },
      });
    },

    requestPersist: async () => {
      const granted = await requestPersistentStorage();
      await get().refreshStorage();
      if (!granted) reportDiagnostic("STORAGE_PERSIST_DENIED");
      get().pushToast({
        title: granted ? "تم تفعيل التخزين الدائم" : "التخزين الدائم غير متاح",
        message: granted ? "المتصفح مش هيمسح بيانات التطبيق تلقائياً ✅" : "ثبّت التطبيق كـ PWA وحاول مرة أخرى",
        tone: granted ? "success" : "warning",
        code: granted ? undefined : "ERR-8002",
      });
    },

    refreshRootPermissions: async (request = false) => {
      const state = get();
      const updated = await Promise.all(
        state.roots.map(async (record) => {
          const handle = getRootHandle(record.id);
          if (!handle) return { ...record, permission: "denied" as const };
          const permission = request ? await requestPermissionOf(handle) : await permissionOf(handle);
          return { ...record, permission };
        }),
      );
      set({ roots: updated });
      save();
    },

    detachRoot: async (id) => {
      set((state) => ({ roots: state.roots.filter((root) => root.id !== id) }));
      save();
    },

    addDirectory: async () => {
      const picked = await pickDirectory();
      if (!picked) return;
      set((state) => ({ roots: [...state.roots, picked.record] }));
      save();
      await get().attachDirectoryHandle(picked.handle, picked.record);
    },

    attachDirectoryHandle: async (handle, record) => {
      const rootRecord: RootHandleRecord =
        record ?? {
          id: uid("root"),
          name: handle.name,
          kind: "directory",
          permission: "granted",
          addedAt: Date.now(),
          autoAccess: true,
        };
      set((state) => ({
        roots: state.roots.some((root) => root.id === rootRecord.id) ? state.roots : [...state.roots, rootRecord],
        scan: { ...initialScan, active: true, phase: "scanning", startedAt: Date.now(), current: handle.name },
      }));
      try {
        const scanned = await scanDirectory(rootRecord.id, handle, {
          onProgress: ({ current, processed }) => {
            set((state) => ({ scan: { ...state.scan, current, processed } }));
          },
        });
        set((state) => ({ scan: { ...state.scan, phase: "reading", total: scanned.length, processed: 0 } }));
        await ingestScanned(scanned, get().library);
        await get().refreshStorage();
      } catch (error) {
        reportDiagnostic("FS_DIR_READ_FAILED", { message: String(error) });
        set((state) => ({ scan: { ...state.scan, active: false, phase: "idle" } }));
      }
    },

    addFiles: async () => {
      if (fsAccessSupported()) {
        const picked = await pickFileHandles();
        if (!picked.length) return;
        const scanned: ScannedFile[] = [];
        const records: RootHandleRecord[] = [];
        for (const { record, handle } of picked) {
          records.push(record);
          try {
            const file = await handle.getFile();
            scanned.push({ rootId: record.id, path: [handle.name], folderPath: "/", file });
          } catch (error) {
            reportDiagnostic("FS_FILE_UNAVAILABLE", { message: String(error) });
          }
        }
        set((state) => ({ roots: [...state.roots, ...records] }));
        save();
        await ingestScanned(scanned, get().library);
        return;
      }
      const files = await pickFilesViaInput();
      if (files.length) await get().importDroppedFiles(files);
    },

    importDroppedFiles: async (files) => {
      const scanned: ScannedFile[] = [];
      const records: RootHandleRecord[] = [];
      for (const file of files) {
        const record: RootHandleRecord = {
          id: uid("root"),
          name: file.name,
          kind: "file",
          permission: "granted",
          addedAt: Date.now(),
          autoAccess: false,
        };
        registerTransientFile(record, file);
        records.push(record);
        scanned.push({ rootId: record.id, path: [file.name], folderPath: "/", file });
      }
      set((state) => ({ roots: [...state.roots, ...records] }));
      await ingestScanned(scanned, get().library);
    },

    importLink: async (url, meta) => {
      const trimmed = url.trim();
      if (!/^https?:\/\//i.test(trimmed)) {
        reportDiagnostic("LINK_UNSUPPORTED", { message: trimmed.slice(0, 120) });
        get().pushToast({ title: "رابط غير صالح", message: "لازم يبدأ بـ http أو https", tone: "error", code: "ERR-7001" });
        return null;
      }
      const detected = detectPlatform(trimmed);
      const guess = guessKindFromUrl(trimmed);
      const item: MediaItem = {
        id: uid("link"),
        name: meta?.title ?? titleFromFileName(trimmed.split("?")[0].split("/").pop() || trimmed),
        fileName: trimmed,
        kind: guess.kind,
        ext: guess.ext,
        size: 0,
        duration: meta?.duration ?? 0,
        addedAt: Date.now(),
        source: "url",
        url: trimmed,
        platform: detected.platform,
        pageUrl: trimmed,
        artist: meta?.author,
        coverKey: undefined,
        externalId: detected.id ?? undefined,
      };
      if (meta?.thumbnail) {
        try {
          const response = await fetch(meta.thumbnail);
          const blob = await response.blob();
          await blobSet(`cover:${item.id}`, blob);
          item.coverKey = `cover:${item.id}`;
        } catch {
          /* thumbnail stays remote-free */
        }
      }
      set((state) => ({ library: [...state.library, item] }));
      save();
      return item;
    },

    updateItem: (id, patch) => updateItemInternal(id, patch),

    deleteItem: (id) => {
      updateItemInternal(id, { deletedAt: Date.now() });
      get().pushToast({ title: "تم الحذف", message: "الملف في سلة المحذوفات، تقدر ترجعه في أي وقت 🗑️", tone: "info", timeout: 3200 });
    },

    purgeItem: async (id) => {
      const item = get().library.find((entry) => entry.id === id);
      set((state) => ({
        library: state.library.filter((entry) => entry.id !== id),
        playlists: state.playlists.map((playlist) => ({
          ...playlist,
          itemIds: playlist.itemIds.filter((itemId) => itemId !== id),
        })),
        audio: get().audio.currentId === id ? { ...get().audio, currentId: null, playing: false } : get().audio,
      }));
      await removeItemBlobs(id);
      if (item?.coverKey) await blobDel(item.coverKey);
      save();
    },

    restoreItem: (id) => updateItemInternal(id, { deletedAt: undefined }),

    emptyTrash: async () => {
      const trashed = get().library.filter((item) => item.deletedAt);
      if (!trashed.length) {
        get().pushToast({ title: "سلة المحذوفات فاضية", tone: "info" });
        return;
      }
      for (const item of trashed) await get().purgeItem(item.id);
      get().pushToast({ title: "تم تفريغ السلة", message: `تم حذف ${trashed.length} عنصر نهائياً`, tone: "success" });
    },

    toggleFavorite: (id) => {
      const item = get().library.find((entry) => entry.id === id);
      if (item) updateItemInternal(id, { favorite: !item.favorite });
    },

    setCover: async (target, blob) => {
      const small = await shrinkImage(blob, 640);
      const key = target.kind === "item" ? await saveCover(target.id, small) : `playlist-cover:${target.id}`;
      if (target.kind === "playlist") await blobSet(key, small);
      if (target.kind === "item") {
        updateItemInternal(target.id, { coverKey: key });
      } else {
        set((state) => ({
          playlists: state.playlists.map((playlist) => (playlist.id === target.id ? { ...playlist, coverKey: key } : playlist)),
        }));
        save();
      }
      get().pushToast({ title: "الغلاف اتحدث", message: "الصورة بقت غلاف جديد 🖼️", tone: "success" });
    },

    createPlaylist: (name, itemIds = [], description = "") => {
      const playlist: Playlist = {
        id: uid("pl"),
        name: name.trim() || "قائمة بدون اسم",
        description,
        itemIds,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        kind: "local",
      };
      set((state) => ({ playlists: [...state.playlists, playlist] }));
      save();
      return playlist;
    },

    updatePlaylist: (id, patch) => {
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id ? { ...playlist, ...patch, updatedAt: Date.now() } : playlist,
        ),
      }));
      save();
    },

    deletePlaylist: (id) => {
      set((state) => ({ playlists: state.playlists.filter((playlist) => playlist.id !== id) }));
      save();
    },

    duplicatePlaylist: (id, name) => {
      const source = get().playlists.find((playlist) => playlist.id === id);
      if (!source) return null;
      const copy: Playlist = {
        ...source,
        id: uid("pl"),
        name: name ?? `${source.name} (نسخة)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      set((state) => ({ playlists: [...state.playlists, copy] }));
      save();
      return copy;
    },

    addToPlaylist: (id, itemIds) => {
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id
            ? { ...playlist, itemIds: [...playlist.itemIds, ...itemIds.filter((itemId) => !playlist.itemIds.includes(itemId))], updatedAt: Date.now() }
            : playlist,
        ),
      }));
      save();
    },

    removeFromPlaylist: (id, itemId) => {
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id ? { ...playlist, itemIds: playlist.itemIds.filter((entry) => entry !== itemId), updatedAt: Date.now() } : playlist,
        ),
      }));
      save();
    },

    reorderPlaylist: (id, itemIds) => {
      set((state) => ({
        playlists: state.playlists.map((playlist) =>
          playlist.id === id ? { ...playlist, itemIds, updatedAt: Date.now() } : playlist,
        ),
      }));
      save();
    },

    playItem: async (id, queue) => {
      const state = get();
      const item = state.library.find((entry) => entry.id === id);
      if (!item) return;
      if (item.kind !== "audio") {
        await get().openItem(item.id);
        return;
      }
      const nextQueue = queue ?? state.audio.queue;
      const finalQueue = nextQueue.length && nextQueue.includes(id) ? nextQueue : [id];
      set((s) => ({ audio: { ...s.audio, queue: finalQueue, index: finalQueue.indexOf(id) } }));
      await playResolvedItem(item);
    },

    playCollection: async (ids, startIndex = 0, shuffle = false) => {
      const state = get();
      const audioItems = ids.filter((id) => state.library.some((item) => item.id === id && item.kind === "audio" && !item.deletedAt));
      if (!audioItems.length) {
        get().pushToast({ title: "مفيش أغاني", message: "اختَر أغنية أو أضف مجلد للمكتبة", tone: "info" });
        return;
      }
      const queue = [...audioItems];
      const index = clamp(startIndex, 0, queue.length - 1);
      set({ audio: { ...state.audio, queue, index, shuffle } });
      const item = state.library.find((entry) => entry.id === queue[index]);
      if (item) await playResolvedItem(item, { index, queue, shuffle });
    },

    togglePlay: async () => {
      const { audio } = get();
      if (!audio.currentId) {
        const first = get().library.find((item) => item.kind === "audio" && !item.deletedAt);
        if (first) await get().playItem(first.id);
        return;
      }
      if (audio.playing) get().pauseAudio();
      else await get().resumeAudio();
    },

    pauseAudio: () => {
      audioEngine().pause();
      set((state) => ({ audio: { ...state.audio, playing: false } }));
    },

    resumeAudio: async () => {
      const { audio } = get();
      if (!audio.currentId) {
        const first = get().library.find((item) => item.kind === "audio" && !item.deletedAt);
        if (first) await get().playItem(first.id);
        return;
      }
      await audioEngine().play();
      set((state) => ({ audio: { ...state.audio, playing: true } }));
    },

    next: async (auto = false) => {
      const state = get();
      const { queue, index, repeat, shuffle } = state.audio;
      if (!queue.length) return;
      const engine = audioEngine();
      if (auto && repeat === "one") {
        engine.seek(0);
        await engine.play();
        return;
      }
      let nextIndex = index + 1;
      if (shuffle && queue.length > 1) {
        do {
          nextIndex = Math.floor(Math.random() * queue.length);
        } while (nextIndex === index);
      } else if (nextIndex >= queue.length) {
        if (repeat === "all") nextIndex = 0;
        else {
          engine.pause();
          set({ audio: { ...state.audio, playing: false, time: 0 } });
          return;
        }
      }
      const item = state.library.find((entry) => entry.id === queue[nextIndex]);
      if (!item) return;
      set({ audio: { ...state.audio, index: nextIndex } });
      await playResolvedItem(item, { index: nextIndex });
    },

    prev: async () => {
      const state = get();
      const { queue, index, time } = state.audio;
      if (!queue.length) return;
      if (time > 4) {
        get().seek(0);
        return;
      }
      const prevIndex = index - 1 < 0 ? (state.audio.repeat === "all" ? queue.length - 1 : 0) : index - 1;
      const item = state.library.find((entry) => entry.id === queue[prevIndex]);
      if (!item) return;
      set({ audio: { ...state.audio, index: prevIndex } });
      await playResolvedItem(item, { index: prevIndex });
    },

    seek: (seconds) => {
      audioEngine().seek(seconds);
      set((state) => ({ audio: { ...state.audio, time: seconds } }));
      const video = getVideoController();
      if (get().video.open && get().video.id) video?.seek(seconds);
    },

    seekBy: (delta) => {
      const current = get().audio.time;
      get().seek(Math.max(0, current + delta));
    },

    setVolume: (value) => {
      const volume = clamp(value, 0, 1);
      audioEngine().setVolume(volume);
      set((state) => ({ audio: { ...state.audio, volume, muted: volume === 0 ? true : state.audio.muted } }));
      set((state) => ({ settings: { ...state.settings, audioVolume: volume } }));
      save();
    },

    setMuted: (muted) => {
      audioEngine().setMuted(muted);
      set((state) => ({ audio: { ...state.audio, muted } }));
    },

    cycleRepeat: () => {
      const order: Array<AudioState["repeat"]> = ["off", "all", "one"];
      const current = get().audio.repeat;
      const next = order[(order.indexOf(current) + 1) % order.length];
      set((state) => ({ audio: { ...state.audio, repeat: next } }));
      get().pushToast({ title: `التكرار: ${next === "off" ? "مقفول" : next === "all" ? "القائمة كلها" : "الملف الحالي"}`, tone: "info", timeout: 2000 });
    },

    toggleShuffle: () => {
      const shuffle = !get().audio.shuffle;
      set((state) => ({ audio: { ...state.audio, shuffle } }));
      get().pushToast({ title: shuffle ? "التشغيل العشوائي مفعّل 🔀" : "التشغيل العشوائي مقفول", tone: "info", timeout: 2000 });
    },

    setSleepTimer: (minutes) => {
      if (!minutes || minutes <= 0) {
        set((state) => ({ audio: { ...state.audio, sleepAt: null } }));
        return;
      }
      set((state) => ({ audio: { ...state.audio, sleepAt: Date.now() + minutes * 60_000 } }));
    },

    openVideo: (id) => {
      const item = get().library.find((entry) => entry.id === id);
      if (!item) return;
      // audio stops when a video starts (no accidental mixing)
      if (get().audio.playing) {
        audioEngine().pause();
        set((state) => ({ audio: { ...state.audio, playing: false } }));
        get().pushToast({ title: "الموسيقى اتوقفت", message: "الفيديو اشتغل — الصوت اتوقف تلقائياً 🎬", tone: "info", timeout: 3200 });
      }
      set((state) => ({
        video: {
          ...state.video,
          id,
          open: true,
          mini: false,
          filter: item.filter ?? "none",
          brightness: 1,
          embedUrl: item.source === "url" ? (detectPlatform(item.url ?? "").embedUrl ?? null) : null,
        },
        view: item.kind === "video" ? "videos" : state.view,
      }));
    },

    closeVideo: () => {
      set((state) => ({ video: { ...state.video, open: false, mini: false, playing: false } }));
    },

    setVideoMini: (mini) => set((state) => ({ video: { ...state.video, mini } })),

    openDocument: (id) => {
      set((state) => ({ doc: { ...state.doc, id, page: 1, zoom: 0 } }));
    },

    openImage: (id) => {
      const item = get().library.find((entry) => entry.id === id);
      set((state) => ({
        image: { ...state.image, id, filter: item?.filter ?? "none", zoom: 1, ocrText: "", ocrBusy: false },
      }));
    },

    setActiveFilter: (filterId) => {
      set((state) => ({ image: { ...state.image, filter: filterId } }));
      if (get().video.open) {
        getVideoController()?.setFilter(filterId);
        set((state) => ({ video: { ...state.video, filter: filterId } }));
      }
    },

    setBrightness: (value) => {
      const brightness = clamp(value, 0.2, 2);
      getVideoController()?.setBrightness(brightness);
      set((state) => ({ video: { ...state.video, brightness } }));
    },

    openItem: async (id) => {
      const item = get().library.find((entry) => entry.id === id);
      if (!item) return;
      if (item.kind === "audio") {
        set({ view: "music" });
        await get().playItem(id);
        return;
      }
      if (item.kind === "video" || item.kind === "link") {
        set({ view: "videos" });
        get().openVideo(id);
        return;
      }
      if (item.kind === "pdf" || item.kind === "doc") {
        set({ view: "documents" });
        get().openDocument(id);
        return;
      }
      if (item.kind === "image") {
        set({ view: "images" });
        get().openImage(id);
        return;
      }
      set({ view: "documents" });
      get().openDocument(id);
    },

    exportItem: async (id, options = {}) => {
      const item = get().library.find((entry) => entry.id === id);
      if (!item) return;
      try {
        if (item.kind === "image") {
          const file = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
          const format = options.format === "png" ? "image/png" : options.format === "webp" ? "image/webp" : "image/jpeg";
          const result = await exportImage(file, { filterId: options.withFilter === false ? "none" : get().image.filter, format, quality: 0.94 });
          const extName = format === "image/png" ? "png" : format === "image/webp" ? "webp" : "jpg";
          const saved = await saveBlobToDisk(result.blob, `${sanitizeFileName(item.name)}-use-player.${extName}`);
          if (saved) get().pushToast({ title: "تم تصدير الصورة", message: `${result.width}×${result.height} — ${formatBytes(result.blob.size)}`, tone: "success" });
          return;
        }
        if (item.kind === "audio") {
          const file = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
          const coverBlob = await blobGet(`cover:${item.id}`);
          let cover: { type: string; bytes: Uint8Array } | null = null;
          if (coverBlob) {
            cover = { type: coverBlob.type || "image/jpeg", bytes: new Uint8Array(await coverBlob.arrayBuffer()) };
          }
          const ext = item.ext || extOf(item.fileName) || "mp3";
          let output: Blob = file;
          let name = `${sanitizeFileName(item.name)}.${ext}`;
          if (ext === "mp3" || file.type.includes("mpeg")) {
            try {
              output = await writeId3ToBlob(file, { title: item.name, artist: item.artist, album: item.album, genre: item.genre, year: item.year }, cover);
              name = `${sanitizeFileName(item.name)}.mp3`;
            } catch (error) {
              reportDiagnostic("ID3_WRITE_FAILED", { message: String(error) });
            }
          } else if (coverBlob) {
            name = `${sanitizeFileName(item.name)}-cover.jpg`;
            await saveBlobToDisk(coverBlob, name);
            name = `${sanitizeFileName(item.name)}.${ext}`;
          }
          const saved = await saveBlobToDisk(output, name);
          if (saved) get().pushToast({ title: "تم تصدير الملف", message: `${name} — ${formatBytes(output.size)}`, tone: "success" });
          return;
        }
        if (item.kind === "video") {
          const controller = getVideoController();
          if (controller && get().video.id === item.id) {
            await controller.exportSegment();
            return;
          }
          const file = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
          const saved = await saveBlobToDisk(file, `${sanitizeFileName(item.name)}.${item.ext || "mp4"}`);
          if (saved) get().pushToast({ title: "تم حفظ الفيديو الأصلي", message: "من غير إعادة ترميز — أعلى جودة ممكنة 🎬", tone: "success" });
          return;
        }
        const file = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
        const saved = await saveBlobToDisk(file, `${sanitizeFileName(item.name)}.${item.ext || "bin"}`);
        if (saved) get().pushToast({ title: "تم التصدير", message: "الملف اتحفظ على جهازك 💾", tone: "success" });
      } catch (error) {
        get().pushToast({
          title: "التصدير فشل",
          message: (error as Error)?.message ?? "جرّب مرة أخرى",
          tone: "error",
          code: "ERR-3003",
        });
      }
    },

    sendMessage: async (text, image) => {
      const trimmed = text.trim();
      if (!trimmed && !image) return;
      const state = get();
      if (image) {
        chatImageBlob = image.blob;
        chatImageName = image.name;
      }
      const userMessage: ChatMessage = {
        id: uid("msg"),
        role: "user",
        text: trimmed || "📎 صورة",
        at: Date.now(),
        imageName: image?.name,
      };
      const patchAssistant = (patch: Partial<AssistantState>) =>
        set((s) => ({ assistant: { ...s.assistant, ...patch } }));
      patchAssistant({ messages: [...state.assistant.messages, userMessage], sending: true });

      const snapshot: AgentSnapshot = {
        items: get().library,
        playlists: get().playlists,
        settings: get().settings,
        view: get().view,
        currentAudioId: get().audio.currentId,
        videoId: get().video.id,
        imageId: get().image.id,
        docId: get().doc.id,
        trashCount: get().library.filter((item) => item.deletedAt).length,
        pdfPage: get().doc.page,
        diagnostics: get().diagnostics,
        pending: get().assistant.pending,
        choices: get().assistant.choices,
        history: state.assistant.messages,
      };

      let result: AgentResult;
      try {
        result = runAgent({ text: trimmed, hasImage: Boolean(image), imageName: image?.name }, snapshot);
      } catch (error) {
        result = {
          intent: "unknown",
          confidence: 0,
          reply: `حصلت مشكلة وأنا بفكر: ${(error as Error)?.message ?? error}`,
          thinking: ["فشل التحليل المحلي"],
          commands: [],
          pending: get().assistant.pending,
        };
        reportDiagnostic("AI_ACTION_FAILED", { message: String(error) });
      }

      // Execute the commands (some need awaited side effects).
      const commandNotes: string[] = [];
      for (const command of result.commands) {
        try {
          const note = await executeCommand(command, { imageBlob: image ? image.blob : null, sendMessage: get().sendMessage });
          if (note) commandNotes.push(note);
        } catch (error) {
          reportDiagnostic("AI_ACTION_FAILED", { message: String(error), meta: { command: command.type } });
          commandNotes.push(`⚠️ فشل تنفيذ ${command.type}: ${(error as Error)?.message ?? ""}`);
        }
      }

      let replyText = result.reply;
      if (commandNotes.length) replyText += `\n${commandNotes.join("\n")}`;

      const agentMessage: ChatMessage = {
        id: uid("msg"),
        role: "agent",
        text: replyText,
        at: Date.now(),
        thinking: result.thinking,
        choices: result.choices,
        actionSummary: result.commands.length ? result.commands.map((command) => command.type).join(" · ") : undefined,
      };

      patchAssistant({
        messages: [...get().assistant.messages, agentMessage].slice(-80),
        choices: result.choices ?? null,
        pending: result.pending,
        sending: false,
        lastImage: image ? { name: image.name, dataUrl: await toDataUrl(await shrinkImage(image.blob, 96)) } : get().assistant.lastImage,
      });
      save();

      if (get().settings.telemetrySync) {
        void fetch("/api/ai/telemetry", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: trimmed.slice(0, 500), intent: result.intent, confidence: Math.round(result.confidence * 100), thinking: result.thinking }),
        }).catch(() => undefined);
      }
    },

    chooseOption: async (choice) => {
      const value = choice.value;
      const [kind, ...rest] = value.split(":");
      const assistant = get().assistant;
      set({
        assistant: {
          ...assistant,
          choices: null,
          messages: [
            ...assistant.messages,
            { id: uid("msg"), role: "user", text: choice.label, at: Date.now() },
          ],
        },
      });
      try {
        if (kind === "play") {
          await get().playItem(rest[0]);
        } else if (kind === "delete") {
          get().deleteItem(rest[0]);
        } else if (kind === "rename") {
          const item = get().library.find((entry) => entry.id === rest[0]);
          const newName = rest.slice(1).join(":");
          if (item && newName) get().updateItem(item.id, { name: newName });
        } else if (kind === "open") {
          await get().openItem(rest[0]);
        }
      } catch (error) {
        reportDiagnostic("AI_ACTION_FAILED", { message: String(error) });
      }
      set((state) => ({
        assistant: {
          ...state.assistant,
          messages: [
            ...state.assistant.messages,
            { id: uid("msg"), role: "agent", text: `تمام، نفذت «${choice.label}» ✅`, at: Date.now() },
          ],
        },
      }));
      save();
    },

    clearChat: () => {
      set((state) => ({
        assistant: { ...state.assistant, messages: [], choices: null, pending: null, lastImage: null },
      }));
      save();
    },

    explainError: async (code) => {
      const local = explainDiagnosticLocal(code, get().diagnostics);
      const explanation = await explainDiagnostic(code, local);
      const lines = [
        `🔎 تشخيص ${explanation.code} — ${explanation.title}`,
        explanation.summary,
        `السبب: ${explanation.causes[0]}`,
        "خطوات الحل:",
        ...explanation.fixes.map((fix, index) => `${index + 1}. ${fix}`),
        `(المصدر: ${explanation.source === "server" ? "سجل الخادم + قاعدة التشخيص" : "قاعدة التشخيص المحلية"})`,
      ];
      set((state) => ({
        view: "assistant",
        assistant: {
          ...state.assistant,
          messages: [
            ...state.assistant.messages,
            {
              id: uid("msg"),
              role: "agent",
              text: lines.join("\n"),
              at: Date.now(),
              thinking: [
                `① استلمت الكود ${explanation.code}.`,
                "② قرأت السجل التقني الحي من قاعدة التشخيص.",
                "③ طابقت الكود مع قاعدة الأسباب والحلول.",
                "④ جهزت التشخيص النهائي.",
              ],
            },
          ],
        },
      }));
      save();
    },
  };
});

/* ------------------------------------------------------------------ */
/* Local helpers that need the store types                            */
/* ------------------------------------------------------------------ */

function explainDiagnosticLocal(code: string, diagnostics: DiagnosticEntry[]) {
  return { ...explainCode(code, diagnostics), source: "local" as const };
}

interface CommandContext {
  imageBlob: Blob | null;
  sendMessage: (text: string, image?: { name: string; blob: Blob }) => Promise<void>;
}

async function executeCommand(command: AgentCommand, context: CommandContext): Promise<string | null> {
  const store = useApp.getState();
  switch (command.type) {
    case "play-items": {
      await store.playCollection(command.ids, command.startIndex ?? 0, Boolean(command.shuffle));
      return null;
    }
    case "audio-pause":
      store.pauseAudio();
      return null;
    case "audio-resume":
      await store.resumeAudio();
      return null;
    case "audio-toggle":
      await store.togglePlay();
      return null;
    case "audio-next":
      await store.next();
      return null;
    case "audio-prev":
      await store.prev();
      return null;
    case "audio-seek":
      if (typeof command.seconds === "number") store.seek(command.seconds);
      else if (typeof command.delta === "number") store.seekBy(command.delta);
      return null;
    case "audio-volume": {
      if (typeof command.value === "number") store.setVolume(command.value / 100);
      else if (typeof command.delta === "number") store.setVolume(store.audio.volume + command.delta / 100);
      return `الصوت الآن ${Math.round(useApp.getState().audio.volume * 100)}% 🔊`;
    }
    case "audio-mute":
      store.setMuted(command.muted);
      return null;
    case "audio-repeat":
      store.setSetting("audioRate", store.settings.audioRate);
      useApp.setState((state) => ({ audio: { ...state.audio, repeat: command.mode } }));
      return null;
    case "audio-shuffle":
      useApp.setState((state) => ({ audio: { ...state.audio, shuffle: command.on } }));
      return null;
    case "sleep-timer":
      store.setSleepTimer(command.minutes);
      return null;
    case "create-playlist":
      store.createPlaylist(command.name, command.itemIds);
      return null;
    case "rename-playlist":
      store.updatePlaylist(command.playlistId, { name: command.name });
      return null;
    case "duplicate-playlist":
      store.duplicatePlaylist(command.playlistId, command.name);
      return null;
    case "delete-playlist":
      store.deletePlaylist(command.playlistId);
      return null;
    case "add-to-playlist":
      store.addToPlaylist(command.playlistId, command.itemIds);
      return null;
    case "remove-from-playlist":
      store.removeFromPlaylist(command.playlistId, command.itemId);
      return null;
    case "reorder-playlist":
      store.reorderPlaylist(command.playlistId, command.itemIds);
      return null;
    case "update-item":
      store.updateItem(command.itemId, command.patch);
      return null;
    case "delete-item":
      store.deleteItem(command.itemId);
      return null;
    case "restore-item":
      store.restoreItem(command.itemId);
      return null;
    case "restore-all": {
      const items = store.library.filter((item) => item.deletedAt);
      for (const item of items) store.restoreItem(item.id);
      return `رجّعت ${items.length} عنصر ✅`;
    }
    case "apply-cover": {
      if (!context.imageBlob) return "مش وصلتني صورة — ابعت الصورة من زر الكليبس 📎";
      await store.setCover(command.target, context.imageBlob);
      chatImageBlob = null;
      chatImageName = undefined;
      return null;
    }
    case "set-theme":
      store.setSetting("theme", command.theme as ThemeId);
      return null;
    case "set-mix":
      store.setSetting("mix", command.mix);
      return null;
    case "set-filter":
      store.setActiveFilter(command.filterId);
      return null;
    case "set-brightness":
      store.setBrightness(command.value / 100);
      return null;
    case "open-view":
      store.setView(command.view);
      return null;
    case "open-item":
      await store.openItem(command.itemId);
      return null;
    case "ocr": {
      const item = command.itemId ? store.library.find((entry) => entry.id === command.itemId) : null;
      if (!item) return "مفيش صورة مفتوحة للاستخراج 🔍";
      if (item.kind === "image") {
        store.openImage(item.id);
        store.setView("images");
      }
      return "من العارض اضغط زر «استخراج النص» (OCR) وهتلاقي النص جاهز للنسخ 📝";
    }
    case "export":
      if (command.itemId) await store.exportItem(command.itemId);
      return null;
    case "pdf-goto": {
      const controller = getDocumentController();
      controller?.goToPage(command.page);
      useApp.setState((state) => ({ doc: { ...state.doc, page: command.page } }));
      return null;
    }
    case "pdf-zoom": {
      getDocumentController()?.zoomBy(command.delta);
      return null;
    }
    case "storage-refresh":
      store.setView("storage");
      await store.refreshStorage();
      return null;
    case "index-library":
      return null;
    case "resolve-choice": {
      const [kind, ...rest] = command.value.split(":");
      if (kind === "play") await store.playItem(rest[0]);
      else if (kind === "delete") store.deleteItem(rest[0]);
      else if (kind === "rename") {
        const item = store.library.find((entry) => entry.id === rest[0]);
        const newName = rest.slice(1).join(":");
        if (item && newName) store.updateItem(item.id, { name: newName });
      } else if (kind === "open") await store.openItem(rest[0]);
      return null;
    }
    default:
      return null;
  }
}

export const developerName = "Joseph MR";

export function useLibraryStats() {
  const library = useApp((state) => state.library);
  const active = library.filter((item) => !item.deletedAt);
  return {
    total: active.length,
    audio: active.filter((item) => item.kind === "audio").length,
    videos: active.filter((item) => item.kind === "video").length,
    images: active.filter((item) => item.kind === "image").length,
    documents: active.filter((item) => item.kind === "pdf" || item.kind === "doc").length,
    links: active.filter((item) => item.kind === "link").length,
    favorites: active.filter((item) => item.favorite).length,
    trash: library.filter((item) => item.deletedAt).length,
    bytes: active.reduce((acc, item) => acc + item.size, 0),
  };
}

export { mixOf, themeOf, filterOf, titleFromFileName, formatBytes, extOf, kindOfExt };
