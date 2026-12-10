import { NextResponse } from "next/server";
import { getDb } from "@/backend/db/client";
import { runHealthChecks } from "@/backend/health/checks";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Privacy and health checks as JSON. */
export async function GET() {
  return NextResponse.json(await runHealthChecks({ db: getDb() }));
}
