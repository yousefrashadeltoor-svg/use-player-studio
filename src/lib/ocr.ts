import { assetUrl } from "./format";
import { loadTesseract, type TesseractWorker } from "./vendor";
import { reportDiagnostic } from "./telemetry";

export interface OcrResult {
  text: string;
  confidence: number;
  lang: string;
  ms: number;
}

interface CachedWorker {
  key: string;
  worker: TesseractWorker;
}

let cached: CachedWorker | null = null;
let progressListener: ((progress: number, status: string) => void) | null = null;

export function onOcrProgress(listener: ((progress: number, status: string) => void) | null): void {
  progressListener = listener;
}

async function ensureWorker(langs: string[]): Promise<TesseractWorker> {
  const langParam = Array.from(new Set(langs)).filter(Boolean).join("+") || "eng";
  if (cached && cached.key === langParam) return cached.worker;
  if (cached) {
    try {
      await cached.worker.terminate();
    } catch {
      /* ignore */
    }
    cached = null;
  }
  const mod = await loadTesseract();
  const worker = await mod.createWorker(langParam, 1, {
    workerPath: assetUrl("vendor/tesseract/worker.min.js"),
    corePath: assetUrl("vendor/tesseract/tesseract-core-simd-lstm.wasm.js"),
    langPath: assetUrl("vendor/tessdata"),
    workerBlobURL: false,
    gzip: true,
    logger: (message: { status?: string; progress?: number }) => {
      if (progressListener && message && typeof message.progress === "number") {
        progressListener(message.progress, message.status ?? "");
      }
    },
  });
  cached = { key: langParam, worker };
  return worker;
}

/** Run OCR on an image blob (arabic + english by default) inside a worker. */
export async function recognizeImage(
  image: Blob,
  langs: string[] = ["ara", "eng"],
  onProgress?: (progress: number, status: string) => void,
): Promise<OcrResult> {
  const started = performance.now();
  if (onProgress) onOcrProgress(onProgress);
  try {
    let worker: TesseractWorker;
    try {
      worker = await ensureWorker(langs);
    } catch (firstError) {
      reportDiagnostic("OCR_ENGINE_FAILED", {
        message: `Tesseract init failed: ${(firstError as Error)?.message ?? firstError}`,
        meta: { langs, phase: "init" },
      });
      throw firstError;
    }
    const result = await worker.recognize(image);
    const text = (result.data.text ?? "").replace(/\n{3,}/g, "\n\n").trim();
    if (!text) {
      reportDiagnostic("OCR_IMAGE_UNREADABLE", { meta: { confidence: result.data.confidence } });
    }
    return {
      text,
      confidence: Math.round(result.data.confidence ?? 0),
      lang: langs.join("+"),
      ms: Math.round(performance.now() - started),
    };
  } catch (error) {
    if ((error as Error)?.message?.includes("lang")) {
      reportDiagnostic("OCR_LANGUAGE_MISSING", { message: String(error), meta: { langs } });
    }
    throw error;
  } finally {
    if (onProgress) onOcrProgress(null);
  }
}

export async function disposeOcr(): Promise<void> {
  if (cached) {
    try {
      await cached.worker.terminate();
    } catch {
      /* ignore */
    }
    cached = null;
  }
}
