import { db } from "@/db";
import { linkCache } from "@/db/schema";
import { detectPlatform, estimateSize, guessKindFromUrl, platformFriendly, type LinkFormat, type LinkMeta } from "@/lib/links";

export const dynamic = "force-dynamic";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

interface RawFormat {
  itag?: number;
  mimeType?: string;
  qualityLabel?: string;
  quality?: string;
  bitrate?: number;
  contentLength?: string;
  audioQuality?: string;
  url?: string;
}

function extractJsonAfter(html: string, marker: string): unknown | null {
  const index = html.indexOf(marker);
  if (index < 0) return null;
  const start = html.indexOf("{", index + marker.length - 1);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < html.length; i += 1) {
    const char = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(html.slice(start, i + 1));
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

async function probeDirect(url: string): Promise<{ size: number; type: string }> {
  try {
    const head = await fetch(url, { method: "HEAD", redirect: "follow", headers: { "User-Agent": UA }, cache: "no-store" });
    if (head.ok) {
      return {
        size: Number(head.headers.get("content-length") ?? 0),
        type: head.headers.get("content-type") ?? "",
      };
    }
  } catch {
    /* fall through to a ranged GET */
  }
  try {
    const response = await fetch(url, {
      headers: { Range: "bytes=0-0", "User-Agent": UA },
      redirect: "follow",
      cache: "no-store",
    });
    const range = response.headers.get("content-range");
    const size = range ? Number(range.split("/").pop() ?? 0) : Number(response.headers.get("content-length") ?? 0);
    const type = response.headers.get("content-type") ?? "";
    try {
      await response.body?.cancel();
    } catch {
      /* ignore */
    }
    return { size, type };
  } catch {
    return { size: 0, type: "" };
  }
}

function qualityLabelFrom(url: string): string {
  const match = url.match(/(2160|1440|1080|720|480|360|240)p?/);
  return match ? `${match[1]}p` : "الأصلي";
}
// keep the helper referenced for clarity in the README
void qualityLabelFrom;

async function resolveYouTube(url: string, id: string | null): Promise<LinkMeta> {
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`;
  let title: string | undefined;
  let author: string | undefined;
  let thumbnail: string | undefined;
  try {
    const response = await fetch(oembedUrl, { headers: { "User-Agent": UA }, cache: "no-store" });
    if (response.ok) {
      const data = (await response.json()) as { title?: string; author_name?: string; thumbnail_url?: string };
      title = data.title;
      author = data.author_name;
      thumbnail = data.thumbnail_url;
    }
  } catch {
    /* keep going: the watch page may still give us data */
  }

  let duration = 0;
  const formats: LinkFormat[] = [];
  let note = "التشغيل بيتم في مشغل YouTube الرسمي — التحميل المباشر يحتاج سيرفر استخراج.";

  if (id) {
    try {
      const response = await fetch(`https://www.youtube.com/watch?v=${id}&hl=en`, {
        headers: { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" },
        cache: "no-store",
      });
      if (response.ok) {
        const html = await response.text();
        const durationMatch = html.match(/"lengthSeconds":"(\d+)"/);
        if (durationMatch) duration = Number(durationMatch[1]);
        const titleMatch = html.match(/<meta name="title" content="([^"]+)"/);
        if (!title && titleMatch) title = titleMatch[1];
        const streaming = extractJsonAfter(html, '"streamingData":') as
          | { formats?: RawFormat[]; adaptiveFormats?: RawFormat[] }
          | null;
        const raw = [...(streaming?.formats ?? []), ...(streaming?.adaptiveFormats ?? [])];
        const seen = new Set<string>();
        for (const format of raw) {
          if (!format.mimeType || !format.itag) continue;
          const isAudio = format.mimeType.startsWith("audio/");
          const ext = format.mimeType.includes("mp4")
            ? isAudio
              ? "m4a"
              : "mp4"
            : isAudio
              ? "webm"
              : "webm";
          const quality = isAudio
            ? `${Math.round((format.bitrate ?? 128000) / 1000)}kbps`
            : format.qualityLabel ?? format.quality ?? "auto";
          const key = `${isAudio ? "a" : "v"}-${ext}-${quality}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const size = format.contentLength ? Number(format.contentLength) : duration ? estimateSize(Math.round((format.bitrate ?? 0) / 1000), duration) : undefined;
          formats.push({
            id: String(format.itag),
            label: isAudio ? `صوت ${quality} (${ext.toUpperCase()})` : `فيديو ${quality} (${ext.toUpperCase()})`,
            ext,
            quality,
            sizeBytes: Number.isFinite(size) ? size : undefined,
            estimated: !format.contentLength,
            kind: isAudio ? "audio" : "video",
            downloadable: false,
          });
        }
        if (formats.length) {
          note = "الجودات والأحجام دي بيانات حقيقية من المنصة. التشغيل عبر مشغل YouTube، والتحميل المباشر غير متاح من المتصفح (توقيع/حماية).";
        }
      }
    } catch {
      /* fall back to oEmbed only */
    }
  }

  formats.sort((a, b) => (b.sizeBytes ?? 0) - (a.sizeBytes ?? 0));

  return {
    url,
    platform: "youtube",
    title,
    author,
    thumbnail,
    duration,
    kind: "video",
    embedUrl: id ? `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1` : undefined,
    direct: false,
    formats,
    note,
  };
}

async function resolveOpenGraph(url: string, platform: string): Promise<LinkMeta> {
  let title: string | undefined;
  let description: string | undefined;
  let thumbnail: string | undefined;
  try {
    const response = await fetch(url, { headers: { "User-Agent": UA }, cache: "no-store" });
    if (response.ok) {
      const html = (await response.text()).slice(0, 400000);
      title = html.match(/<meta property="og:title" content="([^"]+)"/)?.[1] ?? html.match(/<title>([^<]+)<\/title>/)?.[1];
      description = html.match(/<meta property="og:description" content="([^"]+)"/)?.[1];
      thumbnail = html.match(/<meta property="og:image" content="([^"]+)"/)?.[1];
    }
  } catch {
    /* ignore */
  }
  const detected = detectPlatform(url);
  const isAudio = platform === "spotify" || platform === "soundcloud";
  return {
    url,
    platform,
    title,
    author: description,
    thumbnail,
    kind: isAudio ? "audio" : "video",
    embedUrl: detected.embedUrl,
    direct: false,
    formats: [],
    note: `التشغيل من مشغل ${platformFriendly(platform)} الرسمي. قائمة الجودات مش متاحة لهذه المنصة من المتصفح.`,
  };
}

export async function POST(request: Request) {
  let url = "";
  try {
    const body = (await request.json()) as { url?: string };
    url = (body.url ?? "").trim();
  } catch {
    return Response.json({ error: "invalid body" }, { status: 400 });
  }
  if (!/^https?:\/\//i.test(url)) return Response.json({ error: "unsupported url" }, { status: 400 });

  const detected = detectPlatform(url);
  const guess = guessKindFromUrl(url);
  let meta: LinkMeta;

  if (detected.platform === "youtube") {
    meta = await resolveYouTube(url, detected.id);
  } else if (detected.platform === "direct") {
    const probe = await probeDirect(url);
    const size = probe.size;
    const type = probe.type;
    const formats: LinkFormat[] = [];
    if (guess.kind === "video" || type.startsWith("video/")) {
      const quality = url.includes("2160")
        ? "4K"
        : url.includes("1080")
          ? "1080p"
          : url.includes("720")
            ? "720p"
            : "الأصلي";
      formats.push({
        id: "original",
        label: `الفيديو الأصلي (${guess.ext.toUpperCase() || "MP4"})`,
        ext: guess.ext || "mp4",
        quality,
        sizeBytes: size || undefined,
        kind: "video",
        downloadable: true,
        url,
      });
    } else if (guess.kind === "audio" || type.startsWith("audio/")) {
      formats.push({
        id: "original",
        label: `الصوت الأصلي (${(guess.ext || "mp3").toUpperCase()})`,
        ext: guess.ext || "mp3",
        quality: "الأصلي",
        sizeBytes: size || undefined,
        kind: "audio",
        downloadable: true,
        url,
      });
    }
    meta = {
      url,
      platform: "direct",
      title: decodeURIComponent(url.split("/").pop()?.split("?")[0] ?? url).slice(0, 120),
      kind: guess.kind === "link" ? "video" : guess.kind,
      direct: true,
      formats,
      note:
        size === 0
          ? "السيرفر ما أعلنش الحجم (أو أن الرابط محمي CORS) — التشغيل هيعمل مباشرة لو الملف يدعم CORS."
          : "الحجم حقيقي ومقروء من السيرفر (HEAD / Range). التحميل متاح مباشرة.",
    };
  } else {
    meta = await resolveOpenGraph(url, detected.platform);
  }

  try {
    await db
      .insert(linkCache)
      .values({
        url,
        platform: meta.platform,
        title: meta.title ?? null,
        author: meta.author ?? null,
        thumbnail: meta.thumbnail ?? null,
        duration: meta.duration ? Math.round(meta.duration) : null,
        kind: meta.kind,
        formats: (meta.formats ?? []) as unknown as Record<string, unknown>[],
      })
      .onConflictDoUpdate({
        target: linkCache.url,
        set: {
          platform: meta.platform,
          title: meta.title ?? null,
          author: meta.author ?? null,
          thumbnail: meta.thumbnail ?? null,
          duration: meta.duration ? Math.round(meta.duration) : null,
          kind: meta.kind,
          formats: (meta.formats ?? []) as unknown as Record<string, unknown>[],
          createdAt: new Date(),
        },
      });
  } catch {
    /* cache is optional */
  }

  return Response.json(meta);
}
