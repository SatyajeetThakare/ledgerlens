import { NextResponse } from "next/server";
import { getEgressState } from "@/backend/privacy/egress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Network guard state for the live alert: mode and recent off-machine attempts. */
export function GET() {
  const s = getEgressState();
  return NextResponse.json({ installed: s.installed, mode: s.mode, count: s.events.length, events: s.events.slice(0, 20) });
}
