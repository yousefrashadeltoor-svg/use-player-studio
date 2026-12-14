import type { DiagnosticEntry } from "./types";
import { DIAGNOSTIC_SPECS, codeOf, specOf } from "./diagnostics";

/**
 * Runtime diagnostics bus. Kept free of UI/store imports so low level modules
 * (fs, audio, ocr, ai) can report failures without creating import cycles.
 */

const listeners = new Set<(entry: DiagnosticEntry) => void>();
const buffered: DiagnosticEntry[] = [];
const seenIndex = new Map<string, DiagnosticEntry>();
let sessionId = "";

export function currentSessionId(): string {
  if (!sessionId) {
    sessionId = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }
  return sessionId;
}

export function onDiagnostic(listener: (entry: DiagnosticEntry) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function recentDiagnostics(): DiagnosticEntry[] {
  return [...buffered].sort((a, b) => b.at - a.at);
}

export function clearDiagnosticBuffer(): void {
  buffered.length = 0;
  seenIndex.clear();
}

export function reportDiagnostic(
  keyOrCode: string,
  options: { message?: string; meta?: Record<string, unknown>; severity?: DiagnosticEntry["severity"] } = {},
): DiagnosticEntry {
  const code = /^ERR-\d+$/.test(keyOrCode) ? keyOrCode : codeOf(keyOrCode);
  const spec = specOf(code);
  const at = Date.now();
  const existing = seenIndex.get(code);
  if (existing) {
    existing.count = (existing.count ?? 1) + 1;
    existing.at = at;
    existing.message = options.message ?? existing.message;
    if (options.meta) existing.meta = { ...existing.meta, ...options.meta };
    const idx = buffered.indexOf(existing);
    if (idx > 0) {
      buffered.splice(idx, 1);
      buffered.push(existing);
    }
    if (buffered.length > 200) buffered.shift();
    listeners.forEach((l) => l(existing));
    return existing;
  }

  const entry: DiagnosticEntry = {
    code,
    title: spec.title,
    category: spec.category,
    severity: options.severity ?? spec.severity,
    message: options.message ?? spec.cause,
    meta: options.meta,
    at,
    count: 1,
  };
  seenIndex.set(code, entry);
  buffered.push(entry);
  if (buffered.length > 200) {
    const dropped = buffered.shift();
    if (dropped) seenIndex.delete(dropped.code);
  }
  if (typeof console !== "undefined" && process.env.NEXT_PUBLIC_STATIC_EXPORT !== "1") {
    console.warn(`[USE PLAYER ${code}] ${entry.title} — ${entry.message}`);
  }
  listeners.forEach((l) => l(entry));
  void syncDiagnostic(entry);
  return entry;
}

export async function syncDiagnostic(entry: DiagnosticEntry): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return;
    await fetch("/api/diagnostics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: entry.code,
        category: entry.category,
        severity: entry.severity,
        title: entry.title,
        message: entry.message,
        meta: entry.meta ?? {},
        sessionId: currentSessionId(),
      }),
      keepalive: true,
    });
  } catch {
    /* offline or static export — diagnostics stay local, AI still explains them */
  }
}

export interface ServerExplain {
  code: string;
  title: string;
  category: string;
  severity: string;
  summary: string;
  causes: string[];
  fixes: string[];
  occurrences: number;
  lastAt?: number;
  technical: string;
  source: "server" | "local";
}

/** Ask the server for the live telemetry-backed explanation, fall back locally. */
export async function explainDiagnostic(code: string, local: ServerExplain): Promise<ServerExplain> {
  try {
    if (typeof window === "undefined" || navigator.onLine === false) return local;
    const res = await fetch(`/api/ai/explain?code=${encodeURIComponent(code)}`);
    if (!res.ok) return local;
    const data = (await res.json()) as Partial<ServerExplain>;
    if (!data || typeof data.summary !== "string") return local;
    return { ...local, ...data, source: "server" };
  } catch {
    return local;
  }
}

export function diagnosticCatalogSize(): number {
  return DIAGNOSTIC_SPECS.length;
}
