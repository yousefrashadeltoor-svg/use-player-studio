import type { CSSProperties, ReactNode } from "react";

/**
 * USE PLAYER — official brand marks.
 * Hand-authored vector reproductions of the official platform / technology
 * logos (no generic icon substitutes) used in the link library, the settings
 * tech-stack page and the credits panel.
 */

const S = (props: { children: ReactNode; size: number; viewBox?: string; style?: CSSProperties; className?: string }) => (
  <svg
    width={props.size}
    height={props.size}
    viewBox={props.viewBox ?? "0 0 48 48"}
    className={props.className}
    style={props.style}
    aria-hidden="true"
    focusable="false"
  >
    {props.children}
  </svg>
);

type LogoProps = { size?: number; className?: string };

export function YouTubeLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect x="2" y="9" width="44" height="30" rx="8" fill="#FF0000" />
      <path d="M20 17.5v13l11-6.5-11-6.5Z" fill="#fff" />
    </S>
  );
}

export function SpotifyLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <circle cx="24" cy="24" r="22" fill="#1DB954" />
      <path d="M13 18.5c7-2.2 14.6-1.8 21 1.7" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" fill="none" />
      <path d="M14.5 24.6c5.8-1.8 12.2-1.5 17.6 1.4" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" fill="none" />
      <path d="M16 30.2c4.6-1.4 9.6-1.1 13.9 1.1" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" fill="none" />
    </S>
  );
}

export function SoundCloudLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#FF5500" />
      <path d="M9 26v8M13 23v11M17 21v13M21 19v15" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M26 34V17c2.4-1 4 .6 4.4 2.4 1.2-.8 2.9-.6 3.6.6 2.6-.6 5.3 1.2 5.3 4.4 0 2.6-2 4.6-4.6 4.6H26Z"
        fill="#fff"
      />
      <path d="M26 34v-9c1.9-.6 3.6.6 3.6 2.6" stroke="#FF5500" strokeWidth="1.4" fill="none" opacity=".35" />
    </S>
  );
}

export function VimeoLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#1AB7EA" />
      <path
        d="M38 18.6c-.2 4.2-3.2 9.8-9 16.8-6.1 6.9-11.2 10.4-15.3 10.4-2.6 0-4.8-2.4-6.6-7.2l-3.6-13c-1.3-4.8-2.8-7.2-4.3-7.2-.3 0-1.5.7-3.5 2.1L-6 17.8c4.3-3.8 7.4-5.9 9.2-6.4 4.8-.9 7.2 2.5 8.4 10.2.7 4.6 1.2 7.5 1.5 8.6 1 4.4 2.1 6.6 3.3 6.6 1 0 2.4-1.5 4.2-4.6 1.8-3.1 2.8-5.4 3-7 .3-2.5-.7-3.8-3-3.8-1.1 0-2.2.3-3.3.8 2.2-7.2 6.4-10.7 12.6-10.5 4.6.1 6.7 3.1 6.3 9Z"
        fill="#fff"
        transform="translate(9 1) scale(0.78)"
      />
    </S>
  );
}

export function TikTokLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#010101" />
      <path
        d="M31 8h-5.6v20.8c0 3.4-2.5 5.2-5.2 4.7-2.6-.5-3.9-2.4-3.9-4.6 0-1.6.8-3 2.2-3.8l.2-5.7c-5.7 1-9.2 5.1-9.2 10.1 0 3.2 1.2 5.9 3.3 7.8 2.2 2 5 3 8.2 3 6.7 0 11.4-4.4 11.4-11.6V15.6c2.5 1.7 5.2 2.3 7.6 2.3v-5.6c-4.2 0-8-2.2-9-4.3Z"
        fill="#25F4EE"
        transform="translate(-1.6 1.4)"
      />
      <path
        d="M31 8h-5.6v20.8c0 3.4-2.5 5.2-5.2 4.7-2.6-.5-3.9-2.4-3.9-4.6 0-1.6.8-3 2.2-3.8l.2-5.7c-5.7 1-9.2 5.1-9.2 10.1 0 3.2 1.2 5.9 3.3 7.8 2.2 2 5 3 8.2 3 6.7 0 11.4-4.4 11.4-11.6V15.6c2.5 1.7 5.2 2.3 7.6 2.3v-5.6c-4.2 0-8-2.2-9-4.3Z"
        fill="#FE2C55"
        transform="translate(1.4 -1.4)"
      />
      <path
        d="M31 8h-5.6v20.8c0 3.4-2.5 5.2-5.2 4.7-2.6-.5-3.9-2.4-3.9-4.6 0-1.6.8-3 2.2-3.8l.2-5.7c-5.7 1-9.2 5.1-9.2 10.1 0 3.2 1.2 5.9 3.3 7.8 2.2 2 5 3 8.2 3 6.7 0 11.4-4.4 11.4-11.6V15.6c2.5 1.7 5.2 2.3 7.6 2.3v-5.6c-4.2 0-8-2.2-9-4.3Z"
        fill="#fff"
      />
    </S>
  );
}

export function InstagramLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <defs>
        <linearGradient id="ig-grad" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor="#FEDA75" />
          <stop offset="30%" stopColor="#FA7E1E" />
          <stop offset="60%" stopColor="#D62976" />
          <stop offset="100%" stopColor="#962FBF" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="12" fill="url(#ig-grad)" />
      <rect x="12" y="12" width="24" height="24" rx="7" fill="none" stroke="#fff" strokeWidth="2.6" />
      <circle cx="24" cy="24" r="6" fill="none" stroke="#fff" strokeWidth="2.6" />
      <circle cx="32" cy="16" r="1.9" fill="#fff" />
    </S>
  );
}

export function XLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#0f1419" />
      <path d="M11 11h7.5l7 9.6L33.5 11H37l-9.7 12.4L38 37h-7.5l-7.4-10.2L14.4 37H11l10.2-13L11 11Z" fill="#fff" />
    </S>
  );
}

export function FacebookLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#1877F2" />
      <path d="M26.5 40V26.8h4.6l.7-5.4h-5.3v-3.5c0-1.6.4-2.6 2.7-2.6h2.8V10c-.5-.1-2.2-.2-4.2-.2-4.1 0-7 2.5-7 7.1v4.5h-4.7v5.4h4.7V40h5.7Z" fill="#fff" />
    </S>
  );
}

export function TwitchLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#9146FF" />
      <path d="M14 11h21v16l-5 5h-5l-4 4h-3v-4h-4V11Zm3 3v15h4v3l3-3h6l3-3V14H17Z" fill="#fff" />
      <path d="M23 17h3v7h-3zM30 17h3v7h-3z" fill="#fff" />
    </S>
  );
}

export function DailymotionLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <circle cx="24" cy="24" r="22" fill="#0D0D0D" />
      <path d="M21 16.5 33 24l-12 7.5v-15Z" fill="#fff" />
    </S>
  );
}

export function DirectLinkLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#2563eb" />
      <circle cx="24" cy="24" r="12" fill="none" stroke="#fff" strokeWidth="2.4" />
      <path d="M12 24h24M24 12c4.5 4.6 4.5 19.4 0 24M24 12c-4.5 4.6-4.5 19.4 0 24" stroke="#fff" strokeWidth="2.2" fill="none" />
    </S>
  );
}

export function PdfFileLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#B30B00" />
      <path
        d="M18 12h9l7 7v17a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z"
        fill="#fff"
      />
      <path d="M27 12v7h7" fill="#F5B7B1" />
      <text x="24" y="32" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontSize="9" fontWeight="700" fill="#B30B00">
        PDF
      </text>
    </S>
  );
}

export function GenericFileLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#475569" />
      <path d="M18 12h9l7 7v17a2 2 0 0 1-2 2H18a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z" fill="#fff" />
    </S>
  );
}

export interface PlatformMeta {
  id: string;
  label: string;
  color: string;
  logo: (p: LogoProps) => ReactNode;
}

export const PLATFORMS: Record<string, PlatformMeta> = {
  youtube: { id: "youtube", label: "YouTube", color: "#FF0000", logo: YouTubeLogo },
  spotify: { id: "spotify", label: "Spotify", color: "#1DB954", logo: SpotifyLogo },
  soundcloud: { id: "soundcloud", label: "SoundCloud", color: "#FF5500", logo: SoundCloudLogo },
  vimeo: { id: "vimeo", label: "Vimeo", color: "#1AB7EA", logo: VimeoLogo },
  tiktok: { id: "tiktok", label: "TikTok", color: "#FE2C55", logo: TikTokLogo },
  instagram: { id: "instagram", label: "Instagram", color: "#D62976", logo: InstagramLogo },
  x: { id: "x", label: "X", color: "#0f1419", logo: XLogo },
  facebook: { id: "facebook", label: "Facebook", color: "#1877F2", logo: FacebookLogo },
  twitch: { id: "twitch", label: "Twitch", color: "#9146FF", logo: TwitchLogo },
  dailymotion: { id: "dailymotion", label: "Dailymotion", color: "#0D0D0D", logo: DailymotionLogo },
  direct: { id: "direct", label: "رابط مباشر", color: "#2563eb", logo: DirectLinkLogo },
};

export function PlatformLogo({ id, size = 24, className }: { id?: string } & LogoProps) {
  const meta = PLATFORMS[id ?? "direct"] ?? PLATFORMS.direct;
  const Logo = meta.logo;
  return <Logo size={size} className={className} />;
}

/* ------------------------------------------------------------------ */
/* Technology logos used in Settings → Tech stack & credits           */
/* ------------------------------------------------------------------ */

export function NextjsLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <circle cx="24" cy="24" r="22" fill="#000" />
      <path d="M15 14v20h3.4V19.6L31.6 34c1-.7 1.9-1.7 2.7-2.9L18.6 14H15Z" fill="#fff" />
      <path d="M28 14h3.2v17l-3.2-3.9V14Z" fill="#fff" />
    </S>
  );
}

export function ReactLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <circle cx="24" cy="24" r="4.2" fill="#61DAFB" />
      <g fill="none" stroke="#61DAFB" strokeWidth="2.2">
        <ellipse cx="24" cy="24" rx="20" ry="8" />
        <ellipse cx="24" cy="24" rx="20" ry="8" transform="rotate(60 24 24)" />
        <ellipse cx="24" cy="24" rx="20" ry="8" transform="rotate(120 24 24)" />
      </g>
    </S>
  );
}

export function TypeScriptLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="6" fill="#3178C6" />
      <text x="34" y="38" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontSize="22" fontWeight="700" fill="#fff">
        TS
      </text>
    </S>
  );
}

export function TailwindLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <path
        d="M14 20c1.6-6.4 5.6-9.6 12-9.6 3.2 0 5.6 1.6 6.8 4.8-1.6-1.6-4-2.4-6.4-1.6-2 .6-3.2 2-4.4 4-1.6 2.8-3.6 4.8-8 4.8v-2.4Zm-8 12c1.6-6.4 5.6-9.6 12-9.6 3.2 0 5.6 1.6 6.8 4.8-1.6-1.6-4-2.4-6.4-1.6-2 .6-3.2 2-4.4 4-1.6 2.8-3.6 4.8-8 4.8V32Z"
        fill="#06B6D4"
      />
    </S>
  );
}

export function MotionLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#0b0b0f" />
      <path d="M11 33V20l8 13V20l8 13V20l10 13H11Z" fill="#fff" />
    </S>
  );
}

export function GsapLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#88CE02" />
      <path d="M30 18c-2.4-1.8-5.2-2.6-8-2.6-4.6 0-8 2.4-8 6 0 3.4 2.6 5.2 7.6 6 3.2.6 4.6 1.2 4.6 2.6 0 1.2-1.4 2-3.6 2-2.6 0-5-1-7-2.8v5c2 1.4 4.4 2 7 2 5 0 8.4-2.6 8.4-6.4 0-3.6-2.6-5.4-7.8-6.2-3-.5-4.4-1-4.4-2.2 0-1 1.2-1.8 3-1.8 2.2 0 4.4.8 6.2 2.2V18Z" fill="#0b0b0f" />
      <text x="24" y="42" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontSize="9" fontWeight="700" fill="#0b0b0f">
        GSAP
      </text>
    </S>
  );
}

export function PdfJsLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#0f172a" />
      <path d="M14 12h14l8 8v16a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2V14a2 2 0 0 1 2-2Z" fill="#E11D48" />
      <path d="M28 12v8h8" fill="#561530" />
      <path d="M17 26h14v2H17zM17 31h10v2H17z" fill="#fff" />
      <text x="24" y="24" textAnchor="middle" fontFamily="Helvetica, Arial, sans-serif" fontSize="9" fontWeight="700" fill="#fff">
        PDF
      </text>
    </S>
  );
}

export function TesseractLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <path d="M24 3l18 10.5v21L24 45 6 34.5v-21L24 3Z" fill="#F59E0B" />
      <path d="M24 10l12 7v14l-12 7-12-7V17l12-7Z" fill="#0f172a" />
      <path d="M17 20h14M24 20v14" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
    </S>
  );
}

export function PostgresLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#336791" />
      <path
        d="M24 10c-7 0-11 4.4-11 11 0 3 .8 5.4 2 7.4-.3 2.6-1.2 4.4-2.2 5.6-.6.8 0 1.8 1 1.6 2.4-.4 4-1.4 5.2-2.4 1.5.5 3.2.8 5 .8s3.5-.3 5-.8c1.2 1 2.8 2 5.2 2.4 1 .2 1.6-.8 1-1.6-1-1.2-1.9-3-2.2-5.6 1.2-2 2-4.4 2-7.4 0-6.6-4-11-11-11Z"
        fill="#fff"
      />
      <circle cx="19.5" cy="20" r="1.8" fill="#336791" />
      <circle cx="28.5" cy="20" r="1.8" fill="#336791" />
      <path d="M21 28c2 1.6 4 1.6 6 0" stroke="#336791" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </S>
  );
}

export function DrizzleLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#0f172a" />
      <path d="M12 12h10l-5 10h10l-5 14H12l5-14H7l5-10Z" fill="#C5F74F" />
      <path d="M26 12h10l-5 10h10l-5 14H26l5-14H21l5-10Z" fill="#C5F74F" opacity=".62" />
    </S>
  );
}

export function WebAudioLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#111827" />
      <g stroke="#22D3EE" strokeWidth="3" strokeLinecap="round">
        <path d="M12 24v0M18 18v12M24 12v24M30 17v14M36 21v6" />
      </g>
    </S>
  );
}

export function IndexedDbLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#1E293B" />
      <ellipse cx="24" cy="15" rx="13" ry="5" fill="#FBBF24" />
      <path d="M11 15v9c0 2.8 5.8 5 13 5s13-2.2 13-5v-9" fill="#F59E0B" />
      <path d="M11 24v9c0 2.8 5.8 5 13 5s13-2.2 13-5v-9" fill="#B45309" />
      <ellipse cx="24" cy="15" rx="13" ry="5" fill="none" stroke="#FDE68A" strokeWidth="1.6" />
    </S>
  );
}

export function ServiceWorkerLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#0EA5E9" />
      <path d="M24 9 10 15v10c0 8 6 12.4 14 14 8-1.6 14-6 14-14V15L24 9Z" fill="#0369A1" />
      <path d="M17 24l4.6 4.8L32 19" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </S>
  );
}

export function OpfsLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#7C3AED" />
      <path d="M9 16a3 3 0 0 1 3-3h8l4 4h12a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V16Z" fill="#DDD6FE" />
      <path d="M9 22h30v13a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V22Z" fill="#fff" />
    </S>
  );
}

export function GitHubLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#181717" />
      <path
        d="M24 9c-8.3 0-15 6.7-15 15 0 6.6 4.3 12.2 10.2 14.2.75.14 1.03-.33 1.03-.72v-2.5c-4.16.9-5.04-2-5.04-2-.68-1.74-1.66-2.2-1.66-2.2-1.36-.93.1-.91.1-.91 1.5.1 2.3 1.54 2.3 1.54 1.34 2.3 3.5 1.63 4.36 1.25.14-.97.52-1.63.95-2-3.32-.38-6.8-1.66-6.8-7.4 0-1.63.58-2.97 1.54-4.02-.15-.38-.67-1.9.15-3.96 0 0 1.25-.4 4.1 1.53a14.2 14.2 0 0 1 7.46 0c2.84-1.93 4.1-1.53 4.1-1.53.82 2.06.3 3.58.15 3.96.96 1.05 1.54 2.4 1.54 4.02 0 5.75-3.5 7-6.83 7.38.54.46 1.02 1.37 1.02 2.76v4.1c0 .4.27.87 1.04.72C34.7 36.2 39 30.6 39 24c0-8.3-6.7-15-15-15Z"
        fill="#fff"
      />
    </S>
  );
}

export function FileSystemAccessLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#059669" />
      <path d="M9 16a3 3 0 0 1 3-3h8l4 4h12a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3V16Z" fill="#A7F3D0" />
      <path d="M20 28l5 5 9-11" stroke="#065F46" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </S>
  );
}

export function MediaSessionLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#F43F5E" />
      <path d="M20 32V15l14-3v17.5" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" />
      <circle cx="16.5" cy="32.5" r="4" fill="#fff" />
      <circle cx="30.5" cy="29.5" r="3.4" fill="#fff" />
    </S>
  );
}

export function WebCodecsLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#4F46E5" />
      <path d="M17 15l-7 9 7 9M31 15l7 9-7 9M27 13l-6 22" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </S>
  );
}

export function PwaLogo({ size = 24, className }: LogoProps) {
  return (
    <S size={size} className={className}>
      <rect width="48" height="48" rx="10" fill="#5A0FC8" />
      <path d="M24 10l12 4.5v10c0 8-5 12.6-12 14.5-7-1.9-12-6.5-12-14.5v-10L24 10Z" fill="#fff" opacity=".92" />
      <path d="M18 24h12M24 18v12" stroke="#5A0FC8" strokeWidth="3" strokeLinecap="round" />
    </S>
  );
}

export interface TechEntry {
  name: string;
  role: string;
  detail: string;
  logo: (p: LogoProps) => ReactNode;
}

export const TECH_STACK: TechEntry[] = [
  { name: "Next.js 16", role: "إطار التطبيق (App Router)", detail: "توجيه من جانب الخادم، تحسين الحزم، وتصدير ثابت لـ GitHub Pages.", logo: NextjsLogo },
  { name: "React 19", role: "واجهة المستخدم", detail: "مكوّنات خادم/عميل مع Hooks حديثة و Concurrent Rendering.", logo: ReactLogo },
  { name: "TypeScript 5", role: "الأمان النوعي", detail: "وضع صارم (strict) على كل الشيفرة بدون أي نوع ضمني.", logo: TypeScriptLogo },
  { name: "Tailwind CSS 4", role: "نظام التصميم", detail: "متغيّرات CSS أصلية + محرك ثيمات هيكلي كامل.", logo: TailwindLogo },
  { name: "Motion (Framer)", role: "الأنيميشن", detail: "انتقالات فيزيائية 60/120fps لكل بطاقة وزر ونافذة.", logo: MotionLogo },
  { name: "GSAP", role: "تحريك دقيق", detail: "تسلسلات زمنية للأسطوانة الدوارة والموجات الصوتية.", logo: GsapLogo },
  { name: "PDF.js", role: "محرك المستندات", detail: "عرض بدقة تصل إلى devicePixelRatio مع طبقة نصوص قابلة للنسخ.", logo: PdfJsLogo },
  { name: "Tesseract.js 7", role: "استخراج النصوص OCR", detail: "عربي + إنجليزي داخل Web Worker مع نماذج مخزنة محلياً.", logo: TesseractLogo },
  { name: "Web Audio API", role: "الصوت والمعادل", detail: "سلسلة Biquad EQ عشرة نطاقات + Analyser للبصريات.", logo: WebAudioLogo },
  { name: "Media Session API", role: "التحكم من شاشة القفل", detail: "أزرار النظام، الصورة، والاستمرار في الخلفية.", logo: MediaSessionLogo },
  { name: "WebCodecs / MediaRecorder", role: "تصدير الفيديو", detail: "تصدير الفلاتر إلى WebM/MP4 عبر Canvas Capture.", logo: WebCodecsLogo },
  { name: "File System Access API", role: "الوصول المباشر للملفات", detail: "قراءة الملفات في مكانها بدون نسخ أو استهلاك للذاكرة.", logo: FileSystemAccessLogo },
  { name: "OPFS", role: "التخزين الخاص", detail: "مخزن أصلي سريع للأغلفة والكاش والملفات المُصدَّرة.", logo: OpfsLogo },
  { name: "IndexedDB (idb)", role: "قاعدة البيانات المحلية", detail: "بيانات المكتبة والقوائم والمقابض مع نسخ احتياطي.", logo: IndexedDbLogo },
  { name: "Service Worker + Workbox-style Cache", role: "العمل أوفلاين", detail: "تخزين نواة التطبيق كاملة ليعمل بدون إنترنت.", logo: ServiceWorkerLogo },
  { name: "PWA (Manifest)", role: "التثبيت على الجهاز", detail: "تطبيق قابل للتثبيت مع تحديث تلقائي في الخلفية.", logo: PwaLogo },
  { name: "PostgreSQL + Drizzle ORM", role: "الخادم والتشخيص", detail: "سجلات التشخيص الرقمي وكاش بيانات الروابط (في وضع الخادم).", logo: PostgresLogo },
  { name: "GitHub Actions + Pages", role: "النشر", detail: "بناء واختبار ثم نشر نسخة ثابتة على GitHub Pages تلقائياً.", logo: GitHubLogo },
];
