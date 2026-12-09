export type ColumnRole =
  | "date" | "valueDate" | "description" | "ref" | "debit" | "credit" | "amount" | "drcr" | "balance";

export type ColumnMap = Partial<Record<ColumnRole, number>>;

/** Header aliases seen in Indian and international bank/card CSV exports. Order matters: first match wins. */
const ALIASES: [ColumnRole, RegExp][] = [
  ["valueDate", /^value\s*(dt|date)\.?$/],
  ["date", /^(txn|tran|transaction|posting|post|book(ing)?)?\s*(dt|date)\.?$|^date$/],
  ["description", /narration|description|particulars|remarks|details|transaction\s*remarks|merchant/],
  ["ref", /chq|cheque|ref(erence)?\.?\s*(no|number)?|utr/],
  ["debit", /withdrawal|debit|^dr\.?$|paid\s*out|money\s*out/],
  ["credit", /deposit|credit|^cr\.?$|paid\s*in|money\s*in/],
  ["drcr", /^(dr\s*\/\s*cr|cr\s*\/\s*dr|type|debit\s*\/\s*credit|txn\s*type)$/],
  ["balance", /balance|^bal\.?$/],
  ["amount", /amount|amt/],
];

function norm(h: string): string {
  return h.toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9\/. ]/g, " ").replace(/\s+/g, " ").trim();
}

export function mapColumns(header: string[]): ColumnMap {
  const map: ColumnMap = {};
  header.forEach((raw, i) => {
    const h = norm(raw);
    if (!h) return;
    for (const [role, re] of ALIASES) {
      if (re.test(h)) {
        // "Withdrawal Amt." should be debit, not amount; first matching role wins and is kept once.
        if (map[role] === undefined) map[role] = i;
        break;
      }
    }
  });
  return map;
}

export function isUsable(map: ColumnMap): boolean {
  const hasMoney = (map.debit !== undefined && map.credit !== undefined) || map.amount !== undefined;
  return map.date !== undefined && map.description !== undefined && hasMoney;
}

/** Finds the header row within the first 40 rows (banks put account details above it). */
export function findHeaderRow(rows: string[][]): { index: number; map: ColumnMap } | null {
  for (let i = 0; i < Math.min(rows.length, 40); i++) {
    const map = mapColumns(rows[i]);
    if (isUsable(map)) return { index: i, map };
  }
  return null;
}

const BANK_PATTERNS: [string, RegExp][] = [
  ["HDFC", /hdfc/i],
  ["ICICI", /icici/i],
  ["SBI", /state bank|\bsbi\b/i],
  ["Axis", /axis/i],
  ["Kotak", /kotak/i],
  ["Yes Bank", /yes bank/i],
  ["IDFC First", /idfc/i],
];

/** Guesses the bank from the text above the header, falling back to "generic". */
export function detectBank(preamble: string): string {
  for (const [name, re] of BANK_PATTERNS) if (re.test(preamble)) return name;
  return "generic";
}
