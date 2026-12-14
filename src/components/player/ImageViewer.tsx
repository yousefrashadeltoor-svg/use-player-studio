"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Copy, Download, Image as ImageIcon, Loader2, Minus, Plus, ScanText, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { resolveItemFile } from "@/lib/fs";
import { filterOf } from "@/lib/filters";
import { recognizeImage } from "@/lib/ocr";
import { formatBytes, formatDuration } from "@/lib/format";
import { FilterStrip, IconButton } from "@/components/ui";

export default function ImageViewer() {
  const image = useApp((state) => state.image);
  const library = useApp((state) => state.library);
  const settings = useApp((state) => state.settings);
  const setActiveFilter = useApp((state) => state.setActiveFilter);
  const exportItem = useApp((state) => state.exportItem);
  const pushToast = useApp((state) => state.pushToast);

  const item = useMemo(() => library.find((entry) => entry.id === image.id) ?? null, [library, image.id]);
  const [url, setUrl] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setOcrText("");
    setOcrBusy(false);
    setZoom(1);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setUrl(null);
    if (!item) return;
    void (async () => {
      try {
        if (item.source === "url" && item.url) {
          if (!cancelled) setUrl(item.url);
          return;
        }
        const file = await resolveItemFile(item);
        const objectUrl = URL.createObjectURL(file);
        objectUrlRef.current = objectUrl;
        if (!cancelled) setUrl(objectUrl);
      } catch (error) {
        pushToast({ title: "تعذر فتح الصورة", message: String(error), tone: "error", code: "ERR-1004" });
      }
    })();
    if (item?.filter && item.filter !== image.filter) setActiveFilter(item.filter);
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    },
    [],
  );

  const runOcr = useCallback(async () => {
    if (!item) return;
    setOcrBusy(true);
    setOcrProgress(0);
    try {
      const blob = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
      const result = await recognizeImage(blob, settings.ocrLangs, (progress) => setOcrProgress(progress));
      setOcrText(result.text);
      pushToast({
        title: "تم استخراج النص",
        message: `${result.text.length} حرف · دقة ${result.confidence}% · ${result.ms}ms`,
        tone: "success",
      });
    } catch (error) {
      pushToast({ title: "فشل الاستخراج", message: String(error), tone: "error", code: "ERR-5001" });
    } finally {
      setOcrBusy(false);
    }
  }, [item, settings.ocrLangs, pushToast]);

  if (!item) {
    return <div className="surface p-6 text-center text-sm text-[var(--text-dim)]">اختَر صورة من المعرض لعرضها.</div>;
  }

  const filter = filterOf(image.filter);

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="surface flex flex-wrap items-center justify-between gap-2 p-2.5">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{item.name}</p>
          <p className="text-[11px] text-[var(--text-dim)]">
            {item.width && item.height ? `${item.width}×${item.height} · ` : ""}
            {formatBytes(item.size)}
            {item.duration ? ` · ${formatDuration(item.duration)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <IconButton label="تصغير" onClick={() => setZoom((value) => Math.max(0.4, value - 0.2))}>
            <Minus className="h-4 w-4" />
          </IconButton>
          <span className="chip tabular-nums">{Math.round(zoom * 100)}%</span>
          <IconButton label="تكبير" onClick={() => setZoom((value) => Math.min(4, value + 0.2))}>
            <Plus className="h-4 w-4" />
          </IconButton>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void exportItem(item.id, { format: "jpg" })}>
            <Download className="h-3.5 w-3.5" /> JPG
          </button>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void exportItem(item.id, { format: "png" })}>
            <Download className="h-3.5 w-3.5" /> PNG
          </button>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void exportItem(item.id, { format: "webp" })}>
            <Download className="h-3.5 w-3.5" /> WebP
          </button>
          <IconButton label="استخراج النص (OCR)" active={ocrBusy} onClick={() => void runOcr()}>
            {ocrBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}
          </IconButton>
          <IconButton
            label="إغلاق"
            onClick={() => useApp.setState((state) => ({ image: { ...state.image, id: null } }))}
          >
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="surface scroll-thin flex max-h-[70dvh] min-h-[240px] items-center justify-center overflow-auto p-3">
          {url ? (
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              className="relative inline-block"
              style={{ transform: `scale(${zoom})`, transformOrigin: "center" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={item.name}
                className="max-h-[62dvh] max-w-full rounded-[calc(var(--radius)-14px)] object-contain shadow-2xl"
                style={{ filter: filter.css === "none" ? undefined : filter.css }}
                draggable={false}
              />
              {filter.overlay ? (
                <div
                  className="pointer-events-none absolute inset-0 rounded-[calc(var(--radius)-14px)]"
                  style={{ background: filter.overlay }}
                />
              ) : null}
            </motion.div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-[var(--text-dim)]">
              <ImageIcon className="h-8 w-8" />
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3">
          <div className="surface p-3">
            <p className="mb-2 text-sm font-bold">استوديو الفلاتر</p>
            <FilterStrip value={image.filter} onChange={(next) => setActiveFilter(next)} previewUrl={url} compact />
          </div>

          {ocrBusy ? (
            <div className="surface-2 p-3">
              <p className="mb-1 text-xs font-bold">جاري استخراج النص… {Math.round(ocrProgress * 100)}%</p>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
                <div className="h-full rounded-full" style={{ width: `${ocrProgress * 100}%`, background: "var(--grad-accent)" }} />
              </div>
            </div>
          ) : null}

          {ocrText ? (
            <div className="surface p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="text-sm font-bold">النص المستخرج</p>
                <button
                  type="button"
                  className="btn px-3 py-1.5 text-xs"
                  onClick={() => {
                    void navigator.clipboard.writeText(ocrText).then(
                      () => pushToast({ title: "تم النسخ", tone: "success", timeout: 2000 }),
                      () => pushToast({ title: "النسخ غير متاح", tone: "warning", timeout: 2000 }),
                    );
                  }}
                >
                  <Copy className="h-3.5 w-3.5" /> نسخ
                </button>
              </div>
              <p
                className="scroll-thin max-h-56 cursor-pointer overflow-y-auto whitespace-pre-wrap rounded-xl bg-[var(--surface-2)] p-3 text-sm leading-relaxed"
                onClick={() => {
                  void navigator.clipboard.writeText(ocrText).then(
                    () => pushToast({ title: "تم النسخ", message: "اضغط مرة على النص = نسخ فوري", tone: "success", timeout: 1800 }),
                    () => undefined,
                  );
                }}
                title="اضغط للنسخ"
              >
                {ocrText}
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
