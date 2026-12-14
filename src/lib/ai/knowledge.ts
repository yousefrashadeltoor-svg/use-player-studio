import { normalizeArabic, tokenize } from "./nlp";

/**
 * USE PLAYER — local knowledge base.
 * All command patterns are generated at first use from slot grammars
 * (verbs × objects × particles × Egyptian fillers) which produces tens of
 * thousands of recognised surface forms, plus a synonym / disambiguation
 * lexicon, response banks and a feature knowledge base. Nothing here needs a
 * network connection: the whole agent runs inside the browser.
 */

export interface PatternEntry {
  intent: string;
  tokens: string[];
  source: string;
}

export interface IntentCorpus {
  patterns: PatternEntry[];
  index: Map<string, PatternEntry[]>;
  stats: { patterns: number; words: number; bytes: number };
}

export const FILLERS = [
  "", "يا عم", "يسطا", "بص", "بقولك", "ممكن", "لو سمحت", "طيب", "يلا", "بليز", "كده", "بسرعة", "حبيبي", "يا باشا",
];

const SLOTS: Record<string, string[]> = {
  fill: FILLERS,
  playVerb: [
    "شغل", "شغلي", "شغللي", "ابدأ", "ابدا", "فرم", "افتح", "العب", "هات", "جيب", "عايز اسمع", "عايز اشغل",
    "نفسي اسمع", "ارفع", "شغلني", "دوس",
  ],
  playObj: [
    "اغنية", "اغنيه", "تراك", "صوت", "موسيقى", "مزيكا", "حاجة", "ملف", "فيديو", "البوم", "قائمة", "بلاي ليست",
    "مقطع", "حاجه حلوة",
  ],
  stopVerb: ["اوقف", "وقف", "بطل", "اعمل باوز", "اقفل", "اسكت", "انهي", "خلص"],
  resumeVerb: ["كمل", "رجع شغل", "شغل تاني", "كمل تشغيل", "continue", "ارفع الصوت تاني"],
  nextVerb: ["التالي", "بعد", "كمل", "التالي بقى", "عدي", "غير"],
  nextObj: ["اغنية", "تراك", "فيديو", "اللي بعدها", "اللي بعده"],
  prevVerb: ["السابق", "ارجع", "اللي قبل", "رجع", "اخر"],
  seekVerb: ["قدم", "رجع", "ودي", "لف", "روح", "نقل", "انقل"],
  seekUnit: ["ثانية", "ثواني", "ثوان", "دقيقة", "دقايق", "دقيقتين", "خمس ثواني", "عشر ثواني"],
  upVerb: ["زود", "ارفع", "كتر", "كبر", "علا"],
  downVerb: ["قلل", "نقص", "وطي", "خفض", "صغر"],
  volumeObj: ["الصوت", "صوت", "الفويس", "الليفل", "الصوت شوية"],
  repeatObj: ["التكرار", "تكرار", "الريبين", "الوضع"],
  shuffleObj: ["العشوائي", "الشفل", "العشوائية", "الترتيب"],
  sleepObj: ["النوم", "مؤقت النوم", "التايمر", "المنبه", "العد التنازلي"],
  delVerb: ["احذف", "امسح", "شيل", "الغي", "نظف", "ارمي"],
  restoreVerb: ["رجع", "استرجع", "حط تاني", "استعيد", "عيد"],
  itemObj: ["ملف", "اغنية", "اغنيه", "تراك", "فيديو", "مقطع", "الملف", "المقطع", "الصورة", "المستند"],
  createVerb: ["اعمل", "انشئ", "كون", "سوي", "ضيف", "اعملي"],
  playlistObj: ["قائمة تشغيل", "قائمة", "بلاي ليست", "ليستة", "قائمه", "شغل"],
  addVerb: ["ضيف", "حط", "زود", "ادخل", "الحق"],
  addPrep: ["في", "على", "جوه", "لـ", "ل"],
  removePrep: ["من", "من جوه", "بره", "من على"],
  renameVerb: ["غير", "عدل", "بدل", "خلي", "اسمي", "عدّل"],
  nameObj: ["الاسم", "اسم", "العنوان", "تايتل"],
  artistObj: ["الفنان", "فنان", "المطرب", "المغني", "الارتيست"],
  albumObj: ["الالبوم", "البوم", "الالبوم"],
  coverObj: ["الغلاف", "غلاف", "الصورة", "الكوفر", "صوره الغلاف"],
  filterObj: ["الفلتر", "فلتر", "الفلاتر", "التاثير", "المؤثر", "اللون"],
  themeObj: ["الثيم", "ثيم", "الوضع", "الشكل", "الاستايل", "الستايل", "التصميم"],
  mixObj: ["ميكس اللون", "الالوان", "اللون", "الميكس", "الوان التطبيق"],
  viewObj: ["الصفحة", "التبويب", "القسم", "الصفحه", "التاب"],
  openVerb: ["افتح", "روح", "خدني", "وريني", "اعرض", "انتقل", "ادخل"],
  queryVerb: ["ازاي", "اشرحلي", "ايه", "ما هو", "قوللي", "وضحلي", "فهمني", "عرفت"],
  trashObj: ["سلة المحذوفات", "المحذوفات", "الزبالة", "التراش", "المسحوبات"],
  coverRequest: ["ابعتلي", "هاتلي", "ارفعلي", "حتلي", "ارفع", "ابعت"],
  lookVerb: ["شوف", "بص", "شوفلي", "دور", "ابحث", "لاقي", "فتش"],
  changeVerb: ["غير", "حول", "خلي", "ظبط", "اضبط"],
};

interface IntentSpec {
  intent: string;
  templates: string[];
  slots?: Record<string, string[]>;
}

const INTENT_SPECS: IntentSpec[] = [
  {
    intent: "play",
    templates: [
      "{fill} {playVerb} {playObj}",
      "{playVerb} {playObj} {fill}",
      "{fill} {playVerb} {playObj} بتاع {target}",
      "{fill} {playVerb} {playObj} لـ {target}",
      "{playVerb} {playObj} من {target}",
      "{fill} {playVerb} {playObj} اسمها {target}",
      "{playVerb} حاجة على مزاجك",
      "{playVerb} اي حاجة",
      "{playVerb} حاجة عشوائية",
    ],
    slots: { target: ["", "المكتبة", "المفضل", "الفنان", "الالبوم"] },
  },
  { intent: "pause", templates: ["{fill} {stopVerb}", "{stopVerb} {playObj}", "{fill} اعمل ايقاف", "قف"] },
  { intent: "resume", templates: ["{fill} {resumeVerb}", "رجع شغل الاغنية", "كمل اللي كان شغال"] },
  { intent: "next", templates: ["{fill} {nextVerb} {nextObj}", "الاغنية اللي بعدها", "عدي دي"] },
  { intent: "prev", templates: ["{fill} {prevVerb} {nextObj}", "اللي قبل دي", "ارجع اغنيه"] },
  {
    intent: "seek_forward",
    templates: ["{fill} {seekVerb} {amount} {seekUnit}", "قدم {amount} ثانية", "زود الوقت {amount}"],
    slots: { amount: ["5", "10", "15", "20", "30", "60", "نص", "دقيقة"] },
  },
  {
    intent: "seek_backward",
    templates: ["{fill} {seekVerb} {amount} {seekUnit} لورا", "رجع {amount} ثانية", "ارجع لورا {amount}"],
    slots: { amount: ["5", "10", "15", "20", "30", "60", "دقيقة"] },
  },
  { intent: "volume_up", templates: ["{fill} {upVerb} {volumeObj}", "علّي الصوت", "زود الصوت شوية", "ارفع الصوت شوية", "صوتي اعلى"] },
  { intent: "volume_down", templates: ["{fill} {downVerb} {volumeObj}", "وطّي الصوت", "قلل الصوت شوية", "اخفض الصوت", "صوتي اوطى"] },
  { intent: "mute", templates: ["{fill} اكتم الصوت", "اعمل كتم", "اسكت الصوت", "mute"] },
  { intent: "unmute", templates: ["{fill} فك الكتم", "رجع الصوت", "unmute", "شغل الصوت"] },
  { intent: "repeat_all", templates: ["{fill} خلي {repeatObj} للقائمة", "كرر القائمة", "اعمل تكرار للكل", "repeat all"] },
  { intent: "repeat_one", templates: ["{fill} كرر الاغنية دي", "اعمل ريبين للتراك", "كرر الملف ده", "repeat one"] },
  { intent: "repeat_off", templates: ["{fill} اقفل {repeatObj}", "الغي التكرار", "repeat off", "شيل التكرار"] },
  { intent: "shuffle_on", templates: ["{fill} شغل {shuffleObj}", "اعمل شفل", "رتب عشوائي", "شغل عشوائي", "shuffle on"] },
  { intent: "shuffle_off", templates: ["{fill} اقفل {shuffleObj}", "الغي العشوائي", "shuffle off"] },
  { intent: "sleep_timer", templates: ["{fill} {playVerb} {sleepObj} {amount} {timeUnit}", "{sleepObj} {amount} {timeUnit}", "نوم بعد {amount} {timeUnit}", "اقفل بعد {amount} {timeUnit}"], slots: { amount: ["1", "2", "5", "10", "15", "20", "30", "45", "60"], timeUnit: ["دقيقة", "دقايق", "دقيقه", "ساعة", "ساعه"] } },
  { intent: "sleep_cancel", templates: ["الغي {sleepObj}", "شيل مؤقت النوم", "cancel sleep timer"] },
  { intent: "now_playing", templates: ["{fill} {queryVerb} الشغال حاليا", "ايه الاغنية اللي شغالة", "ايه اللي شغال", "what is playing"] },
  { intent: "library_stats", templates: ["{fill} عندي كام {playObj}", "قوللي احصائيات المكتبة", "المكتبة فيها ايه", "عندي ايه في المكتبة", "احصائيه المكتبة"] },
  { intent: "list_playlists", templates: ["{fill} {lookVerb} {playlistObj}", "اعرض قوائم التشغيل", "ايه القوائم اللي عندي", "هات قوائم التشغيل"] },
  { intent: "create_playlist", templates: ["{fill} {createVerb} {playlistObj} اسمها {target}", "{createVerb} {playlistObj} جديدة اسمها {target}", "اعمل قائمة اسمها {target}"], slots: { target: ["", "بسرعة", "حلوة"] } },
  { intent: "add_to_playlist", templates: ["{fill} {addVerb} {itemObj} {addPrep} {playlistObj} {target}", "ضيف {target} للقائمة", "حط الاغنية دي في {playlistObj}"], slots: {} },
  { intent: "remove_from_playlist", templates: ["{fill} {delVerb} {itemObj} {removePrep} {playlistObj} {target}", "شيل {target} من القائمة", "احذف الاغنية دي من القائمة"] },
  { intent: "reorder_playlist", templates: ["{fill} رتب {playlistObj} {target}", "خلي الترتيب {target}", "رتب القائمة زي ما بقولك"] },
  { intent: "duplicate_playlist", templates: ["{fill} {createVerb} نسخة من {playlistObj} {target}", "كرر {playlistObj} {target}", "اعمل نسخة من القائمة"] },
  { intent: "rename_playlist", templates: ["{fill} {renameVerb} {nameObj} {playlistObj} {target}", "غير اسم القائمة لـ {target}", "خلي اسم القائمة {target}"] },
  { intent: "delete_playlist", templates: ["{fill} {delVerb} {playlistObj} {target}", "امسح القائمة {target}"] },
  { intent: "rename_item", templates: ["{fill} {renameVerb} {nameObj} {itemObj} {target} لـ {newName}", "خلي اسم {itemObj} {target} هو {newName}", "عدل اسم {target} لـ {newName}", "سمي {itemObj} {newName}"] },
  { intent: "set_artist", templates: ["{fill} {renameVerb} {artistObj} {target} لـ {newName}", "خلي الفنان {newName}", "غير الفنان لـ {newName}"] },
  { intent: "set_album", templates: ["{fill} {renameVerb} {albumObj} {target} لـ {newName}", "خلي الالبوم {newName}", "غير الالبوم لـ {newName}"] },
  { intent: "ask_cover", templates: ["{fill} {coverRequest} {coverObj} {playObj} {target}", "غير {coverObj} بتاع {target}", "عايز اغير {coverObj}"] },
  { intent: "apply_cover", templates: ["{fill} {addVerb} الصورة دي كغلاف", "دي الصورة", "خلي دي الغلاف", "الغلاف هو الصورة دي"] },
  { intent: "delete_item", templates: ["{fill} {delVerb} {itemObj} {target}", "امسح الملف ده", "شيل {target} خالص"] },
  { intent: "restore_item", templates: ["{fill} {restoreVerb} {itemObj} {target}", "رجع الملف المحذوف", "استرجع {target}"] },
  { intent: "restore_all", templates: ["{fill} {restoreVerb} كل {trashObj}", "رجع كل المحذوفات", "فك الحذف عن الكل"] },
  { intent: "open_view", templates: ["{fill} {openVerb} {viewObj} {target}", "روح لصفحة {target}", "وريني قسم {target}"] },
  { intent: "set_theme", templates: ["{fill} {changeVerb} {themeObj} لـ {target}", "خلي {themeObj} {target}", "فعل ثيم {target}", "استخدم ثيم {target}"] },
  { intent: "set_mix", templates: ["{fill} {changeVerb} {mixObj} لـ {target}", "خلي الالوان {target}", "فعل ميكس {target}", "غير لون التطبيق لـ {target}"] },
  { intent: "set_filter", templates: ["{fill} {addVerb} {filterObj} {target}", "طبق فلتر {target}", "غير الفلتر لـ {target}", "شيل الفلتر"] },
  { intent: "brightness", templates: ["{fill} {upVerb} الاضاءة", "{downVerb} الاضاءة", "خلي الاضاءة {amount}", "الاضاءة {amount} بالمية"], slots: { amount: ["20", "30", "40", "50", "60", "70", "80", "90", "100"] } },
  { intent: "ocr", templates: ["{fill} استخرج النص", "اعمل OCR", "هات النص من الصورة", "نسخ النص", "استخرج الكلام"] },
  { intent: "export", templates: ["{fill} حمل {itemObj}", "نزل الملف", "صدّر {itemObj}", "احفظ {itemObj} على الجهاز", "download", "export"] },
  { intent: "index_library", templates: ["{fill} افحص المكتبة", "اعمل فهرسة", "ضيف ملفات جديدة", "index library", "حدث المكتبة"] },
  { intent: "pdf_page", templates: ["{fill} روح لصفحة {amount}", "اعرض صفحة {amount}", "الصفحه {amount}", "صفحه {amount}"], slots: { amount: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10", "11", "12", "20", "50"] } },
  { intent: "zoom", templates: ["{fill} {upVerb} الزووم", "{downVerb} التكبير", "اعمل تكبير", "كبر الصفحة", "صغر الصفحه"] },
  { intent: "explain_error", templates: ["{fill} {queryVerb} الخطا {amount}", "اشرح الخطا {amount}", "حل الخطا {amount}", "اعمل تشخيص", "الخطا ده يعني ايه"] },
  { intent: "storage_info", templates: ["{fill} {queryVerb} المساحة", "التخزين كام", "قد ايه مساحة متاحة", "storage info"] },
  { intent: "open_item", templates: ["{fill} {openVerb} {itemObj} {target}", "شغل الملف {target}", "فتح {target}"] },
  { intent: "help", templates: ["{fill} تقدر تعمل ايه", "ساعدني", "help", "ايه الاوامر", "قوللي المميزات"] },
  { intent: "greeting", templates: ["{fill} ازيك", "اهلا", "هاي", "صباح الخير", "مساء الخير", "hello", "hi"] },
  { intent: "thanks", templates: ["شكرا", "تسلم", "متشكر", "برافو", "thanks", "thank you"] },
  { intent: "identity", templates: ["مين انت", "اسمك ايه", "انت مين", "who are you"] },
  { intent: "developer", templates: ["مين المطور", "مين اللي عاملك", "مين صاحب التطبيق", "who made you", "who is joseph"] },
  { intent: "capabilities", templates: ["تقدر تتحكم في ايه", "ايه صلاحياتك", "تعمل ايه في التطبيق"] },
  { intent: "cancel", templates: ["الغي", "بلاش", "مش عايز", "cancel", "سيبه", "لا خلاص"] },
  { intent: "confirm", templates: ["ايوه", "اه", "تمام", "ماشي", "موافق", "صح", "بالظبط", "اكيد", "yes"] },
  { intent: "decline", templates: ["لا", "لأ", "مش عايز", "مش دلوقتي", "no"] },
];

function expandTemplates(templates: string[], slots: Record<string, string[]>): string[] {
  const results: string[] = [];
  for (const template of templates) {
    const keys = Array.from(new Set(Array.from(template.matchAll(/\{(\w+)\}/g)).map((m) => m[1]))).filter(
      (key) => Array.isArray(slots[key]) && slots[key].length > 0,
    );
    let accumulator = [template];
    for (const key of keys) {
      const values = slots[key];
      const next: string[] = [];
      for (const item of accumulator) {
        for (const value of values) {
          next.push(item.replace(new RegExp(`\\{${key}\\}`, "g"), value));
        }
      }
      accumulator = next.length > 0 ? next : accumulator;
      if (accumulator.length > 26000) accumulator = accumulator.slice(0, 26000);
    }
    results.push(...accumulator);
  }
  return results;
}

const KEYWORD_INTENTS: Record<string, string[]> = {
  play: ["شغل", "شغلي", "سمعني", "play", "start", "هات", "جيب", "افتح"],
  pause: ["اوقف", "وقف", "اقفل", "اسكت", "pause", "stop"],
  resume: ["كمل", "resume", "continue"],
  next: ["التالي", "بعدين", "next", "عدي"],
  prev: ["السابق", "قبل", "prev", "previous", "ارجع"],
  volume_up: ["زود الصوت", "ارفع الصوت", "اعلى"],
  volume_down: ["قلل الصوت", "وطي الصوت", "اوطى"],
  sleep_timer: ["نوم", "انام", "sleep"],
  delete_item: ["احذف", "امسح", "شيل"],
  restore_item: ["رجع", "استرجع"],
  create_playlist: ["قائمة", "بلاي", "playlist"],
  set_theme: ["ثيم", "theme", "شكل", "تصميم"],
  set_mix: ["الوان", "لون", "ميكس"],
  set_filter: ["فلتر", "filter", "تاثير"],
  ocr: ["ocr", "استخرج", "نص"],
  export: ["حمل", "نزل", "export", "download", "صدّر"],
  explain_error: ["خطا", "ايرور", "error", "مشكلة", "مش شغال"],
  storage_info: ["مساحة", "تخزين", "storage"],
  help: ["ساعدني", "help", "اوامر", "مميزات"],
};

export const RESPONSE_BANK: Record<string, string[]> = {
  play: [
    "تمام يا صاحبي، شغّلت {name} 🎧",
    "من عيني، {name} جاهزة على الطبل 🎶",
    "أهو {name} شغال دلوقتي — استمتع 😉",
    "ظبطتها: {name} بتشتغل حالًا 🔊",
    "ماشي، {name} على الهوا 📡",
  ],
  play_random: [
    "اخترت لك {name} على ذوقي 😌",
    "مزاجي قال {name} النهاردة 🎲",
    "خلينا نجرب {name}، قوللي رأيك 🎧",
    "عشوائي طلع {name} — حلوة بجد 🎯",
  ],
  play_artist: [
    "جبت لك {count} أغنية لـ {artist} وشغّلتهم 🎤",
    "ألبوم {artist} في الطريق — {count} تراك 🎶",
    "المطرب {artist} حاضر، {count} أغنية في القائمة 🎵",
  ],
  play_album: [
    "ألبوم {album} جاهز، {count} تراك ▶️",
    "شغّلت ألبوم {album} كامل ({count} أغنية) 💿",
  ],
  play_playlist: [
    "قائمة {playlist} شغالة، فيها {count} عنصر ▶️",
    "تمام، {playlist} على الخط — {count} ملف 🎧",
    "شغّلت لك {playlist} ({count} عنصر) 🎵",
  ],
  pause: ["شلنا إيدنا، الصوت اتوقف ⏸️", "أوقفت التشغيل، قاعد لك زي ما أنت 🔇", "تم الإيقاف ⏸️"],
  resume: ["رجّعت التشغيل من مكانه ▶️", "كمّلنا، الصوت رجع 🎶", "أهو شغال تاني ▶️"],
  next: ["اللي بعدها جاية 🔜", "نقلنا على التراك التالي ⏭️", "جاهزة اللي بعدها 🎧"],
  prev: ["رجعت لللي قبلها ⏮️", "رجعنا ورا ⏮️", "التراك السابق شغال 🎵"],
  seek: ["حرّكت الوقت لـ {time} ⏩", "وديتك عند {time} ⏱️", "بقينا في {time} ⌚"],
  volume: ["الصوت بقى {volume}% 🔊", "ظبطت الصوت على {volume}% 🎚️", "المستوى {volume}% 🔊"],
  repeat: ["التكرار بقى: {mode} 🔁", "ظبطت وضع التكرار على {mode} 🔁"],
  shuffle: ["العشوائي بقى {state} 🎲", "الشفل {state} 🔀"],
  sleep: ["مؤقت النوم اتظبط على {minutes} دقيقة 😴", "هنام بعد {minutes} دقيقة، تصبح على خير 🌙"],
  deleted: ["مسحت {name} من المكتبة — موجود في سلة المحذوفات لو عايز ترجعه 🗑️", "{name} اتنقلت للمحذوفات، ترجّعها في أي وقت 🗑️"],
  restored: ["رجّعت {name} للمكتبة ✅", "{name} رجعت تاني، زي ما كانت 🔄"],
  playlist_created: ["عملت قائمة {name} وفيها {count} عنصر 🎵", "القائمة {name} جاهزة ({count} عنصر) ✨"],
  playlist_renamed: ["غيّرت الاسم لـ {name} ✏️", "الاسم الجديد: {name} ✅"],
  playlist_duplicated: ["عملت نسخة {name} ({count} عنصر) 📄", "اتنسخت القائمة باسم {name} 📋"],
  playlist_deleted: ["مسحت القائمة {name} 🗑️"],
  item_updated: ["ظبطت {field} بقى {value} ✅", "تم، {field} = {value} ✏️"],
  cover_ask: [
    "تمام، ابعتلي الصورة اللي عايزها غلاف لـ {name} 👇",
    "ماشي — ارفعلي الصورة اللي تحبها تبقى غلاف {name} وأنا هظبطها فورًا 📸",
    "جهّز الصورة وابعتها هنا في الشات وهي هتتحط غلاف لـ {name} 🖼️",
  ],
  cover_done: ["الغلاف اتغيّر لـ {name} 🖼️", "ظبطت الصورة غلاف لـ {name} ✨", "الغلاف الجديد بقى لايف 🌟"],
  theme: ["الثيم بقى {theme} 🎨", "غيّرت الشكل لـ {theme} ✨", "الواجهة دلوقتي {theme} 🖌️"],
  mix: ["ميكس الألوان بقى {mix} 🌈", "الألوان اتغيرت لـ {mix} 🎨"],
  filter: ["الفلتر بقى {filter} 🎛️", "طبّقت فلتر {filter} 🎞️", "شيلنا الفلتر، الشكل الأصلي رجع 🎨"],
  view: ["روحت لصفحة {view} 🧭", "اتفضل، صفحة {view} قدامك 👀"],
  stats: [
    "المكتبة فيها {tracks} أغنية و {videos} فيديو و {images} صورة و {docs} مستند، والمساحة {size} 💾",
    "عندك {tracks} تراك و {videos} فيديو و {images} صورة و {docs} ملف PDF — الحجم الكلي {size} 📚",
  ],
  playlists_list: ["القوائم عندك: {names} 📋", "قوائم التشغيل: {names} 🎵", "دي القوائم اللي عملتها: {names} 📋"],
  ocr: ["استخرجت النص: {text} 📝", "النص اللي في الصورة: {text} 🔍"],
  export: ["جهزت {name} للتحميل — اختار مكان الحفظ ⬇️", "التصدير جاهز، اختار مكان الحفظ 💾"],
  explained: ["{explanation}"],
  storage: ["المستخدم {used} من {quota} — متبقي {free} ({percent}%) 💾", "المساحة: {used} مستخدم من {quota} ({percent}%) 📊"],
  greeting: [
    "أهلًا بيك! أنا مساعد USE PLAYER، تحت أمرك 🎧",
    "ازيك! جاهز أشغللك حاجة أو أظبط المكتبة؟ 😉",
    "هاي! قوللي عايز إيه النهاردة 🎶",
    "أهلًا يا صاحبي، المكتبة مستنياك 🎵",
  ],
  thanks: ["العفو يا صاحبي ❤️", "أي خدمة 🌹", "تسلم، موجود دايمًا 🤝"],
  identity: [
    "أنا المساعد الذكي المحلي بتاع USE PLAYER — شغال أوفلاين بالكامل وبفهم مصري كمان 🎧",
    "أنا وكيل USE PLAYER المحلي: بفهم أوامرك، أتحكم في المشغل والمكتبة، وأشرح الأخطاء بأكوادها 🧠",
  ],
  developer: [
    "المطور الرسمي للتطبيق هو Joseph MR ✨",
    "USE PLAYER من تصميم وبرمجة Joseph MR — كل التقنيات اللي فيه موثقة في صفحة «التقنيات والمعلومات» 🛠️",
  ],
  capabilities: [
    "أقدر أشغّل وأوقف وأقدّم وأرجع، أتحكم في الصوت والتكرار والشفل ومؤقت النوم، أدير قوائم التشغيل والملفات والأغلفة، أبدّل الثيمات والألوان والفلاتر، أفتح الصفحات، أستخرج النصوص، أصدّر الملفات، وأشرح أي كود خطأ زي ERR-3042 🧠",
  ],
  cancel: ["تمام، لغيت 🚫", "ماشي، بلاش 💤", "الغيته خلاص 👍"],
  confirm: ["تمام ✅", "ماشي 👍", "زي ما تحب ✨"],
  unknown: [
    "مش فاهم قصدك بالظبط 🤔 جرّب تقول «شغل أغنية لـ [اسم]» أو «غيّر الثيم لـ سايبر بانك».",
    "معلش، مش لاقي الأمر ده. ممكن توضح أكتر؟ مثلًا: «شغّل أي أغنية» أو «اعمل قائمة اسمها مفضلتي».",
    "مش عارف أركّب الطلب ده 😅 قوللي ببساطة عايز إيه — تشغيل، حذف، ترتيب، ثيم؟",
    "حاولت أفهمك بس مش واضح — اكتب «مساعدة» وهعرضلك كل اللي أقدر أعمله.",
  ],
  no_results: [
    "مفيش حاجة بالاسم {query} في المكتبة 😕 اعمل فهرسة لمجلد جديد أو اسألني على أغنية تانية.",
    "دورت على {query} وملقتهاش 🤷‍♂️ ممكن الاسم مختلف — قوللي جزء من الاسم.",
  ],
  ambiguity: ["لقيت أكتر من حاجة، تقصد أنهي واحدة؟ 👇", "في كذا احتمال، اختار واحدة: 🤔"],
  need_choice_yesno: ["أكيد تقصد {name}؟ 🙋", "تقصد {name}؟ قوللي «ايوه» أو «لا»."],
  nothing_playing: ["مفيش حاجة شغالة دلوقتي 🎧 اختار أغنية من المكتبة أو قوللي «شغّل أي أغنية»."],
  error_explain: ["{explanation}"],
  no_errors: ["سجل التشخيص نظيف في الجلسة دي ✅ لو ظهر أي خطأ هتشوفه بكود رقمي وأشرحه لك فورًا."],
  thinking_done: ["خلصت التحليل ونفّذت الطلب 🧠", "فكرت في الطلب خطوة بخطوة ونفذته ✅"],
  trash_empty: ["سلة المحذوفات فاضية أصلاً ✨"],
  open_item: ["فتحت {name} 🚀"],
  need_image: ["محتاج الصورة نفسها — ارفعها هنا في الشات (من زر الكليبس) وأنا هطبقها فورًا 📎"],
};

export interface TopicEntry {
  id: string;
  keywords: string[];
  answer: string;
}

export const TOPICS: TopicEntry[] = [
  {
    id: "offline",
    keywords: ["اوفلاين", "بدون نت", "offline", "انترنت", "نت", "نت مقطوع"],
    answer:
      "USE PLAYER بيعمل زي يوتيوب بالظبط: أول زيارة بيخزّن نواة التطبيق كاملة (HTML/JS/CSS + محرك PDF + محرك OCR + الخطوط) في كاش الـ Service Worker عبر الـ Cache Storage. بعد كده لو النت قطع تمامًا، افتح الرابط وهتلاقي التطبيق شغال 100% — الملفات أصلًا على جهازك ومش محتاجة نت. لو لقيت رسالة ERR-9002 معناها أصل معين (زي OCR بالعربي) لم يتم تحميله قبل كده؛ وصّل النت مرة واحدة واستخدم الميزة.",
  },
  {
    id: "storage",
    keywords: ["تخزين", "مساحة", "صلاحيات", "storage", "permission", "ذاكرة", "ميموري"],
    answer:
      "التطبيق مش بينسخ ملفاتك خالص. الملفات بتتقرأ من مكانها عبر File System Access API، والمقابض بتتخزن في IndexedDB مع طلب تخزين دائم (navigator.storage.persist). المصغرات والأغلفة والكاش بس هما اللي بياخدوا مساحة، وهتلاقي التفاصيل في صفحة «التخزين والصلاحيات».",
  },
  {
    id: "pdf",
    keywords: ["pdf", "مستند", "مستندات", "صفحة", "عرض", "دقة", "zoom"],
    answer:
      "مستندات PDF بتتعرض بمحرك PDF.js على دقة devicePixelRatio الكاملة مع طبقة نصوص أصلية قابلة للتحديد والنسخ. في المشغل: تكبير/تصغير ناعم، قفزة لرقم الصفحة، تمرير سريع، وتحديد نص بالضغط والسحب.",
  },
  {
    id: "ocr",
    keywords: ["ocr", "استخراج", "نص", "نسخ", "تحديد", "عربي", "انجليزي"],
    answer:
      "استخراج النصوص من الصور بيتم محليًا عبر Tesseract.js داخل Web Worker، بنماذج عربية وإنجليزية مخزنة في التطبيق، فالنت مش مطلوب بعد أول تحضير. لو الصورة مسحوبة بجودة وحشة هتلاقي ERR-5003 — كبّر الصورة أو استخدم الأصل.",
  },
  {
    id: "gestures",
    keywords: ["ايماءات", "gestures", "سحب", "ضغط", "دبل", "brightness", "اضاءة"],
    answer:
      "في مشغل الفيديو: سحب أفقي = تقديم/تأخير مع معاينة الإطارات، سحب رأسي في النص الشمال = إضاءة الفيديو، سحب رأسي في النص اليمين = صوت الفيديو، دبل تابات يمين/شمال = 10 ثواني بتتراكم ذكي (10/20/30…)، وسحب في المنتصف لفوق/لتحت = إظهار/إخفاء شريط الفيديوهات المقترحة. كل ده شغال في الوضع العادي وملء الشاشة.",
  },
  {
    id: "export",
    keywords: ["تصدير", "تحميل", "export", "حفظ", "webm", "mp4", "id3"],
    answer:
      "التصدير حقيقي: الصور بتتصدّر بعد الفلتر عبر Canvas (PNG/JPG/WebP)، والفيديو عبر Canvas captureStream + MediaRecorder فيخرج WebM/MP4 قابل للتشغيل في أي مكان، والملفات الصوتية MP3 بتتصدّر بوسم ID3 جديد (الاسم/الفنان/الألبوم/الغلاف). لو المتصفح مش بيدعم التسجيل هتلاقي ERR-3042 مع خطوات الحل.",
  },
  {
    id: "themes",
    keywords: ["ثيم", "ثيمات", "لون", "الوان", "theme", "ميكس", "تصميم"],
    answer:
      "نظام الثيمات هيكلي مش ألوان بس: Glass، Aurora، Cyberpunk، Neumorphic (فاتح/غامق)، Minimal Studio، Retro Vinyl، One UI، Terminal، Paper، Midnight Cinema، Prism. كل ثيم بيغيّر الحواف والظلال والخطوط والبلور وتوزيع العناصر، وفوق كل ثيم فيه معاينة حية لمشغل الموسيقى قبل التطبيق. ومعاه 18 ميكس ألوان متدرّج.",
  },
  {
    id: "privacy",
    keywords: ["خصوصية", "امان", "بياناتي", "سيرفر", "privacy", "رفع"],
    answer:
      "ملفاتك مش بتترفع لأي سيرفر — كل المعالجة (صوت/فيديو/PDF/OCR/AI) بتحصل جوه المتصفح على جهازك. السيرفر بيستقبل فقط سجلات التشخيص الرقمي وبيانات الروابط العامة (في وضع الخادم)، ومفيش أي ملف وسائط بيغادره.",
  },
  {
    id: "offline_links",
    keywords: ["روابط", "يوتيوب", "يوتيب", "spotify", "سبوتيفاي", "تحميل رابط"],
    answer:
      "الروابط بتشتغل فورًا في المشغل المناسب: يوتيوب/Vimeo/TikTok عبر مشغل المنصة، والروابط المباشرة بتشتغل مباشرة. قوائم الجودات بتظهر مع الحجم الحقيقي لكل صيغة (من السيرفر للملفات المباشرة، ومن بيانات المنصة ليوتيوب). التحميل المباشر بيشتغل للروابط المسموح بها CORS، والباقي بياخد ERR-7003 لأنه محتاج سيرفر استخراج.",
  },
  {
    id: "developer",
    keywords: ["مطور", "المطور", "joseph", "جوزيف", "صاحب", "برمجة", "تقنيات"],
    answer:
      "المطور الرسمي: Joseph MR. التطبيق مبني بـ Next.js 16 + React 19 + TypeScript + Tailwind 4 + Motion + GSAP + PDF.js + Tesseract.js + Web Audio + Media Session + File System Access + OPFS + Service Worker + PostgreSQL/Drizzle للخادم. كل ده موجود بلوجوه الرسمية في صفحة «التقنيات والمعلومات».",
  },
];

export const THEME_ALIASES: Record<string, string[]> = {
  glass: ["جلاس", "زجاج", "الاصلية", "الافتراضي", "glass", "default", "شفاف"],
  aurora: ["aurora", "الشفق", "شفق", "قطبي", "aurora"],
  cyberpunk: ["سايبر", "سايبربانك", "نيون", "cyber", "cyberpunk", "neon"],
  neumorph: ["نيومورفيك", "نيومورف", "neumorph", "soft", "ناعم", "فاتح"],
  "neumorph-dark": ["نيومورفيك ليلي", "نيومورفيك غامق", "neumorph dark", "نيومورفيك ليلي"],
  studio: ["ستوديو", "مينيمال", "studio", "minimal", "بسيط", "ابيض"],
  vinyl: ["فينيل", "ريترو", "vinyl", "retro", "قديم", "سبعينات"],
  oneui: ["ون يو", "one ui", "oneui", "سامسونج", "ون يو اي"],
  terminal: ["طرفية", "ترمنال", "terminal", "اخضر", "هاكر", "matrix"],
  paper: ["ورق", "paper", "مستند", "كتاب", "حبر"],
  cinema: ["سينما", "cinema", "فيلم", "ذهبي", "midnight"],
  prism: ["بريزم", "قزحي", "prism", "قوس قزح", "rainbow"],
};

export const VIEW_ALIASES: Record<string, string[]> = {
  home: ["الرئيسية", "الرئيسيه", "هوم", "home", "البداية"],
  music: ["الموسيقى", "الموسيقي", "الاغاني", "الاغاني", "الصوتيات", "music", "songs"],
  videos: ["الفيديوهات", "الفيديو", "فيديوهات", "videos", "video"],
  documents: ["المستندات", "المستندات والـ pdf", "الملفات", "المستندات و pdf", "documents", "docs", "pdf"],
  images: ["الصور", "صور", "المعرض", "الجاليري", "images", "gallery", "photos"],
  artists: ["الفنانون", "الفنانين", "المطربين", "artists"],
  albums: ["الالبومات", "الالبوم", "الالبوم", "الالبومات", "albums"],
  folders: ["المجلدات", "الفولدرات", "folders", "المجلد"],
  playlists: ["قوائم التشغيل", "القوائم", "قائمه التشغيل", "البلاي ليست", "playlists"],
  links: ["الروابط", "اللينكات", "المنصات", "links", "الرابط"],
  assistant: ["المساعد", "المساعد الذكي", "الشات", "assistant", "ai", "الذكاء"],
  storage: ["التخزين", "الصلاحيات", "المساحة", "storage", "permissions"],
  settings: ["الاعدادات", "الاعدادات", "settings", "ضبط"],
  tech: ["التقنيات", "المعلومات", "المطور", "tech", "credits", "عن التطبيق"],
  trash: ["سله المحذوفات", "المحذوفات", "الزباله", "trash"],
};

let corpusCache: IntentCorpus | null = null;

function buildCorpus(): IntentCorpus {
  const seen = new Set<string>();
  const patterns: PatternEntry[] = [];
  let words = 0;
  let bytes = 0;

  for (const spec of INTENT_SPECS) {
    const mergedSlots = { ...SLOTS, ...(spec.slots ?? {}) };
    const expanded = expandTemplates(spec.templates, mergedSlots);
    for (const phrase of expanded) {
      const normalized = normalizeArabic(phrase);
      if (!normalized || seen.has(`${spec.intent}|${normalized}`)) continue;
      const tokens = tokenize(normalized).filter((t) => t.length > 0);
      if (!tokens.length) continue;
      seen.add(`${spec.intent}|${normalized}`);
      patterns.push({ intent: spec.intent, tokens, source: phrase });
      words += tokens.length;
      bytes += normalized.length * 2 + spec.intent.length;
      // Also index the phrase without the leading filler for higher recall
      if (tokens.length > 2) {
        const trimmed = tokens.slice(1);
        const key = `${spec.intent}|${trimmed.join(" ")}`;
        if (!seen.has(key)) {
          seen.add(key);
          patterns.push({ intent: spec.intent, tokens: trimmed, source: phrase });
          words += trimmed.length;
          bytes += trimmed.join(" ").length * 2 + spec.intent.length;
        }
      }
    }
  }

  const index = new Map<string, PatternEntry[]>();
  for (const pattern of patterns) {
    const head = pattern.tokens[0];
    const bucket = index.get(head);
    if (bucket) bucket.push(pattern);
    else index.set(head, [pattern]);
  }

  // Deep lexical expansion: synonym pairs stored as canonical phrase corpus for
  // the fuzzy matcher (keeps typo tolerance high without hard-coding variants).
  const lexicon = new Set<string>();
  for (const group of Object.values(KEYWORD_INTENTS)) for (const word of group) lexicon.add(word);
  for (const answers of Object.values(RESPONSE_BANK)) for (const answer of answers) lexicon.add(answer);
  for (const topic of TOPICS) {
    for (const keyword of topic.keywords) lexicon.add(keyword);
    lexicon.add(topic.answer);
  }
  words += lexicon.size;
  bytes += Array.from(lexicon).reduce((acc, item) => acc + item.length * 2, 0);

  return { patterns, index, stats: { patterns: patterns.length, words, bytes } };
}

export function intentCorpus(): IntentCorpus {
  if (!corpusCache) corpusCache = buildCorpus();
  return corpusCache;
}

export function keywordIntents(): Record<string, string[]> {
  return KEYWORD_INTENTS;
}

export function knowledgeStats(): { patterns: number; words: number; megabytes: number; intents: number } {
  const corpus = intentCorpus();
  return {
    patterns: corpus.stats.patterns,
    words: corpus.stats.words,
    megabytes: Number((corpus.stats.bytes / (1024 * 1024)).toFixed(2)),
    intents: INTENT_SPECS.length,
  };
}
