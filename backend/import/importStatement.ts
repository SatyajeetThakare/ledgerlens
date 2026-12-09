import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, statements, transactions } from "../db/schema";
import { parseCsv, ParseError } from "../parsers/csv";
import { cleanDescription, detectTxnType } from "../parsers/normalize";
import { checkBalances } from "./balance";

export interface ImportInput {
  accountId: number;
  fileName: string;
  content: Buffer;
}

export interface ImportResult {
  statementId: number;
  profile: string;
  rowsTotal: number;
  rowsImported: number;
  rowsDuplicate: number;
  rowsSkipped: number;
  periodStart: string | null;
  periodEnd: string | null;
  balanceCheck: "ok" | "mismatch" | "unavailable";
  balanceNote: string | null;
}

export class ImportError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}

const sha256 = (s: string | Buffer) => crypto.createHash("sha256").update(s).digest("hex");

export function importStatement(db: DB, input: ImportInput): ImportResult {
  const account = db.select().from(accounts).where(eq(accounts.id, input.accountId)).get();
  if (!account) throw new ImportError("Account not found.", 404);

  const ext = input.fileName.toLowerCase().split(".").pop();
  if (ext === "pdf") throw new ImportError("PDF import is not built yet. Export the statement as CSV for now.");
  if (ext !== "csv" && ext !== "txt") throw new ImportError("Only CSV statements are supported right now.");

  const fileHash = sha256(input.content);
  const existing = db
    .select({ id: statements.id })
    .from(statements)
    .where(and(eq(statements.accountId, account.id), eq(statements.fileHash, fileHash)))
    .get();
  if (existing) throw new ImportError("This file was already imported for this account.", 409);

  let parsed;
  try {
    parsed = parseCsv(input.content.toString("utf8"));
  } catch (e) {
    if (e instanceof ParseError) throw new ImportError(e.message, 422);
    throw e;
  }
  if (parsed.rows.length === 0) throw new ImportError("No transactions found in the file.", 422);

  const balance = checkBalances(parsed.rows);
  const dates = parsed.rows.map((r) => r.txnDate).sort();

  return db.transaction((tx) => {
    const stmt = tx
      .insert(statements)
      .values({
        accountId: account.id,
        fileName: input.fileName,
        fileHash,
        profile: parsed.profile,
        periodStart: dates[0],
        periodEnd: dates[dates.length - 1],
        rowsTotal: parsed.rows.length,
        balanceCheck: balance.status,
        balanceNote: balance.note,
      })
      .returning({ id: statements.id })
      .get();

    // Identical rows inside one file (two ₹20 UPI payments to the same shop on one day, no balance column)
    // are real; an occurrence counter keeps them apart while overlapping files still dedupe.
    const seen = new Map<string, number>();
    let imported = 0;
    let duplicate = 0;
    for (const row of balance.ordered) {
      const clean = cleanDescription(row.description);
      const key = [account.id, row.txnDate, row.amount, clean, row.refNo ?? "", row.balanceAfter ?? ""].join("|");
      const n = (seen.get(key) ?? 0) + 1;
      seen.set(key, n);
      const res = tx
        .insert(transactions)
        .values({
          accountId: account.id,
          statementId: stmt.id,
          txnDate: row.txnDate,
          valueDate: row.valueDate,
          descriptionRaw: row.description,
          descriptionClean: clean,
          amount: row.amount,
          direction: row.amount < 0 ? "debit" : "credit",
          balanceAfter: row.balanceAfter,
          refNo: row.refNo,
          txnType: detectTxnType(row.description),
          dedupeHash: sha256(`${key}#${n}`),
        })
        .onConflictDoNothing({ target: transactions.dedupeHash })
        .run();
      if (res.changes > 0) imported++;
      else duplicate++;
    }
    tx.update(statements)
      .set({ rowsImported: imported, rowsDuplicate: duplicate })
      .where(eq(statements.id, stmt.id))
      .run();

    return {
      statementId: stmt.id,
      profile: parsed.profile,
      rowsTotal: parsed.rows.length,
      rowsImported: imported,
      rowsDuplicate: duplicate,
      rowsSkipped: parsed.skipped.length,
      periodStart: dates[0],
      periodEnd: dates[dates.length - 1],
      balanceCheck: balance.status,
      balanceNote: balance.note,
    };
  });
}
