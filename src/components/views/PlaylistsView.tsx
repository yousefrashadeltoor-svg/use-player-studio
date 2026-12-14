"use client";

import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Copy,
  GripVertical,
  ListMusic,
  Pencil,
  Play,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { formatBytes, formatDuration } from "@/lib/format";
import type { MediaItem, Playlist } from "@/lib/types";
import { Cover, EmptyState, IconButton, Modal, PlaylistArt, kindIcon } from "@/components/ui";

export default function PlaylistsView() {
  const playlists = useApp((state) => state.playlists);
  const library = useApp((state) => state.library);
  const createPlaylist = useApp((state) => state.createPlaylist);
  const updatePlaylist = useApp((state) => state.updatePlaylist);
  const deletePlaylist = useApp((state) => state.deletePlaylist);
  const duplicatePlaylist = useApp((state) => state.duplicatePlaylist);
  const addToPlaylist = useApp((state) => state.addToPlaylist);
  const removeFromPlaylist = useApp((state) => state.removeFromPlaylist);
  const reorderPlaylist = useApp((state) => state.reorderPlaylist);
  const playCollection = useApp((state) => state.playCollection);
  const setCover = useApp((state) => state.setCover);
  const pushToast = useApp((state) => state.pushToast);

  const [selectedId, setSelectedId] = useState<string | null>(playlists[0]?.id ?? null);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const selected = useMemo(
    () => playlists.find((playlist) => playlist.id === selectedId) ?? playlists[0] ?? null,
    [playlists, selectedId],
  );
  const items = useMemo(() => {
    if (!selected) return [] as MediaItem[];
    return selected.itemIds
      .map((id) => library.find((item) => item.id === id))
      .filter((item): item is MediaItem => Boolean(item) && !item?.deletedAt);
  }, [selected, library]);
  const audioIds = items.filter((item) => item.kind === "audio").map((item) => item.id);
  const totalDuration = items.reduce((acc, item) => acc + item.duration, 0);
  const totalSize = items.reduce((acc, item) => acc + item.size, 0);

  const handleDrop = (targetIndex: number) => {
    if (!selected || dragIndex === null || dragIndex === targetIndex) return;
    const ordered = [...items.map((item) => item.id)];
    const [moved] = ordered.splice(dragIndex, 1);
    ordered.splice(targetIndex, 0, moved);
    reorderPlaylist(selected.id, ordered);
    setDragIndex(null);
  };

  const openEdit = (playlist: Playlist) => {
    setEditName(playlist.name);
    setEditDescription(playlist.description);
    setEditOpen(true);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center justify-between gap-2 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <ListMusic className="h-5 w-5 text-[var(--accent)]" /> قوائم التشغيل
          </h2>
          <p className="text-xs text-[var(--text-dim)]">
            إنشاء، تكرار، تعديل الاسم والغلاف، إضافة/إزالة، وترتيب بالسحب والإفلات — كل ده بيتحفظ تلقائياً.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> قائمة جديدة
        </button>
      </div>

      {!playlists.length ? (
        <EmptyState
          title="مفيش قوائم تشغيل"
          message="اعمل قائمة زي «مفضلتي» أو «روقان بالليل»، وضيف فيها أغاني بالترتيب اللي يعجبك — أو قول للمساعد: «اعمل قائمة اسمها مفضلتي وضيف فيها [اسم الأغنية]»."
          action={
            <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" /> إنشاء أول قائمة
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
          <div className="flex flex-col gap-3">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
              {playlists.map((playlist) => {
                const active = selected?.id === playlist.id;
                const count = playlist.itemIds.length;
                return (
                  <motion.div
                    key={playlist.id}
                    layout
                    whileHover={{ y: -3 }}
                    className={`surface tile-hover flex flex-col gap-3 p-3 ${active ? "ring-1 ring-[var(--accent)]" : ""}`}
                    onClick={() => setSelectedId(playlist.id)}
                  >
                    <div className="flex items-center gap-3">
                      <PlaylistArt playlist={playlist} size={64} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold">{playlist.name}</p>
                        <p className="truncate text-[11px] text-[var(--text-dim)]">
                          {count} عنصر{playlist.description ? ` · ${playlist.description}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        className="btn px-2.5 py-1 text-[11px]"
                        disabled={!count}
                        onClick={(event) => {
                          event.stopPropagation();
                          const ids = playlist.itemIds.filter((id) => library.some((item) => item.id === id && item.kind === "audio"));
                          if (ids.length) {
                            setSelectedId(playlist.id);
                            void playCollection(ids, 0);
                          } else {
                            pushToast({ title: "القائمة مفيهاش أغاني", message: "ضيف عناصر صوتية الأول", tone: "info" });
                          }
                        }}
                      >
                        <Play className="h-3.5 w-3.5" /> تشغيل
                      </button>
                      <button
                        type="button"
                        className="btn px-2.5 py-1 text-[11px]"
                        onClick={(event) => {
                          event.stopPropagation();
                          const copy = duplicatePlaylist(playlist.id);
                          if (copy) {
                            setSelectedId(copy.id);
                            pushToast({ title: "تم تكرار القائمة", message: copy.name, tone: "success" });
                          }
                        }}
                      >
                        <Copy className="h-3.5 w-3.5" /> تكرار
                      </button>
                      <button
                        type="button"
                        className="btn px-2.5 py-1 text-[11px]"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedId(playlist.id);
                          openEdit(playlist);
                        }}
                      >
                        <Pencil className="h-3.5 w-3.5" /> تعديل
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger px-2.5 py-1 text-[11px]"
                        onClick={(event) => {
                          event.stopPropagation();
                          deletePlaylist(playlist.id);
                          pushToast({ title: "تم حذف القائمة", message: playlist.name, tone: "info" });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> حذف
                      </button>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {selected ? (
            <div className="surface flex min-h-0 flex-col gap-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <PlaylistArt playlist={selected} size={72} rounded={20} />
                  <div className="min-w-0">
                    <p className="truncate text-base font-black">{selected.name}</p>
                    <p className="text-[11px] text-[var(--text-dim)]">
                      {items.length} عنصر · {formatDuration(totalDuration, true)} · {formatBytes(totalSize)}
                    </p>
                    {selected.description ? <p className="mt-1 text-xs text-[var(--text-dim)]">{selected.description}</p> : null}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <label className="btn cursor-pointer px-2.5 py-1 text-[11px]">
                    غلاف
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        if (file) void setCover({ kind: "playlist", id: selected.id }, file);
                      }}
                    />
                  </label>
                  <button type="button" className="btn btn-primary px-2.5 py-1 text-[11px]" disabled={!audioIds.length} onClick={() => void playCollection(audioIds, 0)}>
                    <Play className="h-3.5 w-3.5" /> تشغيل الكل
                  </button>
                  <button type="button" className="btn px-2.5 py-1 text-[11px]" onClick={() => setAddOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> إضافة عناصر
                  </button>
                </div>
              </div>

              {items.length ? (
                <div className="scroll-thin flex max-h-[58dvh] min-h-0 flex-col gap-1.5 overflow-y-auto pe-1">
                  <AnimatePresence initial={false}>
                    {items.map((item, index) => (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 24 }}
                        draggable
                        onDragStart={() => setDragIndex(index)}
                        onDragOver={(event) => event.preventDefault()}
                        onDrop={() => handleDrop(index)}
                        onDragEnd={() => setDragIndex(null)}
                        className={`surface-2 flex items-center gap-2.5 p-2 ${dragIndex === index ? "opacity-50" : ""}`}
                      >
                        <span className="cursor-grab text-[var(--text-dim)]" title="اسحب لإعادة الترتيب">
                          <GripVertical className="h-4 w-4" />
                        </span>
                        <span className="w-5 text-center text-[11px] font-bold tabular-nums text-[var(--text-dim)]">{index + 1}</span>
                        <Cover item={item} size={42} rounded={12} showPlay onClick={() => void useApp.getState().openItem(item.id)} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{item.name}</p>
                          <p className="truncate text-[11px] text-[var(--text-dim)]">
                            {item.artist ?? kindIcon(item.kind) as unknown as string}
                            {item.duration ? ` · ${formatDuration(item.duration)}` : ""}
                          </p>
                        </div>
                        <IconButton
                          label="شيل من القائمة"
                          onClick={() => {
                            removeFromPlaylist(selected.id, item.id);
                            pushToast({ title: "تمت الإزالة", message: `${item.name} خرج من ${selected.name}`, tone: "info", timeout: 2200 });
                          }}
                        >
                          <X className="h-4 w-4" />
                        </IconButton>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              ) : (
                <div className="surface-2 flex flex-col items-center gap-2 p-6 text-center">
                  <ListMusic className="h-8 w-8 text-[var(--accent)]" />
                  <p className="text-sm font-bold">القائمة فاضية</p>
                  <p className="max-w-sm text-xs text-[var(--text-dim)]">اضغط «إضافة عناصر» واختَر من مكتبتك، وبعدها اسحب العناصر لترتيبها.</p>
                  <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => setAddOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> إضافة عناصر
                  </button>
                </div>
              )}
              <p className="text-[11px] text-[var(--text-dim)]">
                💡 اسحب أي عنصر وأفلته في مكانه الجديد لإعادة الترتيب. الترتيب الجديد بيتحفظ فوراً ويستخدمه المساعد الذكي كذلك.
              </p>
            </div>
          ) : null}
        </div>
      )}

      {/* create */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="قائمة تشغيل جديدة"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setCreateOpen(false)}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const playlist = createPlaylist(newName, [], newDescription);
                setSelectedId(playlist.id);
                setNewName("");
                setNewDescription("");
                setCreateOpen(false);
                pushToast({ title: "تم إنشاء القائمة", message: playlist.name, tone: "success" });
              }}
            >
              إنشاء
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">اسم القائمة</span>
            <input className="field" value={newName} onChange={(event) => setNewName(event.target.value)} placeholder="مفضلتي" autoFocus />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">وصف (اختياري)</span>
            <input className="field" value={newDescription} onChange={(event) => setNewDescription(event.target.value)} placeholder="أغاني رايقة للّيل" />
          </label>
        </div>
      </Modal>

      {/* edit */}
      <Modal
        open={editOpen && Boolean(selected)}
        onClose={() => setEditOpen(false)}
        title={`تعديل: ${selected?.name ?? ""}`}
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={() => setEditOpen(false)}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                if (!selected) return;
                updatePlaylist(selected.id, { name: editName.trim() || selected.name, description: editDescription });
                setEditOpen(false);
                pushToast({ title: "تم تحديث القائمة", tone: "success" });
              }}
            >
              حفظ
            </button>
          </div>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">الاسم</span>
            <input className="field" value={editName} onChange={(event) => setEditName(event.target.value)} />
          </label>
          <label className="flex flex-col gap-1 text-xs">
            <span className="text-[var(--text-dim)]">الوصف</span>
            <input className="field" value={editDescription} onChange={(event) => setEditDescription(event.target.value)} />
          </label>
        </div>
      </Modal>

      {/* add items */}
      <AddItemsModal
        open={addOpen && Boolean(selected)}
        onClose={() => setAddOpen(false)}
        playlist={selected}
        library={library}
        onAdd={(ids) => {
          if (!selected) return;
          addToPlaylist(selected.id, ids);
          pushToast({ title: "تمت الإضافة", message: `${ids.length} عنصر لـ ${selected.name}`, tone: "success" });
          setAddOpen(false);
        }}
      />
    </div>
  );
}

function AddItemsModal({
  open,
  onClose,
  playlist,
  library,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  playlist: Playlist | null;
  library: MediaItem[];
  onAdd: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const available = library
    .filter((item) => !item.deletedAt && !(playlist?.itemIds ?? []).includes(item.id))
    .filter((item) => (query ? item.name.toLowerCase().includes(query.toLowerCase()) : true))
    .slice(0, 200);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`إضافة عناصر إلى ${playlist?.name ?? ""}`}
      wide
      footer={
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-[var(--text-dim)]">تم اختيار {picked.length}</span>
          <div className="flex gap-2">
            <button type="button" className="btn" onClick={onClose}>
              إلغاء
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!picked.length}
              onClick={() => {
                onAdd(picked);
                setPicked([]);
              }}
            >
              إضافة المحدد
            </button>
          </div>
        </div>
      }
    >
      <div className="flex flex-col gap-3">
        <input ref={inputRef} className="field" placeholder="ابحث في المكتبة…" value={query} onChange={(event) => setQuery(event.target.value)} />
        <div className="grid gap-2 sm:grid-cols-2">
          {available.map((item) => {
            const active = picked.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPicked((current) => (active ? current.filter((id) => id !== item.id) : [...current, item.id]))}
                className={`surface-2 flex items-center gap-2.5 p-2 text-start ${active ? "ring-1 ring-[var(--accent)]" : ""}`}
              >
                <Cover item={item} size={40} rounded={10} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{item.name}</span>
                  <span className="block truncate text-[11px] text-[var(--text-dim)]">{item.artist ?? item.ext.toUpperCase()}</span>
                </span>
                <span className="text-[11px] font-bold text-[var(--accent)]">{active ? "✓" : "+"}</span>
              </button>
            );
          })}
          {!available.length ? <p className="text-xs text-[var(--text-dim)]">مفيش عناصر متاحة — كل المكتبة موجودة في القائمة أو المكتبة فاضية.</p> : null}
        </div>
      </div>
    </Modal>
  );
}
