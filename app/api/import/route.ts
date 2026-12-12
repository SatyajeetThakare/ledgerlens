import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/backend/db/client";
import { importStatement, ImportError } from "@/backend/import/importStatement";

export const runtime = "nodejs";

const MAX_BYTES = 15 * 1024 * 1024;
const Fields = z.object({
  accountId: z.coerce.number().int().positive().optional(),
  password: z.string().max(100).optional(),
});

/**
 * multipart/form-data: one or more `files`, optional `accountId` (detected from the statement when absent) and
 * `password` for protected PDFs. Files are read in memory and never written to disk; the password is not stored.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Expected multipart form data." }, { status: 400 });
  const fields = Fields.safeParse({ accountId: form.get("accountId") || undefined, password: form.get("password") || undefined });
  if (!fields.success) return NextResponse.json({ error: z.prettifyError(fields.error) }, { status: 400 });
  const files = form.getAll("files").filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: "Attach at least one file." }, { status: 400 });

  const db = getDb();
  const results = [];
  for (const file of files) {
    if (file.size > MAX_BYTES) {
      results.push({ fileName: file.name, ok: false, error: "File is larger than 15 MB." });
      continue;
    }
    try {
      const content = Buffer.from(await file.arrayBuffer());
      results.push({ fileName: file.name, ok: true, ...(await importStatement(db, { ...fields.data, fileName: file.name, content })) });
    } catch (e) {
      if (e instanceof ImportError) results.push({ fileName: file.name, ok: false, error: e.message, code: e.code });
      else throw e;
    }
  }
  return NextResponse.json({ results });
}
