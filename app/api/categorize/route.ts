import { NextResponse } from "next/server";
import { AiPolicyError } from "@/backend/ai/config";
import { categorizeNextBatch, pendingMerchants } from "@/backend/categorize/aiCategorize";
import { getDb } from "@/backend/db/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** How many merchants still need the local AI. */
export function GET() {
  return NextResponse.json({ remaining: pendingMerchants(getDb()) });
}

/** Categorizes one batch with the local AI. The page calls this until `remaining` is 0. */
export async function POST() {
  try {
    return NextResponse.json(await categorizeNextBatch(getDb()));
  } catch (e) {
    const message = e instanceof AiPolicyError ? e.message : "The local AI could not finish this batch. Is Ollama running? The rest stay in Review.";
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
