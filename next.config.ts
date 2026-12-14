import type { NextConfig } from "next";

/**
 * USE PLAYER — Next.js configuration
 * -------------------------------------------------------------
 * Two build targets share the same source:
 *  1. Node server (default)         -> full stack: API routes + PostgreSQL + PWA
 *  2. Static export (GitHub Pages)  -> NEXT_PUBLIC_STATIC_EXPORT=1
 *     The static target drops the server API routes (see scripts/prepare-pages.mjs)
 *     and the client transparently falls back to its offline local engines.
 */
const isStaticExport = process.env.NEXT_PUBLIC_STATIC_EXPORT === "1";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  ...(isStaticExport ? { output: "export" as const, trailingSlash: true } : {}),
  ...(basePath ? { basePath, assetPrefix: basePath } : {}),
  images: { unoptimized: true },
  reactStrictMode: false,
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
    NEXT_PUBLIC_STATIC_EXPORT: isStaticExport ? "1" : "0",
  },
};

export default nextConfig;
