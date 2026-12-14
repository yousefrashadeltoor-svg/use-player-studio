import { db } from "@/db";
import { aiTelemetry } from "@/db/schema";

export const dynamic = "force-dynamic";

/** Stores only the intent + confidence of a command (never user media). */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      prompt?: string;
      intent?: string;
      confidence?: number;
      thinking?: string[];
    };
    if (!body.prompt && !body.intent) return Response.json({ ok: false }, { status: 400 });
    await db.insert(aiTelemetry).values({
      prompt: (body.prompt ?? "").slice(0, 500),
      intent: (body.intent ?? "unknown").slice(0, 64),
      confidence: Math.max(0, Math.min(100, Math.round(body.confidence ?? 0))),
      thinking: (body.thinking ?? []).slice(-12),
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 200 });
  }
}
