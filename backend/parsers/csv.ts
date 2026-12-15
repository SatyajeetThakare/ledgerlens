import Papa from "papaparse";
import { detectBank, findHeaderRow, type ColumnMap } from "./columns";
import { detectDateOrder, parseDate } from "./dates";
import { parseMoney } from "./money";

export interface ParsedRow {
  txnDate: string;
  valueDate: string | null;
  description: string;
  refNo: string | null;
  /** Signed minor units: negative = debit. */
  amount: number;
  balanceAfter: number | null;
  /** 0-based line in the source file, for error messages. */
  line: number;
}

export interface ParseResult {
  profile: string;
  columns: ColumnMap;
  header: string[];
  rows: ParsedRow[];
  skipped: { line: number; reason: string }[];
}

export class ParseError extends Error {}

export interface ParseOptions {
  /** Known or detected account type; card statements often print purchases without a sign. */
  accountType?: "savings" | "current" | "credit_card";
  /** Let the running balance decide money in vs money out (for PDFs, where columns are inferred by position). */
  trustBalance?: boolean;
}

export function readCsvTable(text: string): string[][] {
  const { data } = Papa.parse<string[]>(text.replace(/^\ufeff/, ""), { skipEmptyLines: "greedy" });
  return data.map((r) => r.map((c) => (c ?? "").toString().trim()));
}

export function parseCsv(text: string, opts: ParseOptions = {}): ParseResult {
  return parseTable(readCsvTable(text), opts);
}

/** Rows of cells (from a CSV or rebuilt from a PDF) to transactions. */
export function parseTable(table: string[][], opts: ParseOptions = {}): ParseResult {
  const found = findHeaderRow(table);
  if (!found) {
    throw new ParseError(
      "Could not find a header row with a date, a description and an amount (or debit and credit) column.",
    );
  }
  const { index, map } = found;
  const header = table[index];
  const body = table.slice(index + 1);
  const order = detectDateOrder(body.slice(0, 50).map((r) => r[map.date!] ?? ""));
  const profile = detectBank(table.slice(0, index).flat().join(" ") + " " + header.join(" "));

  const amountOnly = map.amount !== undefined && map.drcr === undefined && (map.debit === undefined || map.credit === undefined);
  const unsigned = amountOnly ? signConvention(body.map((r) => r[map.amount!] ?? ""), opts.accountType) : null;

  const rows: ParsedRow[] = [];
  const skipped: ParseResult["skipped"] = [];
  body.forEach((r, i) => {
    const line = index + 1 + i;
    const txnDate = parseDate(r[map.date!] ?? "", order);
    if (!txnDate) {
      // Footer lines, separators ("*****") and totals have no valid date.
      if (r.some((c) => c !== "")) skipped.push({ line, reason: "no valid date" });
      return;
    }
    let amount: number | null = null;
    if (map.debit !== undefined && map.credit !== undefined) {
      const dr = parseMoney(r[map.debit]);
      const cr = parseMoney(r[map.credit]);
      if (dr && cr) {
        // No payment goes out and comes in at once: this is a totals or summary line.
        skipped.push({ line, reason: "totals line" });
        return;
      }
      if (dr) amount = -Math.abs(dr);
      else if (cr) amount = Math.abs(cr);
    } else if (map.amount !== undefined) {
      amount = parseMoney(r[map.amount]);
      if (amount !== null && map.drcr !== undefined) {
        const flag = (r[map.drcr] ?? "").toLowerCase();
        if (/^d/.test(flag)) amount = -Math.abs(amount);
        else if (/^c/.test(flag)) amount = Math.abs(amount);
      } else if (amount !== null && unsigned) {
        amount = unsigned(r[map.amount] ?? "", amount);
      }
    }
    if (amount === null || amount === 0) {
      skipped.push({ line, reason: "no amount" });
      return;
    }
    rows.push({
      txnDate,
      valueDate: map.valueDate !== undefined ? parseDate(r[map.valueDate] ?? "", order) : null,
      description: (r[map.description!] ?? "").replace(/\s+/g, " ").trim(),
      refNo: map.ref !== undefined ? r[map.ref] || null : null,
      amount,
      balanceAfter: map.balance !== undefined ? parseMoney(r[map.balance]) : null,
      line,
    });
  });
  if (opts.trustBalance || amountOnly) directionsFromBalance(rows);
  if (amountOnly && rows.length > 0 && !unsigned && rows.every((r) => r.balanceAfter === null)) {
    throw new ParseError("The amounts in this file have no sign, Dr/Cr marker or balance, so money in and money out cannot be told apart.");
  }
  return { profile, columns: map, header, rows, skipped };
}

type Signer = (raw: string, parsed: number) => number;

/**
 * How a single Amount column marks direction. Explicit Dr/Cr always wins. Otherwise the unmarked rows are the
 * opposite of the marked ones, and on a card statement the more common kind is purchases. Null = cannot tell.
 */
function signConvention(raw: string[], accountType: ParseOptions["accountType"]): Signer | null {
  const cells = raw.filter((c) => parseMoney(c));
  const has = (re: RegExp) => cells.filter((c) => re.test(c)).length;
  const cr = has(/cr\.?$/i);
  const dr = has(/dr\.?$/i);
  const minus = cells.filter((c) => !/(cr|dr)\.?$/i.test(c) && parseMoney(c)! < 0).length;
  if (cr || dr) {
    return (c, n) => (/cr\.?$/i.test(c) ? Math.abs(n) : /dr\.?$/i.test(c) ? -Math.abs(n) : cr ? -Math.abs(n) : Math.abs(n));
  }
  if (accountType === "credit_card") return minus > cells.length / 2 ? (_c, n) => n : (_c, n) => -n;
  return minus ? (_c, n) => n : null;
}

/** Flips a row when the running balance moved by exactly its amount in the other direction. */
export function directionsFromBalance(rows: ParsedRow[]) {
  const fits = (list: ParsedRow[]) =>
    list.filter((r, i) => i > 0 && r.balanceAfter !== null && list[i - 1].balanceAfter !== null &&
      Math.abs(r.balanceAfter - list[i - 1].balanceAfter!) === Math.abs(r.amount)).length;
  const reversed = [...rows].reverse();
  const ordered = fits(reversed) > fits(rows) ? reversed : rows;
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1].balanceAfter;
    const cur = ordered[i].balanceAfter;
    if (prev !== null && cur !== null && cur - prev === -ordered[i].amount) ordered[i].amount = cur - prev;
  }
}
