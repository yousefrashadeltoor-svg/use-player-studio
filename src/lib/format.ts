import { IMAGE_EXT, VIDEO_EXT, AUDIO_EXT, DOC_EXT, type MediaKind } from "./types";

export function uid(prefix = "id"): string {
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rnd}`;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function formatBytes(bytes: number, digits = 2): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : digits)} ${units[i]}`;
}

export function formatDuration(seconds: number, withHours = false): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0 || withHours) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatClock(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleDateString("ar-EG", { year: "numeric", month: "short", day: "numeric" });
}

export function extOf(name: string): string {
  const clean = name.split("?")[0].split("#")[0];
  const idx = clean.lastIndexOf(".");
  if (idx < 0) return "";
  return clean.slice(idx + 1).toLowerCase();
}

export function kindOfExt(ext: string): MediaKind {
  const e = ext.toLowerCase();
  if (AUDIO_EXT.includes(e)) return "audio";
  if (VIDEO_EXT.includes(e)) return "video";
  if (IMAGE_EXT.includes(e)) return "image";
  if (e === "pdf") return "pdf";
  if (DOC_EXT.includes(e)) return "doc";
  return "other";
}

export function titleFromFileName(name: string): string {
  return name
    .replace(/\.[a-z0-9]{1,6}$/i, "")
    .replace(/[_]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

export function guessArtistAlbum(name: string): { artist?: string; album?: string; title: string } {
  const base = titleFromFileName(name);
  const parts = base.split(/\s*[-–—]\s*/).filter(Boolean);
  if (parts.length >= 2) {
    return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
  }
  return { title: base };
}

export function baseHref(): string {
  const bp = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  if (typeof window === "undefined") return bp;
  return bp;
}

/** Resolve a file living in `public/` respecting the deployment basePath. */
export function assetUrl(path: string): string {
  const bp = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const clean = path.replace(/^\/+/, "");
  return `${bp}/${clean}`;
}

export function pluralizeAr(count: number, one: string, few: string, many: string): string {
  if (count === 1) return one;
  if (count >= 2 && count <= 10) return few;
  return many;
}

export function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "_").replace(/\s{2,}/g, " ").trim().slice(0, 120) || "file";
}
