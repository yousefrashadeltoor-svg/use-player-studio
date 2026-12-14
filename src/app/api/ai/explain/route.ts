import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { diagnostics } from "@/db/schema";
import { explainCode, specOf } from "@/lib/diagnostics";
import type { DiagnosticEntry } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * The AI agent reads the live numeric telemetry for a code and returns a real
 * diagnosis (root cause + concrete fix steps) built from the server log.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = (url.searchParams.get("code") ?? "").toUpperCase();
  if (!/^ERR-\d{3,5}$/.test(code)) {
    return Response.json({ error: "invalid diagnostic code" }, { status: 400 });
  }

  const spec = specOf(code);
  let entries: DiagnosticEntry[] = [];
  try {
    const rows = await db
      .select()
      .from(diagnostics)
      .where(eq(diagnostics.code, code))
      .orderBy(desc(diagnostics.createdAt))
      .limit(80);
    entries = rows.map((row) => ({
      code: row.code,
      title: row.title,
      category: row.category,
      severity: (row.severity as DiagnosticEntry["severity"]) ?? "error",
      message: row.message ?? "",
      meta: row.meta ?? undefined,
      at: new Date(row.createdAt).getTime(),
      count: 1,
    }));
  } catch {
    // Database unreachable → the explanation still works from the local catalog.
  }

  const explanation = explainCode(code, entries);
  return Response.json({
    ...explanation,
    category: spec.category,
    source: "server",
  });
}
