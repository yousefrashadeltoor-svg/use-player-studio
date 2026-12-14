import type { DiagnosticEntry } from "./types";

/**
 * USE PLAYER — numeric diagnostics registry.
 * Every failure in the app has a stable numeric code (ERR-XXXX) so it can be
 * copied, synced to the server telemetry table, and explained step by step by
 * the local AI agent using the live technical log.
 */

export interface DiagnosticSpec {
  code: string;
  key: string;
  title: string;
  category: string;
  severity: DiagnosticEntry["severity"];
  cause: string;
  fixes: string[];
  hints: string[];
}

export const DIAGNOSTIC_SPECS: DiagnosticSpec[] = [
  {
    code: "ERR-1001",
    key: "FS_PERMISSION_DENIED",
    title: "تم رفض صلاحية الوصول للملف أو المجلد",
    category: "ملفات",
    severity: "error",
    cause:
      "المتصفح يحتاج تفاعل مباشر من المستخدم (ضغطة زر) لمنح صلاحية القراءة، أو أنك اخترت «عدم السماح» في نافذة الصلاحيات.",
    fixes: [
      "من صفحة «التخزين والصلاحيات» اضغط «تجديد الصلاحيات» ثم اختر «السماح».",
      "تأكد من إعدادات المتصفح: Site settings → File editing / Automatic downloads.",
      "لو الملف على قرص شبكة أو محرك خارجي افصل/أعد توصيله ثم أعد الاختيار.",
    ],
    hints: ["permission", "صلاحية", "notallowed", "denied"],
  },
  {
    code: "ERR-1002",
    key: "FS_INDEX_ABORTED",
    title: "تم إيقاف فهرسة المجلد قبل اكتمالها",
    category: "ملفات",
    severity: "warning",
    cause: "تم إلغاء عملية الفهرسة أو تغيير الصفحة أثناء قراءة المجلد.",
    fixes: [
      "أعد الفهرسة من زر «إضافة مجلد» واترك التبويب مفتوحاً حتى تنتهي.",
      "قلل عدد الملفات في المجلد أو افهرس المجلدات الفرعية على دفعات.",
    ],
    hints: ["abort", "index", "فهرسة"],
  },
  {
    code: "ERR-1003",
    key: "FS_HANDLE_LOST",
    title: "مقبض الملف لم يعد متاحاً",
    category: "ملفات",
    severity: "error",
    cause: "تم حذف/نقل الملف من الجهاز، أو أن المتصفح أسقط الصلاحية بعد إعادة التشغيل.",
    fixes: [
      "من «التخزين والصلاحيات» اضغط «تجديد الصلاحيات» لكل المصادر.",
      "لو الملف اتنقل، أعد فهرسة المجلد الجديد.",
    ],
    hints: ["handle", "lost", "notfound"],
  },
  {
    code: "ERR-1004",
    key: "FS_FILE_UNAVAILABLE",
    title: "لا يمكن قراءة الملف من مصدره",
    category: "ملفات",
    severity: "error",
    cause: "الملف مقفول من تطبيق آخر أو القرص غير متصل أو الملف تالف.",
    fixes: [
      "اقفل التطبيق الذي يستخدم الملف وحاول مرة أخرى.",
      "انسخ الملف لمكان محلي ثم أعد إضافته.",
    ],
    hints: ["read", "io", "قراءة"],
  },
  {
    code: "ERR-1005",
    key: "FS_UNSUPPORTED_API",
    title: "المتصفح لا يدعم الوصول المباشر للملفات",
    category: "ملفات",
    severity: "warning",
    cause:
      "متصفحك لا يحتوي File System Access API (Safari / Firefox / متصفحات قديمة). التطبيق يشتغل لكن بدون «الوصول التلقائي» للملفات.",
    fixes: [
      "استخدم Chrome أو Edge أو Opera على الكمبيوتر/أندرويد للحصول على الوصول التلقائي.",
      "استخدم زر «اختيار ملفات» العادي — التطبيق هيفتح الملفات بدون نسخها للذاكرة.",
    ],
    hints: ["unsupported", "showOpenFilePicker", "safari"],
  },
  {
    code: "ERR-1006",
    key: "FS_THUMBNAIL_FAILED",
    title: "تعذر توليد الصورة المصغرة",
    category: "ملفات",
    severity: "warning",
    cause: "الترميز (codec) للصورة/الفيديو غير مدعوم في المتصفح أو الصورة تالفة.",
    fixes: [
      "لو المشكلة في صورة HEIC، صدّرها JPG من الهاتف ثم أعد الفهرسة.",
      "أعد الفهرسة من «التخزين» لتنظيف المصغرات القديمة.",
    ],
    hints: ["thumbnail", "decode", "مصغرة"],
  },
  {
    code: "ERR-1007",
    key: "FS_METADATA_FAILED",
    title: "فشل قراءة بيانات الوسائط (ID3 / Duration)",
    category: "ملفات",
    severity: "warning",
    cause: "الوسم غير قياسي أو الملف تالف جزئياً؛ التطبيق رجع للبيانات من اسم الملف.",
    fixes: [
      "هيظهر الاسم من الملف بدل الاسم من الوسم، وتقدر تعدله من «تعديل البيانات».",
      "أعد حفظ الملف من مشغل خارجي لإصلاح الوسم ثم أعد الفهرسة.",
    ],
    hints: ["id3", "tag", "metadata"],
  },
  {
    code: "ERR-2001",
    key: "AUDIO_DECODE_FAILED",
    title: "تعذر فك تشفير الملف الصوتي",
    category: "صوت",
    severity: "error",
    cause: "الصيغة غير مدعومة (WMA/AMR…) أو الملف ناقص أو الـ object URL تم إبطاله.",
    fixes: [
      "جرب صيغة MP3/M4A/OGG.",
      "اضغط «إعادة تحميل المصدر» من قائمة الملف ثم شغّل تاني.",
    ],
    hints: ["audio", "decode", "play"],
  },
  {
    code: "ERR-2002",
    key: "AUDIO_CONTEXT_BLOCKED",
    title: "محرك الصوت (Web Audio) لم يُفعّل بعد",
    category: "صوت",
    severity: "warning",
    cause: "المتصفح يحتاج تفاعل المستخدم قبل إنشاء AudioContext (سياسة التشغيل التلقائي).",
    fixes: ["اضغط زر التشغيل مرة واحدة فقط وسيتم تفعيل المعادل والموجات الصوتية.", "لو استمرت المشكلة اضغط «استئناف المحرك» من الإعدادات → الصوت."],
    hints: ["audiocontext", "autoplay", "suspended"],
  },
  {
    code: "ERR-2003",
    key: "AUDIO_NOT_SUPPORTED",
    title: "المتصفح لا يدعم تشغيل هذا النوع",
    category: "صوت",
    severity: "error",
    cause: "نوع الملف (MIME) غير مدعوم في عنصر <audio>.",
    fixes: ["حوّل الملف إلى MP3/M4A ثم أعد الفهرسة."],
    hints: ["notsupported", "mime"],
  },
  {
    code: "ERR-2004",
    key: "AUDIO_SOURCE_FAILED",
    title: "مصدر الصوت الخارجي لم يستجب",
    category: "صوت",
    severity: "error",
    cause: "الرابط الخارجي محجوب (CORS/Hotlink) أو انتهت صلاحيته أو الإنترنت مقطوع.",
    fixes: [
      "شغّل الرابط من «الروابط» بدل حفظه، وتأكد من الإنترنت.",
      "للروابط المحمية: حمّل الملف على الجهاز وأضفه من «إضافة ملفات».",
    ],
    hints: ["cors", "network", "link"],
  },
  {
    code: "ERR-3001",
    key: "VIDEO_DECODE_FAILED",
    title: "تعذر فك تشفير الفيديو",
    category: "فيديو",
    severity: "error",
    cause: "الكودك (HEVC/AV1/Dolby Vision) غير مدعوم في المتصفح، أو الملف MKV/AVI بترميز غير قياسي.",
    fixes: [
      "حوّل الفيديو لـ MP4 (H.264 + AAC) بأي أداة ثم أعد الفهرسة.",
      "جرّب متصفح Chrome/Edge الحديث لتحسين دعم الكودكات.",
    ],
    hints: ["video", "decode", "hevc"],
  },
  {
    code: "ERR-3042",
    key: "VIDEO_CAPTURE_UNSUPPORTED",
    title: "التصدير بالفلاتر غير مدعوم في هذا المتصفح",
    category: "فيديو",
    severity: "warning",
    cause:
      "تصدير الفيديو المعدّل يعتمد على canvas.captureStream + MediaRecorder. متصفحك لا يدعم أياً منهما أو المساحة المتاحة في الذاكرة غير كافية للترميز اللحظي.",
    fixes: [
      "استخدم Chrome / Edge / Opera حديث (الإصدار 100+).",
      "قلل مدة التصدير (استخدم زر «تصدير المقطع الظاهر») أو خفّض الدقة من «جودة التصدير».",
      "اقفل باقي التبويبات لتوفير الذاكرة ثم أعد المحاولة.",
      "كبديل: صدّر إطاراً ثابتاً PNG من الفيديو بالفلاتر من زر «التقاط إطار».",
    ],
    hints: ["capture", "mediarecorder", "export", "تصدير"],
  },
  {
    code: "ERR-3003",
    key: "VIDEO_EXPORT_EMPTY",
    title: "ملف التصدير خرج فارغاً",
    category: "فيديو",
    severity: "error",
    cause: "تم إيقاف التصدير قبل بدء الترميز أو أن المتصفح لم يعطِ أي chunk للملف.",
    fixes: ["أعد التصدير واترك الفيديو يعمل حتى النهاية.", "جرّب صيغة WebM بدل MP4."],
    hints: ["empty", "export"],
  },
  {
    code: "ERR-3004",
    key: "VIDEO_FULLSCREEN_DENIED",
    title: "المتصفح رفض الدخول لملء الشاشة",
    category: "فيديو",
    severity: "warning",
    cause: "Fullscreen API يطلب تفاعل مستخدم مباشر أو أن الصفحة داخل iframe بدون allowfullscreen.",
    fixes: ["اضغط زر ملء الشاشة بنفسك.", "استخدم الوضع المسرحي (Theater) البديل الموجود في المشغل."],
    hints: ["fullscreen", "ملء الشاشة"],
  },
  {
    code: "ERR-3005",
    key: "VIDEO_PIP_UNSUPPORTED",
    title: "النافذة العائمة غير مدعومة",
    category: "فيديو",
    severity: "info",
    cause: "Document PiP غير متاح؛ التطبيق يستخدم النافذة المصغرة العائمة الداخلية القابلة للتحريك.",
    fixes: ["العائم الداخلي يعمل بنفس الوظيفة: تشغيل + تحريك + إغلاق.", "استخدم زر المصغّر (Mini) في شريط المشغل."],
    hints: ["pip", "mini"],
  },
  {
    code: "ERR-4001",
    key: "PDF_WORKER_FAILED",
    title: "محرك PDF.js لم يبدأ",
    category: "مستندات",
    severity: "error",
    cause: "ملف الـ worker لم يتم تحميله (أول مرة أوفلاين بدون كاش) أو أنه محجوب.",
    fixes: ["اتصل بالإنترنت مرة واحدة ليتم تخزين المحرك في كاش التطبيق.", "من «التخزين» اضغط «إعادة تنزيل محرك PDF»."],
    hints: ["pdfjs", "worker", "pdf"],
  },
  {
    code: "ERR-4002",
    key: "PDF_RENDER_FAILED",
    title: "فشل عرض صفحة PDF",
    category: "مستندات",
    severity: "error",
    cause: "الملف مشفّر بكلمة سر أو الصفحة تالفة أو الذاكرة غير كافية بدقة عالية.",
    fixes: ["قلل دقة العرض من الإعدادات → PDF.", "لو الملف بكلمة سر، افتحه بدون حماية أولاً."],
    hints: ["render", "page"],
  },
  {
    code: "ERR-4003",
    key: "PDF_CANVAS_TOO_LARGE",
    title: "أبعاد الصفحة أكبر من حدود الـ Canvas",
    category: "مستندات",
    severity: "warning",
    cause: "تم طلب دقة أعلى من الحد الأقصى للمتصفح (غالباً 16384px).",
    fixes: ["التطبيق خفّض الدقة تلقائياً", "قلل الـ Zoom لأقل من 600%."],
    hints: ["canvas", "limit"],
  },
  {
    code: "ERR-5001",
    key: "OCR_ENGINE_FAILED",
    title: "محرك OCR فشل في التهيئة",
    category: "OCR",
    severity: "error",
    cause: "ملفات tesseract (worker / wasm / traineddata) لم تُحمّل بعد أو الكاش ناقص.",
    fixes: ["تأكد من الإنترنت أول مرة، التطبيق يخزن المحرك بعد كده.", "زد الدقة أو أعد المحاولة من «نسخ النص»."],
    hints: ["tesseract", "wasm", "ocr"],
  },
  {
    code: "ERR-5002",
    key: "OCR_LANGUAGE_MISSING",
    title: "بيانات اللغة المطلوبة غير موجودة",
    category: "OCR",
    severity: "warning",
    cause: "مجلد tessdata لا يحتوي اللغة المختارة (مثل ara) أو الملف ناقص.",
    fixes: ["من الإعدادات → PDF و OCR اختر الإنجليزية فقط للتجربة.", "أعد تحميل التطبيق أونلاين لتكتمل بيانات اللغة."],
    hints: ["lang", "traineddata", "ara"],
  },
  {
    code: "ERR-5003",
    key: "OCR_IMAGE_UNREADABLE",
    title: "النص غير واضح للاستخراج",
    category: "OCR",
    severity: "info",
    cause: "الصورة منخفضة الدقة أو مقلوبة أو منخفضة التباين.",
    fixes: ["كبّر الصورة قبل الاستخراج.", "استخدم أصل الصورة بدل المصغرة."],
    hints: ["blur", "quality"],
  },
  {
    code: "ERR-7001",
    key: "LINK_UNSUPPORTED",
    title: "الرابط غير مدعوم",
    category: "روابط",
    severity: "warning",
    cause: "الرابط لا يشبه ملف وسائط مباشر ولا منصة معروفة.",
    fixes: ["الصق رابطاً مباشراً ينتهي بامتداد (mp4/mp3/pdf…).", "استخدم صفحة المنصة الرسمية كمصدر."],
    hints: ["url", "unsupported"],
  },
  {
    code: "ERR-7002",
    key: "LINK_NETWORK_FAILED",
    title: "فشل الاتصال بالرابط",
    category: "روابط",
    severity: "error",
    cause: "لا يوجد إنترنت أو الموقع يمنع الوصول من المتصفح (CORS) أو الرابط انتهى.",
    fixes: ["تأكد من الاتصال وأعد المحاولة.", "لو الرابط من منصة: شغله من صفحة المنصة ثم استخدم «حفظ الرابط»."],
    hints: ["network", "cors", "fetch"],
  },
  {
    code: "ERR-7003",
    key: "LINK_CORS_BLOCKED",
    title: "الموقع يمنع القراءة المباشرة (CORS)",
    category: "روابط",
    severity: "warning",
    cause: "سيرفر الموقع لا يرسل Access-Control-Allow-Origin، فلا يمكن قياس الحجم أو التحميل من المتصفح.",
    fixes: ["شغّل الرابط بالتشغيل الخارجي (iframe/مشغل المنصة).", "للتحميل: استخدم زر «تنزيل بالمتتبع» أو نزّله من صفحة المنصة."],
    hints: ["cors", "origin"],
  },
  {
    code: "ERR-7004",
    key: "LINK_RESOLVE_FAILED",
    title: "فشل استخراج بيانات الرابط",
    category: "روابط",
    severity: "warning",
    cause: "الموقع رفض الطلب (403/429) أو تغيّر هيكل الصفحة عن المتوقع.",
    fixes: ["أعد المحاولة بعد قليل.", "التطبيق يعرض بيانات أساسية من الرابط نفسه كبديل."],
    hints: ["resolve", "metadata"],
  },
  {
    code: "ERR-8001",
    key: "STORAGE_QUOTA_EXCEEDED",
    title: "المساحة المخصصة للتطبيق ممتلئة",
    category: "تخزين",
    severity: "error",
    cause: "كاش التطبيق (App Shell + OCR + PDF + المصغرات) وصل لحد المتصفح.",
    fixes: ["من «التخزين» امسح الكاش غير الضروري (أبقِ نواة التطبيق).", "احذف ملفات سلة المحذوفات نهائياً.", "تأكد أن مساحة القرص حرة."],
    hints: ["quota", "storage"],
  },
  {
    code: "ERR-8002",
    key: "STORAGE_PERSIST_DENIED",
    title: "المتصفح لم يمنح التخزين الدائم",
    category: "تخزين",
    severity: "info",
    cause: "المتصفح يقدر يمسح بيانات الموقع عند نقص المساحة.",
    fixes: ["ثبّت التطبيق (Install PWA) ثم أعد الضغط على «تخزين دائم».", "لا تحذف بيانات الموقع يدوياً."],
    hints: ["persist", "evict"],
  },
  {
    code: "ERR-8003",
    key: "STORAGE_OPFS_FAILED",
    title: "تعذر إنشاء ملفات OPFS",
    category: "تخزين",
    severity: "warning",
    cause: "Origin Private File System غير متاح أو المتصفح في وضع خاص (Private Mode).",
    fixes: ["استخدم نافذة عادية (غير Incognito).", "التطبيق سيرجع تلقائياً للتخزين في IndexedDB."],
    hints: ["opfs", "private"],
  },
  {
    code: "ERR-9001",
    key: "PWA_SW_FAILED",
    title: "Service Worker لم يُسجل",
    category: "PWA",
    severity: "warning",
    cause: "التشغيل عبر http (غير آمن) أو أن المتصفح في وضع تصفح خاص.",
    fixes: ["افتح التطبيق عبر https أو localhost.", "من الإعدادات → التخزين اضغط «تسجيل الـ SW»."],
    hints: ["serviceworker", "pwa", "https"],
  },
  {
    code: "ERR-9002",
    key: "PWA_OFFLINE_CACHE_MISS",
    title: "أصل مطلوب غير موجود في الكاش",
    category: "PWA",
    severity: "info",
    cause: "اتصلت أوفلاين بميزة لم يتم تحميلها قبل ذلك (مثل OCR بالعربية).",
    fixes: ["اتصل مرة واحدة ثم استخدم الميزة لتُخزن.", "من «التخزين» اضغط «تحضير كل المحركات للأوفلاين»."],
    hints: ["offline", "cache", "kash"],
  },
  {
    code: "ERR-9501",
    key: "ID3_PARSE_FAILED",
    title: "وسم ID3 غير قابل للقراءة",
    category: "وسائط",
    severity: "warning",
    cause: "ترويسة ID3 تالفة أو إصدار غير مدعوم (ID3v2.4 مع إطارات موسعة).",
    fixes: ["هيتم استخدام بيانات اسم الملف.", "عدّل الاسم والفنان يدوياً ثم صدّر نسخة جديدة بوسم سليم."],
    hints: ["id3", "tag", "cover"],
  },
  {
    code: "ERR-9502",
    key: "ID3_WRITE_FAILED",
    title: "تعذر كتابة الوسم في الملف المُصدَّر",
    category: "وسائط",
    severity: "error",
    cause: "الملف ليس MP3 (ID3 غير مدعوم في M4A/FLAC بهذه الطريقة) أو لم يتم اختيار غلاف.",
    fixes: ["صدّر بصيغة MP3 للحصول على وسم كامل.", "بدون غلاف سيتم حفظ الاسم والفنان والألبوم فقط."],
    hints: ["id3", "write", "mp3"],
  },
  {
    code: "ERR-9999",
    key: "UNKNOWN_ERROR",
    title: "خطأ غير متوقع",
    category: "عام",
    severity: "error",
    cause: "استثناء غير مصنف داخل المتصفح أو انقطاع غير متوقع لمورد.",
    fixes: ["أعد تحميل الصفحة وجرب نفس العملية.", "أرسل الكود للمساعد الذكي للحصول على تحليل السجل الحي."],
    hints: ["unknown", "unexpected"],
  },
];

export const CODE_KEYS = Object.fromEntries(DIAGNOSTIC_SPECS.map((s) => [s.key, s.code])) as Record<string, string>;

export function specOf(code: string): DiagnosticSpec {
  return DIAGNOSTIC_SPECS.find((s) => s.code === code) ?? DIAGNOSTIC_SPECS[DIAGNOSTIC_SPECS.length - 1];
}

export function codeOf(key: keyof typeof CODE_KEYS | string): string {
  return CODE_KEYS[key] ?? "ERR-9999";
}

export function allCodes(): string[] {
  return DIAGNOSTIC_SPECS.map((s) => s.code);
}

/** Local explanation used by the AI agent (also mirrored server side). */
export function explainCode(
  code: string,
  entries: DiagnosticEntry[] = [],
): { code: string; title: string; category: string; severity: string; summary: string; causes: string[]; fixes: string[]; occurrences: number; lastAt?: number; technical: string } {
  const spec = specOf(code);
  const related = entries.filter((e) => e.code === code);
  const occurrences = related.reduce((acc, e) => acc + (e.count ?? 1), 0);
  const last = related.sort((a, b) => b.at - a.at)[0];
  const technical = last
    ? [
        `الكود: ${spec.code} (${spec.key})`,
        `التصنيف: ${spec.category} — الخطورة: ${spec.severity}`,
        `عدد التكرار: ${occurrences}`,
        `آخر ظهور: ${new Date(last.at).toLocaleString("ar-EG")}`,
        `الرسالة: ${last.message || "—"}`,
        last.meta ? `بيانات تقنية: ${JSON.stringify(last.meta).slice(0, 700)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    : `الكود: ${spec.code} (${spec.key})\nلم يُسجّل ظهور حي لهذه الجلسة.`;

  const summary = last
    ? `المشكلة ظهرت ${occurrences} مرة في هذه الجلسة، آخرها ${new Date(last.at).toLocaleTimeString("ar-EG")}.`
    : `الكود ده معروف في قاعدة التشخيص لكنه لم يظهر في سجل الجلسة الحالية.`;

  return {
    code: spec.code,
    title: spec.title,
    category: spec.category,
    severity: spec.severity,
    summary,
    causes: [spec.cause],
    fixes: spec.fixes,
    occurrences,
    lastAt: last?.at,
    technical,
  };
}
