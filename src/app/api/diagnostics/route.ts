import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { diagnostics } from "@/db/schema";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      code?: string;
      category?: string;
      severity?: string;
      title?: string;
      message?: string;
      meta?: Record<string, unknown>;
      sessionId?: string;
    };
    if (!body.code) return Response.json({ ok: false, error: "code required" }, { status: 400 });
    await db.insert(diagnostics).values({
      code: body.code.slice(0, 16),
      category: (body.category ?? "عام").slice(0, 32),
      severity: (body.severity ?? "error").slice(0, 16),
      title: (body.title ?? body.code).slice(0, 300),
      message: body.message ? body.message.slice(0, 2000) : null,
      meta: body.meta ?? {},
      sessionId: body.sessionId ?? null,
    });
    return Response.json({ ok: true });
  } catch (error) {
    return Response.json({ ok: false, error: String(error) }, { status: 500 });
  }
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const code = url.searchParams.get("code");
    const rows = code
      ? await db.select().from(diagnostics).where(eq(diagnostics.code, code)).orderBy(desc(diagnostics.createdAt)).limit(80)
      : await db.select().from(diagnostics).orderBy(desc(diagnostics.createdAt)).limit(80);
    return Response.json({ ok: true, rows });
  } catch (error) {
    return Response.json({ ok: false, error: String(error), rows: [] }, { status: 200 });
  }
}
