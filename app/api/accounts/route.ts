import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/backend/db/client";
import { createAccount, listAccounts } from "@/backend/queries/accounts";

export const runtime = "nodejs";

export function GET() {
  return NextResponse.json(listAccounts(getDb()));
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
  return NextResponse.json(createAccount(getDb(), parsed.data), { status: 201 });
}
