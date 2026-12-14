import { openDB, type IDBPDatabase } from "idb";

const DB_NAME = "use-player";
const DB_VERSION = 1;

type StoreName = "kv" | "blobs" | "handles" | "diagnostics";

let dbPromise: Promise<IDBPDatabase> | null = null;

function open(): Promise<IDBPDatabase> {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv");
        if (!db.objectStoreNames.contains("blobs")) db.createObjectStore("blobs");
        if (!db.objectStoreNames.contains("handles")) db.createObjectStore("handles");
        if (!db.objectStoreNames.contains("diagnostics")) db.createObjectStore("diagnostics");
      },
    });
  }
  return dbPromise;
}

export async function idbGet<T>(store: StoreName, key: string): Promise<T | undefined> {
  try {
    return (await (await open()).get(store, key)) as T | undefined;
  } catch {
    return undefined;
  }
}

export async function idbSet(store: StoreName, key: string, value: unknown): Promise<boolean> {
  try {
    await (await open()).put(store, value, key);
    return true;
  } catch {
    return false;
  }
}

export async function idbDel(store: StoreName, key: string): Promise<void> {
  try {
    await (await open()).delete(store, key);
  } catch {
    /* ignore */
  }
}

export async function idbKeys(store: StoreName): Promise<string[]> {
  try {
    const keys = await (await open()).getAllKeys(store);
    return keys.map(String);
  } catch {
    return [];
  }
}

export async function idbClear(store: StoreName): Promise<void> {
  try {
    await (await open()).clear(store);
  } catch {
    /* ignore */
  }
}

export async function idbEntries<T>(store: StoreName): Promise<{ key: string; value: T }[]> {
  try {
    const db = await open();
    const keys = await db.getAllKeys(store);
    const values = await db.getAll(store);
    return keys.map((k, i) => ({ key: String(k), value: values[i] as T }));
  } catch {
    return [];
  }
}

export async function blobGet(key: string): Promise<Blob | undefined> {
  return idbGet<Blob>("blobs", key);
}

export async function blobSet(key: string, blob: Blob): Promise<void> {
  await idbSet("blobs", key, blob);
}

export async function blobDel(key: string): Promise<void> {
  await idbDel("blobs", key);
}

/* ------------------------------- OPFS -------------------------------- */

export function opfsAvailable(): boolean {
  return typeof navigator !== "undefined" && !!navigator.storage && "getDirectory" in navigator.storage;
}

export async function opfsRoot(): Promise<FileSystemDirectoryHandle | null> {
  if (!opfsAvailable()) return null;
  try {
    return await navigator.storage.getDirectory();
  } catch {
    return null;
  }
}

export async function opfsWrite(path: string[], data: Blob | string): Promise<boolean> {
  try {
    let dir = await opfsRoot();
    if (!dir) return false;
    for (const segment of path.slice(0, -1)) {
      dir = await dir.getDirectoryHandle(segment, { create: true });
    }
    const name = path[path.length - 1];
    const fileHandle = await dir.getFileHandle(name, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(data);
    await writable.close();
    return true;
  } catch {
    return false;
  }
}

export async function opfsRead(path: string[]): Promise<File | null> {
  try {
    let dir = await opfsRoot();
    if (!dir) return null;
    for (const segment of path.slice(0, -1)) {
      dir = await dir.getDirectoryHandle(segment);
    }
    const fileHandle = await dir.getFileHandle(path[path.length - 1]);
    return await fileHandle.getFile();
  } catch {
    return null;
  }
}

export async function opfsList(path: string[]): Promise<string[]> {
  try {
    let dir = await opfsRoot();
    if (!dir) return [];
    for (const segment of path) {
      dir = await dir.getDirectoryHandle(segment);
    }
    const names: string[] = [];
    const iterator = (dir as unknown as { keys(): AsyncIterable<string> }).keys();
    for await (const name of iterator) names.push(name);
    return names;
  } catch {
    return [];
  }
}

export async function opfsRemove(path: string[]): Promise<boolean> {
  try {
    let dir = await opfsRoot();
    if (!dir) return false;
    for (const segment of path.slice(0, -1)) {
      dir = await dir.getDirectoryHandle(segment);
    }
    await dir.removeEntry(path[path.length - 1], { recursive: true });
    return true;
  } catch {
    return false;
  }
}

/* --------------------------- Storage budget --------------------------- */

export async function storageEstimate(): Promise<{ usage: number; quota: number; persisted: boolean }> {
  try {
    const est = await navigator.storage.estimate();
    let persisted = false;
    if (navigator.storage && "persisted" in navigator.storage) persisted = await navigator.storage.persisted();
    return { usage: est.usage ?? 0, quota: est.quota ?? 0, persisted };
  } catch {
    return { usage: 0, quota: 0, persisted: false };
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && "persist" in navigator.storage) return await navigator.storage.persist();
  } catch {
    /* ignore */
  }
  return false;
}
