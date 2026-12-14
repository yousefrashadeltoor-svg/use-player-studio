"use client";

import { useState, type CSSProperties } from "react";
import { motion } from "motion/react";
import {
  Bot,
  Brain,
  Code2,
  FileText,
  Film,
  Info,
  Palette,
  ScanText,
  Settings2,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import { useApp } from "@/lib/store";
import { MIXES, THEMES, buildThemeVars, mixOf, themeOf, type ThemeDef } from "@/lib/themes";
import { FILTERS } from "@/lib/filters";
import { formatBytes, formatClock } from "@/lib/format";
import { DIAGNOSTIC_SPECS, allCodes, explainCode } from "@/lib/diagnostics";
import { TECH_STACK } from "@/lib/brandLogos";
import type { Settings } from "@/lib/types";
import { IconButton, RangeSlider } from "@/components/ui";
import { knowledgeStats } from "@/lib/ai/knowledge";

/* ------------------------------------------------------------------ */
/* Live mini music-player preview (shown above every theme / mix)      */
/* ------------------------------------------------------------------ */

function MusicMiniPreview({
  theme,
  mix,
  intensity = 1,
  size = "md",
}: {
  theme: ThemeDef;
  mix: string;
  intensity?: number;
  size?: "sm" | "md";
}) {
  const vars = buildThemeVars(theme.id, mix, intensity);
  const colorMix = mixOf(mix);
  const height = size === "sm" ? 86 : 104;
  return (
    <div
      data-layout={theme.layout}
      className="relative w-full overflow-hidden"
      style={{ ...(vars as CSSProperties), height, borderRadius: 18, background: vars["--grad-bg"], border: "1px solid var(--line)" }}
    >
      <div
        className="absolute inset-0"
        style={{ background: "var(--surface)", backdropFilter: `blur(${theme.layout === "glass" ? 12 : 0}px)` }}
      />
      <div className="relative flex h-full items-center gap-2.5 p-2.5" style={{ color: "var(--text)", fontFamily: "var(--font)" }}>
        <div
          className="relative grid shrink-0 place-items-center rounded-full"
          style={{
            width: size === "sm" ? 46 : 56,
            height: size === "sm" ? 46 : 56,
            background: `conic-gradient(from 0deg, #0b0b0f, #333 45%, #0b0b0f 70%)`,
            border: "1px solid var(--line)",
          }}
        >
          <div
            className="rounded-full"
            style={{ width: size === "sm" ? 20 : 26, height: size === "sm" ? 20 : 26, background: `linear-gradient(135deg, ${colorMix.a}, ${colorMix.b})` }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-extrabold" style={{ fontSize: size === "sm" ? 11 : 13 }}>
            {theme.name}
          </p>
          <p className="truncate" style={{ fontSize: 9, color: "var(--text-dim)" }}>
            {colorMix.name} · {theme.nameEn}
          </p>
          <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full" style={{ background: "var(--track)" }}>
            <div className="h-full w-2/3 rounded-full" style={{ background: "var(--grad-accent)" }} />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <span className="grid place-items-center rounded-full" style={{ width: 18, height: 18, background: "var(--grad-accent)", color: "#fff", fontSize: 8 }}>
              ▶
            </span>
            <span style={{ fontSize: 8, color: "var(--text-dim)" }}>1:24</span>
            <span className="ms-auto flex gap-1">
              {[0, 1, 2, 3, 4].map((bar) => (
                <span
                  key={bar}
                  style={{
                    width: 2.5,
                    height: 5 + ((bar * 7) % 12),
                    borderRadius: 2,
                    background: "var(--grad-accent)",
                    alignSelf: "flex-end",
                  }}
                />
              ))}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Controls                                                            */
/* ------------------------------------------------------------------ */

function Switch({ checked, onChange, label }: { checked: boolean; onChange: (value: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className="relative h-6 w-11 shrink-0 rounded-full transition-colors"
      style={{ background: checked ? "var(--grad-accent)" : "var(--track)" }}
    >
      <motion.span
        layout
        transition={{ type: "spring", stiffness: 420, damping: 28 }}
        className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow"
        style={{ left: checked ? 22 : 2 }}
      />
    </button>
  );
}

function SettingRow({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="surface-2 flex items-center justify-between gap-3 p-3">
      <div className="min-w-0">
        <p className="text-sm font-semibold">{title}</p>
        {hint ? <p className="text-[11px] leading-relaxed text-[var(--text-dim)]">{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="surface flex flex-col gap-3 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base font-bold">
        <span className="grid h-8 w-8 place-items-center rounded-xl text-white" style={{ background: "var(--grad-accent)" }}>
          {icon}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Settings view                                                       */
/* ------------------------------------------------------------------ */

export default function SettingsView() {
  const settings = useApp((state) => state.settings);
  const setSetting = useApp((state) => state.setSetting);
  const setView = useApp((state) => state.setView);
  const diagnostics = useApp((state) => state.diagnostics);
  const explainError = useApp((state) => state.explainError);
  const storage = useApp((state) => state.storage);
  const [previewMix, setPreviewMix] = useState(settings.mix);

  const set = <K extends keyof Settings>(key: K, value: Settings[K]) => setSetting(key, value);

  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Settings2 className="h-5 w-5 text-[var(--accent)]" /> الإعدادات
          </h2>
          <p className="text-xs text-[var(--text-dim)]">كل التخصيصات محفوظة تلقائياً على جهازك وتعمل أوفلاين.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setView("tech")}>
          <Code2 className="h-4 w-4" /> التقنيات والمعلومات
        </button>
      </div>

      {/* themes */}
      <Section icon={<Palette className="h-4 w-4" />} title="الثيمات — تغيير هيكلي كامل + معاينة حية">
        <p className="text-xs leading-relaxed text-[var(--text-dim)]">
          كل ثيم بيغيّر الحواف والظلال والخطوط والبلور وتوزيع العناصر، مش مجرد ألوان. فوق كل ثيم فيه معاينة حية لمشغل الموسيقى.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {THEMES.map((theme) => {
            const active = settings.theme === theme.id;
            return (
              <motion.button
                key={theme.id}
                type="button"
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => set("theme", theme.id)}
                className={`surface-2 flex flex-col gap-2 p-2.5 text-start ${active ? "ring-2 ring-[var(--accent)]" : ""}`}
                style={{ borderRadius: 20 }}
              >
                <MusicMiniPreview theme={theme} mix={previewMix} intensity={settings.accentIntensity} />
                <div className="min-w-0 px-1">
                  <p className="truncate text-sm font-bold">{theme.name}</p>
                  <p className="truncate text-[11px] text-[var(--text-dim)]">{theme.vibe}</p>
                </div>
                <div className="flex items-center gap-1.5 px-1">
                  {theme.swatch.map((color) => (
                    <span key={color} className="h-3.5 w-3.5 rounded-full" style={{ background: color, border: "1px solid var(--line)" }} />
                  ))}
                  <span className="chip ms-auto">{theme.layout}</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </Section>

      {/* mixes */}
      <Section icon={<Sparkles className="h-4 w-4" />} title="ميكسات الألوان المتدرجة (معاينة حية)">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MIXES.map((mix) => {
            const active = settings.mix === mix.id;
            return (
              <motion.button
                key={mix.id}
                type="button"
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.98 }}
                onMouseEnter={() => setPreviewMix(mix.id)}
                onFocus={() => setPreviewMix(mix.id)}
                onClick={() => {
                  set("mix", mix.id);
                  setPreviewMix(mix.id);
                }}
                className={`surface-2 flex flex-col gap-2 p-2.5 text-start ${active ? "ring-2 ring-[var(--accent)]" : ""}`}
                style={{ borderRadius: 20 }}
              >
                <MusicMiniPreview theme={themeOf(settings.theme)} mix={mix.id} intensity={settings.accentIntensity} size="sm" />
                <div className="flex items-center gap-2 px-1">
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{mix.name}</span>
                  <span className="flex gap-1">
                    {mix.swatch.map((color) => (
                      <span key={color} className="h-3.5 w-3.5 rounded-full" style={{ background: color, border: "1px solid var(--line)" }} />
                    ))}
                  </span>
                </div>
              </motion.button>
            );
          })}
        </div>
        <div className="surface-2 flex flex-col gap-2 p-3">
          <div className="flex items-center justify-between text-xs">
            <span>شدة الألوان (Glow)</span>
            <span className="tabular-nums">{Math.round(settings.accentIntensity * 100)}%</span>
          </div>
          <RangeSlider value={settings.accentIntensity} min={0.2} max={1.6} step={0.05} onChange={(value) => set("accentIntensity", value)} />
        </div>
        <SettingRow title="الأنيميشن والانتقالات" hint="أوقفه لو جهازك ضعيف أو تحب واجهة ساكنة.">
          <Switch checked={settings.animations} onChange={(value) => set("animations", value)} label="الأنيميشن" />
        </SettingRow>
      </Section>

      {/* audio */}
      <Section icon={<Volume2 className="h-4 w-4" />} title="الصوت">
        <SettingRow title="مستوى الصوت الافتراضي">
          <div className="w-40">
            <RangeSlider value={settings.audioVolume} min={0} max={1} step={0.01} onChange={(value) => set("audioVolume", value)} />
          </div>
          <span className="w-10 text-end text-xs tabular-nums">{Math.round(settings.audioVolume * 100)}%</span>
        </SettingRow>
        <SettingRow title="سرعة التشغيل" hint="من 0.5x إلى 2x">
          <div className="w-40">
            <RangeSlider value={settings.audioRate} min={0.5} max={2} step={0.05} onChange={(value) => set("audioRate", value)} />
          </div>
          <span className="w-10 text-end text-xs tabular-nums">{settings.audioRate.toFixed(2)}x</span>
        </SettingRow>
        <SettingRow title="المعادل الصوتي (EQ)" hint="10 نطاقات Biquad عبر Web Audio API">
          <Switch checked={settings.eqEnabled} onChange={(value) => set("eqEnabled", value)} label="المعادل" />
        </SettingRow>
        <SettingRow title="البصريات الصوتية" hint="موجات تتأثر بالصوت الحقيقي من الـ Analyser">
          <div className="flex gap-1.5">
            {(["bars", "wave", "radial", "off"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`btn px-2.5 py-1 text-[11px] ${settings.visualizer === mode ? "btn-primary" : ""}`}
                onClick={() => set("visualizer", mode)}
              >
                {mode === "bars" ? "أعمدة" : mode === "wave" ? "موجة" : mode === "radial" ? "دائري" : "إيقاف"}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow title="دوران الأسطوانة (Vinyl)" hint="أسطوانة دوارة تحمل غلاف الأغنية الحقيقية">
          <Switch checked={settings.vinylSpin} onChange={(value) => set("vinylSpin", value)} label="الأسطوانة" />
        </SettingRow>
      </Section>

      {/* video + gestures */}
      <Section icon={<Film className="h-4 w-4" />} title="الفيديو والإيماءات">
        <SettingRow title="التشغيل التلقائي للفيديو التالي">
          <Switch checked={settings.videoAutoNext} onChange={(value) => set("videoAutoNext", value)} label="التالي تلقائي" />
        </SettingRow>
        <SettingRow title="شريط الفيديوهات المقترحة" hint="يظهر قرب نهاية الفيديو، وتقدر تسحبه لفوق/لتحت في المنتصف">
          <Switch checked={settings.videoSuggestStrip} onChange={(value) => set("videoSuggestStrip", value)} label="المقترحات" />
        </SettingRow>
        <SettingRow title="إيماءات السحب الأفقي (تقديم/تأخير)" hint="مع معاينة حية للإطارات أثناء السحب">
          <Switch checked={settings.gestureSeek} onChange={(value) => set("gestureSeek", value)} label="سحب أفقي" />
        </SettingRow>
        <SettingRow title="سحب رأسي يسار = إضاءة الفيديو">
          <Switch checked={settings.gestureBrightness} onChange={(value) => set("gestureBrightness", value)} label="إيماءة الإضاءة" />
        </SettingRow>
        <SettingRow title="سحب رأسي يمين = صوت الفيديو فقط">
          <Switch checked={settings.gestureVolume} onChange={(value) => set("gestureVolume", value)} label="إيماءة الصوت" />
        </SettingRow>
        <SettingRow title="الضغط المزدوج (تقديم/إرجاع بتراكم ذكي)" hint="10ث، 20ث، 30ث… عند تكرار الضغط">
          <Switch checked={settings.gestureDoubleTap} onChange={(value) => set("gestureDoubleTap", value)} label="دبل تاب" />
        </SettingRow>
        <SettingRow title="خطوة الدبل تاب (ثانية)">
          <div className="w-40">
            <RangeSlider value={settings.gestureStepSeconds} min={5} max={30} step={5} onChange={(value) => set("gestureStepSeconds", value)} />
          </div>
          <span className="w-10 text-end text-xs tabular-nums">{settings.gestureStepSeconds}ث</span>
        </SettingRow>
        <SettingRow title="صوت الفيديو الافتراضي">
          <div className="w-40">
            <RangeSlider value={settings.videoDefaultVolume} min={0} max={1} step={0.05} onChange={(value) => set("videoDefaultVolume", value)} />
          </div>
          <span className="w-10 text-end text-xs tabular-nums">{Math.round(settings.videoDefaultVolume * 100)}%</span>
        </SettingRow>
      </Section>

      {/* PDF + OCR */}
      <Section icon={<ScanText className="h-4 w-4" />} title="المستندات PDF و OCR">
        <SettingRow title="دقة عرض PDF" hint="أعلى = أوضح (وتستهلك ذاكرة أكثر)">
          <RangeSlider value={settings.pdfRenderScale} min={1} max={3} step={0.5} onChange={(value) => set("pdfRenderScale", value)} />
          <span className="w-10 text-end text-xs tabular-nums">{settings.pdfRenderScale}x</span>
        </SettingRow>
        <SettingRow title="طبقة النصوص الأصلية" hint="تحديد ونسخ النصوص من الملف مباشرة">
          <Switch checked={settings.pdfTextLayer} onChange={(value) => set("pdfTextLayer", value)} label="طبقة النصوص" />
        </SettingRow>
        <SettingRow title="لغات OCR" hint="Tesseract.js يعمل محلياً داخل Web Worker">
          <div className="flex gap-1.5">
            {[
              { code: "ara", label: "العربية" },
              { code: "eng", label: "English" },
            ].map((lang) => {
              const active = settings.ocrLangs.includes(lang.code);
              return (
                <button
                  key={lang.code}
                  type="button"
                  className={`btn px-2.5 py-1 text-[11px] ${active ? "btn-primary" : ""}`}
                  onClick={() =>
                    set("ocrLangs", active ? settings.ocrLangs.filter((code) => code !== lang.code) : [...settings.ocrLangs, lang.code])
                  }
                >
                  {lang.label}
                </button>
              );
            })}
          </div>
        </SettingRow>
      </Section>

      {/* AI */}
      <Section icon={<Brain className="h-4 w-4" />} title="المساعد الذكي المحلي">
        <SettingRow title="وضع التفكير (Thinking Mode)" hint="يعرض خطوات التحليل الحقيقية قبل التنفيذ">
          <Switch checked={settings.aiThinking} onChange={(value) => set("aiThinking", value)} label="التفكير" />
        </SettingRow>
        <SettingRow title="لهجة الردود">
          <div className="flex gap-1.5">
            {(["egyptian", "msa", "mixed"] as const).map((dialect) => (
              <button
                key={dialect}
                type="button"
                className={`btn px-2.5 py-1 text-[11px] ${settings.aiDialect === dialect ? "btn-primary" : ""}`}
                onClick={() => set("aiDialect", dialect)}
              >
                {dialect === "egyptian" ? "مصري" : dialect === "msa" ? "فصحى" : "مكس"}
              </button>
            ))}
          </div>
        </SettingRow>
        <SettingRow title="إرسال سجل الأوامر للسيرفر (تحسين)" hint="بدون أي بيانات ملفات — نية الأمر فقط">
          <Switch checked={settings.telemetrySync} onChange={(value) => set("telemetrySync", value)} label="مزامنة" />
        </SettingRow>
        <div className="surface-2 p-3 text-[11px] leading-relaxed text-[var(--text-dim)]">
          المحرك المحلي: {knowledgeStats().patterns.toLocaleString("ar-EG")} نمط أمر · {knowledgeStats().words.toLocaleString("ar-EG")} كلمة ·
          ~{knowledgeStats().megabytes}MB قاعدة معرفة · {knowledgeStats().intents} نية · يفهم العربي والإنجليزي والفرانكو والأخطاء الإملائية.
        </div>
      </Section>

      {/* diagnostics */}
      <Section icon={<Info className="h-4 w-4" />} title="التشخيص الرقمي للأخطاء">
        <p className="text-xs leading-relaxed text-[var(--text-dim)]">
          كل مشكلة ليها كود رقمي ثابت. انسخ الكود أو ابعتُه للمساعد الذكي يشرحه من السجل الحي. الأكواد المعروفة: {allCodes().length}.
        </p>
        {diagnostics.length ? (
          <div className="flex flex-col gap-2">
            {diagnostics.slice(0, 6).map((entry) => (
              <div key={entry.code} className="surface-2 flex flex-wrap items-center gap-2 p-3">
                <span className="chip border-red-400/60 font-mono text-red-200">{entry.code}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{entry.title}</p>
                  <p className="truncate text-[11px] text-[var(--text-dim)]">
                    {entry.message} · {entry.count ?? 1}× · {formatClock(entry.at)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn px-2.5 py-1 text-[11px]"
                  onClick={() => void navigator.clipboard.writeText(entry.code).then(() => undefined, () => undefined)}
                >
                  نسخ الكود
                </button>
                <button type="button" className="btn px-2.5 py-1 text-[11px]" onClick={() => void explainError(entry.code)}>
                  <Bot className="h-3.5 w-3.5" /> اشرح للمساعد
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="surface-2 p-3 text-xs text-emerald-300">✅ مفيش أخطاء مسجلة في الجلسة الحالية.</p>
        )}
        <details className="surface-2 p-3 text-xs">
          <summary className="font-bold">كل أكواد التشخيص ({DIAGNOSTIC_SPECS.length})</summary>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {DIAGNOSTIC_SPECS.map((spec) => {
              const explanation = explainCode(spec.code, diagnostics);
              return (
                <div key={spec.code} className="rounded-xl border border-[var(--line)] p-2.5">
                  <p className="font-mono text-[11px] text-[var(--accent)]">{spec.code}</p>
                  <p className="text-[12px] font-bold">{spec.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">{explanation.causes[0]}</p>
                  <button type="button" className="btn mt-2 px-2.5 py-1 text-[11px]" onClick={() => void explainError(spec.code)}>
                    شرح كامل
                  </button>
                </div>
              );
            })}
          </div>
        </details>
        <div className="flex flex-wrap gap-2 text-[11px] text-[var(--text-dim)]">
          <span className="chip">أكواد: {DIAGNOSTIC_SPECS.length}</span>
          <span className="chip">فلاتر: {FILTERS.length}</span>
          <span className="chip">ثيمات: {THEMES.length}</span>
          <span className="chip">ميكسات: {MIXES.length}</span>
          <span className="chip">تخزين مستخدم: {formatBytes(storage.usage)}</span>
        </div>
      </Section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Tech stack & credits                                                */
/* ------------------------------------------------------------------ */

export function TechView() {
  const setView = useApp((state) => state.setView);
  const library = useApp((state) => state.library);
  const totalSize = library.reduce((acc, item) => acc + item.size, 0);
  return (
    <div className="flex flex-col gap-4">
      <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
        <h2 className="flex items-center gap-2 text-lg font-bold">
          <Code2 className="h-5 w-5 text-[var(--accent)]" /> التقنيات والمعلومات
        </h2>
        <button type="button" className="btn" onClick={() => setView("settings")}>
          <SlidersHorizontal className="h-4 w-4" /> رجوع للإعدادات
        </button>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="surface relative overflow-hidden p-6 text-center sm:p-10"
      >
        <div className="pointer-events-none absolute -start-20 -top-20 h-64 w-64 rounded-full blur-3xl" style={{ background: "var(--glow)", opacity: 0.5 }} />
        <div className="relative flex flex-col items-center gap-3">
          <span className="chip border-[var(--accent)]" style={{ background: "var(--accent-soft)" }}>
            <Sparkles className="h-3.5 w-3.5" /> USE PLAYER
          </span>
          <h1 className="text-3xl font-black sm:text-5xl">
            المطور الرسمي: <span className="grad-accent-text">Joseph MR</span>
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--text-dim)]">
            تصميم وتطوير كامل: الواجهة، تجربة المستخدم، الحركة، محركات التشغيل، الوكيل الذكي المحلي، ونظام التشخيص الرقمي.
            التطبيق يعمل أوفلاين 100% كـ PWA، وملفاتك تفضل على جهازك بدون أي رفع.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2 text-[11px]">
            <span className="chip">إصدار 1.0.0</span>
            <span className="chip">Joseph MR</span>
            <span className="chip">مكتبة: {library.length} عنصر</span>
            <span className="chip">حجم مفهرس: {formatBytes(totalSize)}</span>
          </div>
        </div>
      </motion.section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {TECH_STACK.map((tech, index) => {
          const Logo = tech.logo;
          return (
            <motion.div
              key={tech.name}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.025, type: "spring", stiffness: 180, damping: 20 }}
              whileHover={{ y: -4 }}
              className="surface tile-hover flex items-start gap-3 p-4"
            >
              <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
                <Logo size={44} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">{tech.name}</p>
                <p className="text-[11px] font-semibold text-[var(--accent)]">{tech.role}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-dim)]">{tech.detail}</p>
              </div>
            </motion.div>
          );
        })}
      </section>

      <section className="surface flex flex-col gap-3 p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-base font-bold">
          <FileText className="h-4 w-4 text-[var(--accent)]" /> ملاحظات تقنية
        </h3>
        <ul className="grid gap-2 text-xs leading-relaxed text-[var(--text-dim)] sm:grid-cols-2">
          <li className="surface-2 p-3">📦 الملفات تُقرأ من مكانها عبر File System Access API + مقابض محفوظة في IndexedDB، بدون نسخ أو Base64.</li>
          <li className="surface-2 p-3">🌐 Service Worker يخزن نواة التطبيق + محرك PDF + محرك OCR + بيانات اللغة ليعمل بدون إنترنت.</li>
          <li className="surface-2 p-3">🎨 محركات PDF.js و Tesseract.js تُحمَّل من ملفات ثابتة داخل التطبيق (بدون CDN) لضمان الأوفلاين.</li>
          <li className="surface-2 p-3">🎬 تصدير الفيديو عبر Canvas Capture + MediaRecorder، والصور عبر Canvas Filters، والـ MP3 عبر كاتب ID3v2.3.</li>
          <li className="surface-2 p-3">🧠 الوكيل الذكي يعمل محلياً: تطبيع عربي + فرانكو + مطابقة ضبابية + سياق متعدد الأدوار + وضع تفكير.</li>
          <li className="surface-2 p-3">🗄️ في وضع الخادم: PostgreSQL + Drizzle يخزنان سجلات التشخيص الرقمي وكاش الروابط فقط.</li>
        </ul>
      </section>
    </div>
  );
}
