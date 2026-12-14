/**
 * Prepares the repository for a static GitHub Pages deployment.
 * The media engine is 100% client side, so the static target simply removes the
 * server API routes (the client already falls back to its offline engines).
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apiDir = path.join(root, "src", "app", "api");

if (process.env.KEEP_API === "1") {
  console.log("[prepare-pages] KEEP_API=1 → keeping API routes");
} else if (fs.existsSync(apiDir)) {
  // keep the health route out too: static export cannot serve POST handlers
  fs.rmSync(apiDir, { recursive: true, force: true });
  console.log("[prepare-pages] removed src/app/api for the static export");
}

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
if (basePath) {
  const landing = path.join(root, "src", "app", "page.tsx");
  if (fs.existsSync(landing)) {
    console.log(`[prepare-pages] basePath=${basePath} (trailingSlash enabled by next.config.ts)`);
  }
}
