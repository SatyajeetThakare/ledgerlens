export type DateOrder = "DMY" | "MDY" | "YMD";

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function parts(input: string): { a: string; b: string; c: string } | null {
  const s = input.trim().split(/[ T]\d{1,2}:\d{2}/)[0].trim(); // drop a trailing time
  const m = s.match(/^(\d{1,4}|[a-z]{3,4})[\/\-. ]+(\d{1,2}|[a-z]{3,9})[\/\-. ,]+(\d{2,4})$/i);
  if (!m) return null;
  return { a: m[1], b: m[2], c: m[3] };
}

function monthOf(token: string): number | null {
  if (/^\d+$/.test(token)) return Number(token);
  return MONTHS[token.slice(0, 4).toLowerCase()] ?? MONTHS[token.slice(0, 3).toLowerCase()] ?? null;
}

function fullYear(y: string): number {
  const n = Number(y);
  return y.length === 2 ? 2000 + n : n;
}

function iso(y: number, m: number, d: number): string | null {
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null; // e.g. 31 Feb
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Parses a statement date into YYYY-MM-DD. Month names are recognised regardless of order. */
export function parseDate(input: string, order: DateOrder = "DMY"): string | null {
  if (!input) return null;
  const p = parts(input);
  if (!p) return null;
  if (p.a.length === 4) return iso(Number(p.a), monthOf(p.b) ?? 0, Number(p.c)); // YYYY-MM-DD
  if (!/^\d+$/.test(p.a)) return iso(fullYear(p.c), monthOf(p.a) ?? 0, Number(p.b)); // Apr 01 2025
  if (!/^\d+$/.test(p.b)) return iso(fullYear(p.c), monthOf(p.b) ?? 0, Number(p.a)); // 01-Apr-25
  const [d, m] = order === "MDY" ? [Number(p.b), Number(p.a)] : [Number(p.a), Number(p.b)];
  return iso(fullYear(p.c), m, d);
}

/** Guesses day/month order from sample values. Defaults to DMY (Indian banks). */
export function detectDateOrder(samples: string[]): DateOrder {
  let dmy = 0;
  let mdy = 0;
  for (const s of samples) {
    const p = parts(s);
    if (!p || !/^\d+$/.test(p.a) || !/^\d+$/.test(p.b)) continue;
    if (p.a.length === 4) return "YMD";
    if (Number(p.a) > 12) dmy++;
    if (Number(p.b) > 12) mdy++;
  }
  return mdy > dmy ? "MDY" : "DMY";
}
