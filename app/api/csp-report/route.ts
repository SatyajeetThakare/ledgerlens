import { NextResponse } from "next/server";
import { z } from "zod";
import { recordBrowserViolation } from "@/backend/privacy/csp";

export const runtime = "nodejs";

const Report = z.object({
  "csp-report": z.object({
    "blocked-uri": z.string().max(2000).optional(),
    "effective-directive": z.string().max(100).optional(),
    "violated-directive": z.string().max(200).optional(),
    "document-uri": z.string().max(2000).optional(),
  }).loose(),
}).loose();

/** The browser posts here when the Content-Security-Policy blocks a request to another origin. */
export async function POST(req: Request) {
  const body = await req.text();
  const parsed = Report.safeParse((() => { try { return JSON.parse(body); } catch { return null; } })());
  if (!parsed.success) return NextResponse.json({ error: "Not a CSP report." }, { status: 400 });
  recordBrowserViolation(parsed.data["csp-report"]);
  return new NextResponse(null, { status: 204 });
}
