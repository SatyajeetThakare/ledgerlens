import { getDocumentProxy } from "unpdf";
import { findHeaderRow, isUsable, mapColumns, type ColumnMap, type ColumnRole } from "./columns";
import { ParseError } from "./csv";
import { parseDate } from "./dates";

/**
 * Text PDFs to the same table of cells a CSV gives. A PDF has no table, only words at positions, so words are
 * grouped into lines and each is placed under the column header it sits nearest to. The running balance later
 * confirms every direction (parseTable with trustBalance). Runs in this process; nothing is written or sent.
 */
export interface Cell { text: string; x0: number; x1: number }
export interface Line { y: number; height: number; page: number; cells: Cell[] }

/** Thrown when the file needs a password (or the one given is wrong). */
export class PdfPasswordError extends ParseError {}

const MONEY = /^(?:₹|rs\.?|inr)?\s*[-+(]?\s*\d[\d,]*\.\d{1,2}\)?\s*(?:cr|dr)?\.?$/i;
const DATE = String.raw`\d{1,2}[\/\-. ](?:\d{1,2}|[A-Za-z]{3,9})[\/\-. ,]+\d{2,4}|\d{4}-\d{2}-\d{2}|[A-Za-z]{3} \d{1,2},? \d{4}`;
const LEADING_DATE = new RegExp(`^(${DATE})(?:[ T,|]+\\d{1,2}:\\d{2}(?::\\d{2})?(?: ?[AP]M)?)?(?:\\s+(.+))?$`, "i");
const NOT_A_ROW = /\b(total|opening|closing|brought|carried|b\/f|c\/f|summary|page \d+)\b/i;

export async function readPdfLines(content: Uint8Array, password?: string): Promise<Line[]> {
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(content), { password: password || undefined });
  } catch (e) {
    if (e instanceof Error && e.name === "PasswordException") {
      throw new PdfPasswordError(password ? "That password did not open this PDF." : "This PDF is password protected. Enter its password and try again.");
    }
    throw new ParseError("This PDF could not be opened. It may be damaged.");
  }
  const lines: Line[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const { items } = await (await pdf.getPage(p)).getTextContent();
    const words = items.flatMap((it) => {
      if (!("str" in it) || !it.str.trim()) return [];
      const [, , , scale, x, y] = it.transform as number[];
      return [{ text: it.str.trim(), x0: x, x1: x + it.width, y, h: Math.abs(scale) || it.height || 8 }];
    });
    words.sort((a, b) => b.y - a.y || a.x0 - b.x0);
    const pageLines: { y: number; height: number; words: typeof words }[] = [];
    for (const w of words) {
      const last = pageLines[pageLines.length - 1];
      if (last && Math.abs(last.y - w.y) < w.h * 0.4) last.words.push(w);
      else pageLines.push({ y: w.y, height: w.h, words: [w] });
    }
    for (const l of pageLines) {
      const cells: Cell[] = [];
      for (const w of l.words.sort((a, b) => a.x0 - b.x0)) {
        const prev = cells[cells.length - 1];
        if (prev && w.x0 - prev.x1 < w.h * 0.5 && !MONEY.test(prev.text) && !MONEY.test(w.text)) {
          prev.text += (w.x0 - prev.x1 > w.h * 0.1 ? " " : "") + w.text;
          prev.x1 = Math.max(prev.x1, w.x1);
        } else cells.push({ text: w.text, x0: w.x0, x1: w.x1 });
      }
      lines.push({ y: l.y, height: l.height, page: p, cells });
    }
  }
  if (lines.length === 0) {
    throw new ParseError("This PDF is a scan (pictures of pages, no text), which cannot be read yet. Download the PDF or CSV from your bank's website instead.");
  }
  return lines;
}

type Columns = { map: ColumnMap; cells: Cell[] };

/** A header on one line, or wrapped over two ("Withdrawal" above "Amt."). */
function headerAt(lines: Line[], i: number): (Columns & { used: number }) | null {
  const one = lines[i].cells;
  const map = mapColumns(one.map((c) => c.text));
  if (isUsable(map)) return { map, cells: one, used: 1 };
  const next = lines[i + 1];
  if (!next || next.page !== lines[i].page || lines[i].y - next.y > lines[i].height * 2) return null;
  const merged = one.map((c) => ({ ...c }));
  for (const n of next.cells) {
    const over = merged.find((c) => n.x0 < c.x1 && n.x1 > c.x0);
    if (over) Object.assign(over, { text: `${over.text} ${n.text}`, x0: Math.min(over.x0, n.x0), x1: Math.max(over.x1, n.x1) });
    else merged.push({ ...n });
  }
  merged.sort((a, b) => a.x0 - b.x0);
  const both = mapColumns(merged.map((c) => c.text));
  return isUsable(both) ? { map: both, cells: merged, used: 2 } : null;
}

const distance = (a: Cell, b: Cell) =>
  Math.min(Math.abs(a.x1 - b.x1), Math.abs(a.x0 - b.x0), Math.abs((a.x0 + a.x1) / 2 - (b.x0 + b.x1) / 2));

function nearest(cell: Cell, cols: Columns, roles: ColumnRole[]): ColumnRole | null {
  let best: ColumnRole | null = null;
  for (const r of roles) {
    if (cols.map[r] === undefined) continue;
    if (best === null || distance(cell, cols.cells[cols.map[r]!]) < distance(cell, cols.cells[cols.map[best]!])) best = r;
  }
  return best;
}

const ROLES: [ColumnRole, string][] = [
  ["date", "Date"], ["valueDate", "Value Date"], ["description", "Description"], ["ref", "Ref No"],
  ["debit", "Debit"], ["credit", "Credit"], ["amount", "Amount"], ["drcr", "Dr/Cr"], ["balance", "Balance"],
];
type Row = Partial<Record<ColumnRole, string>>;

/** Lines to a table with a standard header. `preamble` is the text above it (bank, account number). */
export function linesToTable(lines: Line[]): { table: string[][]; preamble: string } {
  let cols: Columns | null = null;
  let current: Row | null = null;
  let last: Line | null = null;
  const rows: Row[] = [];
  const preamble: string[] = [];
  const present = new Set<ColumnRole>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const header = headerAt(lines, i);
    if (header) {
      cols = header;
      for (const [r] of ROLES) if (header.map[r] !== undefined) present.add(r);
      i += header.used - 1;
      last = null; // a description never continues across a repeated header
      continue;
    }
    if (!cols) {
      preamble.push(line.cells.map((c) => c.text).join(" "));
      continue;
    }

    const row: Row = {};
    const text: string[] = [];
    for (const cell of line.cells) {
      const dated = cell.text.match(LEADING_DATE);
      if (dated && parseDate(dated[1])) {
        const role = nearest(cell, cols, ["date", "valueDate"])!;
        const free = row[role] === undefined ? role : role === "date" && cols.map.valueDate !== undefined ? "valueDate" : null;
        if (free) row[free] = dated[1];
        if (dated[2]) text.push(dated[2]);
      } else if (MONEY.test(cell.text)) {
        const role = nearest(cell, cols, ["debit", "credit", "amount", "balance"])!;
        if (row[role] === undefined) row[role] = cell.text;
      } else if (/^(dr|cr)\.?$/i.test(cell.text)) {
        if (cols.map.drcr !== undefined) row.drcr = cell.text;
        else {
          const near = nearest(cell, cols, ["amount", "balance", "debit", "credit"]);
          if (near && row[near]) row[near] += ` ${cell.text}`;
        }
      } else {
        const closest = cols.cells.reduce((a, b) => (distance(cell, b) < distance(cell, a) ? b : a));
        const idx = cols.cells.indexOf(closest);
        if (idx === cols.map.ref && /\d{4,}/.test(cell.text) && !cell.text.includes(" ")) row.ref = cell.text;
        else if (/^\d{1,5}$/.test(cell.text) && idx !== cols.map.description) continue; // serial number, branch code
        else text.push(cell.text);
      }
    }

    const words = text.join(" ");
    const money = row.debit ?? row.credit ?? row.amount;
    if (row.date) {
      current = { ...row, description: words };
      rows.push(current);
      last = line;
    } else if (NOT_A_ROW.test(words)) {
      last = null;
    } else if (money && current) {
      if (!current.debit && !current.credit && !current.amount) Object.assign(current, row); // amounts printed a line lower
      else if (/[a-z]/i.test(words)) rows.push((current = { ...row, date: current.date, description: words })); // same date, printed once
      else current = null; // numbers with no date and no text: the statement's summary (opening balance, totals), not a payment
      last = line;
    } else if (words && current && last && last.page === line.page && last.y - line.y < line.height * 2.2) {
      current.description = `${current.description ?? ""} ${words}`.trim();
      last = line;
    }
  }
  if (!cols) {
    throw new ParseError("No transaction table was found in this PDF. It needs a date, a description and amount columns. Try the CSV from your bank instead.");
  }
  const used = ROLES.filter(([r]) => present.has(r));
  return { preamble: preamble.join("\n"), table: [used.map(([, name]) => name), ...rows.map((r) => used.map(([role]) => r[role] ?? ""))] };
}

/** Text above the table of a CSV, for account detection. */
export function csvPreamble(table: string[][]): string {
  const found = findHeaderRow(table);
  return table.slice(0, found?.index ?? 0).map((r) => r.join(" ")).join("\n");
}
