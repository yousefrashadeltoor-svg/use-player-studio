"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Album,
  Blocks,
  Bot,
  Code2,
  Disc3,
  FileText,
  FolderOpen,
  HardDrive,
  Home,
  Image as ImageIcon,
  Link2,
  ListMusic,
  MoreHorizontal,
  Music2,
  Pause,
  Play,
  Search,
  Settings,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { buildThemeVars, themeOf } from "@/lib/themes";
import { formatDuration } from "@/lib/format";
import type { ViewId } from "@/lib/types";
import MusicPlayer from "@/components/player/MusicPlayer";
import VideoStage from "@/components/player/VideoStage";
import PwaRegister from "@/components/PwaRegister";
import AssistantView, { AssistantOrb } from "@/components/views/AssistantView";
import StorageView from "@/components/views/StorageView";
import SettingsView, { TechView } from "@/components/views/SettingsView";
import PlaylistsView from "@/components/views/PlaylistsView";
import {
  DocumentsView,
  FoldersView,
  HomeView,
  ImagesView,
  LinksView,
  MusicView,
  TrashView,
  VideosView,
  ArtistsView,
  AlbumsView,
} from "@/components/views/Views";
import { Cover, IconButton, Modal } from "@/components/ui";

interface NavItem {
  id: ViewId;
  label: string;
  icon: React.ReactNode;
  primary?: boolean;
}

const NAV: NavItem[] = [
  { id: "home", label: "الرئيسية", icon: <Home className="h-5 w-5" />, primary: true },
  { id: "music", label: "الموسيقى", icon: <Music2 className="h-5 w-5" />, primary: true },
  { id: "videos", label: "الفيديوهات", icon: <Disc3 className="h-5 w-5" />, primary: true },
  { id: "documents", label: "المستندات", icon: <FileText className="h-5 w-5" />, primary: true },
  { id: "playlists", label: "قوائم التشغيل", icon: <ListMusic className="h-5 w-5" />, primary: true },
  { id: "assistant", label: "المساعد الذكي", icon: <Bot className="h-5 w-5" />, primary: true },
  { id: "images", label: "الصور", icon: <ImageIcon className="h-5 w-5" /> },
  { id: "artists", label: "الفنانون", icon: <Users className="h-5 w-5" /> },
  { id: "albums", label: "الألبومات", icon: <Album className="h-5 w-5" /> },
  { id: "folders", label: "المجلدات", icon: <FolderOpen className="h-5 w-5" /> },
  { id: "links", label: "الروابط", icon: <Link2 className="h-5 w-5" /> },
  { id: "storage", label: "التخزين والصلاحيات", icon: <HardDrive className="h-5 w-5" /> },
  { id: "trash", label: "سلة المحذوفات", icon: <Trash2 className="h-5 w-5" /> },
  { id: "settings", label: "الإعدادات", icon: <Settings className="h-5 w-5" /> },
  { id: "tech", label: "التقنيات والمعلومات", icon: <Code2 className="h-5 w-5" /> },
];

const VIEW_TITLE: Record<ViewId, string> = {
  home: "الرئيسية",
  music: "الموسيقى",
  videos: "الفيديوهات",
  documents: "المستندات و PDF",
  images: "الصور",
  artists: "الفنانون",
  albums: "الألبومات",
  folders: "المجلدات",
  playlists: "قوائم التشغيل",
  links: "الروابط والمنصات",
  assistant: "المساعد الذكي",
  storage: "التخزين والصلاحيات",
  settings: "الإعدادات",
  tech: "التقنيات والمعلومات",
  trash: "سلة المحذوفات",
};

export default function AppShell() {
  const hydrate = useApp((state) => state.hydrate);
  const hydrated = useApp((state) => state.hydrated);
  const view = useApp((state) => state.view);
  const setView = useApp((state) => state.setView);
  const settings = useApp((state) => state.settings);
  const audio = useApp((state) => state.audio);
  const library = useApp((state) => state.library);
  const toasts = useApp((state) => state.toasts);
  const dismissToast = useApp((state) => state.dismissToast);
  const togglePlay = useApp((state) => state.togglePlay);
  const next = useApp((state) => state.next);
  const prev = useApp((state) => state.prev);
  const pauseAudio = useApp((state) => state.pauseAudio);
  const resumeAudio = useApp((state) => state.resumeAudio);
  const seek = useApp((state) => state.seek);
  const importDroppedFiles = useApp((state) => state.importDroppedFiles);
  const scan = useApp((state) => state.scan);
  const explainError = useApp((state) => state.explainError);
  const search = useApp((state) => state.search);
  const setSearch = useApp((state) => state.setSearch);

  const [moreOpen, setMoreOpen] = useState(false);
  const [dragging, setDragging] = useState(false);

  const theme = themeOf(settings.theme);
  const vars = useMemo(
    () => buildThemeVars(settings.theme, settings.mix, settings.accentIntensity),
    [settings.theme, settings.mix, settings.accentIntensity],
  );
  const currentTrack = useMemo(() => library.find((item) => item.id === audio.currentId) ?? null, [library, audio.currentId]);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  /* keyboard shortcuts */
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.code === "Space") {
        event.preventDefault();
        void togglePlay();
      } else if (event.code === "ArrowRight") {
        seek(Math.max(0, audio.time + 5));
      } else if (event.code === "ArrowLeft") {
        seek(Math.max(0, audio.time - 5));
      } else if (event.key === "m" || event.key === "M") {
        useApp.getState().setMuted(!audio.muted);
      } else if (event.key === "/") {
        event.preventDefault();
        const input = document.getElementById("global-search") as HTMLInputElement | null;
        input?.focus();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [togglePlay, seek, audio.time, audio.muted, pauseAudio, resumeAudio]);

  const renderView = () => {
    switch (view) {
      case "home":
        return <HomeView />;
      case "music":
        return <MusicView />;
      case "videos":
        return <VideosView />;
      case "documents":
        return <DocumentsView />;
      case "images":
        return <ImagesView />;
      case "artists":
        return <ArtistsView />;
      case "albums":
        return <AlbumsView />;
      case "folders":
        return <FoldersView />;
      case "playlists":
        return <PlaylistsView />;
      case "links":
        return <LinksView />;
      case "assistant":
        return <AssistantView />;
      case "storage":
        return <StorageView />;
      case "settings":
        return <SettingsView />;
      case "tech":
        return <TechView />;
      case "trash":
        return <TrashView />;
      default:
        return <HomeView />;
    }
  };

  const progress = audio.duration > 0 ? (audio.time / audio.duration) * 100 : 0;

  return (
    <div
      className={`app-root ${settings.animations ? "" : "no-motion"}`}
      data-layout={theme.layout}
      style={vars as CSSProperties}
      onDragOver={(event) => {
        if (event.dataTransfer?.types?.includes("Files")) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer?.files?.length) return;
        event.preventDefault();
        setDragging(false);
        const files = Array.from(event.dataTransfer.files);
        void importDroppedFiles(files);
      }}
    >
      <PwaRegister />
      <VideoStage />
      <AssistantOrb />

      <div className="relative z-[1] mx-auto flex min-h-dvh w-full max-w-[1560px]">
        {/* desktop rail */}
        <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col gap-3 overflow-y-auto border-e border-[var(--line)] p-4 lg:flex">
          <div className="flex items-center gap-2.5">
            <span
              className="grid h-11 w-11 place-items-center rounded-2xl text-white shadow-lg"
              style={{ background: "var(--grad-accent)", boxShadow: "0 14px 34px -14px var(--glow)" }}
            >
              <Play className="h-5 w-5" />
            </span>
            <div className="leading-tight">
              <p className="text-base font-black">USE PLAYER</p>
              <p className="text-[10px] text-[var(--text-dim)]">by Joseph MR</p>
            </div>
          </div>
          <nav className="flex flex-col gap-1">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all ${
                  view === item.id ? "text-white" : "text-[var(--text-dim)] hover:bg-white/10 hover:text-[var(--text)]"
                }`}
                style={view === item.id ? { background: "var(--grad-accent)", boxShadow: "0 12px 30px -14px var(--glow)" } : undefined}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
          {scan.active ? (
            <div className="surface-2 mt-auto p-3 text-[11px]">
              <p className="mb-1 font-bold">جاري الفهرسة… {scan.processed}{scan.total ? `/${scan.total}` : ""}</p>
              <p className="mb-2 truncate text-[var(--text-dim)]">{scan.current}</p>
              <div className="h-1 overflow-hidden rounded-full bg-[var(--track)]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${scan.total ? Math.min(100, (scan.processed / scan.total) * 100) : 8}%`, background: "var(--grad-accent)" }}
                />
              </div>
            </div>
          ) : null}
        </aside>

        {/* main */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="header-blur sticky top-0 z-40 flex items-center gap-2 px-3 py-2.5 sm:px-5">
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white lg:hidden"
              style={{ background: "var(--grad-accent)" }}
            >
              <Play className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold sm:text-base">{VIEW_TITLE[view]}</p>
              <p className="hidden text-[10px] text-[var(--text-dim)] sm:block">USE PLAYER · Joseph MR</p>
            </div>
            <div className="relative ms-auto hidden min-w-0 max-w-xs flex-1 items-center md:flex">
              <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dim)]" />
              <input
                id="global-search"
                className="field pe-9 py-2 text-sm"
                placeholder="ابحث في المكتبة… ( / )"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <div className="ms-auto flex items-center gap-1 md:ms-2">
              <IconButton label="الروابط" onClick={() => setView("links")}>
                <Link2 className="h-5 w-5" />
              </IconButton>
              <IconButton label="الإعدادات" active={view === "settings"} onClick={() => setView("settings")}>
                <Settings className="h-5 w-5" />
              </IconButton>
              <IconButton label="المساعد الذكي" active={view === "assistant"} onClick={() => setView("assistant")}>
                <Bot className="h-5 w-5" />
              </IconButton>
            </div>
          </header>

          {/* global search on mobile */}
          <div className="px-3 pt-3 md:hidden">
            <div className="relative">
              <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dim)]" />
              <input
                className="field pe-9 py-2 text-sm"
                placeholder="ابحث في المكتبة…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
          </div>

          <main className="min-w-0 flex-1 px-3 pb-[184px] pt-3 sm:px-5 sm:pb-[196px]">
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.22, ease: "easeOut" }}
                className="min-w-0"
              >
                {hydrated ? renderView() : <LoadingSkeleton />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* floating mini music bar (reference template bottom-left bar) */}
      <AnimatePresence>
        {currentTrack && view !== "music" ? (
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 200, damping: 24 }}
            className="surface fixed bottom-[86px] start-3 z-[65] w-[min(320px,calc(100vw-24px))] p-2.5 sm:bottom-[96px] sm:start-5"
            style={{ borderRadius: 22 }}
          >
            <div className="flex items-center gap-2.5">
              <Cover item={currentTrack} size={44} rounded={12} showPlay onClick={() => void togglePlay()} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">{currentTrack.name}</p>
                <p className="truncate text-[10px] text-[var(--text-dim)]">{currentTrack.artist ?? "USE PLAYER"}</p>
                <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--track)]">
                  <div className="h-full rounded-full" style={{ width: `${progress}%`, background: "var(--grad-accent)" }} />
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-0.5">
                <IconButton label="السابق" onClick={() => void prev()}>
                  <SkipBack className="h-4 w-4" />
                </IconButton>
                <button
                  type="button"
                  className="grid h-9 w-9 place-items-center rounded-full text-black"
                  style={{ background: "#fff" }}
                  aria-label={audio.playing ? "إيقاف مؤقت" : "تشغيل"}
                  onClick={() => void togglePlay()}
                >
                  {audio.playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                </button>
                <IconButton label="التالي" onClick={() => void next()}>
                  <SkipForward className="h-4 w-4" />
                </IconButton>
              </div>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-[var(--text-dim)]">
              {formatDuration(audio.time)} / {formatDuration(audio.duration)}
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* bottom dock */}
      <nav className="dock surface flex items-center gap-1 p-1.5" style={{ borderRadius: 26 }}>
        <div className="no-scrollbar flex max-w-[calc(100vw-60px)] items-center gap-1 overflow-x-auto">
          {NAV.filter((item) => item.primary).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`flex min-w-[62px] flex-col items-center gap-0.5 rounded-2xl px-3 py-2 text-[10px] font-bold transition-all ${
                view === item.id ? "text-white" : "text-[var(--text-dim)] hover:bg-white/10"
              }`}
              style={view === item.id ? { background: "var(--grad-accent)", boxShadow: "0 12px 28px -14px var(--glow)" } : undefined}
            >
              {item.icon}
              <span className="whitespace-nowrap">{item.label}</span>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setMoreOpen(true)}
          className="flex min-w-[52px] flex-col items-center gap-0.5 rounded-2xl px-2 py-2 text-[10px] font-bold text-[var(--text-dim)] hover:bg-white/10"
          aria-label="المزيد من الأقسام"
        >
          <MoreHorizontal className="h-5 w-5" />
          المزيد
        </button>
      </nav>

      <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="كل الأقسام" wide>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setView(item.id);
                setMoreOpen(false);
              }}
              className={`surface-2 flex items-center gap-2.5 p-3 text-start text-sm font-semibold ${
                view === item.id ? "ring-1 ring-[var(--accent)]" : ""
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="chip"><Sparkles className="h-3 w-3" /> {settings.theme}</span>
          <span className="chip"><Blocks className="h-3 w-3" /> {settings.mix}</span>
        </div>
      </Modal>

      {/* drop overlay */}
      <AnimatePresence>
        {dragging ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-[95] grid place-items-center bg-black/70 p-6 backdrop-blur"
          >
            <div className="surface flex flex-col items-center gap-3 p-8 text-center">
              <Sparkles className="h-10 w-10 text-[var(--accent)]" />
              <p className="text-lg font-black">أفلت الملفات هنا</p>
              <p className="text-xs text-[var(--text-dim)]">هتفهرس على طول بدون نسخ — الأغاني والأفلام والصور و PDF.</p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* toasts */}
      <div className="pointer-events-none fixed end-3 top-[72px] z-[100] flex w-[min(340px,calc(100vw-24px))] flex-col gap-2">
        <AnimatePresence>
          {toasts.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, x: 30, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: 30, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 260, damping: 24 }}
              className="surface pointer-events-auto flex flex-col gap-1.5 p-3"
              style={{
                borderRadius: 18,
                borderColor:
                  toast.tone === "error"
                    ? "rgba(248,113,113,0.6)"
                    : toast.tone === "success"
                      ? "rgba(52,211,153,0.55)"
                      : toast.tone === "warning"
                        ? "rgba(251,191,36,0.55)"
                        : undefined,
              }}
            >
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">{toast.title}</p>
                  {toast.message ? <p className="break-any text-[11px] leading-relaxed text-[var(--text-dim)]">{toast.message}</p> : null}
                </div>
                <button type="button" onClick={() => dismissToast(toast.id)} aria-label="إغلاق" className="text-[var(--text-dim)]">
                  <X className="h-4 w-4" />
                </button>
              </div>
              {toast.code ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="chip font-mono">{toast.code}</span>
                  <button
                    type="button"
                    className="btn px-2.5 py-1 text-[11px]"
                    onClick={() => void navigator.clipboard.writeText(toast.code ?? "").then(() => undefined, () => undefined)}
                  >
                    نسخ الكود
                  </button>
                  <button
                    type="button"
                    className="btn px-2.5 py-1 text-[11px]"
                    onClick={() => {
                      void explainError(toast.code ?? "");
                      dismissToast(toast.id);
                    }}
                  >
                    <Bot className="h-3.5 w-3.5" /> إرسال للمساعد
                  </button>
                </div>
              ) : null}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="flex flex-col gap-4">
      <div className="surface h-40 animate-pulse" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="surface h-28 animate-pulse" />
        ))}
      </div>
    </div>
  );
}
