export interface LinkMeta {
  url: string;
  platform: string;
  title?: string;
  author?: string;
  thumbnail?: string;
  duration?: number;
  kind: "audio" | "video" | "pdf" | "image" | "link";
  embedUrl?: string;
  direct?: boolean;
  formats?: LinkFormat[];
  note?: string;
}

export interface LinkFormat {
  id: string;
  label: string;
  ext: string;
  quality: string;
  sizeBytes?: number;
  estimated?: boolean;
  kind: "video" | "audio";
  downloadable: boolean;
  url?: string;
}

const PLATFORM_PATTERNS: { id: string; hosts: string[]; embed?: (id: string) => string }[] = [
  { id: "youtube", hosts: ["youtube.com", "youtu.be", "music.youtube.com", "m.youtube.com"], embed: (id) => `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1` },
  { id: "vimeo", hosts: ["vimeo.com", "player.vimeo.com"], embed: (id) => `https://player.vimeo.com/video/${id}` },
  { id: "spotify", hosts: ["open.spotify.com", "spotify.com"], embed: (id) => `https://open.spotify.com/embed/track/${id}` },
  { id: "soundcloud", hosts: ["soundcloud.com", "m.soundcloud.com"], embed: () => "" },
  { id: "tiktok", hosts: ["tiktok.com", "vm.tiktok.com"], embed: (id) => `https://www.tiktok.com/embed/v2/${id}` },
  { id: "instagram", hosts: ["instagram.com"], embed: () => "" },
  { id: "facebook", hosts: ["facebook.com", "fb.watch"], embed: () => "" },
  { id: "x", hosts: ["x.com", "twitter.com"], embed: () => "" },
  { id: "twitch", hosts: ["twitch.tv"], embed: () => "" },
  { id: "dailymotion", hosts: ["dailymotion.com", "dai.ly"], embed: (id) => `https://www.dailymotion.com/embed/video/${id}` },
];

export function detectPlatform(url: string): { platform: string; id: string | null; embedUrl?: string } {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "").toLowerCase();
    for (const entry of PLATFORM_PATTERNS) {
      if (entry.hosts.some((h) => host === h || host.endsWith(`.${h}`))) {
        let id: string | null = null;
        if (entry.id === "youtube") {
          id = parsed.searchParams.get("v");
          if (!id && host === "youtu.be") id = parsed.pathname.slice(1).split("/")[0];
          if (!id) {
            const shorts = parsed.pathname.match(/\/(shorts|embed|live)\/([\w-]{6,})/);
            if (shorts) id = shorts[2];
          }
        } else if (entry.id === "vimeo" || entry.id === "dailymotion") {
          id = parsed.pathname.split("/").filter(Boolean).pop() ?? null;
        } else if (entry.id === "spotify") {
          const parts = parsed.pathname.split("/").filter(Boolean);
          id = parts[parts.length - 1] ?? null;
        } else if (entry.id === "tiktok") {
          id = parsed.pathname.split("/").filter(Boolean).pop() ?? null;
        }
        const embed = entry.embed && id ? entry.embed(id) : undefined;
        return { platform: entry.id, id, embedUrl: embed || undefined };
      }
    }
    return { platform: "direct", id: null };
  } catch {
    return { platform: "direct", id: null };
  }
}

export function guessKindFromUrl(url: string): { kind: LinkMeta["kind"]; ext: string } {
  const clean = url.split("?")[0].split("#")[0];
  const ext = clean.includes(".") ? (clean.split(".").pop() ?? "").toLowerCase() : "";
  if (["mp3", "m4a", "aac", "wav", "flac", "ogg", "opus", "wma"].includes(ext)) return { kind: "audio", ext };
  if (["mp4", "mkv", "webm", "mov", "avi", "m4v", "ts", "3gp"].includes(ext)) return { kind: "video", ext };
  if (ext === "pdf") return { kind: "pdf", ext };
  if (["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "svg", "heic"].includes(ext)) return { kind: "image", ext };
  const { platform } = detectPlatform(url);
  if (platform === "spotify" || platform === "soundcloud") return { kind: "audio", ext: "mp3" };
  if (platform !== "direct") return { kind: "video", ext: "mp4" };
  return { kind: "link", ext };
}

export function platformFriendly(platform: string): string {
  const names: Record<string, string> = {
    youtube: "YouTube",
    spotify: "Spotify",
    soundcloud: "SoundCloud",
    vimeo: "Vimeo",
    tiktok: "TikTok",
    instagram: "Instagram",
    facebook: "Facebook",
    x: "X",
    twitch: "Twitch",
    dailymotion: "Dailymotion",
    direct: "رابط مباشر",
  };
  return names[platform] ?? "رابط";
}

/** Real size estimation from bitrate (used when the platform hides the size). */
export function estimateSize(bitrateKbps: number, seconds: number): number {
  return Math.round((bitrateKbps * 1000 * seconds) / 8);
}
