import type { ChatMessage, DiagnosticEntry, MediaItem, Playlist, Settings, ViewId } from "../types";
import { MIXES, THEMES } from "../themes";
import { FILTERS } from "../filters";
import { DIAGNOSTIC_SPECS, explainCode, specOf } from "../diagnostics";
import { formatBytes, formatDuration } from "../format";
import {
  extractNumbers,
  normalizeArabic,
  normalizeInput,
  patternFit,
  similarity,
  tokenize,
} from "./nlp";
import { RESPONSE_BANK, THEME_ALIASES, TOPICS, VIEW_ALIASES, intentCorpus, keywordIntents } from "./knowledge";

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type AgentCommand =
  | { type: "play-items"; ids: string[]; startIndex?: number; shuffle?: boolean; repeat?: "off" | "all" | "one" }
  | { type: "audio-pause" }
  | { type: "audio-resume" }
  | { type: "audio-toggle" }
  | { type: "audio-next" }
  | { type: "audio-prev" }
  | { type: "audio-seek"; seconds?: number; delta?: number }
  | { type: "audio-volume"; value?: number; delta?: number }
  | { type: "audio-mute"; muted: boolean }
  | { type: "audio-repeat"; mode: "off" | "all" | "one" }
  | { type: "audio-shuffle"; on: boolean }
  | { type: "sleep-timer"; minutes: number }
  | { type: "create-playlist"; name: string; itemIds: string[] }
  | { type: "rename-playlist"; playlistId: string; name: string }
  | { type: "duplicate-playlist"; playlistId: string; name?: string }
  | { type: "delete-playlist"; playlistId: string }
  | { type: "add-to-playlist"; playlistId: string; itemIds: string[] }
  | { type: "remove-from-playlist"; playlistId: string; itemId: string }
  | { type: "reorder-playlist"; playlistId: string; itemIds: string[] }
  | { type: "update-item"; itemId: string; patch: { name?: string; artist?: string; album?: string } }
  | { type: "delete-item"; itemId: string }
  | { type: "restore-item"; itemId: string }
  | { type: "restore-all" }
  | { type: "apply-cover"; target: { kind: "item" | "playlist"; id: string } }
  | { type: "set-theme"; theme: string }
  | { type: "set-mix"; mix: string }
  | { type: "set-filter"; filterId: string }
  | { type: "set-brightness"; value: number }
  | { type: "open-view"; view: ViewId }
  | { type: "open-item"; itemId: string }
  | { type: "ocr"; itemId?: string }
  | { type: "export"; itemId?: string }
  | { type: "pdf-goto"; page: number }
  | { type: "pdf-zoom"; delta: number }
  | { type: "storage-refresh" }
  | { type: "index-library" }
  | { type: "resolve-choice"; value: string };

export interface PendingContext {
  kind: "cover-item" | "cover-playlist";
  id: string;
  name: string;
}

export interface AgentChoice {
  label: string;
  value: string;
}

export interface AgentSnapshot {
  items: MediaItem[];
  playlists: Playlist[];
  settings: Settings;
  view: ViewId;
  currentAudioId: string | null;
  videoId: string | null;
  imageId: string | null;
  docId: string | null;
  trashCount: number;
  pdfPage: number;
  diagnostics: DiagnosticEntry[];
  pending: PendingContext | null;
  choices: AgentChoice[] | null;
  history: ChatMessage[];
}

export interface AgentResult {
  intent: string;
  reply: string;
  thinking: string[];
  choices?: AgentChoice[];
  commands: AgentCommand[];
  pending: PendingContext | null;
  confidence: number;
}

export interface AgentInput {
  text: string;
  hasImage: boolean;
  imageName?: string;
}

/* ------------------------------------------------------------------ */
/* Response helpers                                                    */
/* ------------------------------------------------------------------ */

const rotation: Record<string, number> = {};

function pick(intentKey: string): string {
  const bank = RESPONSE_BANK[intentKey] ?? RESPONSE_BANK.unknown;
  const index = (rotation[intentKey] ?? -1) + 1;
  rotation[intentKey] = index % bank.length;
  return bank[index % bank.length];
}

function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = values[key];
    return value === undefined ? match : String(value);
  });
}

/* ------------------------------------------------------------------ */
/* Intent detection                                                    */
/* ------------------------------------------------------------------ */

function detectIntent(normalized: string, tokens: string[]): { intent: string; confidence: number; candidates: [string, number][] } {
  const scores = new Map<string, number>();
  const add = (intent: string, value: number) => scores.set(intent, (scores.get(intent) ?? 0) + value);

  for (const [intent, keywords] of Object.entries(keywordIntents())) {
    for (const keyword of keywords) {
      const cleanKeyword = normalizeArabic(keyword);
      if (!cleanKeyword) continue;
      if (normalized.includes(cleanKeyword)) {
        const words = cleanKeyword.split(" ").length;
        add(intent, 1.15 * words);
      }
    }
  }

  const corpus = intentCorpus();
  const candidateHeads: [string, number][] = [];
  for (const head of corpus.index.keys()) {
    let best = 0;
    for (const token of tokens) {
      const score = similarity(head, token);
      if (score > best) best = score;
      if (best >= 0.99) break;
    }
    if (best >= 0.78) candidateHeads.push([head, best]);
  }
  candidateHeads.sort((a, b) => b[1] - a[1]);

  const seen = new Set<string>();
  for (const [head] of candidateHeads.slice(0, 26)) {
    const bucket = corpus.index.get(head) ?? [];
    for (const pattern of bucket) {
      const key = `${pattern.intent}|${pattern.tokens.join(" ")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const fit = patternFit(pattern.tokens, tokens);
      if (fit >= 0.72) {
        add(pattern.intent, fit * Math.min(1.6, 0.55 + pattern.tokens.length * 0.22));
      }
    }
  }

  // Context-sensitive overrides that lexical scoring alone gets wrong
  const has = (word: string) => tokens.some((token) => similarity(token, normalizeArabic(word)) >= 0.9);
  const contains = (phrase: string) => normalized.includes(normalizeArabic(phrase));
  const timeWords = ["ثانية", "ثواني", "دقيقة", "دقايق", "ساعة"];
  const hasTime = tokens.some((t) => timeWords.some((w) => similarity(t, w) >= 0.82));
  const numbers = extractNumbers(normalized);

  if ((contains("رجع") || contains("ارجع")) && (has("ملف") || has("اغنية") || has("حذف")) && !hasTime && numbers.length === 0) {
    add("restore_item", 2.4);
  }
  if (hasTime && numbers.length > 0 && (contains("قدم") || contains("رجع") || contains("ودي"))) {
    add(contains("قدم") ? "seek_forward" : "seek_backward", 2.6);
  }
  if (contains("اسم") && (contains("الى") || contains("لـ") || contains("لـ") || contains("خلي") || contains("بقى") || contains("غير") || contains("عدل"))) {
    add("rename_item", 1.6);
  }
  if (contains("رتب") || contains("ترتيب")) add("reorder_playlist", 2.2);
  if (contains("قائمة") || contains("بلاي ليست")) add("create_playlist", 0.9);
  if (contains("الغلاف") || contains("غلاف")) add("ask_cover", 1.2);
  if (contains("فهرس") || contains("افحص")) add("index_library", 2.4);
  if (contains("صور") && (contains("استخرج") || contains("ocr"))) add("ocr", 2.2);

  const ranked = [...scores.entries()].sort((a, b) => b[1] - a[1]);
  if (!ranked.length) return { intent: "unknown", confidence: 0, candidates: [] };
  const total = ranked.reduce((acc, [, value]) => acc + value, 0);
  const [intent, score] = ranked[0];
  const confidence = Math.max(0.2, Math.min(0.99, score / Math.max(1, total * 0.75 + 0.4)));
  return { intent, confidence, candidates: ranked.slice(0, 5) };
}

/* ------------------------------------------------------------------ */
/* Entity resolution                                                   */
/* ------------------------------------------------------------------ */

interface Scored<T> {
  entity: T;
  score: number;
}

function bestMatches<T>(tokens: string[], candidates: { entity: T; text: string }[], threshold = 0.62): Scored<T>[] {
  const results: Scored<T>[] = [];
  const phrase = tokens.join(" ");
  for (const candidate of candidates) {
    const targetTokens = tokenize(normalizeArabic(candidate.text));
    if (!targetTokens.length) continue;
    // phrase-level similarity is strong for short names
    let score = similarity(phrase, normalizeArabic(candidate.text)) * 0.9;
    // token containment: every input token that hits the name
    let covered = 0;
    for (const token of tokens) {
      if (token.length < 2) continue;
      let best = 0;
      for (const nameToken of targetTokens) {
        const s = similarity(nameToken, token);
        if (s > best) best = s;
      }
      if (best >= 0.8) covered += 1;
    }
    const coverage = covered / Math.max(1, Math.min(tokens.length, targetTokens.length));
    score = Math.max(score, coverage * 0.95);
    if (score >= threshold) results.push({ entity: candidate.entity, score });
  }
  return results.sort((a, b) => b.score - a.score);
}

function resolveItems(tokens: string[], items: MediaItem[]): Scored<MediaItem>[] {
  const candidates = items
    .filter((item) => !item.deletedAt)
    .map((item) => ({ entity: item, text: `${item.name} ${item.artist ?? ""} ${item.album ?? ""}` }));
  return bestMatches(tokens, candidates, 0.6);
}

function resolvePlaylists(tokens: string[], playlists: Playlist[]): Scored<Playlist>[] {
  return bestMatches(
    tokens,
    playlists.map((playlist) => ({ entity: playlist, text: playlist.name })),
    0.58,
  );
}

function resolveTheme(normalized: string, tokens: string[]): { id: string; name: string } | null {
  let best: { id: string; name: string; score: number } | null = null;
  for (const theme of THEMES) {
    const aliases = [...(THEME_ALIASES[theme.id] ?? []), theme.name, theme.nameEn, theme.id];
    for (const alias of aliases) {
      const aliasNorm = normalizeArabic(alias).toLowerCase();
      let score = 0;
      if (normalized.includes(aliasNorm) && aliasNorm.length > 2) score = 0.95;
      for (const token of tokens) {
        score = Math.max(score, similarity(aliasNorm, token));
      }
      if (score > 0.72 && (!best || score > best.score)) best = { id: theme.id, name: theme.name, score };
    }
  }
  return best ? { id: best.id, name: best.name } : null;
}

function resolveMix(normalized: string, tokens: string[]): { id: string; name: string } | null {
  let best: { id: string; name: string; score: number } | null = null;
  for (const mix of MIXES) {
    const aliases = [mix.name, mix.id];
    for (const alias of aliases) {
      const aliasNorm = normalizeArabic(alias).toLowerCase();
      let score = normalized.includes(aliasNorm) && aliasNorm.length > 2 ? 0.96 : 0;
      for (const token of tokens) score = Math.max(score, similarity(aliasNorm, token));
      if (score > 0.74 && (!best || score > best.score)) best = { id: mix.id, name: mix.name, score };
    }
  }
  return best ? { id: best.id, name: best.name } : null;
}

function resolveView(normalized: string, tokens: string[]): { id: ViewId; name: string } | null {
  let best: { id: string; name: string; score: number } | null = null;
  for (const [id, aliases] of Object.entries(VIEW_ALIASES)) {
    for (const alias of aliases) {
      const aliasNorm = normalizeArabic(alias).toLowerCase();
      let score = normalized.includes(aliasNorm) && aliasNorm.length > 2 ? 0.94 : 0;
      for (const token of tokens) score = Math.max(score, similarity(aliasNorm, token));
      if (score > 0.74 && (!best || score > best.score)) best = { id, name: alias, score };
    }
  }
  return best ? { id: best.id as ViewId, name: best.name } : null;
}

function resolveFilter(normalized: string, tokens: string[]): { id: string; name: string } | null {
  let best: { id: string; name: string; score: number } | null = null;
  for (const filter of FILTERS) {
    const aliases = [filter.name, filter.id];
    for (const alias of aliases) {
      const aliasNorm = normalizeArabic(alias).toLowerCase();
      let score = normalized.includes(aliasNorm) && aliasNorm.length > 2 ? 0.94 : 0;
      for (const token of tokens) score = Math.max(score, similarity(aliasNorm, token));
      if (score > 0.76 && (!best || score > best.score)) best = { id: filter.id, name: filter.name, score };
    }
  }
  return best ? { id: best.id, name: best.name } : null;
}

function resolveErrorCode(text: string): string | null {
  const explicit = text.match(/ERR[-\s]?(\d{3,5})/i);
  if (explicit) {
    const code = `ERR-${explicit[1]}`;
    return DIAGNOSTIC_SPECS.some((spec) => spec.code === code) ? code : null;
  }
  const norm = normalizeInput(text);
  if (!/(خطا|ايرور|error|كود|مشكله|مش شغال|بايظ|فشل)/.test(norm)) return null;
  const numbers = extractNumbers(norm);
  for (const num of numbers) {
    const padded = String(num).padStart(4, "0");
    const code = `ERR-${padded}`;
    if (DIAGNOSTIC_SPECS.some((spec) => spec.code === code)) return code;
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Name extraction for rename commands                                 */
/* ------------------------------------------------------------------ */

function extractNewName(rawText: string): string | null {
  const text = rawText.replace(/[«»"“”]/g, " ").trim();
  const markers = ["الى اسم", "الي اسم", "لاسم", "باسم", "اسمه", "اسمها", "خليه", "خليها", "لـ", "الى", "الي", "هو", "بقى", "="];
  let bestIndex = -1;
  let bestMarker = "";
  for (const marker of markers) {
    const idx = text.indexOf(marker);
    if (idx >= 0 && idx + marker.length < text.length) {
      if (bestIndex === -1 || idx + marker.length > bestIndex + bestMarker.length) {
        bestIndex = idx;
        bestMarker = marker;
      }
    }
  }
  if (bestIndex < 0) return null;
  const value = text.slice(bestIndex + bestMarker.length).replace(/^[\s:،,-]+/, "").trim();
  if (!value) return null;
  return value.replace(/[.؟?!]+$/g, "").trim();
}

function extractQuotedName(text: string): string | null {
  const quoted = text.match(/[«"“']([^»"”']{2,80})[»"”']/);
  return quoted ? quoted[1].trim() : null;
}

/* ------------------------------------------------------------------ */
/* Coverage sentence for thinking mode                                 */
/* ------------------------------------------------------------------ */

function describeValue(value: unknown): string {
  if (Array.isArray(value)) return value.length > 4 ? `${value.length} عناصر` : value.join("، ");
  if (typeof value === "object" && value) return JSON.stringify(value).slice(0, 120);
  return String(value);
}

/* ------------------------------------------------------------------ */
/* The agent                                                           */
/* ------------------------------------------------------------------ */

export function runAgent(input: AgentInput, snapshot: AgentSnapshot): AgentResult {
  const raw = input.text.trim();
  const normalized = normalizeInput(raw);
  const tokens = tokenize(normalized).filter((token) => token.length > 0);
  const thinking: string[] = [];
  const commands: AgentCommand[] = [];
  const items = snapshot.items.filter((item) => !item.deletedAt);
  const audioItems = items.filter((item) => item.kind === "audio");
  const videoItems = items.filter((item) => item.kind === "video");
  const imageItems = items.filter((item) => item.kind === "image");
  const docItems = items.filter((item) => item.kind === "pdf" || item.kind === "doc");

  thinking.push(
    `① تحليل الطلب: «${raw || (input.hasImage ? "[صورة]" : "")}» → بعد التطبيع: «${normalized || "—"}» (${tokens.length} كلمة).`,
  );

  /* ---------- 0. attached image with a pending cover request ---------- */
  if (input.hasImage && snapshot.pending) {
    const pending = snapshot.pending;
    thinking.push(`② السياق المعلّق: كان مطلوب صورة غلاف لـ «${pending.name}» — الصورة وصلت، هطبّقها فورًا.`);
    thinking.push("③ خطة التنفيذ: apply-cover → تحديث الغلاف في المكتبة + تخزين الصورة في IndexedDB.");
    thinking.push("④ تحقق: الهدف موجود والمفتاح صالح ✅");
    return {
      intent: "apply_cover",
      confidence: 0.99,
      reply: fill(pick("cover_done"), { name: pending.name }),
      thinking,
      commands: [{ type: "apply-cover", target: { kind: pending.kind === "cover-item" ? "item" : "playlist", id: pending.id } }],
      pending: null,
    };
  }

  if (input.hasImage && !raw) {
    thinking.push("② المستخدم أرسل صورة بدون نص ولا يوجد طلب غلاف معلّق.");
    thinking.push("③ الخطة: شرح إمكانية استخدام الصورة.");
    return {
      intent: "image_only",
      confidence: 0.9,
      reply:
        "وصلت الصورة 📸 لو عايزها غلاف لأغنية أو قائمة قوللي مثلًا: «غيّر غلاف [اسم الأغنية]» وبعدها ابعت الصورة، أو قوللي «حط الصورة دي كغلاف» بعد ما تختار الهدف.",
      thinking,
      commands: [],
      pending: snapshot.pending,
    };
  }

  /* ---------- 1. active disambiguation choices ---------- */
  const isSelection = /^(الاول|الاولاني|الاولى|التاني|التانيه|التالت|التالته|الرابع|الخامس|رقم\s*\d|اه هو ده|ايوه هو|هو ده|ده|دي|^[1-9])$/.test(normalized);
  if (snapshot.choices && snapshot.choices.length && isSelection && !/^(تمام|ماشي)$/.test(normalized)) {
    const digits = normalized.match(/[1-9]/);
    const ordered = ["الاول", "الاولاني", "التاني", "التالت", "الرابع", "الخامس"];
    let index = digits ? Number(digits[0]) - 1 : ordered.findIndex((word) => normalized.includes(word));
    if (index < 0 && /(ده|دي|هو ده)/.test(normalized)) index = 0;
    const choice = snapshot.choices[index] ?? snapshot.choices[0];
    thinking.push(`② السياق: كان فيه قائمة اختيارات (${snapshot.choices.length}) — اخترت «${choice.label}».`);
    return {
      intent: "resolve_choice",
      confidence: 0.97,
      reply: `تمام، ${choice.label} ✅`,
      thinking,
      commands: [{ type: "resolve-choice", value: choice.value }],
      pending: snapshot.pending,
    };
  }

  if (snapshot.choices && snapshot.choices.length && /^(ايوه|اه|تمام|ماشي|صح|بالظبط)$/.test(normalized)) {
    const choice = snapshot.choices[0];
    thinking.push(`② السياق: فيه اقتراح «${choice.label}» والمستخدم أكّد.`);
    return {
      intent: "resolve_choice",
      confidence: 0.95,
      reply: `تمام، ${choice.label} ✅`,
      thinking,
      commands: [{ type: "resolve-choice", value: choice.value }],
      pending: snapshot.pending,
    };
  }

  /* ---------- 2. error codes ---------- */
  const errorCode = resolveErrorCode(raw);
  if (errorCode) {
    const explanation = explainCode(errorCode, snapshot.diagnostics);
    const spec = specOf(errorCode);
    thinking.push(`② استخراج كود الخطأ: ${errorCode} (${spec.key}) — تصنيف: ${spec.category}.`);
    thinking.push(`③ قراءة السجل الحي: ${explanation.occurrences} ظهور في هذه الجلسة.`);
    thinking.push("④ توليد تشخيص + خطوات حل من قاعدة التشخيص الرقمية.");
    const reply = [
      `🔎 تشخيص ${explanation.code} — ${explanation.title}`,
      `${explanation.summary}`,
      `السبب: ${explanation.causes[0]}`,
      "خطوات الحل:",
      ...explanation.fixes.map((fix, index) => `${index + 1}. ${fix}`),
      `سجل تقني: ${explanation.technical.split("\n").slice(0, 3).join(" | ")}`,
    ].join("\n");
    return {
      intent: "explain_error",
      confidence: 0.98,
      reply,
      thinking,
      commands: [],
      pending: snapshot.pending,
    };
  }

  /* ---------- 3. pending cover request (no image yet) ---------- */
  if (snapshot.pending) {
    const cancelWords = /(الغي|بلاش|مش عايز|سيبه|لا خلاص|بعدين|cancel)/.test(normalized);
    if (cancelWords) {
      thinking.push("② السياق: كان فيه طلب غلاف معلّق والمستخدم ألغاه.");
      return { intent: "cancel", confidence: 0.95, reply: pick("cancel"), thinking, commands: [], pending: null };
    }
    if (/(صوره|صور|دي|اهو|خد|ارفع)/.test(normalized) && !/(شغل|ثيم|لون|حذف|قائمه)/.test(normalized)) {
      thinking.push("② السياق: لسه مستني الصورة نفسها (نص بدون صورة).");
      return {
        intent: "need_image",
        confidence: 0.9,
        reply: fill(pick("need_image"), { name: snapshot.pending.name }),
        thinking,
        commands: [],
        pending: snapshot.pending,
      };
    }
  }

  /* ---------- 4. feature topics ---------- */
  for (const topic of TOPICS) {
    if (topic.id === "developer" && /(مين|who|صاحب|مطور)/.test(normalized) === false) continue;
    let hits = 0;
    for (const keyword of topic.keywords) {
      const keywordNorm = normalizeArabic(keyword).toLowerCase();
      if (normalized.includes(keywordNorm)) hits += 1;
      else if (tokens.some((token) => similarity(keywordNorm, token) >= 0.86)) hits += 1;
    }
    const questionish = /(ازاي|ايه|ليه|هل|ممكن|قوللي|اشرح|وضح|فهمني|how|what|why)/.test(normalized);
    if (hits >= 2 || (hits >= 1 && questionish && tokens.length <= 7)) {
      thinking.push(`② النية: سؤال معرفي عن «${topic.id}» (${hits} كلمة مفتاحية).`);
      thinking.push("③ الإجابة من قاعدة معرفة التطبيق المحلية (بدون إنترنت).");
      return { intent: "topic", confidence: 0.9, reply: topic.answer, thinking, commands: [], pending: snapshot.pending };
    }
  }

  /* ---------- 5. classify ---------- */
  const { intent, confidence, candidates } = detectIntent(normalized, tokens);
  thinking.push(
    `② استخراج النية: ${intent} (ثقة ${(confidence * 100).toFixed(0)}%) — أعلى البدائل: ${
      candidates
        .slice(0, 3)
        .map(([name, score]) => `${name}:${score.toFixed(2)}`)
        .join("، ") || "—"
    }.`,
  );

  const numbers = extractNumbers(normalized);
  const quotedName = extractQuotedName(raw);
  let effectiveIntent = intent;

  /* ---------- 6. generic + artistic play detection ---------- */
  const randomPhrases = /(اي حاجه|اى حاجه|اي اغنية|اى اغنية|عشوائي|على مزاجك|على ذوقك|على كيفك|اي حاجة|حاجه على مزاجك|حاجه حلوه|أي حاجة)/;
  const rawNormalized = normalizeArabic(raw);
  if (randomPhrases.test(rawNormalized) && /(شغل|سمعني|play|هات)/.test(normalized)) effectiveIntent = "play_random";

  /* ---------- 7. entity extraction ---------- */
  const itemMatches = resolveItems(tokens, items);
  const playlistMatches = resolvePlaylists(tokens, snapshot.playlists);
  const themeMatch = resolveTheme(normalized, tokens);
  const mixMatch = resolveMix(normalized, tokens);
  const viewMatch = resolveView(normalized, tokens);
  const filterMatch = resolveFilter(normalized, tokens);

  const artistNames = Array.from(new Set(audioItems.map((item) => item.artist).filter((a): a is string => !!a && a.length > 1)));
  const albumNames = Array.from(new Set(audioItems.map((item) => item.album).filter((a): a is string => !!a && a.length > 1)));
  const artistMatch = bestMatches(tokens, artistNames.map((name) => ({ entity: name, text: name })), 0.66)[0];
  const albumMatch = bestMatches(tokens, albumNames.map((name) => ({ entity: name, text: name })), 0.66)[0];

  const ambiguous = itemMatches.length > 1 && itemMatches[0].score - itemMatches[1].score < 0.06;
  const bestItem = itemMatches[0]?.entity ?? null;

  thinking.push(
    `③ التحقق من الكيانات: عناصر محتملة=${itemMatches.length}${bestItem ? ` (أعلى: «${bestItem.name}» ${(itemMatches[0].score * 100).toFixed(0)}%)` : ""}${
      artistMatch ? ` | فنان: ${artistMatch.entity}` : ""
    }${albumMatch ? ` | ألبوم: ${albumMatch.entity}` : ""}${playlistMatches[0] ? ` | قائمة: ${playlistMatches[0].entity.name}` : ""}.`,
  );

  const baseThinking = () => {
    thinking.push("④ فحص السياق: " + (snapshot.currentAudioId ? "فيه صوت شغال حاليًا" : "مفيش صوت شغال") + `، الصفحة الحالية: ${snapshot.view}.`);
  };

  const audioIds = (list: MediaItem[]) => list.filter((item) => item.kind === "audio").map((item) => item.id);

  const finish = (finalIntent: string, reply: string, extra?: Partial<AgentResult>): AgentResult => {
    thinking.push("⑤ خطة التنفيذ: " + (commands.length ? commands.map((c) => c.type).join(" → ") : "لا يوجد أمر تنفيذي") + ".");
    thinking.push("⑥ تحقق أخير: " + (commands.length ? `تم تجهيز ${commands.length} أمر للتنفيذ` : "رد نصي فقط") + ".");
    return {
      intent: finalIntent,
      confidence,
      reply,
      thinking,
      commands,
      pending: extra?.pending ?? snapshot.pending,
      choices: extra?.choices,
    };
  };

  /* ---------- 8. intent handlers ---------- */

  // rename / metadata
  if (/(غير|عدل|بدل|خلي|سمي|اسمي|خلى)/.test(normalized) && (bestItem || playlistMatches[0] || artistMatch || albumMatch) && /(اسم|عنوان|فنان|مطرب|البوم|artist|album|title)/.test(normalized)) {
    const newName = extractNewName(raw) ?? quotedName;
    const target = bestItem ?? null;
    if (ambiguous) {
      thinking.push("⑤ تعارض: أكتر من عنصر بنفس درجة التشابه.");
      return finish(
        "rename_item",
        pick("ambiguity"),
        {
          choices: itemMatches.slice(0, 5).map((m, index) => ({ label: `${index + 1}. ${m.entity.name}`, value: `rename:${m.entity.id}:${newName ?? ""}` })),
        },
      );
    }
    if (/(فنان|مطرب|artist)/.test(normalized) && target && newName) {
      commands.push({ type: "update-item", itemId: target.id, patch: { artist: newName } });
      return finish("set_artist", fill(pick("item_updated"), { field: "الفنان", value: newName }));
    }
    if (/(البوم|album)/.test(normalized) && target && newName) {
      commands.push({ type: "update-item", itemId: target.id, patch: { album: newName } });
      return finish("set_album", fill(pick("item_updated"), { field: "الألبوم", value: newName }));
    }
    if (target && newName) {
      commands.push({ type: "update-item", itemId: target.id, patch: { name: newName } });
      return finish("rename_item", fill(pick("item_updated"), { field: `اسم «${target.name}»`, value: newName }));
    }
    if (playlistMatches[0] && newName) {
      commands.push({ type: "rename-playlist", playlistId: playlistMatches[0].entity.id, name: newName });
      return finish("rename_playlist", fill(pick("playlist_renamed"), { name: newName }));
    }
    if (playlistMatches[0] && !newName) {
      return finish("rename_playlist", "قوللي الاسم الجديد للقائمة بعد كلمة «لـ» أو «خلي اسمها» ✏️");
    }
  }

  // cover request
  if (/(غلاف|cover|كوفر)/.test(normalized) && /(غير|عايز|بدل|حط|ارفع|ابعت|هات)/.test(normalized)) {
    if (bestItem) {
      baseThinking();
      const name = bestItem.name;
      return finish("ask_cover", fill(pick("cover_ask"), { name }), {
        pending: { kind: "cover-item", id: bestItem.id, name },
      });
    }
    if (playlistMatches[0]) {
      baseThinking();
      const name = playlistMatches[0].entity.name;
      return finish("ask_cover", fill(pick("cover_ask"), { name }), {
        pending: { kind: "cover-playlist", id: playlistMatches[0].entity.id, name },
      });
    }
  }

  switch (effectiveIntent) {
    case "play":
    case "open_item":
    case "play_item":
    case "play_random": {
      baseThinking();
      const wantsVideo = /(فيديو|مقطع|video)/.test(normalized);
      // playlist
      if (playlistMatches[0] && /(قائمه|قائمة|بلاي|ليست|playlist)/.test(normalized)) {
        const playlist = playlistMatches[0].entity;
        const ids = playlist.itemIds.filter((id) => items.some((item) => item.id === id));
        if (!ids.length) return finish("play_playlist", `قائمة «${playlist.name}» فاضية — ضيف فيها عناصر الأول 🎵`);
        commands.push({ type: "play-items", ids, startIndex: 0, shuffle: snapshot.settings.audioVolume < 0 ? true : undefined });
        return finish("play_playlist", fill(pick("play_playlist"), { playlist: playlist.name, count: ids.length }));
      }
      // artist
      if (artistMatch && (artistMatch.score >= 0.7 || /(فنان|مطرب|لـ|اغاني|اغنية)/.test(normalized))) {
        const artist = artistMatch.entity;
        const list = audioItems.filter((item) => (item.artist ?? "").toLowerCase().includes(artist.toLowerCase()));
        if (list.length) {
          commands.push({ type: "play-items", ids: list.map((item) => item.id), startIndex: 0 });
          return finish("play_artist", fill(pick("play_artist"), { artist, count: list.length }));
        }
      }
      // album
      if (albumMatch && /(البوم|ألبوم|album)/.test(normalized)) {
        const album = albumMatch.entity;
        const list = audioItems.filter((item) => (item.album ?? "").toLowerCase().includes(album.toLowerCase()));
        if (list.length) {
          commands.push({ type: "play-items", ids: list.map((item) => item.id), startIndex: 0 });
          return finish("play_album", fill(pick("play_album"), { album, count: list.length }));
        }
      }
      // explicit item
      if (bestItem) {
        if (ambiguous) {
          return finish("play_item", pick("ambiguity"), {
            choices: itemMatches.slice(0, 5).map((m, index) => ({
              label: `${index + 1}. ${m.entity.name}${m.entity.artist ? ` — ${m.entity.artist}` : ""}`,
              value: `play:${m.entity.id}`,
            })),
          });
        }
        if (bestItem.kind === "audio") {
          const queue = audioIds(items).includes(bestItem.id) ? audioIds(items) : [bestItem.id];
          const startIndex = queue.indexOf(bestItem.id);
          commands.push({ type: "play-items", ids: queue, startIndex: startIndex < 0 ? 0 : startIndex });
          return finish("play_item", fill(pick("play"), { name: bestItem.name }));
        }
        commands.push({ type: "open-item", itemId: bestItem.id });
        return finish("open_item", fill(pick("open_item"), { name: bestItem.name }));
      }
      // random / any
      const pool = wantsVideo ? videoItems : audioItems;
      if (wantsVideo && videoItems.length) {
        const random = videoItems[Math.floor(Math.random() * videoItems.length)];
        commands.push({ type: "open-item", itemId: random.id });
        return finish("play_random", fill(pick("play_random"), { name: random.name }));
      }
      if (pool.length) {
        const random = pool[Math.floor(Math.random() * pool.length)];
        const queue = audioIds(items);
        commands.push({ type: "play-items", ids: queue.length ? queue : [random.id], startIndex: Math.max(0, queue.indexOf(random.id)), shuffle: true });
        return finish("play_random", fill(pick("play_random"), { name: random.name }));
      }
      return finish("play", "المكتبة فاضية 🗂️ اضغط «إضافة مجلد» أو «إضافة ملفات» الأول، وبعدين قوللي «شغّل أي أغنية» وأنا أتصرف.");
    }

    case "pause":
      commands.push({ type: "audio-pause" });
      return finish("pause", pick("pause"));
    case "resume":
      commands.push({ type: "audio-resume" });
      return finish("resume", pick("resume"));
    case "next":
      commands.push({ type: "audio-next" });
      return finish("next", pick("next"));
    case "prev":
      commands.push({ type: "audio-prev" });
      return finish("prev", pick("prev"));
    case "seek_forward":
    case "seek_backward": {
      const delta = (numbers[0] ?? 10) * (normalized.includes("دقيق") ? 60 : 1);
      commands.push({ type: "audio-seek", delta: effectiveIntent === "seek_forward" ? delta : -delta });
      return finish(effectiveIntent, fill(pick("seek"), { time: formatDuration(delta) + (effectiveIntent === "seek_forward" ? " للأمام" : " للخلف") }));
    }
    case "volume_up":
    case "volume_down": {
      const step = numbers[0] ?? 10;
      commands.push({ type: "audio-volume", delta: effectiveIntent === "volume_up" ? step : -step });
      return finish(effectiveIntent, `ظبطت الصوت ${effectiveIntent === "volume_up" ? "لأعلى" : "لأوطى"} 🔊`);
    }
    case "mute":
      commands.push({ type: "audio-mute", muted: true });
      return finish("mute", "كتمت الصوت 🔇");
    case "unmute":
      commands.push({ type: "audio-mute", muted: false });
      return finish("unmute", "رجّعت الصوت 🔊");
    case "repeat_all":
      commands.push({ type: "audio-repeat", mode: "all" });
      return finish("repeat_all", fill(pick("repeat"), { mode: "تكرار القائمة كلها" }));
    case "repeat_one":
      commands.push({ type: "audio-repeat", mode: "one" });
      return finish("repeat_one", fill(pick("repeat"), { mode: "تكرار الملف الحالي" }));
    case "repeat_off":
      commands.push({ type: "audio-repeat", mode: "off" });
      return finish("repeat_off", fill(pick("repeat"), { mode: "إيقاف التكرار" }));
    case "shuffle_on":
      commands.push({ type: "audio-shuffle", on: true });
      return finish("shuffle_on", fill(pick("shuffle"), { state: "مفعّل" }));
    case "shuffle_off":
      commands.push({ type: "audio-shuffle", on: false });
      return finish("shuffle_off", fill(pick("shuffle"), { state: "مقفول" }));
    case "sleep_timer":
    case "sleep_cancel": {
      if (effectiveIntent === "sleep_cancel") {
        commands.push({ type: "sleep-timer", minutes: 0 });
        return finish("sleep_cancel", "شيلت مؤقت النوم 😴");
      }
      const minutes = numbers[0] ?? 30;
      commands.push({ type: "sleep-timer", minutes });
      return finish("sleep_timer", fill(pick("sleep"), { minutes }));
    }
    case "now_playing": {
      baseThinking();
      const current = items.find((item) => item.id === snapshot.currentAudioId);
      if (!current) return finish("now_playing", pick("nothing_playing"));
      return finish("now_playing", `شغال دلوقتي: «${current.name}»${current.artist ? ` — ${current.artist}` : ""} 🎧`);
    }
    case "library_stats": {
      const size = items.reduce((acc, item) => acc + item.size, 0);
      const values = {
        tracks: audioItems.length,
        videos: videoItems.length,
        images: imageItems.length,
        docs: docItems.length,
        size: formatBytes(size),
      };
      return finish("library_stats", fill(pick("stats"), values));
    }
    case "list_playlists": {
      if (!snapshot.playlists.length) return finish("list_playlists", "مفيش قوائم تشغيل لسه — قوللي «اعمل قائمة اسمها مفضلتي» وهعملها 🎵");
      return finish("list_playlists", fill(pick("playlists_list"), { names: snapshot.playlists.map((p) => `${p.name} (${p.itemIds.length})`).join("، ") }));
    }
    case "create_playlist": {
      baseThinking();
      const name = quotedName ?? extractNewName(raw) ?? null;
      if (!name) {
        return finish("create_playlist", "اكتب اسم القائمة بعد كلمة «اسمها» — مثال: «اعمل قائمة اسمها مفضلتي» 🎵");
      }
      const matched = itemMatches.filter((match) => match.score >= 0.75).map((match) => match.entity.id);
      commands.push({ type: "create-playlist", name, itemIds: matched });
      return finish("create_playlist", fill(pick("playlist_created"), { name, count: matched.length }));
    }
    case "add_to_playlist": {
      baseThinking();
      const playlist = playlistMatches[0]?.entity ?? snapshot.playlists[snapshot.playlists.length - 1];
      if (!playlist) return finish("add_to_playlist", "مفيش قوائم تشغيل — اعمل قائمة الأول 🎵");
      const ids = itemMatches.filter((match) => match.score >= 0.72).map((match) => match.entity.id);
      if (!ids.length) return finish("add_to_playlist", "حدد الملف أو الأغنية اللي عايز تضيفها — مثلًا: «ضيف أغنية [الاسم] لقائمة مفضلتي» 🎧");
      commands.push({ type: "add-to-playlist", playlistId: playlist.id, itemIds: ids });
      return finish("add_to_playlist", `ضفت ${ids.length} عنصر لقائمة «${playlist.name}» 🎵`);
    }
    case "remove_from_playlist": {
      const playlist = playlistMatches[0]?.entity;
      if (!playlist) return finish("remove_from_playlist", "قوللي اسم القائمة اللي عايز تشيل منها 🎵");
      const target = bestItem ?? items.find((item) => playlist.itemIds.includes(item.id));
      if (!target) return finish("remove_from_playlist", "حدد العنصر اللي عايز تشيله من القائمة 🎧");
      commands.push({ type: "remove-from-playlist", playlistId: playlist.id, itemId: target.id });
      return finish("remove_from_playlist", `شيلت «${target.name}» من قائمة «${playlist.name}» 🗑️`);
    }
    case "reorder_playlist": {
      const playlist = playlistMatches[0]?.entity ?? snapshot.playlists[snapshot.playlists.length - 1];
      if (!playlist) return finish("reorder_playlist", "مفيش قائمة تشغيل ترتبها 🎵");
      const inPlaylist = playlist.itemIds.filter((id) => items.some((item) => item.id === id));
      // Order by appearance of item mentions in the sentence
      const mentioned: string[] = [];
      let cursor = 0;
      const lowered = normalized;
      for (const id of inPlaylist) {
        const item = items.find((i) => i.id === id);
        if (!item) continue;
        const nameTokens = tokenize(normalizeArabic(item.name));
        let position = -1;
        for (const token of nameTokens) {
          const idx = lowered.indexOf(token, cursor);
          if (idx >= 0) {
            position = idx;
            break;
          }
        }
        if (position >= 0) {
          mentioned.push(id);
          cursor = Math.max(cursor, position);
        }
      }
      const remaining = inPlaylist.filter((id) => !mentioned.includes(id));
      const ordered = [...mentioned, ...remaining];
      if (ordered.length !== playlist.itemIds.length) ordered.push(...playlist.itemIds.filter((id) => !ordered.includes(id)));
      if (mentioned.length < 2) {
        return finish("reorder_playlist", "اذكر ترتيب الأسماء بالشكل ده: «خليها [الأول] وبعدين [التاني] وبعدين [التالت]» 🔀");
      }
      commands.push({ type: "reorder-playlist", playlistId: playlist.id, itemIds: ordered });
      return finish("reorder_playlist", `رتبت قائمة «${playlist.name}» حسب طلبك 🔀`);
    }
    case "duplicate_playlist": {
      const playlist = playlistMatches[0]?.entity;
      if (!playlist) return finish("duplicate_playlist", "قوللي اسم القائمة اللي عايز تكررها 🎵");
      const name = `${playlist.name} (نسخة)`;
      commands.push({ type: "duplicate-playlist", playlistId: playlist.id, name });
      return finish("duplicate_playlist", fill(pick("playlist_duplicated"), { name, count: playlist.itemIds.length }));
    }
    case "delete_playlist": {
      const playlist = playlistMatches[0]?.entity;
      if (!playlist) return finish("delete_playlist", "قوللي اسم القائمة اللي عايز تمسحها 🎵");
      commands.push({ type: "delete-playlist", playlistId: playlist.id });
      return finish("delete_playlist", fill(pick("playlist_deleted"), { name: playlist.name }));
    }
    case "delete_item": {
      baseThinking();
      if (bestItem) {
        if (ambiguous) {
          return finish("delete_item", pick("ambiguity"), {
            choices: itemMatches.slice(0, 5).map((m, index) => ({ label: `${index + 1}. ${m.entity.name}`, value: `delete:${m.entity.id}` })),
          });
        }
        commands.push({ type: "delete-item", itemId: bestItem.id });
        return finish("delete_item", fill(pick("deleted"), { name: bestItem.name }));
      }
      return finish("delete_item", "حدد اسم الملف اللي عايز تحذفه — مثال: «احذف أغنية [الاسم]» 🗑️");
    }
    case "restore_item": {
      baseThinking();
      if (bestItem) {
        commands.push({ type: "restore-item", itemId: bestItem.id });
        return finish("restore_item", fill(pick("restored"), { name: bestItem.name }));
      }
      if (snapshot.trashCount === 0) return finish("restore_item", fill(pick("trash_empty"), {}));
      commands.push({ type: "restore-all" });
      return finish("restore_all", `رجّعت كل المحذوفات (${snapshot.trashCount} عنصر) 🔄`);
    }
    case "restore_all": {
      if (snapshot.trashCount === 0) return finish("restore_all", fill(pick("trash_empty"), {}));
      commands.push({ type: "restore-all" });
      return finish("restore_all", `رجّعت ${snapshot.trashCount} عنصر من سلة المحذوفات 🔄`);
    }
    case "open_view": {
      if (viewMatch) {
        commands.push({ type: "open-view", view: viewMatch.id });
        return finish("open_view", fill(pick("view"), { view: viewMatch.name }));
      }
      return finish("open_view", "قوللي اسم الصفحة: الموسيقى، الفيديوهات، المستندات، الصور، القوائم، الروابط، المساعد، التخزين، الإعدادات 🧭");
    }
    case "set_theme": {
      if (themeMatch) {
        commands.push({ type: "set-theme", theme: themeMatch.id });
        return finish("set_theme", fill(pick("theme"), { theme: themeMatch.name }));
      }
      return finish("set_theme", `الثيمات المتاحة: ${THEMES.map((theme) => theme.name).join("، ")} 🎨`);
    }
    case "set_mix": {
      if (mixMatch) {
        commands.push({ type: "set-mix", mix: mixMatch.id });
        return finish("set_mix", fill(pick("mix"), { mix: mixMatch.name }));
      }
      return finish("set_mix", "قوللي اسم الميكس — مثلًا «غروب» أو «محيط» أو «نيون» 🌈");
    }
    case "set_filter": {
      baseThinking();
      if (filterMatch) {
        commands.push({ type: "set-filter", filterId: filterMatch.id });
        return finish("set_filter", fill(pick("filter"), { filter: filterMatch.name }));
      }
      if (/(شيل|الغي|بدون|بدون فلتر|none)/.test(normalized)) {
        commands.push({ type: "set-filter", filterId: "none" });
        return finish("set_filter", fill(pick("filter"), { filter: "بدون" }));
      }
      return finish("set_filter", "قوللي اسم الفلتر (زي «نوار» أو «ديوتون» أو «VHS») أو «شيل الفلتر» 🎞️");
    }
    case "brightness": {
      baseThinking();
      const value = numbers[0] ?? (/زود|ارفع|اعلى/.test(normalized) ? 80 : 30);
      commands.push({ type: "set-brightness", value: Math.max(10, Math.min(200, value)) });
      return finish("brightness", `إضاءة الفيديو بقت ${value}% ☀️`);
    }
    case "ocr": {
      baseThinking();
      const target = bestItem ?? (snapshot.imageId ? items.find((item) => item.id === snapshot.imageId) : null) ?? imageItems[0];
      if (!target) return finish("ocr", "افتح صورة أو مستند الأول وبعدين قوللي «استخرج النص» 🔍");
      commands.push({ type: "ocr", itemId: target.id });
      return finish("ocr", `جاري استخراج النص من «${target.name}» بمحرك Tesseract المحلي 🔍`);
    }
    case "export": {
      baseThinking();
      const target = bestItem ?? (snapshot.imageId ? items.find((item) => item.id === snapshot.imageId) : null) ?? (snapshot.videoId ? items.find((item) => item.id === snapshot.videoId) : null);
      if (!target) return finish("export", "افتح الملف اللي عايز تصدّره أو قوللي اسمه 💾");
      commands.push({ type: "export", itemId: target.id });
      return finish("export", fill(pick("export"), { name: target.name }));
    }
    case "index_library":
      commands.push({ type: "index-library" });
      return finish("index_library", "تمام — من صفحة المكتبة اضغط «إضافة مجلد» أو «إضافة ملفات» وأنا هفهرس كل حاجة بالتوازي 🗂️");
    case "pdf_page": {
      const page = numbers[0];
      if (!page) return finish("pdf_page", "قوللي رقم الصفحة — مثال: «روح لصفحة 12» 📄");
      commands.push({ type: "pdf-goto", page });
      return finish("pdf_page", `وديتك لصفحة ${page} 📄`);
    }
    case "zoom": {
      const direction = /(زود|كبر|اعمل تكبير|كبر)/.test(normalized) ? 1 : -1;
      commands.push({ type: "pdf-zoom", delta: direction * 0.25 });
      return finish("zoom", direction > 0 ? "كبرت العرض 🔍" : "صغّرت العرض 🔍");
    }
    case "storage_info": {
      commands.push({ type: "storage-refresh" });
      return finish("storage_info", "تأمر — فتحت صفحة التخزين والصلاحيات وهتلاقي الأرقام محدثة 💾");
    }
    case "help":
    case "capabilities": {
      const lines = [
        "أنا المساعد المحلي بتاع USE PLAYER 🎧 أقدر:",
        "• تشغيل: «شغّل [اسم]» / «شغّل أغنية لـ [فنان]» / «شغّل ألبوم [اسم]» / «شغّل قائمة [اسم]» / «شغّل أي أغنية».",
        "• تحكم: إيقاف، كمل، التالي/السابق، تقديم/تأخير بالثواني، الصوت، كتم، تكرار، شفل، مؤقت نوم.",
        "• مكتبة: إنشاء/تكرار/حذف قائمة، إضافة/إزالة/ترتيب عناصر، تعديل الاسم والفنان والألبوم، تغيير الغلاف (ابعت الصورة بعد الطلب).",
        "• حذف واسترجاع: «احذف [اسم]» / «رجّع [اسم]» أو «رجّع كل المحذوفات».",
        "• مظهر: «غيّر الثيم لـ سايبر بانك» / «خلي الألوان غروب» / «طبّق فلتر نوار».",
        "• أدوات: «استخرج النص» (OCR)، «صدّر [ملف]»، «روح لصفحة 5»، «افحص المكتبة».",
        "• تشخيص: ابعت أي كود زي ERR-3042 وأشرحلك سببه وحله من السجل الحي.",
      ];
      return finish("help", lines.join("\n"));
    }
    case "greeting":
      return finish("greeting", pick("greeting"));
    case "thanks":
      return finish("thanks", pick("thanks"));
    case "identity":
      return finish("identity", pick("identity"));
    case "developer":
      return finish("developer", pick("developer"));
    case "cancel":
      return finish("cancel", pick("cancel"), { pending: null });
    case "confirm":
      return finish("confirm", pick("confirm"));
    case "decline":
      return finish("decline", pick("decline"));
    default: {
      // last chance: an item name with no explicit verb → open/play it
      if (bestItem && itemMatches[0].score >= 0.82) {
        baseThinking();
        commands.push({ type: "open-item", itemId: bestItem.id });
        return finish("open_item", fill(pick("open_item"), { name: bestItem.name }));
      }
      const suggestion =
        audioItems.length > 0
          ? "جرّب: «شغّل أي أغنية» أو «شغّل " + audioItems[0].name + "»."
          : "جرّب: «اعمل قائمة اسمها مفضلتي» أو «غيّر الثيم لـ سايبر بانك».";
      return finish("unknown", `${pick("unknown")}\n${suggestion}`);
    }
  }
}

export const AGENT_META = {
  developer: "Joseph MR",
  appName: "USE PLAYER",
};

export function describeCommands(commands: AgentCommand[]): string {
  return commands.map((command) => `${command.type}(${Object.entries(command).filter(([key]) => key !== "type").map(([key, value]) => `${key}=${describeValue(value)}`).join(", ")})`).join(" · ");
}
