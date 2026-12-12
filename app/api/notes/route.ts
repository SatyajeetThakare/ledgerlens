import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/backend/db/client";
import { getScreenNote } from "@/backend/insights/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const Query = z.object({
  topic: z.enum(["overview", "category", "prepare"]),
  id: z.string().optional().transform((v) => (v === undefined || v === "none" ? null : Number(v))),
  range: z.string().max(20).optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** A short note written by the local AI from computed facts (or the facts, if the AI is off). */
export async function GET(req: Request) {
  const q = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!q.success) return NextResponse.json({ error: z.prettifyError(q.error) }, { status: 400 });
  return NextResponse.json(await getScreenNote(getDb(), q.data.topic, q.data));
}
