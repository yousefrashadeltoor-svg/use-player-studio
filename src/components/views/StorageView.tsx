"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { CheckCircle2, Database, Eraser, FolderKey, HardDrive, RefreshCw, ShieldCheck, Trash2, XCircle } from "lucide-react";
import { useApp } from "@/lib/store";
import { formatBytes, formatDate } from "@/lib/format";
import { blobDel, idbKeys, opfsAvailable, requestPersistentStorage, storageEstimate } from "@/lib/persist";
import { fsAccessSupported } from "@/lib/fs";
import { supportsCanvasCapture } from "@/lib/videoExport";
import { reportDiagnostic } from "@/lib/telemetry";
import { IconButton } from "@/components/ui";

export default function StorageView() {
  const storage = useApp((state) => state.storage);
  const roots = useApp((state) => state.roots);
  const refreshStorage = useApp((state) => state.refreshStorage);
  const refreshRootPermissions = useApp((state) => state.refreshRootPermissions);
  const requestPersist = useApp((state) => state.requestPersist);
  const detachRoot = useApp((state) => state.detachRoot);
  const pushToast = useApp((state) => state.pushToast);
  const library = useApp((state) => state.library);
  const [blobKeys, setBlobKeys] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const loadBlobs = async () => {
    const keys = await idbKeys("blobs");
    setBlobKeys(keys);
  };

  useEffect(() => {
    void refreshStorage();
    void loadBlobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [capabilities] = useState(() => ({
    fsAccess: typeof navigator !== "undefined" && fsAccessSupported(),
    opfs: opfsAvailable(),
    capture: supportsCanvasCapture(),
    mediaSession: typeof navigator !== "undefined" && "mediaSession" in navigator,
    serviceWorker: typeof navigator !== "undefined" && "serviceWorker" in navigator,
    webAudio: typeof window !== "undefined" && Boolean(window.AudioContext),
  }));

  const percent = storage.quota > 0 ? Math.min(100, (storage.usage / storage.quota) * 100) : 0;
  const thumbs = blobKeys.filter((key) => key.startsWith("thumb:"));
  const covers = blobKeys.filter((key) => key.startsWith("cover:") || key.startsWith("playlist-cover:"));
  const trashed = library.filter((item) => item.deletedAt).length;

  const clearThumbs = async () => {
    setBusy(true);
    for (const key of thumbs) await blobDel(key);
    await loadBlobs();
    await refreshStorage();
    setBusy(false);
    pushToast({
      title: "تم مسح المصغرات",
      message: `${thumbs.length} صورة مصغرة — تقدر تعيد الفهرسة لتوليدها تاني`,
      tone: "success",
    });
  };

  const testOpfs = async () => {
    setBusy(true);
    try {
      const available = opfsAvailable();
      if (!available) {
        reportDiagnostic("STORAGE_OPFS_FAILED");
        pushToast({ title: "OPFS غير متاح", message: "المتصفح في وضع خاص غالباً", tone: "warning", code: "ERR-8003" });
        return;
      }
      const root = await navigator.storage.getDirectory();
      const handle = await root.getFileHandle("use-player-selftest.txt", { create: true });
      const writable = await handle.createWritable();
      await writable.write(`USE PLAYER self-test ${new Date().toISOString()}`);
      await writable.close();
      const file = await handle.getFile();
      const text = await file.text();
      await root.removeEntry("use-player-selftest.txt");
      pushToast({ title: "OPFS يعمل بكفاءة", message: `قراءة/كتابة ناجحة (${text.length} حرف)`, tone: "success" });
    } catch (error) {
      reportDiagnostic("STORAGE_OPFS_FAILED", { message: String(error) });
      pushToast({ title: "فشل اختبار OPFS", message: String(error), tone: "error", code: "ERR-8003" });
    } finally {
      setBusy(false);
    }
  };

  const recheck = async () => {
    setBusy(true);
    const est = await storageEstimate();
    await refreshStorage();
    await loadBlobs();
    setBusy(false);
    pushToast({
      title: "تم فحص المساحة",
      message: `${formatBytes(est.usage)} مستخدم من ${formatBytes(est.quota)}`,
      tone: "info",
    });
  };

  const capabilityRows: { label: string; ok: boolean; note: string }[] = [
    { label: "File System Access API", ok: capabilities.fsAccess, note: "فتح الملفات في مكانها + حفظ الصلاحية للوصول التلقائي" },
    { label: "OPFS (Origin Private File System)", ok: capabilities.opfs, note: "تخزين خاص سريع للملفات والكاش" },
    { label: "التخزين الدائم (persist)", ok: storage.persisted, note: "المتصفح مش هيمسح البيانات تلقائياً" },
    { label: "Service Worker (أوفلاين)", ok: capabilities.serviceWorker, note: "تخزين نواة التطبيق للعمل بدون إنترنت" },
    { label: "Canvas Capture + MediaRecorder", ok: capabilities.capture, note: "تصدير الفيديو المعدّل بالفلاتر" },
    { label: "Web Audio API", ok: capabilities.webAudio, note: "المعادل الصوتي 10 نطاقات والموجات الصوتية" },
    { label: "Media Session API", ok: capabilities.mediaSession, note: "التحكم من شاشة القفل والاستمرار في الخلفية" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className="surface flex flex-col gap-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <HardDrive className="h-5 w-5 text-[var(--accent)]" /> التخزين والصلاحيات
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn px-3 py-1.5 text-xs" disabled={busy} onClick={() => void recheck()}>
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} /> إعادة الفحص
            </button>
            <button type="button" className="btn btn-primary px-3 py-1.5 text-xs" onClick={() => void requestPersist()}>
              <ShieldCheck className="h-3.5 w-3.5" /> طلب تخزين دائم
            </button>
          </div>
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-bold">المستخدم: {formatBytes(storage.usage)}</span>
            <span className="text-[var(--text-dim)]">
              المتاح للتطبيق: {formatBytes(storage.quota)} · المتبقي {formatBytes(Math.max(0, storage.quota - storage.usage))}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-[var(--track)]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percent}%` }}
              transition={{ type: "spring", stiffness: 90, damping: 20 }}
              className="h-full rounded-full"
              style={{ background: "var(--grad-accent)" }}
            />
          </div>
          <p className="mt-2 text-[11px] text-[var(--text-dim)]">
            الرقم ده بيشمل الكاش والتخزين المحلي للمتصفح. ملفاتك الأصلية مش بتتنسخ ومش بتتحسب هنا لأن التطبيق بيقرأها من مكانها.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "صور مصغرة", value: thumbs.length, icon: <Database className="h-4 w-4" /> },
            { label: "أغلفة محفوظة", value: covers.length, icon: <FolderKey className="h-4 w-4" /> },
            { label: "في سلة المحذوفات", value: trashed, icon: <Trash2 className="h-4 w-4" /> },
          ].map((card) => (
            <div key={card.label} className="surface-2 flex items-center gap-3 p-3">
              <span className="grid h-9 w-9 place-items-center rounded-full text-white" style={{ background: "var(--grad-accent)" }}>
                {card.icon}
              </span>
              <div>
                <p className="text-lg font-black tabular-nums">{card.value}</p>
                <p className="text-[11px] text-[var(--text-dim)]">{card.label}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn px-3 py-1.5 text-xs" disabled={busy || !thumbs.length} onClick={() => void clearThumbs()}>
            <Eraser className="h-3.5 w-3.5" /> مسح المصغرات فقط ({thumbs.length})
          </button>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void testOpfs()}>
            <Database className="h-3.5 w-3.5" /> اختبار OPFS
          </button>
        </div>
      </section>

      <section className="surface flex flex-col gap-3 p-4 sm:p-5">
        <h3 className="text-base font-bold">قدرات المتصفح الحالي</h3>
        <div className="grid gap-2 sm:grid-cols-2">
          {capabilityRows.map((row) => (
            <div key={row.label} className="surface-2 flex items-start gap-3 p-3">
              {row.ok ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              ) : (
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold">{row.label}</p>
                <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">{row.note}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="surface flex flex-col gap-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold">صلاحيات الملفات والمجلدات</h3>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void refreshRootPermissions(true)}>
            <ShieldCheck className="h-3.5 w-3.5" /> تجديد كل الصلاحيات
          </button>
        </div>
        {roots.length ? (
          <div className="grid gap-2 sm:grid-cols-2">
            {roots.map((root) => (
              <div key={root.id} className="surface-2 flex items-start gap-3 p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl text-white" style={{ background: "var(--grad-accent)" }}>
                  {root.kind === "directory" ? <FolderKey className="h-4 w-4" /> : <Database className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{root.name}</p>
                  <p className="text-[11px] text-[var(--text-dim)]">
                    {root.kind === "directory" ? "مجلد" : "ملف"} · أُضيف {formatDate(root.addedAt)} ·{" "}
                    {root.permission === "granted" ? (
                      <span className="text-emerald-400">وصول تلقائي مفعّل ✓</span>
                    ) : root.permission === "prompt" ? (
                      <span className="text-amber-400">يحتاج تجديد صلاحية</span>
                    ) : (
                      <span className="text-red-400">صلاحية مرفوضة</span>
                    )}
                  </p>
                </div>
                <IconButton label="تجديد الصلاحية" onClick={() => void refreshRootPermissions(true)}>
                  <RefreshCw className="h-4 w-4" />
                </IconButton>
                <IconButton label="فصل المصدر" onClick={() => void detachRoot(root.id)}>
                  <XCircle className="h-4 w-4" />
                </IconButton>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[var(--text-dim)]">
            لسه مفيش مصادر مفهرسة. من الصفحة الرئيسية اضغط «فهرسة مجلد كامل» — التطبيق هيطلب صلاحية القراءة مرة واحدة ويحفظها
            (FileSystemHandle في IndexedDB + Persistent Storage) للوصول التلقائي في المرات الجاية.
          </p>
        )}
        <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
          عند إعادة تشغيل المتصفح قد يحتاج الوصول لضغطة واحدة «تجديد كل الصلاحيات» (سياسة أمان المتصفحات تمنع التجديد بدون تفاعل).
        </p>
      </section>
    </div>
  );
}
