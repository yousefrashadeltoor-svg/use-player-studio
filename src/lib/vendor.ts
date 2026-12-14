import { assetUrl } from "./format";

/* Runtime dynamic import (never bundled) so PDF.js / Tesseract stay 100%
   cacheable static assets that the service worker can precache for offline. */
const nativeImport = new Function("u", "return import(u);") as (u: string) => Promise<unknown>;

const moduleCache = new Map<string, Promise<unknown>>();

async function importOnce<T>(url: string): Promise<T> {
  let pending = moduleCache.get(url);
  if (!pending) {
    pending = nativeImport(url);
    moduleCache.set(url, pending);
  }
  return (await pending) as T;
}

export interface PdfTextItem {
  str: string;
  transform: number[];
  width: number;
  height: number;
  fontName?: string;
  hasEOL?: boolean;
}

export interface PdfViewport {
  width: number;
  height: number;
  scale: number;
  transform: number[];
  rotation?: number;
}

export interface PdfPage {
  getViewport(params: { scale: number; rotation?: number }): PdfViewport;
  render(params: {
    canvas: HTMLCanvasElement | null;
    canvasContext?: CanvasRenderingContext2D;
    viewport: PdfViewport;
    transform?: number[];
  }): { promise: Promise<void>; cancel(): void };
  getTextContent(): Promise<{ items: PdfTextItem[] }>;
  cleanup?(): void;
}

export interface PdfDocument {
  numPages: number;
  getPage(index: number): Promise<PdfPage>;
  getMetadata(): Promise<{ info?: Record<string, unknown> }>;
  destroy(): Promise<void>;
}

export interface PdfJsModule {
  getDocument(src: { data: Uint8Array | ArrayBuffer; isEvalSupported?: boolean; useSystemFonts?: boolean }): {
    promise: Promise<PdfDocument>;
    destroy?(): Promise<void>;
  };
  GlobalWorkerOptions: { workerSrc: string };
}

export async function loadPdfJs(): Promise<PdfJsModule> {
  const lib = await importOnce<PdfJsModule>(assetUrl("vendor/pdf/pdf.min.mjs"));
  try {
    lib.GlobalWorkerOptions.workerSrc = assetUrl("vendor/pdf/pdf.worker.min.mjs");
  } catch {
    /* ignore */
  }
  return lib;
}

export interface TesseractLoggerMessage {
  status?: string;
  progress?: number;
  userJobId?: string;
}

export interface TesseractWorker {
  recognize(
    image: Blob | string | HTMLCanvasElement,
    options?: Record<string, unknown>,
  ): Promise<{ data: { text: string; confidence: number } }>;
  terminate(): Promise<void>;
}

export interface TesseractModule {
  createWorker(
    langs: string | string[],
    oem?: number,
    options?: Record<string, unknown>,
  ): Promise<TesseractWorker>;
}

export async function loadTesseract(): Promise<TesseractModule> {
  return importOnce<TesseractModule>(assetUrl("vendor/tesseract/tesseract.esm.min.js"));
}
