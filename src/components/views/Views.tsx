"use client";

import { useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Album,
  ArrowLeft,
  Bot,
  Disc3,
  Download,
  Folder,
  FolderOpen,
  HardDrive,
  Link2,
  ListMusic,
  Music2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useApp, useLibraryStats } from "@/lib/store";
import { formatBytes, formatDate, formatDuration } from "@/lib/format";
import { detectPlatform, platformFriendly, type LinkFormat, type LinkMeta } from "@/lib/links";
import { DIAGNOSTIC_SPECS } from "@/lib/diagnostics";
import type { MediaItem, ViewId } from "@/lib/types";
import {
  Cover,
  EmptyState,
  FilterStrip,
  IconButton,
  ImportButtons,
  KIND_LABEL,
  MediaTile,
  Modal,
  PlaylistArt,
  kindIcon,
  useItemArt,
} from "@/components/ui";
import MusicPlayer from "@/components/player/MusicPlayer";
import DocumentViewer from "@/components/player/DocumentViewer";
import ImageViewer from "@/components/player/ImageViewer";
import { PlatformLogo } from "@/lib/brandLogos";

/* ------------------------------------------------------------------ */
/* Shared: filter bar                                                  */
/* ------------------------------------------------------------------ */

function SearchBar({ placeholder }: { placeholder: string }) {
  const search = useApp((state) => state.search);
  const setSearch = useApp((state) => state.setSearch);
  return (
    <div className="relative min-w-0 flex-1">
      <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-dim)]" />
      <input
        className="field pe-9"
        placeholder={placeholder}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />
      {search ? (
        <button
          type="button"
          className="absolute start-2 top-1/2 -translate-y-1/2 text-[var(--text-dim)]"
          onClick={() => setSearch("")}
          aria-label="مسح البحث"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

function useFilteredLibrary() {
  const library = useApp((state) => state.library);
  const search = useApp((state) => state.search).trim().toLowerCase();
  return useMemo(
    () =>
      library
        .filter((item) => !item.deletedAt)
        .filter((item) =>
          !search
            ? true
            : [item.name, item.artist, item.album, item.genre, item.fileName, item.folderPath]
                .filter(Boolean)
                .some((value) => String(value).toLowerCase().includes(search)),
        )
        .sort((a, b) => b.addedAt - a.addedAt),
    [library, search],
  );
}

/* ------------------------------------------------------------------ */
/* Edit modal                                                          */
/* ------------------------------------------------------------------ */

function EditItemModal({ item, onClose }: { item: MediaItem; onClose: () => void }) {
  const updateItem = useApp((state) => state.updateItem);
  const deleteItem = useApp((state) => state.deleteItem);
  const exportItem = useApp((state) => state.exportItem);
  const setCover = useApp((state) => state.setCover);
  const playlists = useApp((state) => state.playlists);
  const addToPlaylist = useApp((state) => state.addToPlaylist);
  const createPlaylist = useApp((state) => state.createPlaylist);
  const [name, setName] = useState(item.name);
  const [artist, setArtist] = useState(item.artist ?? "");
  const [album, setAlbum] = useState(item.album ?? "");
  const [playlistId, setPlaylistId] = useState(playlists[0]?.id ?? "");
  const coverUrl = useItemArt(item);

  return (
    <Modal open onClose={onClose} title={`تعديل: ${item.name}`} wide>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <Cover item={item} size={84} rounded={20} />
          <div className="flex flex-col gap-2">
            <label className="btn cursor-pointer px-3 py-1.5 text-xs">
              تغيير الغلاف
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void setCover({ kind: "item", id: item.id }, file);
                }}
              />
            </label>
            <p className="max-w-[220px] text-[11px] text-[var(--text-dim)]">
              الغلاف بيتخزن في IndexedDB ويُطبَّق على البطاقات ومشغل الموسيقى وشاشة القفل.
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">الاسم / العنوان</span>
            <input className="field" value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">الفنان</span>
            <input className="field" value={artist} onChange={(event) => setArtist(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">الألبوم</span>
            <input className="field" value={album} onChange={(event) => setAlbum(event.target.value)} />
          </label>
          <div className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">معلومات</span>
            <div className="surface-2 flex flex-wrap gap-2 p-2 text-[11px]">
              <span className="chip">{KIND_LABEL[item.kind]}</span>
              <span className="chip">{item.ext.toUpperCase() || "—"}</span>
              <span className="chip">{formatBytes(item.size)}</span>
              {item.duration ? <span className="chip">{formatDuration(item.duration)}</span> : null}
            </div>
          </div>
        </div>

        {item.kind === "audio" ? (
          <div className="surface-2 flex flex-wrap items-center gap-2 p-3">
            <span className="text-xs text-[var(--text-dim)]">إضافة إلى قائمة:</span>
            <select
              className="field max-w-[200px] py-1.5 text-sm"
              value={playlistId}
              onChange={(event) => setPlaylistId(event.target.value)}
            >
              {playlists.map((playlist) => (
                <option key={playlist.id} value={playlist.id}>
                  {playlist.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn px-3 py-1.5 text-xs"
              onClick={() => {
                let target = playlistId;
                if (!target) target = createPlaylist("مفضلتي").id;
                addToPlaylist(target, [item.id]);
                onClose();
              }}
            >
              <ListMusic className="h-3.5 w-3.5" /> إضافة
            </button>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-primary px-3 py-1.5 text-xs"
              onClick={() => {
                updateItem(item.id, { name: name.trim() || item.name, artist: artist.trim() || undefined, album: album.trim() || undefined });
                onClose();
              }}
            >
              حفظ التعديلات
            </button>
            <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void exportItem(item.id)}>
              <Download className="h-3.5 w-3.5" /> تصدير
            </button>
          </div>
          <button
            type="button"
            className="btn btn-danger px-3 py-1.5 text-xs"
            onClick={() => {
              deleteItem(item.id);
              onClose();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" /> حذف (للسلة)
          </button>
        </div>
        {coverUrl ? <p className="text-[11px] text-[var(--text-dim)]">الغلاف الحالي محفوظ محلياً ✓</p> : null}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

export function HomeView() {
  const stats = useLibraryStats();
  const library = useApp((state) => state.library);
  const playlists = useApp((state) => state.playlists);
  const diagnostics = useApp((state) => state.diagnostics);
  const setView = useApp((state) => state.setView);
  const explainError = useApp((state) => state.explainError);
  const addDirectory = useApp((state) => state.addDirectory);
  const addFiles = useApp((state) => state.addFiles);
  const storage = useApp((state) => state.storage);
  const recent = useMemo(() => library.filter((item) => !item.deletedAt).sort((a, b) => b.addedAt - a.addedAt).slice(0, 10), [library]);

  const cards: { label: string; value: string; icon: React.ReactNode; view: ViewId }[] = [
    { label: "أغاني", value: String(stats.audio), icon: <Music2 className="h-5 w-5" />, view: "music" },
    { label: "فيديوهات", value: String(stats.videos), icon: <Disc3 className="h-5 w-5" />, view: "videos" },
    { label: "صور", value: String(stats.images), icon: <Sparkles className="h-5 w-5" />, view: "images" },
    { label: "مستندات", value: String(stats.documents), icon: <Folder className="h-5 w-5" />, view: "documents" },
    { label: "قوائم تشغيل", value: String(playlists.length), icon: <ListMusic className="h-5 w-5" />, view: "playlists" },
    { label: "روابط", value: String(stats.links), icon: <Link2 className="h-5 w-5" />, view: "links" },
  ];

  return (
    <div className="flex flex-col gap-5">
      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 120, damping: 18 }}
        className="surface relative overflow-hidden p-5 sm:p-8"
      >
        <div
          className="pointer-events-none absolute -end-24 -top-24 h-72 w-72 rounded-full blur-3xl"
          style={{ background: "var(--glow)", opacity: 0.55 }}
        />
        <div className="relative flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip border-[var(--accent)]" style={{ background: "var(--accent-soft)" }}>
              <Sparkles className="h-3.5 w-3.5" /> PWA يعمل أوفلاين 100%
            </span>
            <span className="chip">تطوير Joseph MR</span>
          </div>
          <h1 className="text-3xl font-black leading-tight sm:text-5xl">
            <span className="grad-accent-text">USE PLAYER</span> — مشغلك الشامل
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-dim)] sm:text-base">
            صوت وفيديو ومستندات PDF وصور وروابط — كل ده في تطبيق واحد يقرأ ملفاتك من مكانها بدون نسخها، بمساعد ذكي محلي يفهم
            المصري، فلاتر حقيقية، تصدير سليم، وتشخيص رقمي لكل خطأ.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void addDirectory()}>
              <FolderOpen className="h-4 w-4" /> فهرسة مجلد كامل
            </button>
            <button type="button" className="btn" onClick={() => void addFiles()}>
              <Plus className="h-4 w-4" /> إضافة ملفات
            </button>
            <button type="button" className="btn" onClick={() => setView("assistant")}>
              <Bot className="h-4 w-4" /> اسأل المساعد الذكي
            </button>
            <button type="button" className="btn" onClick={() => setView("storage")}>
              <HardDrive className="h-4 w-4" /> التخزين: {formatBytes(storage.usage)}
            </button>
          </div>
        </div>
      </motion.section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {cards.map((card, index) => (
          <motion.button
            key={card.label}
            type="button"
            onClick={() => setView(card.view)}
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.04 * index, type: "spring", stiffness: 180, damping: 20 }}
            whileHover={{ y: -4 }}
            className="surface tile-hover flex flex-col items-start gap-2 p-4 text-start"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full text-white" style={{ background: "var(--grad-accent)" }}>
              {card.icon}
            </span>
            <span className="text-2xl font-black tabular-nums">{card.value}</span>
            <span className="text-xs font-semibold text-[var(--text-dim)]">{card.label}</span>
          </motion.button>
        ))}
      </section>

      {diagnostics.length ? (
        <section className="surface flex flex-wrap items-center gap-3 p-4">
          <span className="grid h-9 w-9 place-items-center rounded-full bg-red-500/15 text-red-300">
            <HardDrive className="h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold">آخر تشخيص: {diagnostics[0].code} — {diagnostics[0].title}</p>
            <p className="truncate text-xs text-[var(--text-dim)]">{diagnostics[0].message}</p>
          </div>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void explainError(diagnostics[0].code)}>
            <Bot className="h-3.5 w-3.5" /> اشرح وحُل المشكلة
          </button>
        </section>
      ) : null}

      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold">أحدث الإضافات</h2>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => setView("music")}>
            كل المكتبة <ArrowLeft className="h-3.5 w-3.5" />
          </button>
        </div>
        {recent.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {recent.map((item) => (
              <MediaTile key={item.id} item={item} onOpen={() => void useApp.getState().openItem(item.id)} />
            ))}
          </div>
        ) : (
          <EmptyState
            title="ابدأ بإضافة ملفاتك"
            message="اضغط «فهرسة مجلد كامل» واختار مجلد الأغاني أو الأفلام — التطبيق هيفهرس كل حاجة بالتوازي مع شريط تقدم حقيقي، وبيانات الأغاني والأغلفة هتظهر تلقائياً."
            action={<ImportButtons />}
          />
        )}
      </section>

      {playlists.length ? (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">قوائم التشغيل</h2>
          <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
            {playlists.map((playlist) => (
              <button
                key={playlist.id}
                type="button"
                onClick={() => setView("playlists")}
                className="surface tile-hover flex w-48 shrink-0 flex-col gap-2 p-3 text-start"
              >
                <PlaylistArt playlist={playlist} size={64} />
                <span className="truncate text-sm font-bold">{playlist.name}</span>
                <span className="text-[11px] text-[var(--text-dim)]">{playlist.itemIds.length} عنصر</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Music                                                               */
/* ------------------------------------------------------------------ */

export function MusicView() {
  const items = useFilteredLibrary().filter((item) => item.kind === "audio");
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const playCollection = useApp((state) => state.playCollection);
  const playItem = useApp((state) => state.playItem);
  const currentId = useApp((state) => state.audio.currentId);
  return (
    <div className="flex flex-col gap-4">
      <MusicPlayer />
      <div className="surface flex flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-bold">المكتبة الصوتية</h2>
          <span className="chip">{items.length} ملف</span>
          <div className="ms-auto flex min-w-[180px] flex-1 items-center gap-2 sm:max-w-sm">
            <SearchBar placeholder="ابحث بالاسم أو الفنان أو الألبوم…" />
          </div>
        </div>
        {items.length ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((item) => (
              <motion.div
                key={item.id}
                layout
                className={`surface-2 flex items-center gap-3 p-2.5 ${currentId === item.id ? "ring-1 ring-[var(--accent)]" : ""}`}
              >
                <Cover item={item} size={52} rounded={14} showPlay onClick={() => void playItem(item.id)} />
                <button type="button" className="min-w-0 flex-1 text-start" onClick={() => void playItem(item.id)}>
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                  <p className="truncate text-xs text-[var(--text-dim)]">
                    {item.artist ?? "فنان غير معروف"}
                    {item.album ? ` · ${item.album}` : ""} · {formatDuration(item.duration)}
                  </p>
                </button>
                <IconButton label="تعديل" onClick={() => setEditing(item)}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
              </motion.div>
            ))}
          </div>
        ) : (
          <EmptyState title="مفيش أغاني" message="أضف مجلد أغاني أو ملفات صوتية، وبعدها هتظهر كل الوسوم والأغلفة تلقائياً." action={<ImportButtons />} />
        )}
        {items.length ? (
          <div>
            <button type="button" className="btn btn-primary" onClick={() => void playCollection(items.map((item) => item.id), 0)}>
              <Play className="h-4 w-4" /> تشغيل كل الأغاني ({items.length})
            </button>
          </div>
        ) : null}
      </div>
      {editing ? <EditItemModal item={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Videos                                                              */
/* ------------------------------------------------------------------ */

export function VideosView() {
  const items = useFilteredLibrary().filter((item) => item.kind === "video" || (item.kind === "link" && item.source === "url"));
  const [editing, setEditing] = useState<MediaItem | null>(null);
  const openVideo = useApp((state) => state.openVideo);
  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Disc3 className="h-5 w-5 text-[var(--accent)]" /> الفيديوهات
        </h2>
        <span className="chip">{items.length} فيديو</span>
        <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
          <SearchBar placeholder="ابحث في الفيديوهات…" />
        </div>
      </div>
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((item) => (
            <MediaTile key={item.id} item={item} onOpen={() => openVideo(item.id)} onMenu={() => setEditing(item)} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="مفيش فيديوهات"
          message="أضف أفلامك أو مقاطعك، وهتشتغل بأعلى جودة أصلية مع إيماءات يوتيوب: سحب للتقديم، دبل تاب ±10 ثواني، إضاءة وصوت بالسحب، ونافذة مصغّرة عائمة."
          action={<ImportButtons />}
        />
      )}
      {editing ? <EditItemModal item={editing} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Documents                                                           */
/* ------------------------------------------------------------------ */

export function DocumentsView() {
  const items = useFilteredLibrary().filter((item) => item.kind === "pdf" || item.kind === "doc");
  const docId = useApp((state) => state.doc.id);
  const openDocument = useApp((state) => state.openDocument);
  const setView = useApp((state) => state.setView);
  return (
    <div className="flex flex-col gap-4">
      {docId ? (
        <DocumentViewer />
      ) : (
        <>
          <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Folder className="h-5 w-5 text-[var(--accent)]" /> المستندات و PDF
            </h2>
            <span className="chip">{items.length} ملف</span>
            <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
              <SearchBar placeholder="ابحث في المستندات…" />
            </div>
          </div>
          {items.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item) => (
                <motion.button
                  key={item.id}
                  type="button"
                  whileHover={{ y: -4 }}
                  onClick={() => {
                    setView("documents");
                    openDocument(item.id);
                  }}
                  className="surface tile-hover flex items-center gap-3 p-3 text-start"
                >
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl text-white" style={{ background: "var(--grad-accent)" }}>
                    {kindIcon(item.kind, "h-6 w-6")}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{item.name}</span>
                    <span className="block truncate text-xs text-[var(--text-dim)]">
                      {item.ext.toUpperCase()} · {formatBytes(item.size)} · {formatDate(item.addedAt)}
                    </span>
                  </span>
                </motion.button>
              ))}
            </div>
          ) : (
            <EmptyState
              title="مفيش مستندات"
              message="أضف ملفات PDF وهتتعرض بدقة كاملة مع طبقة نصوص أصلية قابلة للتحديد والنسخ، تكبير ناعم، قفز لرقم الصفحة، و OCR للمستندات الممسوحة."
              action={<ImportButtons />}
            />
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Images                                                              */
/* ------------------------------------------------------------------ */

export function ImagesView() {
  const items = useFilteredLibrary().filter((item) => item.kind === "image");
  const imageId = useApp((state) => state.image.id);
  const openImage = useApp((state) => state.openImage);
  const filter = useApp((state) => state.image.filter);
  const setActiveFilter = useApp((state) => state.setActiveFilter);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const previewItem = items.find((item) => item.id === (previewId ?? imageId ?? items[0]?.id));
  const previewUrl = useItemArt(previewItem ?? null);

  return (
    <div className="flex flex-col gap-4">
      {imageId ? <ImageViewer /> : null}
      <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Sparkles className="h-5 w-5 text-[var(--accent)]" /> الصور والمعرض
        </h2>
        <span className="chip">{items.length} صورة</span>
        <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
          <SearchBar placeholder="ابحث في الصور…" />
        </div>
      </div>
      {!imageId && items.length ? (
        <div className="surface p-3">
          <p className="mb-2 text-sm font-bold">استوديو الفلاتر — اختر فلتر وشاهد المعاينة الحية</p>
          <FilterStrip value={filter} onChange={setActiveFilter} previewUrl={previewUrl} />
        </div>
      ) : null}
      {items.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {items.map((item) => (
            <MediaTile
              key={item.id}
              item={item}
              onOpen={() => {
                openImage(item.id);
                setPreviewId(item.id);
              }}
            />
          ))}
        </div>
      ) : (
        <EmptyState
          title="المعرض فاضي"
          message="أضف صورك وهتظهر بمصغرات فورية، مع فلاتر حية وتصدير PNG/JPG/WebP واستخراج نصوص عربي/إنجليزي بالـ OCR."
          action={<ImportButtons />}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Artists / Albums / Folders                                          */
/* ------------------------------------------------------------------ */

export function ArtistsView() {
  const library = useApp((state) => state.library);
  const playCollection = useApp((state) => state.playCollection);
  const search = useApp((state) => state.search).trim().toLowerCase();
  const groups = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const item of library) {
      if (item.kind !== "audio" || item.deletedAt) continue;
      const artist = item.artist?.trim() || "فنان غير معروف";
      if (search && !artist.toLowerCase().includes(search)) continue;
      map.set(artist, [...(map.get(artist) ?? []), item]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [library, search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Users className="h-5 w-5 text-[var(--accent)]" /> الفنانون
        </h2>
        <span className="chip">{groups.length} فنان</span>
        <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
          <SearchBar placeholder="ابحث عن فنان…" />
        </div>
      </div>
      {groups.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {groups.map(([artist, tracks]) => (
            <motion.button
              key={artist}
              type="button"
              whileHover={{ y: -4 }}
              onClick={() => void playCollection(tracks.map((track) => track.id), 0)}
              className="surface tile-hover flex flex-col items-center gap-2 p-4 text-center"
            >
              <Cover item={tracks.find((track) => track.coverKey) ?? tracks[0]} size={86} rounded={999} />
              <span className="w-full truncate text-sm font-bold">{artist}</span>
              <span className="text-[11px] text-[var(--text-dim)]">{tracks.length} أغنية</span>
            </motion.button>
          ))}
        </div>
      ) : (
        <EmptyState title="مفيش فنانين" message="الفنانون بيتجمعوا تلقائياً من وسوم ID3 أو من أسماء الملفات بعد الفهرسة." action={<ImportButtons />} />
      )}
    </div>
  );
}

export function AlbumsView() {
  const library = useApp((state) => state.library);
  const playCollection = useApp((state) => state.playCollection);
  const search = useApp((state) => state.search).trim().toLowerCase();
  const groups = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const item of library) {
      if (item.kind !== "audio" || item.deletedAt) continue;
      const album = item.album?.trim() || "من غير ألبوم";
      if (search && !album.toLowerCase().includes(search)) continue;
      map.set(album, [...(map.get(album) ?? []), item]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [library, search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Album className="h-5 w-5 text-[var(--accent)]" /> الألبومات
        </h2>
        <span className="chip">{groups.length} ألبوم</span>
        <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
          <SearchBar placeholder="ابحث عن ألبوم…" />
        </div>
      </div>
      {groups.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {groups.map(([album, tracks]) => (
            <motion.button
              key={album}
              type="button"
              whileHover={{ y: -4 }}
              onClick={() => void playCollection(tracks.map((track) => track.id), 0)}
              className="surface tile-hover flex flex-col gap-2 p-3 text-start"
            >
              <Cover item={tracks.find((track) => track.coverKey) ?? tracks[0]} size={120} rounded={18} className="w-full" />
              <span className="w-full truncate text-sm font-bold">{album}</span>
              <span className="text-[11px] text-[var(--text-dim)]">{tracks.length} أغنية · {tracks[0]?.artist ?? "—"}</span>
            </motion.button>
          ))}
        </div>
      ) : (
        <EmptyState title="مفيش ألبومات" message="الألبومات بتُستخرج من وسم الألبوم في ملفات الصوت." action={<ImportButtons />} />
      )}
    </div>
  );
}

export function FoldersView() {
  const library = useApp((state) => state.library);
  const roots = useApp((state) => state.roots);
  const playCollection = useApp((state) => state.playCollection);
  const search = useApp((state) => state.search).trim().toLowerCase();
  const groups = useMemo(() => {
    const map = new Map<string, MediaItem[]>();
    for (const item of library) {
      if (item.deletedAt) continue;
      const folder = item.folderPath || "/";
      if (search && !folder.toLowerCase().includes(search)) continue;
      map.set(folder, [...(map.get(folder) ?? []), item]);
    }
    return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [library, search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center gap-2 p-3 sm:p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <FolderOpen className="h-5 w-5 text-[var(--accent)]" /> المجلدات والمصادر
        </h2>
        <span className="chip">{roots.length} مصدر</span>
        <div className="ms-auto flex min-w-[180px] flex-1 items-center sm:max-w-sm">
          <SearchBar placeholder="ابحث في المجلدات…" />
        </div>
      </div>
      <div className="surface p-3 sm:p-4">
        <p className="mb-2 text-sm font-bold">المصادر المفهرسة (الوصول المباشر)</p>
        <div className="flex flex-wrap gap-2">
          {roots.length ? (
            roots.map((root) => (
              <span key={root.id} className="chip">
                {root.kind === "directory" ? "📁" : "📄"} {root.name}
                <span className={root.permission === "granted" ? "text-emerald-400" : "text-amber-400"}>
                  {root.permission === "granted" ? " ✓ صلاحية" : " ⚠ يحتاج تجديد"}
                </span>
              </span>
            ))
          ) : (
            <p className="text-xs text-[var(--text-dim)]">لسه مفيش مصادر — اضغط «إضافة مجلد».</p>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <ImportButtons />
        </div>
      </div>
      {groups.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map(([folder, items]) => {
            const audio = items.filter((item) => item.kind === "audio");
            return (
              <div key={folder} className="surface tile-hover flex flex-col gap-2 p-4">
                <p className="flex items-center gap-2 truncate text-sm font-bold">
                  <Folder className="h-4 w-4 text-[var(--accent)]" /> {folder}
                </p>
                <p className="text-xs text-[var(--text-dim)]">
                  {items.length} ملف · {formatBytes(items.reduce((acc, item) => acc + item.size, 0))}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {["audio", "video", "image", "pdf"].map((kind) => {
                    const count = items.filter((item) => item.kind === kind).length;
                    if (!count) return null;
                    return (
                      <span key={kind} className="chip">
                        {KIND_LABEL[kind as MediaItem["kind"]]}: {count}
                      </span>
                    );
                  })}
                </div>
                {audio.length ? (
                  <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void playCollection(audio.map((item) => item.id), 0)}>
                    <Play className="h-3.5 w-3.5" /> تشغيل أغاني المجلد
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : (
        <EmptyState title="مفيش مجلدات مفهرسة" message="اختَر مجلد من جهازك، والتطبيق يقرأ الملفات في مكانها عبر File System Access API ويحفظ الصلاحية للمرات الجاية." action={<ImportButtons />} />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Links                                                               */
/* ------------------------------------------------------------------ */

export function LinksView() {
  const library = useApp((state) => state.library);
  const importLink = useApp((state) => state.importLink);
  const openItem = useApp((state) => state.openItem);
  const pushToast = useApp((state) => state.pushToast);
  const deleteItem = useApp((state) => state.deleteItem);
  const setView = useApp((state) => state.setView);
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [meta, setMeta] = useState<LinkMeta | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const links = library.filter((item) => item.source === "url" && !item.deletedAt);

  const resolve = async (raw: string): Promise<LinkMeta | null> => {
    const trimmed = raw.trim();
    if (!/^https?:\/\//i.test(trimmed)) {
      pushToast({ title: "رابط غير صالح", message: "الصق رابطاً يبدأ بـ http أو https", tone: "error", code: "ERR-7001" });
      return null;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/links/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      if (response.ok) {
        const data = (await response.json()) as LinkMeta;
        setMeta(data);
        return data;
      }
      throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      const detected = detectPlatform(trimmed);
      const fallback: LinkMeta = {
        url: trimmed,
        platform: detected.platform,
        title: platformFriendly(detected.platform),
        kind: detected.platform === "spotify" || detected.platform === "soundcloud" ? "audio" : "video",
        embedUrl: detected.embedUrl,
        direct: detected.platform === "direct",
        note: `تعذر استخراج البيانات من السيرفر (${String(error)}) — البيانات الأساسية معروضة من الرابط.`,
        formats: [],
      };
      setMeta(fallback);
      return fallback;
    } finally {
      setBusy(false);
    }
  };

  const playNow = async (raw: string) => {
    const info = await resolve(raw);
    if (!info) return;
    const item = await importLink(raw, info);
    if (!item) return;
    if (info.kind === "audio" && info.direct) {
      await openItem(item.id);
    } else if (info.kind === "pdf") {
      await openItem(item.id);
    } else if (info.kind === "image") {
      await openItem(item.id);
    } else {
      await openItem(item.id);
    }
    setView(info.kind === "audio" ? "music" : info.kind === "pdf" ? "documents" : info.kind === "image" ? "images" : "videos");
  };

  const download = async (raw: string, format?: LinkFormat) => {
    if (!format || !format.downloadable || !format.url) {
      pushToast({
        title: "التحميل المباشر غير متاح",
        message: "المنصة دي بتمنع التحميل من المتصفح (CORS/توقيع) — شغّل الرابط في المشغل أو نزّله من المنصة. الكود ERR-7003",
        tone: "warning",
        code: "ERR-7003",
      });
      return;
    }
    try {
      pushToast({ title: "بدأ التحميل", message: `${format.label} — ${format.sizeBytes ? formatBytes(format.sizeBytes) : ""}`, tone: "info" });
      const response = await fetch(raw);
      const blob = await response.blob();
      const { saveBlobToDisk } = await import("@/lib/fs");
      const name = `${(format.label || "media").replace(/[^\w\u0600-\u06FF.\- ]/g, "")}.${format.ext}`;
      await saveBlobToDisk(blob, name);
    } catch (error) {
      pushToast({ title: "فشل التحميل", message: String(error), tone: "error", code: "ERR-7003" });
    }
  };

  const detected = url ? detectPlatform(url) : { platform: "direct" };

  return (
    <div className="flex flex-col gap-4">
      <section className="surface flex flex-col gap-3 p-4 sm:p-5">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Link2 className="h-5 w-5 text-[var(--accent)]" /> الروابط والمنصات الخارجية
        </h2>
        <p className="text-xs leading-relaxed text-[var(--text-dim)]">
          الصق رابط YouTube / Spotify / SoundCloud / Vimeo / TikTok / X / Twitch / Dailymotion أو رابط ملف مباشر (MP4, MP3, PDF, صورة).
          التشغيل يبدأ فوراً في المشغل المناسب، والجودات بتظهر بحجمها الحقيقي، وتقدر تحفظ الرابط في المكتبة بلوجو المنصة الرسمي.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex min-w-[220px] flex-1 items-center gap-2">
            {url ? <PlatformLogo id={detected.platform} size={26} /> : null}
            <input
              ref={inputRef}
              className="field min-w-0 flex-1"
              placeholder="https://www.youtube.com/watch?v=…"
              value={url}
              inputMode="url"
              onChange={(event) => setUrl(event.target.value)}
              onPaste={() => setTimeout(() => void resolve(url), 400)}
            />
          </div>
          <button type="button" className="btn btn-primary" disabled={busy || !url} onClick={() => void playNow(url)}>
            {busy ? "جاري التحليل…" : "تشغيل فوري"}
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || !url}
            onClick={() =>
              void (async () => {
                const info = await resolve(url);
                if (!info) return;
                const item = await importLink(url, info);
                if (item) {
                  pushToast({ title: "تم حفظ الرابط", message: `${item.name} اتحفظ في المكتبة`, tone: "success" });
                  setUrl("");
                }
              })()
            }
          >
            <Plus className="h-4 w-4" /> حفظ في المكتبة
          </button>
        </div>

        {meta ? (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="surface-2 flex flex-col gap-3 p-3">
            <div className="flex flex-wrap items-center gap-3">
              <PlatformLogo id={meta.platform} size={44} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{meta.title ?? platformFriendly(meta.platform)}</p>
                <p className="truncate text-xs text-[var(--text-dim)]">
                  {meta.author ?? "—"} · {platformFriendly(meta.platform)}
                  {meta.duration ? ` · ${formatDuration(meta.duration)}` : ""}
                  {meta.direct ? " · رابط مباشر" : " · عبر مشغل المنصة"}
                </p>
              </div>
              <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void playNow(meta.url)}>
                <Play className="h-3.5 w-3.5" /> تشغيل
              </button>
            </div>
            {meta.note ? <p className="text-[11px] text-amber-300">{meta.note}</p> : null}
            {meta.formats?.length ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {(["video", "audio"] as const).map((kind) =>
                  meta.formats!
                    .filter((format) => format.kind === kind)
                    .map((format) => (
                      <div key={`${kind}-${format.id}`} className="surface flex items-center justify-between gap-2 p-2.5">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{format.label}</p>
                          <p className="text-[11px] text-[var(--text-dim)]">
                            {format.quality} · {format.sizeBytes ? `${format.estimated ? "~" : ""}${formatBytes(format.sizeBytes)}` : "الحجم غير معلن"} · {format.ext.toUpperCase()}
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn px-2.5 py-1 text-[11px]"
                          onClick={() => void download(meta.url, format)}
                          title={format.downloadable ? "تحميل" : "غير متاح للتحميل المباشر"}
                        >
                          <Download className="h-3.5 w-3.5" /> {format.downloadable ? "تحميل" : "تشغيل فقط"}
                        </button>
                      </div>
                    )),
                )}
              </div>
            ) : (
              <p className="text-[11px] text-[var(--text-dim)]">مفيش قائمة جودات متاحة لهذا الرابط — التشغيل هيتم مباشرة.</p>
            )}
          </motion.div>
        ) : null}
      </section>

      <section className="surface p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">الروابط المحفوظة ({links.length})</h3>
          {meta ? (
            <span className="chip">آخر تحليل: {platformFriendly(meta.platform)}</span>
          ) : null}
        </div>
        {links.length ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {links.map((item) => (
              <div key={item.id} className="surface-2 flex items-center gap-3 p-2.5">
                <PlatformLogo id={item.platform} size={40} />
                <button type="button" className="min-w-0 flex-1 text-start" onClick={() => void openItem(item.id)}>
                  <p className="truncate text-sm font-semibold">{item.name}</p>
                  <p className="truncate text-[11px] text-[var(--text-dim)]">{platformFriendly(item.platform ?? "direct")} · {KIND_LABEL[item.kind]}</p>
                </button>
                <IconButton label="تشغيل" onClick={() => void openItem(item.id)}>
                  <Play className="h-4 w-4" />
                </IconButton>
                <IconButton label="حذف" onClick={() => deleteItem(item.id)}>
                  <Trash2 className="h-4 w-4" />
                </IconButton>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-dim)]">لسه مفيش روابط محفوظة — الصق رابط واضغط «حفظ في المكتبة».</p>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Trash                                                               */
/* ------------------------------------------------------------------ */

export function TrashView() {
  const library = useApp((state) => state.library);
  const restoreItem = useApp((state) => state.restoreItem);
  const purgeItem = useApp((state) => state.purgeItem);
  const emptyTrash = useApp((state) => state.emptyTrash);
  const trashed = library.filter((item) => item.deletedAt);
  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Trash2 className="h-5 w-5 text-red-300" /> سلة المحذوفات
          </h2>
          <p className="text-xs text-[var(--text-dim)]">
            الحذف هنا بيشيل بيانات الملف ومصغراته ومراجعه في القوائم — والاسترجاع بيرجّعه زي ما كان.
          </p>
        </div>
        <button type="button" className="btn btn-danger" disabled={!trashed.length} onClick={() => void emptyTrash()}>
          تفريغ السلة ({trashed.length})
        </button>
      </div>
      {trashed.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {trashed.map((item) => (
            <div key={item.id} className="surface flex items-center gap-3 p-3">
              <Cover item={item} size={46} rounded={12} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{item.name}</p>
                <p className="text-[11px] text-[var(--text-dim)]">{KIND_LABEL[item.kind]} · {formatBytes(item.size)}</p>
              </div>
              <IconButton label="استرجاع" onClick={() => restoreItem(item.id)}>
                <RotateCcw className="h-4 w-4" />
              </IconButton>
              <IconButton label="حذف نهائي" onClick={() => void purgeItem(item.id)}>
                <Trash2 className="h-4 w-4" />
              </IconButton>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="السلة فاضية" message="أي ملف تحذفه من المكتبة بييجي هنا أولاً، وتقدر ترجّعه في أي وقت — أو تقول للمساعد «رجّع ملف [الاسم]»." />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Diagnostics helper export for the settings page                     */
/* ------------------------------------------------------------------ */

export function allDiagnosticCodes(): string[] {
  return DIAGNOSTIC_SPECS.map((spec) => spec.code);
}
