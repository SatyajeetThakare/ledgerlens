import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/backend/db/client";
import { listTransactions, TransactionFilters } from "@/backend/queries/transactions";

export const runtime = "nodejs";

export function GET(req: Request) {
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const parsed = TransactionFilters.safeParse(params);
  if (!parsed.success) return NextResponse.json({ error: z.prettifyError(parsed.error) }, { status: 400 });
  return NextResponse.json(listTransactions(getDb(), parsed.data));
}
