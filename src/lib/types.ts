export type MediaKind = "audio" | "video" | "image" | "pdf" | "doc" | "link" | "other";

export type SourceKind = "file" | "url";

export interface MediaItem {
  id: string;
  name: string;
  fileName: string;
  kind: MediaKind;
  ext: string;
  size: number;
  duration: number;
  width?: number;
  height?: number;
  artist?: string;
  album?: string;
  genre?: string;
  year?: string;
  addedAt: number;
  source: SourceKind;
  url?: string;
  platform?: string;
  pageUrl?: string;
  rootId?: string;
  path?: string[];
  folderPath?: string;
  coverKey?: string;
  favorite?: boolean;
  filter?: string;
  filterAmount?: number;
  deletedAt?: number;
  lrc?: string;
  externalId?: string;
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  coverKey?: string;
  createdAt: number;
  updatedAt: number;
  kind: "local" | "external";
  sourceUrl?: string;
}

export interface RootHandleRecord {
  id: string;
  name: string;
  kind: "directory" | "file";
  permission: "granted" | "prompt" | "denied";
  addedAt: number;
  autoAccess: boolean;
}

export type ThemeId =
  | "glass"
  | "aurora"
  | "cyberpunk"
  | "neumorph"
  | "studio"
  | "vinyl"
  | "oneui"
  | "terminal"
  | "paper"
  | "cinema"
  | "neumorph-dark"
  | "prism";

export type ViewId =
  | "home"
  | "music"
  | "videos"
  | "documents"
  | "images"
  | "artists"
  | "albums"
  | "folders"
  | "playlists"
  | "links"
  | "assistant"
  | "storage"
  | "settings"
  | "tech"
  | "trash";

export interface Settings {
  theme: ThemeId;
  mix: string;
  accentIntensity: number;
  glassBlur: number;
  animations: boolean;
  audioVolume: number;
  audioRate: number;
  normalizeAudio: boolean;
  eqEnabled: boolean;
  eqGains: number[];
  visualizer: "bars" | "wave" | "radial" | "off";
  vinylSpin: boolean;
  crossfade: boolean;
  videoAutoNext: boolean;
  videoSuggestStrip: boolean;
  videoStartQuality: "auto" | "high" | "low";
  videoDefaultVolume: number;
  gestureSeek: boolean;
  gestureBrightness: boolean;
  gestureVolume: boolean;
  gestureDoubleTap: boolean;
  gestureStepSeconds: number;
  pdfRenderScale: number;
  pdfTextLayer: boolean;
  pdfSpread: boolean;
  ocrLangs: string[];
  ocrAutoOnImage: boolean;
  aiThinking: boolean;
  aiDialect: "egyptian" | "msa" | "mixed";
  aiVoiceReplies: boolean;
  aiProactive: boolean;
  diagnosticsVerbose: boolean;
  telemetrySync: boolean;
  keepScreenOn: boolean;
  arabicNumerals: boolean;
}

export interface DiagnosticEntry {
  code: string;
  title: string;
  category: string;
  severity: "info" | "warning" | "error" | "fatal";
  message: string;
  meta?: Record<string, unknown>;
  at: number;
  count?: number;
}

export interface ScanProgress {
  active: boolean;
  phase: "idle" | "scanning" | "reading" | "tagging" | "thumbs" | "saving" | "done";
  current: string;
  processed: number;
  total: number;
  added: number;
  skipped: number;
  startedAt: number;
}

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone: "info" | "success" | "warning" | "error";
  code?: string;
  timeout?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "agent";
  text: string;
  at: number;
  thinking?: string[];
  choices?: { label: string; value: string }[];
  actionSummary?: string;
  imageName?: string;
  pending?: boolean;
}

export interface RootState {
  library: MediaItem[];
  playlists: Playlist[];
  roots: RootHandleRecord[];
}

export const AUDIO_EXT = ["mp3", "m4a", "aac", "wav", "flac", "ogg", "opus", "wma", "aiff", "amr"];
export const VIDEO_EXT = ["mp4", "mkv", "webm", "mov", "avi", "m4v", "ts", "3gp", "flv", "wmv"];
export const IMAGE_EXT = ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "heic", "svg", "tiff"];
export const DOC_EXT = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "epub", "rtf"];
