/**
 * Generates public/sw.js (and out/sw.js for the static export) with a real
 * precache manifest so USE PLAYER boots offline after the very first visit.
 */
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const publicDir = path.join(root, "public");
const outDir = path.join(root, "out");
const nextStatic = path.join(root, ".next", "static");
const templatePath = path.join(root, "scripts", "sw-template.js");

function walk(dir, base = dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, acc);
    else acc.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return acc;
}

const urls = new Set(["./", "manifest.webmanifest", "icon.svg", "icon-512.png"]);

for (const file of walk(publicDir)) {
  if (file === "sw.js" || file.startsWith(".")) continue;
  urls.add(file);
}

const staticRoot = fs.existsSync(path.join(outDir, "_next", "static"))
  ? path.join(outDir, "_next", "static")
  : nextStatic;

if (fs.existsSync(staticRoot)) {
  for (const file of walk(staticRoot)) urls.add(`_next/static/${file}`);
}

if (fs.existsSync(outDir)) {
  for (const file of walk(outDir)) {
    if (file === "sw.js") continue;
    if (file.endsWith(".html")) urls.add(file);
  }
  for (const file of ["manifest.webmanifest", "icon.svg", "icon-512.png"]) {
    if (fs.existsSync(path.join(outDir, file))) urls.add(file);
  }
}

const list = [...urls].filter((url) => !url.startsWith("_next/static/" ) || true);
const version = `use-player-${Date.now().toString(36)}`;
const template = fs.readFileSync(templatePath, "utf8");
const output = template
  .replace('"__VERSION__"', JSON.stringify(version))
  .replace("__PRECACHE__", JSON.stringify(list, null, 2));

fs.writeFileSync(path.join(publicDir, "sw.js"), output);
if (fs.existsSync(outDir)) fs.writeFileSync(path.join(outDir, "sw.js"), output);

console.log(`[gen-sw] ${version}: precaching ${list.length} URLs → public/sw.js${fs.existsSync(outDir) ? " + out/sw.js" : ""}`);
