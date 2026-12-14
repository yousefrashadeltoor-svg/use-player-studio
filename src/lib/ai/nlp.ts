/** Local NLP primitives: Arabic normalisation, Franco/Arablish expansion,
 *  tokenisation, stop-word stripping and fuzzy similarity. Zero dependencies. */

const DIACRITICS = /[\u0617-\u061A\u064B-\u0652\u0670\u0640]/g;
const ARABIC_INDIC = /[\u0660-\u0669]/g;
const EXTENDED_ARABIC_INDIC = /[\u06F0-\u06F9]/g;

export const AR_STOPWORDS = new Set([
  "في", "من", "على", "الى", "عن", "مع", "ال", "يا", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي",
  "هو", "هي", "انا", "انت", "احنا", "هم", "كان", "كانت", "يكون", "ان", "أن", "او", "أو", "ثم",
  "بس", "كده", "كدا", "ده", "دي", "دا", "عشان", "علشان", "لو", "لما", "قد", "كل", "بعض",
  "min", "fi", "3la", "el", "ya", "the", "a", "an", "to", "of", "and", "in", "on", "is", "it",
]);

/** Franco / Arablish → Arabic. Longest keys first so "sh8l" wins over "sh". */
export const FRANCO_MAP: Record<string, string> = {
  "sh8l": "شغل", "shghl": "شغل", "sha8l": "شغل", "sh3l": "شغل", "play": "شغل",
  "2flm": "فيلم", "film": "فيلم", "video": "فيديو", "vedio": "فيديو", "fidyo": "فيديو",
  "soot": "صوت", "sot": "صوت", "sound": "صوت", "sawt": "صوت",
  "agany": "اغاني", "aghany": "اغاني", "aghani": "اغاني", "songs": "اغاني", "song": "اغنية",
  "aghnia": "اغنية", "track": "تراك", "music": "موسيقى", "moseqa": "موسيقى",
  "2sm": "اسم", "esm": "اسم", "name": "اسم", "sm": "اسم",
  "ghayar": "غير", "ghyar": "غير", "change": "غير", "edit": "عدل", "3dl": "عدل", "3adel": "عدل",
  "7ot": "حط", "7ott": "حط", "hat": "هات", "hhat": "حط", "put": "حط", "set": "ظبط", "zbt": "ظبط",
  "ms7": "امسح", "ims7": "امسح", "delete": "احذف", "remove": "احذف", "ehzf": "احذف",
  "rg3": "رجع", "rga3": "رجع", "restore": "رجع", "return": "رجع",
  "zwd": "زود", "zawd": "زود", "8l": "قلل", "2ll": "قلل", "reduce": "قلل",
  "2sm3": "اسمع", "asm3": "اسمع", "listen": "اسمع",
  "2sm3ni": "اسمعني", "wanty": "وانتي", "ana": "انا", "enta": "انت", "anti": "انتي", "howa": "هو", "heya": "هي",
  "msh": "مش", "m4": "مش", "mesh": "مش", "not": "مش",
  "3ayz": "عايز", "3aiz": "عايز", "ayz": "عايز", "want": "عايز", "3wz": "عايز",
  "3la": "على", "3ala": "على", "ala": "على", "on": "على",
  "mn": "من", "men": "من", "from": "من", "fy": "في", "fe": "في", "f": "في",
  "lw": "لو", "law": "لو", "if": "لو",
  "kda": "كده", "keda": "كده", "kده": "كده",
  "ezay": "ازاي", "ezzay": "ازاي", "how": "ازاي",
  "leh": "ليه", "leeh": "ليه", "why": "ليه",
  "tamam": "تمام", "tmam": "تمام", "ok": "تمام", "okay": "تمام",
  "aywa": "ايوه", "ayw": "ايوه", "yes": "ايوه", "no": "لا", "la2": "لا",
  "bs": "بس", "bas": "بس", "but": "بس",
  "w": "و", "wa": "و", "and": "و",
  "albom": "البوم", "album": "البوم", "playlist": "قائمة", "list": "قائمة", "playlist?": "قائمة",
  "next": "التالي", "prev": "السابق", "previous": "السابق",
  "pause": "ايقاف", "stop": "ايقاف", "resume": "كمل", "continue": "كمل",
  "volume": "صوت", "bright": "اضاءة", "brightness": "اضاءة",
  "cover": "غلاف", "photo": "صورة", "image": "صورة", "sora": "صورة", "soora": "صورة",
  "pdf": "مستند", "document": "مستند", "file": "ملف", "files": "ملفات",
  "theme": "ثيم", "color": "لون", "colour": "لون", "settings": "اعدادات", "setting": "اعدادات",
  "folder": "مجلد", "library": "مكتبة", "download": "تحميل", "export": "تصدير", "save": "احفظ",
  "search": "بحث", "find": "لاقي", "random": "عشوائي", "shuffle": "عشوائي", "repeat": "تكرار",
  "sleep": "نوم", "timer": "مؤقت", "artist": "فنان", "singer": "مطرب", "ocr": "استخراج",
  "7aga": "حاجة", "7agat": "حاجات", "haga": "حاجة", "hagat": "حاجات", "something": "حاجة",
  "ay": "اي", "any": "اي", "kol": "كل", "all": "كل",
  "awl": "اول", "awel": "اول", "tany": "تاني", "tani": "تاني", "talet": "تالت", "salet": "تالت",
};

export function stripDiacritics(text: string): string {
  return text.replace(DIACRITICS, "");
}

export function normalizeArabic(text: string): string {
  return stripDiacritics(text)
    .replace(ARABIC_INDIC, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(EXTENDED_ARABIC_INDIC, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئي]/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ء/g, "")
    .replace(/[٫،؛؟!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Expand Franco/Arablish tokens into Arabic words. */
export function expandFranco(text: string): string {
  return text
    .split(/\s+/)
    .map((token) => {
      const clean = token.toLowerCase().replace(/[^a-z0-9?]/g, "");
      if (!clean) return token;
      if (FRANCO_MAP[clean]) return FRANCO_MAP[clean];
      // strip leading "el"/"al" article written in Franco
      const withoutArticle = clean.replace(/^(el|al)/, "");
      if (withoutArticle !== clean && FRANCO_MAP[withoutArticle]) {
        return `ال${FRANCO_MAP[withoutArticle]}`;
      }
      return token;
    })
    .join(" ");
}

export function normalizeInput(text: string): string {
  return normalizeArabic(expandFranco(text)).toLowerCase();
}

export function tokenize(text: string): string[] {
  return text.split(/\s+/).filter(Boolean);
}

export function contentTokens(text: string): string[] {
  return tokenize(normalizeInput(text)).filter((t) => t.length > 1 && !AR_STOPWORDS.has(t));
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let previous = new Array(b.length + 1).fill(0).map((_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

/** 0..1 similarity that tolerates heavy typos and Arabic spelling variants. */
export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const x = normalizeArabic(a).toLowerCase();
  const y = normalizeArabic(b).toLowerCase();
  if (x === y) return 1;
  if (x.length < 2 || y.length < 2) return x === y ? 1 : 0;
  if (x.includes(y) || y.includes(x)) {
    return 0.82 + 0.18 * (Math.min(x.length, y.length) / Math.max(x.length, y.length));
  }
  const distance = levenshtein(x, y);
  const ratio = 1 - distance / Math.max(x.length, y.length);
  // Common prefix reward helps partial names ("فيرو" vs "فيروز")
  let prefix = 0;
  while (prefix < x.length && prefix < y.length && x[prefix] === y[prefix]) prefix++;
  const prefixScore = prefix / Math.max(x.length, y.length);
  return Math.max(0, Math.min(1, ratio * 0.85 + prefixScore * 0.25));
}

/** Fuzzy token containment: how well a short pattern fits inside a longer input. */
export function patternFit(patternTokens: string[], inputTokens: string[]): number {
  if (!patternTokens.length) return 0;
  let total = 0;
  let matched = 0;
  for (const p of patternTokens) {
    let best = 0;
    for (const i of inputTokens) {
      const score = similarity(p, i);
      if (score > best) best = score;
      if (best >= 0.99) break;
    }
    total += best;
    if (best >= 0.74) matched++;
  }
  const coverage = matched / patternTokens.length;
  return coverage * 0.7 + (total / patternTokens.length) * 0.3;
}

export const AR_NUMBER_WORDS: Record<string, number> = {
  صفر: 0, واحد: 1, واحده: 1, اثنين: 2, تنين: 2, اتنين: 2, تلاته: 3, ثلاثه: 3, ثلاث: 3,
  اربعه: 4, اربع: 4, خمسه: 5, خمس: 5, سته: 6, ست: 6, سبعه: 7, سبع: 7, ثمانيه: 8, تمانيه: 8, ثمان: 8,
  تسعه: 9, تسع: 9, عشره: 10, عشر: 10, عشرين: 20, ثلاثين: 30, اربعين: 40, خمسين: 50, ستين: 60,
  سبعين: 70, تمانين: 80, تسعين: 90, ميه: 100, مئه: 100, نص: 0.5, ربع: 0.25,
};

export function extractNumbers(normalized: string): number[] {
  const out: number[] = [];
  const digitMatch = normalized.match(/\d+(?:\.\d+)?/g);
  if (digitMatch) for (const d of digitMatch) out.push(Number(d));
  for (const token of normalized.split(/\s+/)) {
    const word = AR_NUMBER_WORDS[token];
    if (typeof word === "number" && !out.includes(word)) out.push(word);
  }
  return out;
}
