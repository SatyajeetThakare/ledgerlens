import { NextResponse } from "next/server";
import { getDb } from "@/backend/db/client";
import { importStatement, ImportError } from "@/backend/import/importStatement";

export const runtime = "nodejs";

const MAX_BYTES = 10 * 1024 * 1024;

/** multipart/form-data: accountId + one or more `files`. Each file gets its own result. */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  const accountId = Number(form.get("accountId"));
  if (!Number.isInteger(accountId) || accountId <= 0) {
    return NextResponse.json({ error: "Pick an account." }, { status: 400 });
  }
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "Attach at least one file." }, { status: 400 });

  const db = getDb();
  const results = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) {
      results.push({ fileName: file.name, ok: false, error: "File is larger than 10 MB." });
      continue;
    }
    try {
      const content = Buffer.from(await file.arrayBuffer());
      results.push({ fileName: file.name, ok: true, ...importStatement(db, { accountId, fileName: file.name, content }) });
    } catch (e) {
      if (e instanceof ImportError) results.push({ fileName: file.name, ok: false, error: e.message });
      else throw e;
    }
  }
  return NextResponse.json({ results });
}
