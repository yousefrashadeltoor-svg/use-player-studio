"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  Loader2,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  ScanText,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { resolveItemFile } from "@/lib/fs";
import { loadPdfJs, type PdfDocument, type PdfTextItem } from "@/lib/vendor";
import { recognizeImage } from "@/lib/ocr";
import { reportDiagnostic } from "@/lib/telemetry";
import { IconButton } from "@/components/ui";

function multiply(m1: number[], m2: number[]): number[] {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

interface TextSpan {
  text: string;
  left: number;
  top: number;
  fontSize: number;
  width: number;
}

export default function DocumentViewer() {
  const docState = useApp((state) => state.doc);
  const library = useApp((state) => state.library);
  const settings = useApp((state) => state.settings);
  const pushToast = useApp((state) => state.pushToast);

  const item = useMemo(() => library.find((entry) => entry.id === docState.id) ?? null, [library, docState.id]);
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textLayerRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<PdfDocument | null>(null);
  const renderTaskRef = useRef<{ cancel(): void } | null>(null);

  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [spans, setSpans] = useState<TextSpan[]>([]);
  const [pageText, setPageText] = useState("");
  const [ocrBusy, setOcrBusy] = useState(false);
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrText, setOcrText] = useState("");
  const [size, setSize] = useState({ width: 0, height: 0 });

  const isPdf = item?.kind === "pdf" || item?.ext === "pdf";

  /* load the document */
  useEffect(() => {
    let cancelled = false;
    if (!item || !isPdf) return;
    setLoading(true);
    setPage(1);
    setPageCount(0);
    setZoom(1);
    setSpans([]);
    setPageText("");
    setOcrText("");
    void (async () => {
      try {
        const file = item.source === "url" && item.url ? await (await fetch(item.url)).blob() : await resolveItemFile(item);
        const data = new Uint8Array(await file.arrayBuffer());
        const pdfjs = await loadPdfJs();
        const loaded = await pdfjs.getDocument({ data, isEvalSupported: false, useSystemFonts: true }).promise;
        if (cancelled) {
          void loaded.destroy();
          return;
        }
        pdfRef.current = loaded;
        setPageCount(loaded.numPages);
        setLoading(false);
      } catch (error) {
        setLoading(false);
        reportDiagnostic("PDF_WORKER_FAILED", { message: String(error), meta: { itemId: item.id } });
        pushToast({ title: "تعذر فتح المستند", message: "محرك PDF.js لم يبدأ — الكود ERR-4001", tone: "error", code: "ERR-4001" });
      }
    })();
    return () => {
      cancelled = true;
      renderTaskRef.current?.cancel();
      const current = pdfRef.current;
      pdfRef.current = null;
      if (current) void current.destroy().catch(() => undefined);
    };
  }, [item, isPdf, pushToast]);

  /* render the current page */
  const renderPage = useCallback(
    async (pageNumber: number, zoomLevel: number) => {
      const pdf = pdfRef.current;
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!pdf || !canvas || !container) return;
      try {
        setRendering(true);
        renderTaskRef.current?.cancel();
        const pdfPage = await pdf.getPage(Math.max(1, Math.min(pageNumber, pdf.numPages)));
        const baseViewport = pdfPage.getViewport({ scale: 1 });
        const available = Math.max(240, container.clientWidth - 24);
        const fitScale = available / baseViewport.width;
        const dpr = Math.min(2.5, window.devicePixelRatio || 1);
        const quality = Math.max(1, settings.pdfRenderScale || 2);
        let scale = fitScale * zoomLevel * Math.max(dpr, quality * 0.75);
        let viewport = pdfPage.getViewport({ scale });
        const MAX_DIMENSION = 16000;
        if (viewport.width > MAX_DIMENSION || viewport.height > MAX_DIMENSION) {
          const factor = MAX_DIMENSION / Math.max(viewport.width, viewport.height);
          scale *= factor;
          viewport = pdfPage.getViewport({ scale });
          reportDiagnostic("PDF_CANVAS_TOO_LARGE", { meta: { zoomLevel, factor } });
        }
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const cssScale = viewport.width / (baseViewport.width * zoomLevel * dpr);
        canvas.style.width = `${Math.floor(baseViewport.width * fitScale * zoomLevel)}px`;
        canvas.style.height = `${Math.floor(baseViewport.height * fitScale * zoomLevel)}px`;
        void cssScale;
        setSize({ width: Math.floor(baseViewport.width * fitScale * zoomLevel), height: Math.floor(baseViewport.height * fitScale * zoomLevel) });
        const ctx = canvas.getContext("2d", { alpha: false });
        if (!ctx) throw new Error("Canvas 2D unavailable");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const task = pdfPage.render({ canvas, canvasContext: ctx, viewport });
        renderTaskRef.current = task;
        await task.promise;

        if (settings.pdfTextLayer) {
          const content = await pdfPage.getTextContent();
          const cssViewport = pdfPage.getViewport({ scale: fitScale * zoomLevel });
          const nextSpans: TextSpan[] = [];
          let text = "";
          for (const entry of content.items as PdfTextItem[]) {
            if (!entry.str) continue;
            const tx = multiply(cssViewport.transform, entry.transform);
            const fontSize = Math.hypot(tx[2], tx[3]) || Math.hypot(tx[0], tx[1]) || 10;
            const targetWidth = (entry.width || entry.str.length * fontSize * 0.5) * (cssViewport.scale ?? 1);
            nextSpans.push({
              text: entry.str,
              left: tx[4],
              top: tx[5] - fontSize,
              fontSize,
              width: targetWidth > 0 ? targetWidth : 0,
            });
            text += entry.str + (entry.hasEOL ? "\n" : " ");
          }
          setSpans(nextSpans);
          setPageText(text.replace(/[ \t]+/g, " ").trim());
        } else {
          setSpans([]);
        }
        setRendering(false);
      } catch (error) {
        const message = String(error);
        if (!message.toLowerCase().includes("cancelled") && !message.toLowerCase().includes("rendering cancelled")) {
          reportDiagnostic("PDF_RENDER_FAILED", { message, meta: { page: pageNumber } });
        }
        setRendering(false);
      }
    },
    [settings.pdfRenderScale, settings.pdfTextLayer],
  );

  useEffect(() => {
    if (!item || !isPdf || !pageCount) return;
    void renderPage(page, zoom);
  }, [item, isPdf, pageCount, page, zoom, renderPage]);

  /* keep fit-to-width on resize */
  useEffect(() => {
    if (!item || !isPdf || !pageCount) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onResize = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void renderPage(page, zoom), 180);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      if (timer) clearTimeout(timer);
    };
  }, [item, isPdf, pageCount, page, zoom, renderPage]);

  /* register controller for the AI agent */
  useEffect(() => {
    if (!isPdf || !item) return;
    const controller = {
      goToPage: (target: number) => setPage(Math.max(1, Math.min(target, pageCount || target))),
      zoomBy: (delta: number) => setZoom((value) => Math.max(0.4, Math.min(4, value + delta))),
      currentPage: () => page,
    };
    void import("@/lib/controllers").then((module) => module.registerDocumentController(controller));
    return () => {
      void import("@/lib/controllers").then((module) => module.registerDocumentController(null));
    };
  }, [isPdf, item, pageCount, page]);

  /* scale text spans to the real glyph widths (selection stays accurate) */
  useEffect(() => {
    const layer = textLayerRef.current;
    if (!layer || !spans.length) return;
    const children = Array.from(layer.children) as HTMLSpanElement[];
    children.forEach((node, index) => {
      const span = spans[index];
      if (!span) return;
      const measured = node.offsetWidth || 1;
      const target = node.dataset.target ? Number(node.dataset.target) : 0;
      if (target > 0) node.style.transform = `scaleX(${Math.min(4, Math.max(0.2, target / measured))})`;
    });
  }, [spans]);

  if (!item) {
    return (
      <div className="surface p-6 text-center text-sm text-[var(--text-dim)]">
        اختر مستنداً من قائمة المستندات لعرضه.
      </div>
    );
  }

  if (!isPdf) {
    return (
      <div className="surface flex flex-col items-center gap-3 p-8 text-center">
        <FileText className="h-10 w-10 text-[var(--accent)]" />
        <h3 className="text-lg font-bold">{item.name}</h3>
        <p className="max-w-md text-sm text-[var(--text-dim)]">
          ده ملف {item.ext.toUpperCase()} — مش PDF، فمش هينفع نعرضه كصفحات. تقدر تصدّره أو تحذفه من المكتبة.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => void useApp.getState().exportItem(item.id)}>
          تصدير الملف
        </button>
      </div>
    );
  }

  const copyText = async () => {
    const text = pageText || ocrText;
    if (!text) {
      pushToast({ title: "مفيش نص", message: "الصفحة دي صور/مسح ضوئي — اضغط «استخراج النص (OCR)»", tone: "info" });
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      pushToast({ title: "تم نسخ النص", message: `${text.length} حرف من الصفحة ${page}`, tone: "success" });
    } catch {
      pushToast({ title: "المتصفح منع النسخ", message: "حدد النص وانسخه يدوياً", tone: "warning" });
    }
  };

  const runOcr = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setOcrBusy(true);
    setOcrProgress(0);
    try {
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
      if (!blob) throw new Error("canvas export failed");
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
  };

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="surface flex flex-wrap items-center justify-between gap-2 p-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <FileText className="h-4 w-4 shrink-0 text-[var(--accent)]" />
          <p className="min-w-0 truncate text-sm font-bold">{item.name}</p>
          <span className="chip">{pageCount ? `${page}/${pageCount}` : "…"}</span>
          {loading || rendering ? <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" /> : null}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <IconButton label="الصفحة السابقة" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1}>
            <ChevronRight className="h-5 w-5" />
          </IconButton>
          <input
            className="field w-16 px-2 py-1 text-center text-sm"
            value={page}
            inputMode="numeric"
            aria-label="رقم الصفحة"
            onChange={(event) => {
              const value = Number(event.target.value.replace(/[^\d]/g, ""));
              if (value >= 1 && value <= (pageCount || value)) setPage(value);
            }}
          />
          <IconButton label="الصفحة التالية" onClick={() => setPage((value) => Math.min(pageCount || 1, value + 1))} disabled={page >= pageCount}>
            <ChevronLeft className="h-5 w-5" />
          </IconButton>
          <IconButton label="تصغير" onClick={() => setZoom((value) => Math.max(0.4, value - 0.2))}>
            <Minus className="h-4 w-4" />
          </IconButton>
          <span className="chip tabular-nums">{Math.round(zoom * 100)}%</span>
          <IconButton label="تكبير" onClick={() => setZoom((value) => Math.min(4, value + 0.2))}>
            <Plus className="h-4 w-4" />
          </IconButton>
          <IconButton label="إعادة الضبط" onClick={() => setZoom(1)}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
          <IconButton label="نسخ نص الصفحة" onClick={() => void copyText()}>
            <Copy className="h-4 w-4" />
          </IconButton>
          <IconButton label="استخراج النص بالـ OCR" active={ocrBusy} onClick={() => void runOcr()}>
            {ocrBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanText className="h-4 w-4" />}
          </IconButton>
          <IconButton label="عرض واسع" onClick={() => setZoom((value) => Math.min(4, value + 0.6))}>
            <Maximize2 className="h-4 w-4" />
          </IconButton>
          <IconButton label="إغلاق المستند" onClick={() => useApp.setState((state) => ({ doc: { ...state.doc, id: null } }))}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
      </div>

      {ocrBusy ? (
        <div className="surface-2 p-2.5">
          <p className="mb-1 text-xs font-bold">جاري استخراج النص (عربي + إنجليزي)… {Math.round(ocrProgress * 100)}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-[var(--track)]">
            <div className="h-full rounded-full" style={{ width: `${ocrProgress * 100}%`, background: "var(--grad-accent)" }} />
          </div>
        </div>
      ) : null}

      <div
        ref={containerRef}
        className="surface scroll-thin relative flex max-h-[72dvh] w-full justify-center overflow-auto p-2"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative"
          style={{ width: size.width || undefined, height: size.height || undefined }}
        >
          <canvas ref={canvasRef} className="block rounded-[6px] bg-white shadow-2xl" />
          {settings.pdfTextLayer && spans.length ? (
            <div
              ref={textLayerRef}
              className="absolute inset-0 select-text"
              style={{ color: "transparent", cursor: "text", lineHeight: 1 }}
              aria-label="طبقة نص المستند"
            >
              {spans.map((span, index) => (
                <span
                  key={`${index}-${span.left.toFixed(1)}`}
                  data-target={span.width}
                  style={{
                    position: "absolute",
                    left: span.left,
                    top: span.top,
                    fontSize: span.fontSize,
                    whiteSpace: "pre",
                    transformOrigin: "0 0",
                    fontFamily: "sans-serif",
                    color: "transparent",
                    pointerEvents: "auto",
                    userSelect: "text",
                  }}
                >
                  {span.text}
                </span>
              ))}
            </div>
          ) : null}
        </motion.div>
      </div>

      {ocrText ? (
        <div className="surface p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-sm font-bold">النص المستخرج (OCR) — اضغط على النص لنسخه</p>
            <button
              type="button"
              className="btn px-3 py-1.5 text-xs"
              onClick={() => {
                void navigator.clipboard.writeText(ocrText).then(
                  () => pushToast({ title: "تم نسخ النص المستخرج", tone: "success" }),
                  () => pushToast({ title: "النسخ غير متاح", tone: "warning" }),
                );
              }}
            >
              <Copy className="h-3.5 w-3.5" /> نسخ الكل
            </button>
          </div>
          <p
            className="scroll-thin max-h-48 cursor-pointer overflow-y-auto whitespace-pre-wrap rounded-xl bg-[var(--surface-2)] p-3 text-sm leading-relaxed"
            onClick={() => {
              void navigator.clipboard.writeText(ocrText).then(
                () => pushToast({ title: "تم النسخ", message: "النص المستخرج بقى في الحافظة", tone: "success", timeout: 2000 }),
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
  );
}
