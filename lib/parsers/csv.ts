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

export function parseCsv(text: string): ParseResult {
  const { data } = Papa.parse<string[]>(text.replace(/^﻿/, ""), { skipEmptyLines: "greedy" });
  const table = data.map((r) => r.map((c) => (c ?? "").toString().trim()));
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
      if (dr && cr) amount = Math.abs(cr) - Math.abs(dr);
      else if (dr) amount = -Math.abs(dr);
      else if (cr) amount = Math.abs(cr);
    } else if (map.amount !== undefined) {
      amount = parseMoney(r[map.amount]);
      if (amount !== null && map.drcr !== undefined) {
        const flag = (r[map.drcr] ?? "").toLowerCase();
        if (/^d/.test(flag)) amount = -Math.abs(amount);
        else if (/^c/.test(flag)) amount = Math.abs(amount);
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
  return { profile, columns: map, header, rows, skipped };
}
