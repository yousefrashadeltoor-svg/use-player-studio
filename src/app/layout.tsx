import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "USE PLAYER — مشغل الوسائط الذكي",
  description:
    "USE PLAYER: مشغل صوت وفيديو ومستندات وصور احترافي يعمل أوفلاين مع مساعد ذكي محلي، فلاتر، تصدير حقيقي ودعم كامل للملفات المحلية. تطوير Joseph MR.",
  applicationName: "USE PLAYER",
  authors: [{ name: "Joseph MR" }],
  creator: "Joseph MR",
  manifest: "manifest.webmanifest",
  icons: {
    icon: [
      { url: "icon.svg", type: "image/svg+xml" },
      { url: "icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "icon-512.png", sizes: "512x512" }],
  },
  appleWebApp: { capable: true, title: "USE PLAYER", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: "#070b16",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
