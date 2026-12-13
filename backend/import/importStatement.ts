import crypto from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, statements, transactions } from "../db/schema";
import { applyRules } from "../categorize/applyRules";
import { ParseError, parseTable, readCsvTable, type ParseResult } from "../parsers/csv";
import { cleanDescription, detectTxnType } from "../parsers/normalize";
import { csvPreamble, linesToTable, PdfPasswordError, readPdfLines } from "../parsers/pdf";
import { checkBalances } from "./balance";
import { detectAccount, resolveAccount, type DetectedAccount } from "./detectAccount";

export interface ImportInput {
  /** Omit to detect the account from the statement itself. */
  accountId?: number;
  fileName: string;
  content: Buffer;
  /** For protected PDFs. Used to open the file and then dropped; never stored or logged. */
  password?: string;
}

export interface ImportResult {
  statementId: number;
  account: { id: number; label: string; created: boolean };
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
  constructor(message: string, readonly status = 400, readonly code?: "password" | "account") {
    super(message);
  }
}

const sha256 = (s: string | Buffer) => crypto.createHash("sha256").update(s).digest("hex");

/** The file as a table of cells plus the text above it. Reads from memory; the upload is never written to disk. */
async function readFile(input: ImportInput): Promise<{ table: string[][]; preamble: string; pdf: boolean }> {
  const ext = input.fileName.toLowerCase().split(".").pop();
  if (input.content.subarray(0, 5).toString("latin1") === "%PDF-") {
    return { ...linesToTable(await readPdfLines(input.content, input.password)), pdf: true };
  }
  if (ext !== "csv" && ext !== "txt") throw new ImportError("Only PDF and CSV statements can be read.");
  const table = readCsvTable(input.content.toString("utf8"));
  return { table, preamble: csvPreamble(table), pdf: false };
}

export async function importStatement(db: DB, input: ImportInput): Promise<ImportResult> {
  const chosen = input.accountId === undefined ? undefined : db.select().from(accounts).where(eq(accounts.id, input.accountId)).get();
  if (input.accountId !== undefined && !chosen) throw new ImportError("Account not found.", 404);

  let parsed: ParseResult;
  let detected: DetectedAccount;
  try {
    const file = await readFile(input);
    detected = detectAccount(file.preamble);
    parsed = parseTable(file.table, { accountType: chosen?.accountType ?? detected.accountType, trustBalance: file.pdf });
    if (detected.bank) parsed.profile = detected.bank;
  } catch (e) {
    if (e instanceof PdfPasswordError) throw new ImportError(e.message, 422, "password");
    if (e instanceof ParseError) throw new ImportError(e.message, 422);
    throw e;
  }
  if (parsed.rows.length === 0) throw new ImportError("No transactions found in the file.", 422);

  const resolved = chosen ? { account: chosen, created: false } : resolveAccount(db, detected);
  if (!resolved) {
    throw new ImportError("This statement does not show its bank and account number clearly. Choose the account below and import it again.", 422, "account");
  }
  const { account } = resolved;

  const fileHash = sha256(input.content);
  const existing = db
    .select({ id: statements.id })
    .from(statements)
    .where(and(eq(statements.accountId, account.id), eq(statements.fileHash, fileHash)))
    .get();
  if (existing) throw new ImportError("This file was already imported for this account.", 409);

  const balance = checkBalances(parsed.rows);
  const dates = parsed.rows.map((r) => r.txnDate).sort();

  const result = db.transaction((tx) => {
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
      account: { id: account.id, label: [account.nickname || account.bank, account.last4].filter(Boolean).join(" "), created: resolved.created },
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
  applyRules(db);
  return result;
}
