import type { Settings, ThemeId } from "./types";

export interface ThemeDef {
  id: ThemeId;
  name: string;
  nameEn: string;
  vibe: string;
  layout: "glass" | "flat" | "soft" | "brutal" | "console" | "paper" | "cinema";
  swatch: string[];
  vars: Record<string, string>;
}

export interface ColorMix {
  id: string;
  name: string;
  a: string;
  b: string;
  c: string;
  glow: string;
  swatch: string[];
}

export const THEMES: ThemeDef[] = [
  {
    id: "glass",
    name: "جلاس الأصلية",
    nameEn: "Glass Studio",
    vibe: "زجاج ضبابي بنفس روح قالب المستودع — الشكل الافتراضي",
    layout: "glass",
    swatch: ["#7dd3fc", "#a78bfa", "#0b1220"],
    vars: {
      "--bg": "#070b16",
      "--bg-2": "#101a33",
      "--surface": "rgba(255,255,255,0.10)",
      "--surface-2": "rgba(255,255,255,0.06)",
      "--text": "#ffffff",
      "--text-dim": "rgba(255,255,255,0.66)",
      "--line": "rgba(255,255,255,0.18)",
      "--radius": "26px",
      "--radius-sm": "16px",
      "--blur": "26px",
      "--shadow": "0 24px 70px rgba(0,0,0,0.55)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(255,255,255,0.22)",
      "--track": "rgba(255,255,255,0.22)",
    },
  },
  {
    id: "aurora",
    name: "الشفق القطبي",
    nameEn: "Aurora Flow",
    vibe: "ألوان شفق متحركة وتوهج ناعم مع حدود شفافة",
    layout: "glass",
    swatch: ["#34d399", "#22d3ee", "#4c1d95"],
    vars: {
      "--bg": "#04121a",
      "--bg-2": "#0b3b40",
      "--surface": "rgba(52,211,153,0.10)",
      "--surface-2": "rgba(34,211,238,0.07)",
      "--text": "#f2fffb",
      "--text-dim": "rgba(226,255,246,0.68)",
      "--line": "rgba(94,234,212,0.26)",
      "--radius": "30px",
      "--radius-sm": "20px",
      "--blur": "30px",
      "--shadow": "0 30px 80px rgba(6,78,59,0.55)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(94,234,212,0.28)",
      "--track": "rgba(94,234,212,0.22)",
    },
  },
  {
    id: "cyberpunk",
    name: "سايبر بانك",
    nameEn: "Cyberpunk Neon",
    vibe: "حدود حادة، نيون وردي/سماوي، خطوط مائلة وتوهج قوي",
    layout: "brutal",
    swatch: ["#ff2fd0", "#00f0ff", "#0a0014"],
    vars: {
      "--bg": "#08010f",
      "--bg-2": "#210030",
      "--surface": "rgba(255,47,208,0.10)",
      "--surface-2": "rgba(0,240,255,0.08)",
      "--text": "#f7e9ff",
      "--text-dim": "rgba(247,233,255,0.62)",
      "--line": "rgba(0,240,255,0.45)",
      "--radius": "8px",
      "--radius-sm": "6px",
      "--blur": "8px",
      "--shadow": "0 0 0 1px rgba(0,240,255,0.35), 0 18px 60px rgba(255,47,208,0.35)",
      "--font": "var(--font-mono)",
      "--card-border": "1px solid rgba(0,240,255,0.5)",
      "--track": "rgba(0,240,255,0.2)",
    },
  },
  {
    id: "neumorph",
    name: "نيومورفيك",
    nameEn: "Neumorphic Soft",
    vibe: "أزرار بارزة وضوء ناعم جداً بدون حدود",
    layout: "soft",
    swatch: ["#d8dee9", "#ffffff", "#b8c2d0"],
    vars: {
      "--bg": "#e3e8f0",
      "--bg-2": "#eef2f8",
      "--surface": "#e6ebf3",
      "--surface-2": "#dfe6ef",
      "--text": "#1f2a3c",
      "--text-dim": "rgba(31,42,60,0.6)",
      "--line": "rgba(163,177,198,0.55)",
      "--radius": "30px",
      "--radius-sm": "20px",
      "--blur": "0px",
      "--shadow": "8px 8px 22px rgba(163,177,198,0.55), -8px -8px 22px rgba(255,255,255,0.9)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(255,255,255,0.65)",
      "--track": "rgba(163,177,198,0.45)",
    },
  },
  {
    id: "neumorph-dark",
    name: "نيومورفيك ليلي",
    nameEn: "Neumorphic Night",
    vibe: "نسخة ليلية من النيومورفيك مع حواف داكنة فخمة",
    layout: "soft",
    swatch: ["#1b1f2a", "#2a3242", "#8ea2c0"],
    vars: {
      "--bg": "#141821",
      "--bg-2": "#1b2130",
      "--surface": "#1a2030",
      "--surface-2": "#151a26",
      "--text": "#e9eefb",
      "--text-dim": "rgba(233,238,251,0.6)",
      "--line": "rgba(120,140,180,0.2)",
      "--radius": "30px",
      "--radius-sm": "20px",
      "--blur": "0px",
      "--shadow": "10px 10px 26px rgba(0,0,0,0.6), -8px -8px 22px rgba(58,70,98,0.35)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(120,140,180,0.18)",
      "--track": "rgba(120,140,180,0.3)",
    },
  },
  {
    id: "studio",
    name: "ستوديو مينيمال",
    nameEn: "Minimal Studio",
    vibe: "مساحات بيضاء هادئة، خطوط دقيقة، بدون زخرفة",
    layout: "flat",
    swatch: ["#ffffff", "#111827", "#f3f4f6"],
    vars: {
      "--bg": "#f7f7f9",
      "--bg-2": "#ffffff",
      "--surface": "#ffffff",
      "--surface-2": "#f1f2f6",
      "--text": "#0f172a",
      "--text-dim": "rgba(15,23,42,0.58)",
      "--line": "rgba(15,23,42,0.10)",
      "--radius": "14px",
      "--radius-sm": "10px",
      "--blur": "0px",
      "--shadow": "0 10px 30px rgba(15,23,42,0.08)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(15,23,42,0.10)",
      "--track": "rgba(15,23,42,0.12)",
    },
  },
  {
    id: "vinyl",
    name: "ريترو فينيل",
    nameEn: "Retro Vinyl",
    vibe: "ورق قديم، ذهبي محروق، خطوط سميكة وروح السبعينات",
    layout: "console",
    swatch: ["#f3e3c3", "#c2410c", "#3f2d1d"],
    vars: {
      "--bg": "#231a12",
      "--bg-2": "#3b2a1c",
      "--surface": "rgba(243,227,195,0.10)",
      "--surface-2": "rgba(243,227,195,0.06)",
      "--text": "#fdf3e2",
      "--text-dim": "rgba(253,243,226,0.64)",
      "--line": "rgba(243,227,195,0.3)",
      "--radius": "10px",
      "--radius-sm": "8px",
      "--blur": "10px",
      "--shadow": "0 22px 50px rgba(0,0,0,0.6)",
      "--font": "var(--font-serif)",
      "--card-border": "1px solid rgba(243,227,195,0.35)",
      "--track": "rgba(243,227,195,0.25)",
    },
  },
  {
    id: "oneui",
    name: "ون يو آي",
    nameEn: "One UI",
    vibe: "بطاقات كبيرة، حواف دائرية جداً، تبسيط كامل",
    layout: "flat",
    swatch: ["#0b1220", "#3b82f6", "#e2e8f0"],
    vars: {
      "--bg": "#0f1115",
      "--bg-2": "#161a22",
      "--surface": "#1a1f29",
      "--surface-2": "#232935",
      "--text": "#f1f5f9",
      "--text-dim": "rgba(241,245,249,0.6)",
      "--line": "rgba(148,163,184,0.16)",
      "--radius": "34px",
      "--radius-sm": "24px",
      "--blur": "0px",
      "--shadow": "0 12px 34px rgba(0,0,0,0.45)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(148,163,184,0.16)",
      "--track": "rgba(148,163,184,0.25)",
    },
  },
  {
    id: "terminal",
    name: "طرفية",
    nameEn: "Terminal Green",
    vibe: "شاشة سوداء، أخضر فوسفوري، خط أحادي المسافة",
    layout: "console",
    swatch: ["#00ff7f", "#0a0f0a", "#022c22"],
    vars: {
      "--bg": "#020604",
      "--bg-2": "#04120a",
      "--surface": "rgba(0,255,127,0.06)",
      "--surface-2": "rgba(0,255,127,0.03)",
      "--text": "#c8ffd9",
      "--text-dim": "rgba(200,255,217,0.6)",
      "--line": "rgba(0,255,127,0.35)",
      "--radius": "4px",
      "--radius-sm": "3px",
      "--blur": "0px",
      "--shadow": "0 0 0 1px rgba(0,255,127,0.28), 0 0 40px rgba(0,255,127,0.12)",
      "--font": "var(--font-mono)",
      "--card-border": "1px solid rgba(0,255,127,0.4)",
      "--track": "rgba(0,255,127,0.2)",
    },
  },
  {
    id: "paper",
    name: "ورق ونص",
    nameEn: "Paper Ink",
    vibe: "أبيض ورقي، حبر أسود، شكل مستندات أنيق ومقروء جداً",
    layout: "paper",
    swatch: ["#fdfcf8", "#111111", "#e7e5e4"],
    vars: {
      "--bg": "#f6f4ee",
      "--bg-2": "#fdfcf8",
      "--surface": "#fdfcf8",
      "--surface-2": "#efede5",
      "--text": "#15130f",
      "--text-dim": "rgba(21,19,15,0.6)",
      "--line": "rgba(21,19,15,0.16)",
      "--radius": "6px",
      "--radius-sm": "4px",
      "--blur": "0px",
      "--shadow": "0 8px 22px rgba(21,19,15,0.1)",
      "--font": "var(--font-serif)",
      "--card-border": "1px solid rgba(21,19,15,0.16)",
      "--track": "rgba(21,19,15,0.14)",
    },
  },
  {
    id: "cinema",
    name: "سينما الليل",
    nameEn: "Midnight Cinema",
    vibe: "أسود عميق، ذهبي هادئ، تركيز كامل على الفيديو",
    layout: "cinema",
    swatch: ["#0a0a0a", "#d4af37", "#1c1c1c"],
    vars: {
      "--bg": "#050505",
      "--bg-2": "#12110f",
      "--surface": "rgba(212,175,55,0.07)",
      "--surface-2": "rgba(255,255,255,0.04)",
      "--text": "#f6f1e3",
      "--text-dim": "rgba(246,241,227,0.6)",
      "--line": "rgba(212,175,55,0.28)",
      "--radius": "18px",
      "--radius-sm": "12px",
      "--blur": "16px",
      "--shadow": "0 26px 80px rgba(0,0,0,0.8)",
      "--font": "var(--font-serif)",
      "--card-border": "1px solid rgba(212,175,55,0.3)",
      "--track": "rgba(212,175,55,0.22)",
    },
  },
  {
    id: "prism",
    name: "بريزم قزحي",
    nameEn: "Prism Refract",
    vibe: "تدرجات قزحية متكسرة على أسطح زجاجية",
    layout: "glass",
    swatch: ["#f472b6", "#38bdf8", "#facc15"],
    vars: {
      "--bg": "#0a0618",
      "--bg-2": "#1b0b3a",
      "--surface": "rgba(255,255,255,0.09)",
      "--surface-2": "rgba(255,255,255,0.05)",
      "--text": "#ffffff",
      "--text-dim": "rgba(255,255,255,0.68)",
      "--line": "rgba(255,255,255,0.24)",
      "--radius": "24px",
      "--radius-sm": "16px",
      "--blur": "34px",
      "--shadow": "0 26px 70px rgba(88,28,135,0.6)",
      "--font": "var(--font-sans)",
      "--card-border": "1px solid rgba(255,255,255,0.3)",
      "--track": "rgba(255,255,255,0.24)",
    },
  },
];

export const MIXES: ColorMix[] = [
  { id: "violet-cyan", name: "بنفسجي سماوي", a: "#8b5cf6", b: "#22d3ee", c: "#f472b6", glow: "rgba(139,92,246,0.55)", swatch: ["#8b5cf6", "#22d3ee", "#f472b6"] },
  { id: "sunset", name: "غروب", a: "#fb7185", b: "#f59e0b", c: "#a855f7", glow: "rgba(251,113,133,0.5)", swatch: ["#fb7185", "#f59e0b", "#a855f7"] },
  { id: "emerald", name: "زمردي", a: "#10b981", b: "#a3e635", c: "#06b6d4", glow: "rgba(16,185,129,0.5)", swatch: ["#10b981", "#a3e635", "#06b6d4"] },
  { id: "ocean", name: "محيط", a: "#0ea5e9", b: "#6366f1", c: "#14b8a6", glow: "rgba(14,165,233,0.5)", swatch: ["#0ea5e9", "#6366f1", "#14b8a6"] },
  { id: "candy", name: "كاندي", a: "#ec4899", b: "#8b5cf6", c: "#fbbf24", glow: "rgba(236,72,153,0.5)", swatch: ["#ec4899", "#8b5cf6", "#fbbf24"] },
  { id: "lava", name: "لافا", a: "#ef4444", b: "#f97316", c: "#facc15", glow: "rgba(239,68,68,0.5)", swatch: ["#ef4444", "#f97316", "#facc15"] },
  { id: "mint", name: "نعناع", a: "#2dd4bf", b: "#86efac", c: "#38bdf8", glow: "rgba(45,212,191,0.5)", swatch: ["#2dd4bf", "#86efac", "#38bdf8"] },
  { id: "royal", name: "ملكي", a: "#4f46e5", b: "#c026d3", c: "#f59e0b", glow: "rgba(79,70,229,0.55)", swatch: ["#4f46e5", "#c026d3", "#f59e0b"] },
  { id: "gold", name: "ذهبي فاخر", a: "#d4af37", b: "#b8860b", c: "#f5e6a8", glow: "rgba(212,175,55,0.45)", swatch: ["#d4af37", "#b8860b", "#f5e6a8"] },
  { id: "ice", name: "جليد", a: "#93c5fd", b: "#e0f2fe", c: "#60a5fa", glow: "rgba(147,197,253,0.5)", swatch: ["#93c5fd", "#e0f2fe", "#60a5fa"] },
  { id: "toxic", name: "توكسيك", a: "#a3e635", b: "#22d3ee", c: "#f0abfc", glow: "rgba(163,230,53,0.5)", swatch: ["#a3e635", "#22d3ee", "#f0abfc"] },
  { id: "peach", name: "خوخي", a: "#fdba74", b: "#f9a8d4", c: "#fde68a", glow: "rgba(253,186,116,0.5)", swatch: ["#fdba74", "#f9a8d4", "#fde68a"] },
  { id: "midnight", name: "منتصف الليل", a: "#334155", b: "#64748b", c: "#94a3b8", glow: "rgba(100,116,139,0.5)", swatch: ["#334155", "#64748b", "#94a3b8"] },
  { id: "neon", name: "نيون", a: "#00f0ff", b: "#ff2fd0", c: "#ffe600", glow: "rgba(0,240,255,0.55)", swatch: ["#00f0ff", "#ff2fd0", "#ffe600"] },
  { id: "forest", name: "غابة", a: "#166534", b: "#65a30d", c: "#0d9488", glow: "rgba(22,101,52,0.55)", swatch: ["#166534", "#65a30d", "#0d9488"] },
  { id: "rosegold", name: "روز جولد", a: "#e8b4a0", b: "#b76e79", c: "#f7d9c4", glow: "rgba(232,180,160,0.5)", swatch: ["#e8b4a0", "#b76e79", "#f7d9c4"] },
  { id: "berry", name: "بيري", a: "#be123c", b: "#7e22ce", c: "#f472b6", glow: "rgba(190,18,60,0.5)", swatch: ["#be123c", "#7e22ce", "#f472b6"] },
  { id: "arctic", name: "أرتيك", a: "#e2e8f0", b: "#7dd3fc", c: "#a5b4fc", glow: "rgba(125,211,252,0.45)", swatch: ["#e2e8f0", "#7dd3fc", "#a5b4fc"] },
];

export function themeOf(id: string): ThemeDef {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function mixOf(id: string): ColorMix {
  return MIXES.find((m) => m.id === id) ?? MIXES[0];
}

/** Build the inline CSS variable bundle for a theme + colour mix. */
export function buildThemeVars(themeId: ThemeId | string, mixId: string, intensity = 1): Record<string, string> {
  const theme = themeOf(themeId);
  const mix = mixOf(mixId);
  const k = Math.max(0.2, Math.min(1.6, intensity));
  return {
    ...theme.vars,
    "--accent": mix.a,
    "--accent-2": mix.b,
    "--accent-3": mix.c,
    "--glow": mix.glow,
    "--accent-soft": hexToRgba(mix.a, 0.16 * k),
    "--accent-soft-2": hexToRgba(mix.b, 0.14 * k),
    "--accent-text": readableOn(mix.a),
    "--grad-accent": `linear-gradient(135deg, ${mix.a} 0%, ${mix.b} 55%, ${mix.c} 100%)`,
    "--grad-bg": `radial-gradient(1100px 780px at 12% -10%, ${hexToRgba(mix.a, 0.34 * k)} 0%, transparent 60%), radial-gradient(900px 700px at 105% 8%, ${hexToRgba(mix.b, 0.3 * k)} 0%, transparent 62%), radial-gradient(1000px 900px at 50% 120%, ${hexToRgba(mix.c, 0.22 * k)} 0%, transparent 60%), linear-gradient(180deg, var(--bg) 0%, var(--bg-2) 100%)`,
    "--swatch-1": mix.a,
    "--swatch-2": mix.b,
    "--swatch-3": mix.c,
  } as Record<string, string>;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r},${g},${b},${alpha})`;
}

export function readableOn(hex: string): string {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  const num = parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.6 ? "#0b1020" : "#ffffff";
}

export const DEFAULT_SETTINGS: Settings = {
  theme: "glass",
  mix: "violet-cyan",
  accentIntensity: 1,
  glassBlur: 26,
  animations: true,
  audioVolume: 0.9,
  audioRate: 1,
  normalizeAudio: false,
  eqEnabled: false,
  eqGains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  visualizer: "bars",
  vinylSpin: true,
  crossfade: false,
  videoAutoNext: true,
  videoSuggestStrip: true,
  videoStartQuality: "auto",
  videoDefaultVolume: 1,
  gestureSeek: true,
  gestureBrightness: true,
  gestureVolume: true,
  gestureDoubleTap: true,
  gestureStepSeconds: 10,
  pdfRenderScale: 2,
  pdfTextLayer: true,
  pdfSpread: false,
  ocrLangs: ["ara", "eng"],
  ocrAutoOnImage: false,
  aiThinking: false,
  aiDialect: "egyptian",
  aiVoiceReplies: false,
  aiProactive: true,
  diagnosticsVerbose: true,
  telemetrySync: true,
  keepScreenOn: false,
  arabicNumerals: false,
};
