export interface FilterDef {
  id: string;
  name: string;
  category: string;
  css: string;
  overlay?: string;
  intensity?: number;
}

/** All filters are pure CSS filter chains so they work identically on the live
 *  <video> / <img> preview AND on export (ctx.filter + canvas overlays). */
export const FILTER_CATEGORIES = [
  "أساسية",
  "سينمائية",
  "أبيض وأسود",
  "ريترو",
  "فنية",
  "ليلية",
  "حيوية",
] as const;

export const FILTERS: FilterDef[] = [
  { id: "none", name: "بدون", category: "أساسية", css: "none" },
  { id: "vivid", name: "حيوي", category: "أساسية", css: "saturate(1.35) contrast(1.08)" },
  { id: "crisp", name: "حاد", category: "أساسية", css: "contrast(1.16) saturate(1.1) brightness(1.02)" },
  { id: "soft", name: "ناعم", category: "أساسية", css: "contrast(0.94) saturate(0.95) brightness(1.05)" },
  { id: "warm", name: "دافي", category: "أساسية", css: "sepia(0.18) saturate(1.2) brightness(1.04)" },
  { id: "cool", name: "بارد", category: "أساسية", css: "hue-rotate(-12deg) saturate(1.12) brightness(1.03)" },
  { id: "hdr", name: "HDR", category: "أساسية", css: "contrast(1.25) saturate(1.3) brightness(1.06)" },

  { id: "teal-orange", name: "تيل وبرتقالي", category: "سينمائية", css: "contrast(1.14) saturate(1.25) hue-rotate(-8deg)", overlay: "linear-gradient(135deg, rgba(0,128,128,0.18), rgba(255,140,0,0.16))" },
  { id: "noir", name: "نوار", category: "سينمائية", css: "grayscale(1) contrast(1.45) brightness(0.95)" },
  { id: "moody", name: "مزاج داكن", category: "سينمائية", css: "contrast(1.2) saturate(0.8) brightness(0.9)" },
  { id: "golden-hour", name: "الساعة الذهبية", category: "سينمائية", css: "sepia(0.32) saturate(1.4) brightness(1.08) contrast(1.05)", overlay: "linear-gradient(180deg, rgba(255,196,84,0.18), rgba(255,120,40,0.10))" },
  { id: "bleach", name: "بليتش بايباس", category: "سينمائية", css: "saturate(0.55) contrast(1.35) brightness(1.05)" },
  { id: "blockbuster", name: "أكشن", category: "سينمائية", css: "contrast(1.3) saturate(1.28) brightness(0.98)" },
  { id: "dream", name: "حلم", category: "سينمائية", css: "blur(0.6px) brightness(1.12) saturate(1.15) contrast(0.94)" },

  { id: "bw-classic", name: "أبيض وأسود", category: "أبيض وأسود", css: "grayscale(1) contrast(1.15)" },
  { id: "bw-silver", name: "فضي", category: "أبيض وأسود", css: "grayscale(1) contrast(0.95) brightness(1.12)" },
  { id: "bw-sepia", name: "سيبيا", category: "أبيض وأسود", css: "grayscale(1) sepia(0.65) contrast(1.1)" },
  { id: "bw-high", name: "تباين عالي", category: "أبيض وأسود", css: "grayscale(1) contrast(1.8) brightness(0.96)" },
  { id: "bw-blue", name: "أزرق أحادي", category: "أبيض وأسود", css: "grayscale(1) contrast(1.2)", overlay: "linear-gradient(0deg, rgba(30,64,175,0.35), rgba(30,64,175,0.35))" },

  { id: "retro-70", name: "سبعينات", category: "ريترو", css: "sepia(0.45) saturate(1.25) contrast(1.1) hue-rotate(-10deg)" },
  { id: "polaroid", name: "بولارويد", category: "ريترو", css: "sepia(0.25) saturate(1.1) brightness(1.12) contrast(0.92)", overlay: "radial-gradient(circle at 50% 45%, transparent 55%, rgba(255,248,225,0.35) 100%)" },
  { id: "vhs", name: "VHS", category: "ريترو", css: "saturate(1.45) contrast(1.2) hue-rotate(-6deg)", overlay: "repeating-linear-gradient(0deg, rgba(255,255,255,0.06) 0 1px, transparent 1px 3px)" },
  { id: "film-fade", name: "فيلم باهت", category: "ريترو", css: "contrast(0.85) brightness(1.1) saturate(0.82) sepia(0.12)" },
  { id: "kodak", name: "كوداك", category: "ريترو", css: "saturate(1.3) contrast(1.1) sepia(0.1) brightness(1.04)" },

  { id: "duotone", name: "ديوتون", category: "فنية", css: "grayscale(1) contrast(1.25)", overlay: "linear-gradient(135deg, rgba(124,58,237,0.55), rgba(34,211,238,0.5))" },
  { id: "invert", name: "معكوس", category: "فنية", css: "invert(1) hue-rotate(180deg)" },
  { id: "solarize", name: "سولارايز", category: "فنية", css: "invert(0.75) contrast(1.4) saturate(1.5)" },
  { id: "pop-art", name: "بوب آرت", category: "فنية", css: "saturate(2.4) contrast(1.4) brightness(1.05)" },
  { id: "dreamy-pink", name: "وردي حالم", category: "فنية", css: "saturate(1.2) brightness(1.08)", overlay: "linear-gradient(135deg, rgba(244,114,182,0.28), rgba(168,85,247,0.24))" },
  { id: "matrix", name: "ماتريكس", category: "فنية", css: "grayscale(1) contrast(1.4) brightness(0.95)", overlay: "linear-gradient(0deg, rgba(0,255,127,0.28), rgba(0,255,127,0.28))" },

  { id: "night-blue", name: "ليل أزرق", category: "ليلية", css: "brightness(0.86) contrast(1.12) saturate(1.05)", overlay: "linear-gradient(180deg, rgba(15,23,42,0.32), rgba(30,58,138,0.26))" },
  { id: "neon-night", name: "نيون ليلي", category: "ليلية", css: "brightness(0.9) contrast(1.2) saturate(1.6) hue-rotate(300deg)" },
  { id: "candle", name: "شمعة", category: "ليلية", css: "brightness(0.82) sepia(0.35) saturate(1.2)" },
  { id: "moonlight", name: "ضو القمر", category: "ليلية", css: "brightness(1.06) saturate(0.7) contrast(1.08)", overlay: "linear-gradient(180deg, rgba(191,219,254,0.2), rgba(148,163,184,0.1))" },
  { id: "cinema-dark", name: "سينما داكنة", category: "ليلية", css: "brightness(0.8) contrast(1.3) saturate(0.95)" },

  { id: "punch", name: "بانش", category: "حيوية", css: "saturate(1.6) contrast(1.18) brightness(1.03)" },
  { id: "sunny", name: "مشمس", category: "حيوية", css: "brightness(1.16) saturate(1.25) sepia(0.08)" },
  { id: "aqua", name: "أكوا", category: "حيوية", css: "hue-rotate(14deg) saturate(1.35) brightness(1.04)" },
  { id: "candy-pop", name: "كاندي بوب", category: "حيوية", css: "saturate(1.8) hue-rotate(-16deg) brightness(1.06)", overlay: "linear-gradient(135deg, rgba(236,72,153,0.16), rgba(56,189,248,0.14))" },
  { id: "fresh", name: "منعش", category: "حيوية", css: "saturate(1.3) brightness(1.08) contrast(1.04) hue-rotate(6deg)" },
];

export function filterOf(id?: string): FilterDef {
  return FILTERS.find((f) => f.id === id) ?? FILTERS[0];
}

export function filterCss(id?: string): string {
  const f = filterOf(id);
  return f.css === "none" ? "" : f.css;
}
