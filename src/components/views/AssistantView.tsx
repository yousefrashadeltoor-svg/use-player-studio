"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Bot, Brain, ChevronDown, Image as ImageIcon, Loader2, Paperclip, Send, Sparkles, Trash2, X } from "lucide-react";
import { useApp } from "@/lib/store";
import { knowledgeStats } from "@/lib/ai/knowledge";
import { AGENT_META } from "@/lib/ai/engine";
import { diagnosticCatalogSize } from "@/lib/telemetry";

const SUGGESTIONS = [
  "شغّل أي أغنية",
  "قوللي المكتبة فيها إيه",
  "اعمل قائمة اسمها مفضلتي",
  "غيّر الثيم لـ سايبر بانك",
  "اشرح ERR-3042",
  "ازاي التطبيق يشتغل أوفلاين؟",
];

export default function AssistantView() {
  const assistant = useApp((state) => state.assistant);
  const settings = useApp((state) => state.settings);
  const sendMessage = useApp((state) => state.sendMessage);
  const chooseOption = useApp((state) => state.chooseOption);
  const clearChat = useApp((state) => state.clearChat);
  const setSetting = useApp((state) => state.setSetting);
  const [text, setText] = useState("");
  const [image, setImage] = useState<{ name: string; blob: Blob; url: string } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    try {
      return knowledgeStats();
    } catch {
      return { patterns: 0, words: 0, megabytes: 0, intents: 0 };
    }
  }, []);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [assistant.messages.length, assistant.sending]);

  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url);
    },
    [image],
  );

  const submit = async (value?: string) => {
    const message = (value ?? text).trim();
    if (!message && !image) return;
    const payloadImage = image ? { name: image.name, blob: image.blob } : undefined;
    setText("");
    if (image) {
      URL.revokeObjectURL(image.url);
      setImage(null);
    }
    await sendMessage(message, payloadImage);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="surface flex flex-wrap items-center gap-3 p-4">
        <span
          className="grid h-11 w-11 place-items-center rounded-2xl text-white shadow-lg"
          style={{ background: "var(--grad-accent)", boxShadow: "0 14px 34px -14px var(--glow)" }}
        >
          <Bot className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-bold">المساعد الذكي المحلي</h2>
          <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">
            100% محلي بدون أي API · {stats.patterns.toLocaleString("ar-EG")} نمط أمر · {stats.words.toLocaleString("ar-EG")} كلمة ·
            ~{stats.megabytes}MB قاعدة معرفة · {stats.intents} نية · {diagnosticCatalogSize()} كود تشخيص
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className={`btn px-3 py-1.5 text-xs ${assistant.thinking ? "btn-primary" : ""}`}
            onClick={() => setSetting("aiThinking", !settings.aiThinking)}
            title="وضع التفكير: يعرض خطوات التحليل قبل التنفيذ"
          >
            <Brain className="h-3.5 w-3.5" /> Thinking {assistant.thinking ? "مفعّل" : "مقفول"}
          </button>
          <button type="button" className="btn px-3 py-1.5 text-xs" onClick={clearChat}>
            <Trash2 className="h-3.5 w-3.5" /> مسح الشات
          </button>
        </div>
      </div>

      <div className="surface flex min-h-[420px] flex-1 flex-col gap-3 p-3 sm:p-4">
        <div ref={listRef} className="scroll-thin flex max-h-[54dvh] min-h-[280px] flex-1 flex-col gap-3 overflow-y-auto pe-1">
          {!assistant.messages.length ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <span className="grid h-16 w-16 place-items-center rounded-full text-white" style={{ background: "var(--grad-accent)" }}>
                <Sparkles className="h-7 w-7" />
              </span>
              <h3 className="text-lg font-bold">أهلًا! أنا مساعد USE PLAYER</h3>
              <p className="max-w-lg text-sm leading-relaxed text-[var(--text-dim)]">
                بفهم مصري وعامية وفرانكو، بأخطاء إملائية كمان. جرّب: «شغّل أغنية لـ [فنان]»، «خليها تكرار»، «رجّع ملف [الاسم]»،
                «غيّر غلاف [الأغنية]» وبعدها ابعت الصورة، أو اسألني عن أي كود خطأ.
              </p>
            </div>
          ) : null}

          {assistant.messages.map((message) => (
            <motion.div
              key={message.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${message.role === "user" ? "justify-start" : "justify-end"}`}
            >
              <div
                className={`surface-2 max-w-[92%] px-3.5 py-2.5 text-sm leading-relaxed sm:max-w-[78%] ${
                  message.role === "user" ? "border-[var(--accent)]" : ""
                }`}
                style={{ borderRadius: 18 }}
              >
                {message.imageName ? (
                  <p className="mb-1 flex items-center gap-1.5 text-[11px] text-[var(--text-dim)]">
                    <ImageIcon className="h-3.5 w-3.5" /> {message.imageName}
                  </p>
                ) : null}
                <p className="whitespace-pre-wrap break-any">{message.text}</p>

                {message.thinking?.length && assistant.thinking ? (
                  <details className="mt-2 text-[11px] text-[var(--text-dim)]">
                    <summary className="flex items-center gap-1 font-bold text-[var(--accent)]">
                      <ChevronDown className="h-3.5 w-3.5" /> خطوات التفكير ({message.thinking.length})
                    </summary>
                    <ol className="mt-2 flex flex-col gap-1.5 border-s border-[var(--line)] ps-3">
                      {message.thinking.map((step, index) => (
                        <li key={index} className="break-any leading-relaxed">
                          {step}
                        </li>
                      ))}
                    </ol>
                  </details>
                ) : null}

                {message.actionSummary ? (
                  <p className="mt-1.5 text-[10px] text-[var(--text-dim)]">⚙️ {message.actionSummary}</p>
                ) : null}

                {message.choices?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {message.choices.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        className="btn px-3 py-1.5 text-xs"
                        onClick={() => void chooseOption(choice)}
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </motion.div>
          ))}

          <AnimatePresence>
            {assistant.sending ? (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex justify-end">
                <div className="surface-2 flex items-center gap-2 px-4 py-2.5 text-sm">
                  <Loader2 className="h-4 w-4 animate-spin text-[var(--accent)]" /> بفكر…
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {assistant.choices?.length ? (
          <div className="surface-2 flex flex-wrap items-center gap-2 p-2.5">
            <span className="text-xs text-[var(--text-dim)]">اختر:</span>
            {assistant.choices.map((choice) => (
              <button key={choice.value} type="button" className="btn px-3 py-1.5 text-xs" onClick={() => void chooseOption(choice)}>
                {choice.label}
              </button>
            ))}
          </div>
        ) : null}

        {assistant.pending ? (
          <div className="surface-2 flex flex-wrap items-center justify-between gap-2 p-2.5 text-xs">
            <span>📸 مستني صورة غلاف لـ «{assistant.pending.name}» — ارفعها من زر الكليبس.</span>
            <button type="button" className="btn px-2.5 py-1 text-[11px]" onClick={() => void sendMessage("الغي")}>
              إلغاء الطلب
            </button>
          </div>
        ) : null}

        {image ? (
          <div className="surface-2 flex items-center gap-3 p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.name} className="h-14 w-14 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{image.name}</p>
              <p className="text-[11px] text-[var(--text-dim)]">جاهزة للإرسال للمساعد</p>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="إزالة الصورة"
              onClick={() => {
                URL.revokeObjectURL(image.url);
                setImage(null);
              }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
          {SUGGESTIONS.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className="chip shrink-0"
              onClick={() => void submit(suggestion)}
              disabled={assistant.sending}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <div className="flex items-end gap-2">
          <button
            type="button"
            className="icon-btn surface-2 h-11 w-11"
            aria-label="إرفاق صورة"
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip className="h-5 w-5" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              if (image) URL.revokeObjectURL(image.url);
              setImage({ name: file.name, blob: file, url: URL.createObjectURL(file) });
              event.target.value = "";
            }}
          />
          <textarea
            className="field min-h-[46px] flex-1 resize-none py-2.5"
            rows={1}
            placeholder="اكتب أمرك… مثال: شغّل أغنية لـ فيروز وبعدين خليها تكرار"
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void submit();
              }
            }}
          />
          <button
            type="button"
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-white disabled:opacity-50"
            style={{ background: "var(--grad-accent)" }}
            aria-label="إرسال"
            disabled={assistant.sending || (!text.trim() && !image)}
            onClick={() => void submit()}
          >
            {assistant.sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5" />}
          </button>
        </div>
        <p className="text-center text-[10px] text-[var(--text-dim)]">
          تطوير {AGENT_META.developer} · المعالجة كلها على جهازك — مفيش أي رسالة بتسيب المتصفح (إلا سجل التشخيص الاختياري).
        </p>
      </div>
    </div>
  );
}

/** Draggable floating assistant orb available on every page. */
export function AssistantOrb() {
  const setView = useApp((state) => state.setView);
  const sending = useApp((state) => state.assistant.sending);
  const [pos, setPos] = useState({ x: 18, y: 0 });

  useEffect(() => {
    setPos((current) => ({ ...current, y: Math.max(16, window.innerHeight - 190) }));
    const onResize = () => setPos((current) => ({ x: Math.min(current.x, window.innerWidth - 70), y: Math.min(current.y, window.innerHeight - 120) }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  return (
    <motion.button
      type="button"
      drag
      dragMomentum={false}
      onDrag={(_, info) => setPos((current) => ({ x: current.x + info.delta.x, y: current.y + info.delta.y }))}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.92 }}
      onClick={() => setView("assistant")}
      className="pulse-glow fixed z-[75] grid h-14 w-14 place-items-center rounded-full text-white shadow-2xl"
      style={{ left: pos.x, top: pos.y, background: "var(--grad-accent)", boxShadow: "0 16px 40px -12px var(--glow)" }}
      aria-label="المساعد الذكي"
      title="اسحبني في أي مكان — اضغط لفتح المساعد"
    >
      {sending ? <Loader2 className="h-6 w-6 animate-spin" /> : <Bot className="h-6 w-6" />}
    </motion.button>
  );
}
