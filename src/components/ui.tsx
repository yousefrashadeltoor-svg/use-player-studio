"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  FileText,
  Film,
  Image as ImageIcon,
  Link2,
  Music2,
  Play,
  X,
  Upload,
  FolderPlus,
  Check,
} from "lucide-react";
import { blobGet } from "@/lib/persist";
import { releaseUrl, acquireUrl } from "@/lib/fs";
import { FILTERS, FILTER_CATEGORIES, filterOf } from "@/lib/filters";
import { formatBytes, formatDuration } from "@/lib/format";
import type { MediaItem, Playlist } from "@/lib/types";
import { useApp } from "@/lib/store";

/* ------------------------------------------------------------------ */
/* Blob URLs                                                           */
/* ------------------------------------------------------------------ */

export function useBlobUrl(key?: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    if (!key) {
      setUrl(null);
      return;
    }
    void (async () => {
      const blob = await blobGet(key);
      if (!active || !blob) return;
      const next = acquireUrl(key, blob);
      setUrl(next);
    })();
    return () => {
      active = false;
      releaseUrl(key);
    };
  }, [key]);
  return url;
}

export function useItemArt(item?: MediaItem | null): string | null {
  const key = item ? item.coverKey ?? `thumb:${item.id}` : null;
  return useBlobUrl(key);
}

/* ------------------------------------------------------------------ */
/* Kind helpers                                                        */
/* ------------------------------------------------------------------ */

export function kindIcon(kind: MediaItem["kind"], className = "h-5 w-5") {
  switch (kind) {
    case "audio":
      return <Music2 className={className} />;
    case "video":
      return <Film className={className} />;
    case "image":
      return <ImageIcon className={className} />;
    case "pdf":
    case "doc":
      return <FileText className={className} />;
    case "link":
      return <Link2 className={className} />;
    default:
      return <FileText className={className} />;
  }
}

export const KIND_LABEL: Record<MediaItem["kind"], string> = {
  audio: "صوت",
  video: "فيديو",
  image: "صورة",
  pdf: "مستند PDF",
  doc: "مستند",
  link: "رابط",
  other: "ملف",
};

/* ------------------------------------------------------------------ */
/* Artwork                                                             */
/* ------------------------------------------------------------------ */

export function Cover({
  item,
  className = "",
  size = 48,
  rounded = 14,
  showPlay = false,
  onClick,
}: {
  item: MediaItem;
  className?: string;
  size?: number;
  rounded?: number;
  showPlay?: boolean;
  onClick?: () => void;
}) {
  const url = useItemArt(item);
  const style: CSSProperties = { width: size, height: size, borderRadius: rounded };
  const inner = url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt={item.name} className="h-full w-full object-cover" draggable={false} />
  ) : (
    <div
      className="flex h-full w-full items-center justify-center text-white/90"
      style={{ background: "var(--grad-accent)" }}
    >
      {kindIcon(item.kind, size > 72 ? "h-8 w-8" : "h-5 w-5")}
    </div>
  );
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={`group relative shrink-0 overflow-hidden ${className}`}
      style={{ ...style, border: "1px solid var(--line)" }}
      aria-label={item.name}
    >
      {inner}
      {showPlay ? (
        <span className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition-opacity group-hover:opacity-100">
          <Play className="h-5 w-5 text-white" />
        </span>
      ) : null}
    </button>
  );
}

export function PlaylistArt({ playlist, size = 56, rounded = 18 }: { playlist: Playlist; size?: number; rounded?: number }) {
  const url = useBlobUrl(playlist.coverKey);
  const items = useApp((state) => state.library);
  const firstWithArt = playlist.itemIds.map((id) => items.find((item) => item.id === id)).find((item) => item?.coverKey);
  const fallback = useBlobUrl(firstWithArt?.coverKey ?? null);
  const src = url ?? (firstWithArt ? fallback : null);
  return (
    <div
      className="relative shrink-0 overflow-hidden"
      style={{ width: size, height: size, borderRadius: rounded, border: "1px solid var(--line)", background: "var(--grad-accent)" }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={playlist.name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-white/90">
          <Music2 className="h-6 w-6" />
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Buttons / fields                                                    */
/* ------------------------------------------------------------------ */

export function IconButton({
  children,
  label,
  onClick,
  active,
  className = "",
  disabled,
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  active?: boolean;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <motion.button
      type="button"
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.9 }}
      transition={{ type: "spring", stiffness: 320, damping: 22 }}
      className={`icon-btn ${className}`}
      data-active={active ? "true" : "false"}
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </motion.button>
  );
}

export function RangeSlider({
  value,
  min = 0,
  max = 1,
  step = 0.01,
  onChange,
  onCommit,
  className = "",
  ariaLabel,
}: {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const percent = max === min ? 0 : ((value - min) / (max - min)) * 100;
  return (
    <input
      type="range"
      aria-label={ariaLabel}
      className={`range ${className}`}
      min={min}
      max={max}
      step={step}
      value={Number.isFinite(value) ? value : 0}
      onChange={(event) => onChange(Number(event.target.value))}
      onPointerUp={() => onCommit?.(value)}
      onKeyUp={() => onCommit?.(value)}
      style={{
        background: `linear-gradient(90deg, var(--accent) 0%, var(--accent-2) ${percent}%, var(--track) ${percent}%, var(--track) 100%)`,
      }}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center p-3 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.button
            type="button"
            aria-label="إغلاق"
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
          <motion.div
            initial={{ y: 30, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 20, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 220, damping: 24 }}
            className={`surface relative z-[1] flex max-h-[88dvh] w-full flex-col overflow-hidden ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-5 py-4">
              <h3 className="truncate text-base font-bold">{title}</h3>
              <IconButton label="إغلاق" onClick={onClose}>
                <X className="h-5 w-5" />
              </IconButton>
            </div>
            <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
            {footer ? <div className="border-t border-[var(--line)] px-5 py-3">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/* ------------------------------------------------------------------ */
/* Empty states                                                        */
/* ------------------------------------------------------------------ */

export function EmptyState({
  title,
  message,
  action,
  secondary,
}: {
  title: string;
  message: string;
  action?: ReactNode;
  secondary?: ReactNode;
}) {
  return (
    <div className="surface flex flex-col items-center gap-3 px-6 py-10 text-center">
      <div
        className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-lg"
        style={{ background: "var(--grad-accent)", boxShadow: "0 16px 40px -16px var(--glow)" }}
      >
        <Music2 className="h-6 w-6" />
      </div>
      <h3 className="text-lg font-bold">{title}</h3>
      <p className="max-w-md text-sm leading-relaxed text-[var(--text-dim)]">{message}</p>
      {(action || secondary) && (
        <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
          {action}
          {secondary}
        </div>
      )}
    </div>
  );
}

export function ImportButtons() {
  const addDirectory = useApp((state) => state.addDirectory);
  const addFiles = useApp((state) => state.addFiles);
  return (
    <>
      <button type="button" className="btn btn-primary" onClick={() => void addDirectory()}>
        <FolderPlus className="h-4 w-4" /> إضافة مجلد
      </button>
      <button type="button" className="btn" onClick={() => void addFiles()}>
        <Upload className="h-4 w-4" /> إضافة ملفات
      </button>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Media tile                                                          */
/* ------------------------------------------------------------------ */

export function MediaTile({
  item,
  onOpen,
  onMenu,
  selected,
}: {
  item: MediaItem;
  onOpen: () => void;
  onMenu?: () => void;
  selected?: boolean;
}) {
  const url = useItemArt(item);
  return (
    <motion.div
      layout
      whileHover={{ y: -4 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
      className={`surface tile-hover group relative overflow-hidden p-2 ${selected ? "ring-2 ring-[var(--accent)]" : ""}`}
      style={{ borderRadius: "calc(var(--radius) - 8px)" }}
    >
      <button type="button" onClick={onOpen} className="block w-full text-start" aria-label={item.name}>
        <div className="relative aspect-square w-full overflow-hidden rounded-[calc(var(--radius)-16px)] bg-black/20">
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={url} alt={item.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]" loading="lazy" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-white/90" style={{ background: "var(--grad-accent)" }}>
              {kindIcon(item.kind, "h-10 w-10")}
            </div>
          )}
          <span className="absolute bottom-2 start-2 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur">
            {item.kind === "audio" || item.kind === "video" ? formatDuration(item.duration) : formatBytes(item.size)}
          </span>
          {item.favorite ? (
            <span className="absolute top-2 end-2 grid h-6 w-6 place-items-center rounded-full bg-black/60 text-amber-300 backdrop-blur">
              <Check className="h-3.5 w-3.5" />
            </span>
          ) : null}
        </div>
        <div className="px-1 pb-1 pt-2">
          <p className="truncate text-sm font-semibold">{item.name}</p>
          <p className="truncate text-xs text-[var(--text-dim)]">{item.artist ?? item.folderPath ?? KIND_LABEL[item.kind]}</p>
        </div>
      </button>
      {onMenu ? (
        <button
          type="button"
          onClick={onMenu}
          className="absolute top-3 end-3 rounded-full bg-black/55 px-2 py-1 text-[11px] font-bold text-white opacity-0 transition-opacity group-hover:opacity-100"
          aria-label={`خيارات ${item.name}`}
        >
          ⋯
        </button>
      ) : null}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* Filter strip with live mini previews                                */
/* ------------------------------------------------------------------ */

export function FilterStrip({
  value,
  onChange,
  previewUrl,
  compact = false,
}: {
  value: string;
  onChange: (filterId: string) => void;
  previewUrl?: string | null;
  compact?: boolean;
}) {
  const [category, setCategory] = useState<string>("الكل");
  const categories = useMemo(() => ["الكل", ...FILTER_CATEGORIES], []);
  const visible = useMemo(
    () => (category === "الكل" ? FILTERS : FILTERS.filter((filter) => filter.category === category)),
    [category],
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {categories.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setCategory(item)}
            className={`chip ${category === item ? "border-[var(--accent)] text-[var(--text)]" : ""}`}
            style={category === item ? { background: "var(--accent-soft)" } : undefined}
          >
            {item}
          </button>
        ))}
      </div>
      <div className={`grid gap-2 ${compact ? "grid-cols-4 sm:grid-cols-6" : "grid-cols-3 sm:grid-cols-5 lg:grid-cols-7"}`}>
        {visible.map((filter) => {
          const active = value === filter.id;
          return (
            <motion.button
              key={filter.id}
              type="button"
              whileTap={{ scale: 0.94 }}
              whileHover={{ y: -3 }}
              onClick={() => onChange(filter.id)}
              className={`surface-2 flex flex-col items-center gap-1 p-1.5 text-center ${active ? "ring-2 ring-[var(--accent)]" : ""}`}
              style={{ borderRadius: 14 }}
              title={filter.name}
            >
              <span
                className="relative block w-full overflow-hidden rounded-[10px]"
                style={{ aspectRatio: "1 / 1", border: "1px solid var(--line)" }}
              >
                <span
                  className="absolute inset-0"
                  style={{
                    background: previewUrl ? `url(${previewUrl}) center / cover no-repeat` : "var(--grad-accent)",
                    filter: filter.css === "none" ? undefined : filter.css,
                  }}
                />
                {filter.overlay ? <span className="absolute inset-0" style={{ background: filter.overlay }} /> : null}
              </span>
              <span className="w-full truncate text-[10px] font-semibold leading-tight">{filter.name}</span>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}

export function ActiveFilterBadge({ filterId, onClear }: { filterId?: string; onClear?: () => void }) {
  const filter = filterOf(filterId);
  if (!filterId || filterId === "none") return null;
  return (
    <span className="chip border-[var(--accent)]" style={{ background: "var(--accent-soft)" }}>
      🎞️ {filter.name}
      {onClear ? (
        <button type="button" onClick={onClear} aria-label="إزالة الفلتر" className="ms-1">
          ✕
        </button>
      ) : null}
    </span>
  );
}
