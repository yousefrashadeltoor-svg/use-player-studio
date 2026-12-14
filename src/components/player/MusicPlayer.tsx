"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Star,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  Timer,
  ListMusic,
  AudioLines,
  Trash2,
  Download,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { audioEngine } from "@/lib/audioEngine";
import { mixOf } from "@/lib/themes";
import { formatDuration } from "@/lib/format";
import { Cover, EmptyState, IconButton, ImportButtons, RangeSlider, useItemArt } from "@/components/ui";

const EQ_BANDS = [32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];

export default function MusicPlayer() {
  const library = useApp((state) => state.library);
  const audio = useApp((state) => state.audio);
  const settings = useApp((state) => state.settings);
  const playItem = useApp((state) => state.playItem);
  const playCollection = useApp((state) => state.playCollection);
  const togglePlay = useApp((state) => state.togglePlay);
  const next = useApp((state) => state.next);
  const prev = useApp((state) => state.prev);
  const seek = useApp((state) => state.seek);
  const setVolume = useApp((state) => state.setVolume);
  const setMuted = useApp((state) => state.setMuted);
  const cycleRepeat = useApp((state) => state.cycleRepeat);
  const toggleShuffle = useApp((state) => state.toggleShuffle);
  const toggleFavorite = useApp((state) => state.toggleFavorite);
  const setSleepTimer = useApp((state) => state.setSleepTimer);
  const setSetting = useApp((state) => state.setSetting);
  const exportItem = useApp((state) => state.exportItem);
  const deleteItem = useApp((state) => state.deleteItem);

  const tracks = useMemo(
    () => library.filter((item) => item.kind === "audio" && !item.deletedAt),
    [library],
  );
  const queueItems = useMemo(
    () => audio.queue.map((id) => library.find((item) => item.id === id)).filter((item): item is NonNullable<typeof item> => Boolean(item)),
    [audio.queue, library],
  );
  const current = useMemo(
    () => library.find((item) => item.id === audio.currentId) ?? null,
    [audio.currentId, library],
  );
  const coverUrl = useItemArt(current);
  const mix = mixOf(settings.mix);

  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [specular, setSpecular] = useState({ x: 0.3, y: 0.2 });
  const [showEq, setShowEq] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const [scrubbing, setScrubbing] = useState(false);
  const [scrubValue, setScrubValue] = useState(0);

  /* pointer-following specular highlight (reference template behaviour) */
  useEffect(() => {
    const node = cardRef.current;
    if (!node) return;
    let raf = 0;
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const rect = node.getBoundingClientRect();
        setSpecular({
          x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
          y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
        });
      });
    };
    node.addEventListener("pointermove", onMove);
    return () => {
      node.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  /* visualizer */
  useEffect(() => {
    if (settings.visualizer === "off") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let phase = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };
    resize();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(resize) : null;
    observer?.observe(canvas);

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const engine = audioEngine();
      const data = engine.frequencyData();
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);
      const gradient = ctx.createLinearGradient(0, height, width, 0);
      gradient.addColorStop(0, mix.a);
      gradient.addColorStop(0.5, mix.b);
      gradient.addColorStop(1, mix.c);
      ctx.fillStyle = gradient;
      ctx.shadowColor = mix.glow;
      ctx.shadowBlur = 18;

      if (engine.sourceKind === "remote" || !data) {
        // synthetic but reactive bars for external streams (no analyser access)
        phase += audio.playing ? 0.07 : 0.015;
        const bars = 48;
        const barWidth = width / bars;
        for (let index = 0; index < bars; index += 1) {
          const energy = audio.playing
            ? 0.25 + 0.65 * Math.abs(Math.sin(phase + index * 0.35) * Math.cos(phase * 0.7 + index * 0.12))
            : 0.08 + 0.05 * Math.abs(Math.sin(phase + index * 0.5));
          const barHeight = energy * height * 0.85;
          ctx.globalAlpha = 0.75;
          roundRect(ctx, index * barWidth + 1, height - barHeight, Math.max(1.5, barWidth - 2), barHeight, 3);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
        return;
      }

      const bins = 64;
      const step = Math.floor(data.length / bins / 1.6);
      const barWidth = width / bins;
      for (let index = 0; index < bins; index += 1) {
        let sum = 0;
        for (let k = 0; k < step; k += 1) sum += data[index * step + k] ?? 0;
        const value = sum / step / 255;
        const barHeight = Math.max(2, value * height * 0.95);
        roundRect(ctx, index * barWidth + 1, height - barHeight, Math.max(1.5, barWidth - 2), barHeight, 3);
        ctx.fill();
      }
    };
    draw();
    return () => {
      cancelAnimationFrame(raf);
      observer?.disconnect();
    };
  }, [audio.playing, mix.a, mix.b, mix.c, mix.glow, settings.visualizer]);

  if (!tracks.length) {
    return (
      <EmptyState
        title="مكتبة الصوت فاضية"
        message="أضف مجلد أغاني أو ملفات صوتية من جهازك — USE PLAYER بيقرأ الملفات في مكانها بدون نسخها، وبيفهرس الوسوم والأغلفة الحقيقية تلقائياً."
        action={<ImportButtons />}
      />
    );
  }

  const duration = audio.duration || current?.duration || 0;
  const position = scrubbing ? scrubValue : audio.time;
  const remaining = Math.max(0, duration - position);
  const repeatActive = audio.repeat !== "off";

  return (
    <div className="flex w-full flex-col gap-4">
      {/* SVG filter for the glass distortion (from the reference template) */}
      <svg style={{ position: "absolute", width: 0, height: 0 }} aria-hidden="true">
        <filter id="glass-distortion">
          <feTurbulence type="turbulence" baseFrequency="0.008" numOctaves="2" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="77" />
        </filter>
      </svg>

      <motion.div
        ref={cardRef}
        className="glass-card w-full"
        initial={{ opacity: 0, y: 24, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
      >
        <div className="glass-filter" />
        <div className="glass-distortion-overlay" />
        <div className="glass-overlay" />
        <div
          className="glass-specular"
          style={{
            background: `radial-gradient(circle at ${specular.x * 100}% ${specular.y * 100}%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.06) 32%, rgba(255,255,255,0) 62%)`,
          }}
        />

        <div className="glass-content flex flex-col gap-5 p-4 sm:p-6 lg:p-8">
          {/* header */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className="grid h-10 w-10 place-items-center rounded-full text-white shadow-lg"
                style={{ background: "var(--grad-accent)", boxShadow: "0 14px 34px -14px var(--glow)" }}
              >
                <Music2 className="h-5 w-5" />
              </span>
              <div className="leading-tight">
                <p className="text-lg font-extrabold tracking-tight sm:text-xl">USE PLAYER</p>
                <p className="text-[11px] text-[var(--text-dim)]">Music Studio · Joseph MR</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <IconButton
                label="المعادل الصوتي"
                active={showEq}
                onClick={() => {
                  setShowEq((value) => !value);
                  setSetting("eqEnabled", !showEq);
                }}
              >
                <SlidersHorizontal className="h-5 w-5" />
              </IconButton>
              <IconButton
                label="نمط البصريات"
                onClick={() =>
                  setSetting(
                    "visualizer",
                    settings.visualizer === "bars" ? "wave" : settings.visualizer === "wave" ? "radial" : settings.visualizer === "radial" ? "off" : "bars",
                  )
                }
              >
                <AudioLines className="h-5 w-5" />
              </IconButton>
              <div className="relative">
                <IconButton label="مؤقت النوم" active={Boolean(audio.sleepAt)} onClick={() => setSleepOpen((value) => !value)}>
                  <Timer className="h-5 w-5" />
                </IconButton>
                {sleepOpen ? (
                  <div className="surface absolute end-0 top-12 z-20 w-48 p-2 text-sm" style={{ borderRadius: 16 }}>
                    <p className="px-2 pb-2 text-xs text-[var(--text-dim)]">
                      {audio.sleepAt ? `هيتقفل بعد ${Math.max(0, Math.ceil((audio.sleepAt - Date.now()) / 60000))} دقيقة` : "ايقاف تلقائي بعد…"}
                    </p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[5, 10, 15, 30, 45, 60].map((minutes) => (
                        <button
                          key={minutes}
                          type="button"
                          className="btn justify-center px-2 py-1 text-xs"
                          onClick={() => {
                            setSleepTimer(minutes);
                            setSleepOpen(false);
                          }}
                        >
                          {minutes} د
                        </button>
                      ))}
                      <button
                        type="button"
                        className="btn btn-ghost col-span-2 justify-center text-xs"
                        onClick={() => {
                          setSleepTimer(0);
                          setSleepOpen(false);
                        }}
                      >
                        إلغاء المؤقت
                      </button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)] lg:gap-8">
            {/* left: vinyl + controls */}
            <div className="flex min-w-0 flex-col gap-4">
              <motion.div
                className="relative mx-auto aspect-square w-full max-w-[300px]"
                initial={{ opacity: 0, scale: 0.86, rotateY: -14 }}
                animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 14, delay: 0.1 }}
              >
                <div
                  className="absolute inset-0 rounded-full"
                  style={{
                    background: `conic-gradient(from 0deg, rgba(0,0,0,0.92), rgba(38,38,46,0.95) 25%, rgba(0,0,0,0.92) 50%, rgba(44,44,54,0.95) 75%, rgba(0,0,0,0.92))`,
                    boxShadow: "0 30px 60px -20px rgba(0,0,0,0.8), inset 0 0 60px rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.14)",
                    animation: audio.playing && settings.vinylSpin ? "spinSlow 9s linear infinite" : undefined,
                    animationPlayState: audio.playing ? "running" : "paused",
                  }}
                >
                  <div className="absolute inset-[6%] rounded-full" style={{ border: "1px solid rgba(255,255,255,0.05)" }} />
                  <div className="absolute inset-[16%] rounded-full" style={{ border: "1px solid rgba(255,255,255,0.05)" }} />
                  <div className="absolute inset-[26%] overflow-hidden rounded-full shadow-2xl" style={{ border: "1px solid rgba(255,255,255,0.18)" }}>
                    {coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={coverUrl} alt={current?.name ?? "cover"} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center" style={{ background: "var(--grad-accent)" }}>
                        <Music2 className="h-10 w-10 text-white/90" />
                      </div>
                    )}
                  </div>
                  <span
                    className="absolute left-1/2 top-1/2 h-[14%] w-[14%] -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ background: "radial-gradient(circle at 35% 35%, #fff, #9ca3af 60%, #4b5563)", border: "2px solid rgba(0,0,0,0.5)" }}
                  />
                </div>
                <div className="pointer-events-none absolute inset-0 rounded-full" style={{ boxShadow: `0 0 90px -22px ${mix.glow}` }} />
              </motion.div>

              <motion.div
                className="surface-2 p-4"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.15 }}
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-bold" title={current?.name}>
                      {current ? current.name : "اختَر أغنية للبدء"}
                    </h3>
                    <p className="truncate text-xs text-[var(--text-dim)]">
                      {current?.artist ?? "USE PLAYER"}{current?.album ? ` · ${current.album}` : ""}
                    </p>
                  </div>
                  {current ? (
                    <span className="chip">{current.ext.toUpperCase()}</span>
                  ) : null}
                </div>

                <div className="mb-4 flex items-center gap-2">
                  <span className="w-10 shrink-0 text-[11px] font-semibold tabular-nums text-[var(--text-dim)]">{formatDuration(position)}</span>
                  <RangeSlider
                    ariaLabel="موضع التشغيل"
                    value={position}
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    onChange={(value) => {
                      setScrubbing(true);
                      setScrubValue(value);
                    }}
                    onCommit={(value) => {
                      setScrubbing(false);
                      seek(value);
                    }}
                    className="min-w-0 flex-1"
                  />
                  <span className="w-10 shrink-0 text-end text-[11px] font-semibold tabular-nums text-[var(--text-dim)]">-{formatDuration(remaining)}</span>
                </div>

                <div className="flex items-center justify-between gap-1">
                  <IconButton label="مفضلة" active={current?.favorite} onClick={() => current && toggleFavorite(current.id)}>
                    <Star className="h-5 w-5" />
                  </IconButton>
                  <IconButton label="السابق" onClick={() => void prev()}>
                    <SkipBack className="h-5 w-5" />
                  </IconButton>
                  <motion.button
                    type="button"
                    onClick={() => void togglePlay()}
                    whileHover={{ scale: 1.07 }}
                    whileTap={{ scale: 0.92 }}
                    transition={{ type: "spring", stiffness: 320, damping: 20 }}
                    className="grid h-14 w-14 place-items-center rounded-full text-black shadow-xl"
                    style={{ background: "#fff", boxShadow: `0 14px 36px -12px ${mix.glow}` }}
                    aria-label={audio.playing ? "إيقاف مؤقت" : "تشغيل"}
                  >
                    {audio.playing ? <Pause className="h-6 w-6" /> : <Play className="ms-0.5 h-6 w-6" />}
                  </motion.button>
                  <IconButton label="التالي" onClick={() => void next()}>
                    <SkipForward className="h-5 w-5" />
                  </IconButton>
                  <IconButton label={`التكرار: ${audio.repeat}`} active={repeatActive} onClick={cycleRepeat}>
                    {audio.repeat === "one" ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
                  </IconButton>
                </div>

                <div className="mt-3 flex items-center gap-2">
                  <IconButton label={audio.muted ? "إلغاء الكتم" : "كتم"} onClick={() => setMuted(!audio.muted)}>
                    {audio.muted || audio.volume === 0 ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                  </IconButton>
                  <RangeSlider
                    ariaLabel="مستوى الصوت"
                    value={audio.volume}
                    min={0}
                    max={1}
                    step={0.01}
                    onChange={setVolume}
                    className="min-w-0 flex-1"
                  />
                  <IconButton label="عشوائي" active={audio.shuffle} onClick={toggleShuffle}>
                    <Shuffle className="h-4 w-4" />
                  </IconButton>
                </div>

                {current ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3">
                    <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void exportItem(current.id)}>
                      <Download className="h-3.5 w-3.5" /> تصدير بوسم ID3
                    </button>
                    <button type="button" className="btn btn-danger px-3 py-1.5 text-xs" onClick={() => deleteItem(current.id)}>
                      <Trash2 className="h-3.5 w-3.5" /> حذف
                    </button>
                  </div>
                ) : null}
              </motion.div>
            </div>

            {/* right: queue */}
            <motion.div
              className="flex min-h-0 min-w-0 flex-col"
              initial={{ opacity: 0, x: 32 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ type: "spring", stiffness: 120, damping: 16, delay: 0.15 }}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <ListMusic className="h-4 w-4" /> قائمة التشغيل الحالية
                  <span className="chip">{queueItems.length || tracks.length}</span>
                </p>
                <button
                  type="button"
                  className="btn px-3 py-1.5 text-xs"
                  onClick={() => void playCollection(tracks.map((track) => track.id), 0)}
                >
                  <Play className="h-3.5 w-3.5" /> تشغيل الكل
                </button>
              </div>
              <div className="scroll-thin max-h-[380px] min-h-0 flex-1 space-y-1.5 overflow-y-auto pe-1">
                {(queueItems.length ? queueItems : tracks).map((track, index) => {
                  const active = track.id === audio.currentId;
                  return (
                    <motion.button
                      key={track.id}
                      type="button"
                      layout
                      whileHover={{ x: -4 }}
                      whileTap={{ scale: 0.985 }}
                      onClick={() => void (queueItems.length ? playItem(track.id, audio.queue) : playItem(track.id))}
                      className={`flex w-full items-center gap-3 rounded-2xl p-2.5 text-start transition-colors ${active ? "bg-[var(--accent-soft)]" : "hover:bg-white/10"}`}
                      style={active ? { boxShadow: "inset 0 0 0 1px var(--accent)" } : undefined}
                    >
                      <span className="w-5 shrink-0 text-center text-[11px] font-bold tabular-nums text-[var(--text-dim)]">
                        {active ? "▶" : index + 1}
                      </span>
                      <Cover item={track} size={46} rounded={12} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{track.name}</span>
                        <span className="block truncate text-xs text-[var(--text-dim)]">{track.artist ?? "فنان غير معروف"}</span>
                      </span>
                      <span className="shrink-0 text-xs font-semibold tabular-nums text-[var(--text-dim)]">{formatDuration(track.duration)}</span>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </div>

          {/* visualizer */}
          {settings.visualizer !== "off" ? (
            <div
              className="surface-2 h-20 w-full overflow-hidden p-2 sm:h-24"
              style={{ borderRadius: "calc(var(--radius) - 12px)" }}
            >
              <canvas ref={canvasRef} className="h-full w-full" aria-hidden="true" />
            </div>
          ) : null}

          {/* equalizer */}
          {showEq ? (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="surface-2 overflow-hidden p-4"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold">معادل صوتي احترافي · 10 نطاقات</p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { name: "مسطح", gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
                    { name: "باس", gains: [7, 6, 4, 1, 0, 0, 0, 0, 0, 0] },
                    { name: "غناء", gains: [-2, -1, 0, 2, 4, 5, 4, 2, 1, 0] },
                    { name: "حيوي", gains: [5, 4, 2, 0, 2, 3, 4, 5, 6, 6] },
                  ].map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      className="btn px-2.5 py-1 text-[11px]"
                      onClick={() => setSetting("eqGains", preset.gains)}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-3 sm:grid-cols-10">
                {EQ_BANDS.map((band, index) => (
                  <div key={band} className="flex flex-col items-center gap-1">
                    <input
                      type="range"
                      aria-label={`نطاق ${band} هرتز`}
                      className="range h-24 w-4"
                      style={{ writingMode: "vertical-lr", direction: "rtl" }}
                      min={-12}
                      max={12}
                      step={1}
                      value={settings.eqGains[index] ?? 0}
                      onChange={(event) => {
                        const nextGains = [...settings.eqGains];
                        nextGains[index] = Number(event.target.value);
                        setSetting("eqGains", nextGains);
                      }}
                    />
                    <span className="text-[10px] tabular-nums text-[var(--text-dim)]">{(settings.eqGains[index] ?? 0) > 0 ? "+" : ""}{settings.eqGains[index] ?? 0}</span>
                    <span className="text-[9px] text-[var(--text-dim)]">{band >= 1000 ? `${band / 1000}k` : band}</span>
                  </div>
                ))}
              </div>
            </motion.div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
