"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Camera,
  Download,
  Film,
  GripVertical,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sun,
  Volume2,
  VolumeX,
  X,
  PictureInPicture2,
  Sparkles,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { filterOf } from "@/lib/filters";
import { resolveItemFile, saveBlobToDisk } from "@/lib/fs";
import { captureVideoFrame, exportVideoWithFilter, supportsCanvasCapture } from "@/lib/videoExport";
import { formatDuration, sanitizeFileName, clamp } from "@/lib/format";
import { registerVideoController } from "@/lib/controllers";
import { reportDiagnostic } from "@/lib/telemetry";
import { FilterStrip, IconButton, Modal, useItemArt } from "@/components/ui";

type GestureMode = "none" | "seek" | "volume" | "brightness" | "strip";

interface Indicator {
  kind: GestureMode;
  value: number;
  label: string;
}

export default function VideoStage() {
  const video = useApp((state) => state.video);
  const library = useApp((state) => state.library);
  const settings = useApp((state) => state.settings);
  const closeVideo = useApp((state) => state.closeVideo);
  const setVideoMini = useApp((state) => state.setVideoMini);
  const openVideo = useApp((state) => state.openVideo);
  const setActiveFilter = useApp((state) => state.setActiveFilter);
  const setBrightnessStore = useApp((state) => state.setBrightness);
  const pushToast = useApp((state) => state.pushToast);
  const exportItem = useApp((state) => state.exportItem);

  const item = useMemo(() => library.find((entry) => entry.id === video.id) ?? null, [library, video.id]);
  const videos = useMemo(
    () => library.filter((entry) => (entry.kind === "video" || (entry.kind === "link" && entry.source === "url")) && !entry.deletedAt),
    [library],
  );
  const coverUrl = useItemArt(item);

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const videoWrapRef = useRef<HTMLDivElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [srcUrl, setSrcUrl] = useState<string | null>(null);
  const [sourceError, setSourceError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [filterId, setFilterId] = useState(video.filter || "none");
  const [brightness, setBrightness] = useState(1);
  const [controls, setControls] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [scrubTime, setScrubTime] = useState<number | null>(null);
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const [boost, setBoost] = useState<{ side: "forward" | "back"; count: number; key: number } | null>(null);
  const [showSuggest, setShowSuggest] = useState(settings.videoSuggestStrip);
  const [miniPos, setMiniPos] = useState({ x: 16, y: 16 });
  const [exporting, setExporting] = useState<number | null>(null);

  const controlsTimeout = useRef<number | null>(null);
  const gesture = useRef({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    startTime: 0,
    startVolume: 1,
    startBrightness: 1,
    mode: "none" as GestureMode,
    lastTap: 0,
    lastTapSide: "" as "forward" | "back" | "",
    tapCount: 0,
    moved: false,
    zone: "center" as "left" | "right" | "center",
  });

  /* ----------------------------- source loading ----------------------------- */

  useEffect(() => {
    let cancelled = false;
    setSourceError(false);
    setSrcUrl(null);
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (!item) return;
    if (video.embedUrl) return;
    void (async () => {
      try {
        if (item.source === "url" && item.url) {
          if (!cancelled) setSrcUrl(item.url);
          return;
        }
        const file = await resolveItemFile(item);
        const url = URL.createObjectURL(file);
        objectUrlRef.current = url;
        if (!cancelled) setSrcUrl(url);
      } catch (error) {
        if (cancelled) return;
        setSourceError(true);
        reportDiagnostic("VIDEO_DECODE_FAILED", { message: String(error), meta: { itemId: item.id } });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [item, video.embedUrl]);

  useEffect(
    () => () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    },
    [],
  );

  useEffect(() => {
    setFilterId(video.filter || "none");
  }, [video.filter]);

  useEffect(() => {
    const node = containerRef.current;
    if (!node) return;
    const onFullscreenChange = () => setFullscreen(document.fullscreenElement === node);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  const hideControlsLater = useCallback(() => {
    if (controlsTimeout.current) window.clearTimeout(controlsTimeout.current);
    controlsTimeout.current = window.setTimeout(() => setControls(false), 3200);
  }, []);

  const showControls = useCallback(() => {
    setControls(true);
    hideControlsLater();
  }, [hideControlsLater]);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) void el.play();
    else el.pause();
  }, []);

  const applySeek = useCallback((target: number) => {
    const el = videoRef.current;
    if (!el) return;
    const limit = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : target;
    el.currentTime = clamp(target, 0, Math.max(0, limit - 0.05));
    setTime(el.currentTime);
  }, []);

  const flashIndicator = useCallback((next: Indicator) => {
    setIndicator(next);
    window.setTimeout(() => setIndicator((current) => (current === next ? null : current)), 900);
  }, []);

  /* ----------------------------- controller ----------------------------- */

  useEffect(() => {
    if (!video.open) {
      registerVideoController(null);
      return;
    }
    registerVideoController({
      play: () => void videoRef.current?.play(),
      pause: () => videoRef.current?.pause(),
      toggle: togglePlay,
      seek: applySeek,
      seekBy: (delta) => applySeek((videoRef.current?.currentTime ?? 0) + delta),
      setVolume: (value) => {
        const el = videoRef.current;
        if (el) el.volume = clamp(value, 0, 1);
      },
      setBrightness: (value) => setBrightness(clamp(value, 0.2, 2)),
      setFilter: (next) => setFilterId(next),
      setMini: (mini) => setVideoMini(mini),
      exit: () => closeVideo(),
      captureFrame: async () => {
        const el = videoRef.current;
        if (!el) return;
        try {
          const blob = await captureVideoFrame(el, filterId, "image/png");
          const saved = await saveBlobToDisk(blob, `${sanitizeFileName(item?.name ?? "frame")}-frame.png`);
          if (saved) pushToast({ title: "تم التقاط الإطار", message: "إطار بدقة كاملة مع الفلتر 📸", tone: "success" });
        } catch (error) {
          pushToast({ title: "فشل التقاط الإطار", message: String(error), tone: "error", code: "ERR-3042" });
        }
      },
      exportSegment: async () => {
        const el = videoRef.current;
        if (!el) return;
        await runExport(el);
      },
      element: () => videoRef.current,
    });
    return () => registerVideoController(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video.open, filterId, item?.name, togglePlay, applySeek, closeVideo, setVideoMini, pushToast]);

  const runExport = useCallback(
    async (el: HTMLVideoElement) => {
      if (!supportsCanvasCapture()) {
        reportDiagnostic("VIDEO_CAPTURE_UNSUPPORTED");
        pushToast({
          title: "التصدير غير مدعوم هنا",
          message: "متصفحك لا يدعم canvas.captureStream + MediaRecorder — استخدم Chrome/Edge حديث.",
          tone: "error",
          code: "ERR-3042",
        });
        return;
      }
      const start = el.currentTime;
      const total = Math.max(1, Math.min(Number.isFinite(el.duration) ? el.duration - start : 30, 120));
      setExporting(0);
      try {
        const result = await exportVideoWithFilter(el, {
          filterId,
          startTime: start,
          duration: total,
          maxHeight: 1080,
          fps: 30,
          onProgress: (progress) => setExporting(progress),
        });
        const extension = result.mime.includes("mp4") ? "mp4" : "webm";
        const saved = await saveBlobToDisk(result.blob, `${sanitizeFileName(item?.name ?? "video")}-filtered.${extension}`);
        if (saved) {
          pushToast({
            title: "تم تصدير الفيديو",
            message: `${result.width}×${result.height} — ${extension.toUpperCase()} — ${(result.blob.size / 1048576).toFixed(1)}MB مع الفلتر 🎬`,
            tone: "success",
          });
        }
      } catch (error) {
        pushToast({ title: "فشل تصدير الفيديو", message: String(error), tone: "error", code: "ERR-3042" });
      } finally {
        setExporting(null);
      }
    },
    [filterId, item?.name, pushToast],
  );

  /* ----------------------------- gestures ----------------------------- */

  const gestureHandlers = {
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => {
      if (video.embedUrl) return;
      const el = videoRef.current;
      if (!el) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const relativeX = (event.clientX - rect.left) / rect.width;
      const zone: "left" | "right" | "center" = relativeX < 0.36 ? "left" : relativeX > 0.64 ? "right" : "center";
      const state = gesture.current;
      state.active = true;
      state.pointerId = event.pointerId;
      state.startX = event.clientX;
      state.startY = event.clientY;
      state.startTime = el.currentTime;
      state.startVolume = el.volume;
      state.startBrightness = brightness;
      state.mode = "none";
      state.moved = false;
      state.zone = zone;
      event.currentTarget.setPointerCapture(event.pointerId);
      showControls();
    },
    onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => {
      const state = gesture.current;
      if (!state.active || event.pointerId !== state.pointerId) return;
      const el = videoRef.current;
      if (!el) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const dx = event.clientX - state.startX;
      const dy = event.clientY - state.startY;
      if (state.mode === "none") {
        if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
        state.moved = true;
        if (Math.abs(dx) > Math.abs(dy)) {
          state.mode = settings.gestureSeek ? "seek" : "none";
        } else if (state.zone === "center") {
          state.mode = "strip";
        } else if (state.zone === "left") {
          state.mode = settings.gestureBrightness ? "brightness" : "none";
        } else {
          state.mode = settings.gestureVolume ? "volume" : "none";
        }
      }
      if (state.mode === "seek") {
        const videoDuration = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0;
        const delta = (dx / rect.width) * Math.min(videoDuration, 240) * 0.8;
        const target = clamp(state.startTime + delta, 0, Math.max(0, videoDuration - 0.1));
        setScrubTime(target);
        if (filteredEl()) el.currentTime = target; // live frame scrubbing preview
        flashIndicator({ kind: "seek", value: target, label: `${delta >= 0 ? "⏩" : "⏪"} ${formatDuration(target)}` });
      } else if (state.mode === "volume") {
        const value = clamp(state.startVolume - dy / rect.height, 0, 1);
        el.volume = value;
        setIndicator({ kind: "volume", value, label: `${Math.round(value * 100)}%` });
        window.setTimeout(() => setIndicator((current) => (current?.kind === "volume" ? null : current)), 800);
      } else if (state.mode === "brightness") {
        const value = clamp(state.startBrightness - dy / rect.height * 1.4, 0.2, 2);
        setBrightness(value);
        setIndicator({ kind: "brightness", value, label: `${Math.round(value * 100)}%` });
        window.setTimeout(() => setIndicator((current) => (current?.kind === "brightness" ? null : current)), 800);
      } else if (state.mode === "strip") {
        if (Math.abs(dy) > 40) {
          setShowSuggest(dy < 0);
          state.mode = "none";
          state.startY = event.clientY;
          flashIndicator({ kind: "strip", value: 0, label: dy < 0 ? "الفيديوهات المقترحة ⬆️" : "إخفاء المقترحات ⬇️" });
        }
      }
    },
    onPointerUp: (event: React.PointerEvent<HTMLDivElement>) => {
      const state = gesture.current;
      const el = videoRef.current;
      if (!state.active || event.pointerId !== state.pointerId) return;
      state.active = false;
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
      if (state.mode === "seek" && el) {
        el.currentTime = clamp(state.startTime + ((event.clientX - state.startX) / (videoWrapRef.current?.clientWidth || 1)) * Math.min(Number.isFinite(el.duration) ? el.duration : 0, 240) * 0.8, 0, Math.max(0, (el.duration || 0) - 0.1));
        setScrubTime(null);
        setTime(el.currentTime);
        hideControlsLater();
        return;
      }
      if (state.moved) {
        hideControlsLater();
        return;
      }
      // tap logic: single tap toggles controls, double tap seeks ±10s with accumulation
      const now = performance.now();
      const rect = event.currentTarget.getBoundingClientRect();
      const relativeX = (event.clientX - rect.left) / rect.width;
      const side: "forward" | "back" | "" = relativeX > 0.55 ? "forward" : relativeX < 0.45 ? "back" : "";
      if (!settings.gestureDoubleTap || !side || !el) {
        setControls((value) => !value);
        return;
      }
      if (now - state.lastTap < 380 && state.lastTapSide === side) {
        state.tapCount += 1;
      } else {
        state.tapCount = 1;
      }
      state.lastTap = now;
      state.lastTapSide = side;
      const step = settings.gestureStepSeconds || 10;
      const offset = step * state.tapCount * (side === "forward" ? 1 : -1);
      applySeek(el.currentTime + offset);
      setBoost({ side, count: state.tapCount, key: now });
      window.setTimeout(() => setBoost((current) => (current && current.key === now ? null : current)), 800);
      showControls();
    },
    onPointerCancel: () => {
      gesture.current.active = false;
      setScrubTime(null);
    },
  };

  function filteredEl(): boolean {
    return !exporting;
  }

  /* ----------------------------- mini dragging ----------------------------- */

  const miniDrag = useRef<{ active: boolean; startX: number; startY: number; originX: number; originY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    originX: 16,
    originY: 16,
  });

  const onMiniPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    miniDrag.current = { active: true, startX: event.clientX, startY: event.clientY, originX: miniPos.x, originY: miniPos.y };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onMiniPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!miniDrag.current.active) return;
    const nextX = miniDrag.current.originX - (event.clientX - miniDrag.current.startX);
    const nextY = miniDrag.current.originY + (event.clientY - miniDrag.current.startY);
    const maxX = Math.max(0, window.innerWidth - 320);
    const maxY = Math.max(0, window.innerHeight - 240);
    setMiniPos({ x: clamp(nextX, 0, maxX), y: clamp(nextY, 0, maxY) });
  };
  const onMiniPointerUp = () => {
    miniDrag.current.active = false;
  };

  if (!video.open || !item) return null;

  const filter = filterOf(filterId);
  const cssFilter = `${filter.css === "none" ? "" : `${filter.css} `}brightness(${brightness})`.trim();
  const videoStyle: React.CSSProperties = { filter: cssFilter || undefined };
  const progress = duration > 0 ? time / duration : 0;
  const suggest = showSuggest && (progress > 0.8 || videos.length > 1);
  const others = videos.filter((entry) => entry.id !== item.id);

  const playerBody = (
    <div
      ref={videoWrapRef}
      className="gesture-layer relative w-full overflow-hidden rounded-[var(--radius-sm)] bg-black"
      style={{ aspectRatio: video.embedUrl ? "16 / 9" : undefined, maxHeight: video.mini ? "none" : "min(78dvh, 100%)" }}
      {...(video.embedUrl ? {} : gestureHandlers)}
    >
      {video.embedUrl ? (
        <div className="aspect-video w-full">
          <iframe
            src={video.embedUrl}
            title={item.name}
            className="h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
      ) : sourceError ? (
        <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/80">
          <Film className="h-8 w-8" />
          <p className="font-bold">تعذر فك تشفير الفيديو</p>
          <p className="max-w-sm text-xs text-white/60">الكودك غير مدعوم في المتصفح أو الملف غير متاح. الكود: ERR-3001</p>
        </div>
      ) : (
        <video
          ref={videoRef}
          src={srcUrl ?? undefined}
          playsInline
          preload="metadata"
          className="h-full w-full bg-black object-contain"
          style={videoStyle}
          onLoadedMetadata={(event) => {
            const el = event.currentTarget;
            setDuration(Number.isFinite(el.duration) ? el.duration : 0);
            el.volume = settings.videoDefaultVolume;
            el.playbackRate = video.rate;
            void el.play().catch(() => undefined);
          }}
          onTimeUpdate={(event) => {
            if (gesture.current.mode !== "seek") setTime(event.currentTarget.currentTime);
          }}
          onPlay={() => {
            setPlaying(true);
            hideControlsLater();
            // pause the music engine when a video plays
            const state = useApp.getState();
            if (state.audio.playing) state.pauseAudio();
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            if (!settings.videoAutoNext) return;
            const index = videos.findIndex((entry) => entry.id === item.id);
            const nextItem = videos[index + 1];
            if (nextItem) openVideo(nextItem.id);
          }}
          onError={() =>
            reportDiagnostic("VIDEO_DECODE_FAILED", { meta: { fileName: item.fileName, ext: item.ext } })
          }
          onClick={() => {
            if (settings.gestureDoubleTap) return;
            togglePlay();
          }}
        />
      )}

      {/* overlay colour of the filter (matches canvas export) */}
      {filter.overlay && !video.embedUrl ? (
        <div className="pointer-events-none absolute inset-0" style={{ background: filter.overlay }} />
      ) : null}

      {/* scrub preview */}
      <AnimatePresence>
        {scrubTime !== null ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-black/70 px-5 py-3 text-center text-white backdrop-blur"
          >
            <p className="text-2xl font-black tabular-nums">{formatDuration(scrubTime)}</p>
            <p className="text-[11px] text-white/70">/{formatDuration(duration)} · معاينة حية</p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* gesture indicators */}
      <AnimatePresence>
        {indicator && indicator.kind !== "seek" ? (
          <motion.div
            key={`${indicator.kind}-${indicator.label}`}
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="pointer-events-none absolute left-1/2 top-6 -translate-x-1/2 rounded-2xl bg-black/65 px-4 py-2 text-sm font-bold text-white backdrop-blur"
          >
            {indicator.kind === "brightness" ? <Sun className="me-1 inline h-4 w-4" /> : indicator.kind === "volume" ? <Volume2 className="me-1 inline h-4 w-4" /> : null}
            {indicator.label}
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* double tap boost ripple */}
      <AnimatePresence>
        {boost ? (
          <motion.div
            key={boost.key}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`pointer-events-none absolute inset-y-0 ${boost.side === "forward" ? "end-0" : "start-0"} flex w-1/2 items-center justify-center`}
          >
            <motion.div
              initial={{ scale: 0.6, opacity: 0.9 }}
              animate={{ scale: 1.15, opacity: 0 }}
              transition={{ duration: 0.75, ease: "easeOut" }}
              className="flex flex-col items-center gap-1 rounded-full bg-white/15 px-6 py-8 text-white backdrop-blur-sm"
            >
              {boost.side === "forward" ? <SkipForward className="h-8 w-8" /> : <SkipBack className="h-8 w-8" />}
              <span className="text-sm font-black">{boost.side === "forward" ? "+" : "-"}{boost.count * (settings.gestureStepSeconds || 10)} ث</span>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* suggested videos strip */}
      <AnimatePresence>
        {suggest && others.length && !video.mini ? (
          <motion.div
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: "spring", stiffness: 180, damping: 22 }}
            className="absolute inset-x-2 bottom-2 z-[6] rounded-2xl bg-black/65 p-2 backdrop-blur-md"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1">
              <p className="text-[11px] font-bold text-white/85">فيديوهات تانية عندك ({others.length})</p>
              <button type="button" className="text-[11px] text-white/60" onClick={() => setShowSuggest(false)}>
                إخفاء
              </button>
            </div>
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {others.slice(0, 12).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => openVideo(entry.id)}
                  className="surface-2 w-36 shrink-0 overflow-hidden p-1.5 text-start text-white"
                  style={{ borderRadius: 14 }}
                >
                  <span className="block aspect-video w-full overflow-hidden rounded-[10px] bg-black/40">
                    <SuggestThumb itemId={entry.id} coverKey={entry.coverKey} />
                  </span>
                  <span className="mt-1 block truncate text-[11px] font-semibold">{entry.name}</span>
                  <span className="block text-[10px] text-white/60">{formatDuration(entry.duration)}</span>
                </button>
              ))}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* controls */}
      <AnimatePresence>
        {controls && !video.embedUrl ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-[7] flex flex-col justify-between bg-gradient-to-t from-black/80 via-transparent to-black/60"
          >
            <div className="flex items-start justify-between gap-2 p-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{item.name}</p>
                <p className="text-[11px] text-white/65">
                  {item.width && item.height ? `${item.width}×${item.height} · ` : ""}
                  {item.ext.toUpperCase()}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {fullscreen ? (
                  <IconButton label="خروج من ملء الشاشة" onClick={() => void document.exitFullscreen().catch(() => undefined)}>
                    <Minimize2 className="h-5 w-5" />
                  </IconButton>
                ) : (
                  <IconButton
                    label="ملء الشاشة"
                    onClick={() => {
                      const node = containerRef.current;
                      if (!node) return;
                      if (node.requestFullscreen) void node.requestFullscreen().catch(() => reportDiagnostic("VIDEO_FULLSCREEN_DENIED"));
                      else reportDiagnostic("VIDEO_FULLSCREEN_DENIED");
                    }}
                  >
                    <Maximize2 className="h-5 w-5" />
                  </IconButton>
                )}
              </div>
            </div>

            <div className="p-3">
              <button
                type="button"
                className="gesture-layer mb-2 flex w-full items-center gap-2"
                onPointerDown={(event) => {
                  event.stopPropagation();
                  const rect = event.currentTarget.getBoundingClientRect();
                  const value = ((event.clientX - rect.left) / rect.width) * duration;
                  applySeek(value);
                  const move = (moveEvent: PointerEvent) => {
                    const next = ((moveEvent.clientX - rect.left) / rect.width) * duration;
                    applySeek(next);
                  };
                  const up = () => {
                    window.removeEventListener("pointermove", move);
                    window.removeEventListener("pointerup", up);
                    hideControlsLater();
                  };
                  window.addEventListener("pointermove", move);
                  window.addEventListener("pointerup", up);
                }}
              >
                <span className="text-[11px] font-semibold tabular-nums text-white">{formatDuration(time)}</span>
                <span className="relative h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/25">
                  <span
                    className="absolute inset-y-0 start-0 rounded-full"
                    style={{ width: `${Math.min(100, progress * 100)}%`, background: "var(--grad-accent)" }}
                  />
                </span>
                <span className="text-[11px] font-semibold tabular-nums text-white/80">{formatDuration(duration)}</span>
              </button>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <IconButton label={playing ? "إيقاف مؤقت" : "تشغيل"} onClick={togglePlay}>
                    {playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                  </IconButton>
                  <IconButton label="إرجاع 10 ثوانٍ" onClick={() => applySeek(time - 10)}>
                    <SkipBack className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="تقديم 10 ثوانٍ" onClick={() => applySeek(time + 10)}>
                    <SkipForward className="h-5 w-5" />
                  </IconButton>
                  <IconButton
                    label="كتم"
                    onClick={() => {
                      const el = videoRef.current;
                      if (!el) return;
                      el.muted = !el.muted;
                    }}
                  >
                    {videoRef.current?.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
                  </IconButton>
                </div>
                <div className="flex items-center gap-1">
                  <IconButton label="فلاتر" active={filterOpen} onClick={() => setFilterOpen(true)}>
                    <SlidersHorizontal className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="التقاط إطار" onClick={() => void (async () => {
                    const el = videoRef.current;
                    if (!el) return;
                    try {
                      const blob = await captureVideoFrame(el, filterId, "image/png");
                      const saved = await saveBlobToDisk(blob, `${sanitizeFileName(item.name)}-frame.png`);
                      if (saved) pushToast({ title: "تم التقاط الإطار", message: "بدقة الفيديو الأصلية 📸", tone: "success" });
                    } catch (error) {
                      pushToast({ title: "فشل التقاط الإطار", message: String(error), tone: "error", code: "ERR-3042" });
                    }
                  })()}>
                    <Camera className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="تصدير المقطع بالفلاتر" active={exporting !== null} onClick={() => void (async () => {
                    const el = videoRef.current;
                    if (el) await runExport(el);
                  })()}>
                    <Download className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="نافذة مصغّرة عائمة" onClick={() => setVideoMini(!video.mini)}>
                    <PictureInPicture2 className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="إغلاق" onClick={closeVideo}>
                    <X className="h-5 w-5" />
                  </IconButton>
                </div>
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* export progress */}
      {exporting !== null ? (
        <div className="absolute inset-x-0 bottom-0 z-[8] bg-black/70 p-3 backdrop-blur">
          <p className="mb-1 text-xs font-bold text-white">جاري تصدير المقطع بالفلاتر… {Math.round(exporting * 100)}%</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full" style={{ width: `${exporting * 100}%`, background: "var(--grad-accent)" }} />
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {video.mini ? (
        <motion.div
          drag
          dragMomentum={false}
          dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
          dragElastic={0.02}
          onDrag={(_, info) => setMiniPos((pos) => ({ x: pos.x + info.delta.x, y: pos.y + info.delta.y }))}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="surface fixed z-[80] w-[min(320px,72vw)] overflow-hidden p-1.5"
          style={{ left: miniPos.x, top: miniPos.y, borderRadius: 20 }}
        >
          <div
            className="mb-1 flex cursor-grab items-center justify-between gap-2 px-2 py-1 text-[11px] text-[var(--text-dim)]"
            onPointerDown={onMiniPointerDown}
            onPointerMove={onMiniPointerMove}
            onPointerUp={onMiniPointerUp}
          >
            <span className="flex items-center gap-1 truncate">
              <GripVertical className="h-3.5 w-3.5" /> {item.name}
            </span>
            <span className="flex items-center gap-1">
              <IconButton label="تكبير" onClick={() => setVideoMini(false)}>
                <Maximize2 className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton label="إغلاق" onClick={closeVideo}>
                <X className="h-3.5 w-3.5" />
              </IconButton>
            </span>
          </div>
          {playerBody}
        </motion.div>
      ) : (
        <motion.div
          ref={containerRef}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[85] flex flex-col bg-black/80 p-2 backdrop-blur-md sm:p-4"
        >
          <div className="surface mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col overflow-hidden p-2 sm:p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1">
              <p className="min-w-0 truncate text-sm font-bold">{item.name}</p>
              <div className="flex items-center gap-1.5">
                <span className="chip">{item.platform ? item.platform : item.ext.toUpperCase()}</span>
                <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => setShowSuggest((value) => !value)}>
                  <Sparkles className="h-3.5 w-3.5" /> {showSuggest ? "إخفاء المقترحات" : "إظهار المقترحات"}
                </button>
                <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => setVideoMini(true)}>
                  <PictureInPicture2 className="h-3.5 w-3.5" /> مصغّر
                </button>
                <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" onClick={closeVideo}>
                  <X className="h-3.5 w-3.5" /> إغلاق
                </button>
              </div>
            </div>
            <div className="flex min-h-0 flex-1 items-center justify-center">{playerBody}</div>
            <p className="mt-2 px-1 text-[11px] leading-relaxed text-[var(--text-dim)]">
              إيماءات: اسحب أفقياً للتقديم/التأخير مع معاينة حية · اسحب رأسياً شمال = إضاءة · يمين = صوت الفيديو · دبل تاب يمين/شمال = ±{settings.gestureStepSeconds}ث بتراكم ذكي · اسحب في المنتصف لفوق/لتحت لإظهار/إخفاء المقترحات.
            </p>
          </div>
        </motion.div>
      )}

      <Modal open={filterOpen} onClose={() => setFilterOpen(false)} title="استوديو الفلاتر — الفيديو" wide>
        <div className="flex flex-col gap-4">
          <p className="text-xs text-[var(--text-dim)]">
            كل فلتر ليه معاينة حية صغيرة. الفلتر بيتطبق على الفيديو فوراً وبيتصدّر بنفس الشكل في ملف WebM/MP4.
          </p>
          <FilterStrip value={filterId} onChange={(next) => setActiveFilter(next)} previewUrl={coverUrl} compact />
          <div className="surface-2 flex flex-col gap-2 p-3">
            <p className="text-xs font-bold">إضاءة الفيديو: {Math.round(brightness * 100)}%</p>
            <input
              type="range"
              className="range"
              min={0.4}
              max={1.8}
              step={0.02}
              value={brightness}
              onChange={(event) => {
                const value = Number(event.target.value);
                setBrightness(value);
                setBrightnessStore(value);
              }}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => {
              setFilterOpen(false);
              void exportItem(item.id);
            }}>
              <Download className="h-4 w-4" /> تصدير نسخة أصلية
            </button>
            <button type="button" className="btn" onClick={() => {
              const el = videoRef.current;
              setFilterOpen(false);
              if (el) void runExport(el);
            }}>
              <Sparkles className="h-4 w-4" /> تصدير بالفلاتر (WebM)
            </button>
          </div>
        </div>
      </Modal>
    </>
  );
}

function SuggestThumb({ itemId, coverKey }: { itemId: string; coverKey?: string }) {
  const url = useItemArt({ id: itemId, coverKey } as never);
  if (!url) return <span className="flex h-full w-full items-center justify-center text-white/50"><Film className="h-4 w-4" /></span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" className="h-full w-full object-cover" />;
}
