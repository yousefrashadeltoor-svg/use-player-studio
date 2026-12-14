import { reportDiagnostic } from "./telemetry";
import { filterCss, filterOf, type FilterDef } from "./filters";

/** Extract the first colour of an overlay gradient so canvas exports match the preview. */
export function overlayColorOf(overlay?: string): string | null {
  if (!overlay) return null;
  const match = overlay.match(/rgba?\([^)]*\)/);
  return match ? match[0] : null;
}

export function supportsCanvasCapture(): boolean {
  if (typeof document === "undefined") return false;
  const canvas = document.createElement("canvas");
  const anyCanvas = canvas as unknown as { captureStream?: unknown };
  return typeof anyCanvas.captureStream === "function" && typeof MediaRecorder !== "undefined";
}

export function pickRecorderMime(preferred: string[] = ["video/mp4", "video/webm"]): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    ...preferred.flatMap((base) =>
      base === "video/mp4"
        ? ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4;codecs=avc1", "video/mp4"]
        : ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"],
    ),
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return "";
}

export interface DrawSource {
  width: number;
  height: number;
}

/** Draw a frame to a canvas applying the CSS filter chain + overlay colour. */
export function drawFilteredFrame(
  ctx: CanvasRenderingContext2D,
  source: CanvasImageSource,
  sourceSize: DrawSource,
  canvas: HTMLCanvasElement,
  filter: FilterDef,
  scale = 1,
): void {
  const ratio = Math.min(sourceSize.width / canvas.width, sourceSize.height / canvas.height) || 1;
  const drawWidth = canvas.width * ratio;
  const drawHeight = canvas.height * ratio;
  ctx.save();
  ctx.filter = filter.css === "none" ? "none" : filter.css;
  ctx.drawImage(source, 0, 0, sourceSize.width, sourceSize.height, 0, 0, drawWidth, drawHeight);
  ctx.restore();
  const overlay = overlayColorOf(filter.overlay);
  if (overlay) {
    ctx.save();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  }
  if (scale !== 1) {
    ctx.fillStyle = "rgba(0,0,0,0.001)";
    ctx.fillRect(0, 0, 1, 1);
  }
}

export interface ImageExportOptions {
  filterId: string;
  format: "image/png" | "image/jpeg" | "image/webp";
  quality?: number;
  maxDimension?: number;
}

/** Render an image with the chosen filter and return a standards-compliant file. */
export async function exportImage(
  source: Blob,
  options: ImageExportOptions,
): Promise<{ blob: Blob; width: number; height: number }> {
  const filter = filterOf(options.filterId);
  const bitmapSource = await createImageBitmap(source);
  let width = bitmapSource.width;
  let height = bitmapSource.height;
  const max = options.maxDimension ?? 4096;
  const downscale = Math.min(1, max / Math.max(width, height));
  width = Math.max(1, Math.round(width * downscale));
  height = Math.max(1, Math.round(height * downscale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmapSource.close();
    throw new Error("Canvas 2D unavailable");
  }
  drawFilteredFrame(ctx, bitmapSource, { width: bitmapSource.width, height: bitmapSource.height }, canvas, filter);
  bitmapSource.close();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), options.format, options.quality ?? 0.92),
  );
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) {
    reportDiagnostic("VIDEO_EXPORT_EMPTY", { message: "canvas.toBlob returned null", meta: { format: options.format } });
    throw new Error("EXPORT_EMPTY");
  }
  return { blob, width, height };
}

/** Grab a single filtered frame from a video element. */
export async function captureVideoFrame(
  video: HTMLVideoElement,
  filterId: string,
  format: "image/png" | "image/jpeg" = "image/png",
): Promise<Blob> {
  const filter = filterOf(filterId);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, video.videoWidth || 1280);
  canvas.height = Math.max(1, video.videoHeight || 720);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");
  drawFilteredFrame(ctx, video, { width: video.videoWidth || 1280, height: video.videoHeight || 720 }, canvas, filter);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob((b) => resolve(b), format, 0.94));
  canvas.width = 0;
  canvas.height = 0;
  if (!blob) throw new Error("EXPORT_EMPTY");
  return blob;
}

export interface VideoExportOptions {
  filterId: string;
  startTime: number;
  duration: number;
  maxHeight?: number;
  fps?: number;
  onProgress?: (progress: number) => void;
  isCancelled?: () => boolean;
}

export interface VideoExportResult {
  blob: Blob;
  mime: string;
  duration: number;
  width: number;
  height: number;
}

/**
 * Real filtered video export: the video element is replayed into a canvas with
 * the filter chain applied while MediaRecorder captures the canvas stream plus
 * the original audio track. Produces a playable WebM/MP4 wherever supported.
 */
export async function exportVideoWithFilter(
  video: HTMLVideoElement,
  options: VideoExportOptions,
): Promise<VideoExportResult> {
  if (!supportsCanvasCapture()) {
    reportDiagnostic("VIDEO_CAPTURE_UNSUPPORTED", { message: "captureStream/MediaRecorder missing" });
    throw new Error("CAPTURE_UNSUPPORTED");
  }
  const mime = pickRecorderMime();
  if (!mime) {
    reportDiagnostic("VIDEO_CAPTURE_UNSUPPORTED", { message: "No supported MediaRecorder mime type" });
    throw new Error("CAPTURE_UNSUPPORTED");
  }
  const filter = filterOf(options.filterId);
  const sourceWidth = video.videoWidth || 1280;
  const sourceHeight = video.videoHeight || 720;
  const maxHeight = options.maxHeight ?? 1080;
  const scale = Math.min(1, maxHeight / sourceHeight);
  const width = Math.max(2, Math.round(sourceWidth * scale / 2) * 2);
  const height = Math.max(2, Math.round(sourceHeight * scale / 2) * 2);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D unavailable");

  const stream = (canvas as unknown as { captureStream(fps?: number): MediaStream }).captureStream(options.fps ?? 30);
  try {
    const mediaStream = (
      video as unknown as { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }
    ).captureStream?.() ??
      (video as unknown as { mozCaptureStream?: () => MediaStream }).mozCaptureStream?.();
    if (mediaStream) {
      for (const track of mediaStream.getAudioTracks()) {
        if (track.readyState === "live") stream.addTrack(track);
      }
    }
  } catch {
    /* video-only export still valid */
  }

  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data && event.data.size > 0) chunks.push(event.data);
  };

  const wasPaused = video.paused;
  const originalTime = video.currentTime;
  const originalMuted = video.muted;
  const originalRate = video.playbackRate;
  video.pause();
  video.muted = false;
  video.playbackRate = 1;
  await new Promise<void>((resolve) => {
    if (Math.abs(video.currentTime - options.startTime) < 0.05) return resolve();
    const onSeek = () => resolve();
    video.addEventListener("seeked", onSeek, { once: true });
    video.currentTime = options.startTime;
    window.setTimeout(resolve, 2500);
  });

  let finished = false;
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mime.split(";")[0] });
      resolve(blob);
    };
  });

  recorder.start(250);
  try {
    await video.play();
  } catch {
    /* if autoplay is blocked the drawing loop still captures available frames */
  }

  await new Promise<void>((resolve) => {
    let raf = 0;
    const tick = () => {
      if (finished) return resolve();
      if (options.isCancelled?.()) {
        finished = true;
        resolve();
        return;
      }
      try {
        drawFilteredFrame(ctx, video, { width: sourceWidth, height: sourceHeight }, canvas, filter);
      } catch {
        /* frame skipped */
      }
      const elapsed = video.currentTime - options.startTime;
      if (options.onProgress) options.onProgress(Math.max(0, Math.min(1, elapsed / Math.max(0.1, options.duration))));
      if (elapsed >= options.duration - 0.02 || video.ended) {
        finished = true;
        resolve();
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.setTimeout(() => {
      if (!finished) {
        finished = true;
        resolve();
      }
    }, Math.max(4000, options.duration * 1000 + 6000));
    void raf;
  });

  try {
    video.pause();
  } catch {
    /* ignore */
  }
  recorder.stop();
  const blob = await done;
  stream.getTracks().forEach((track) => track.stop());
  canvas.width = 0;
  canvas.height = 0;

  video.muted = originalMuted;
  video.playbackRate = originalRate;
  try {
    video.currentTime = originalTime;
    if (!wasPaused) await video.play();
  } catch {
    /* ignore */
  }

  if (!blob || blob.size < 1024) {
    reportDiagnostic("VIDEO_EXPORT_EMPTY", { meta: { mime, size: blob?.size ?? 0 } });
    throw new Error("EXPORT_EMPTY");
  }
  return { blob, mime: mime.split(";")[0], duration: options.duration, width, height };
}

export function filterCssFor(id?: string): string {
  return filterCss(id);
}
