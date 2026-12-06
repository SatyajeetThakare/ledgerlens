import { NextResponse } from "next/server";
import { z } from "zod";
import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { accounts } from "@/lib/db/schema";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json(getDb().select().from(accounts).orderBy(asc(accounts.id)).all());
}

const NewAccount = z.object({
  bank: z.string().trim().min(1).max(60),
  accountType: z.enum(["savings", "current", "credit_card"]),
  last4: z.string().regex(/^\d{4}$/).optional().or(z.literal("").transform(() => undefined)),
  nickname: z.string().trim().max(60).optional(),
  currency: z.string().length(3).default("INR"),
});

export async function POST(req: Request) {
  const parsed = NewAccount.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
  const row = getDb().insert(accounts).values(parsed.data).returning().get();
  return NextResponse.json(row, { status: 201 });
}
