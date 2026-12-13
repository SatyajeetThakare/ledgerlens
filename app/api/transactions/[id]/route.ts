import { NextResponse } from "next/server";
import { z } from "zod";
import { setCategory, setExcluded } from "@/backend/categorize/correct";
import { getDb } from "@/backend/db/client";

export const runtime = "nodejs";

const Patch = z.union([
  z.object({ categoryId: z.number().int().positive(), always: z.boolean().default(false) }),
  z.object({ excluded: z.boolean() }),
]);

/** Change a transaction's category (optionally for every payment to that merchant) or exclude it from spending. */
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const body = Patch.safeParse(await req.json().catch(() => null));
  if (!Number.isInteger(id) || !body.success) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const db = getDb();
  const ok = "excluded" in body.data ? setExcluded(db, id, body.data.excluded) : setCategory(db, id, body.data.categoryId, body.data.always);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "Not found." }, { status: 404 });
}
