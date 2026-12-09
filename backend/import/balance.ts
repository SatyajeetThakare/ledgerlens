import type { ParsedRow } from "../parsers/csv";

export interface BalanceCheck {
  status: "ok" | "mismatch" | "unavailable";
  note: string | null;
  /** Rows in chronological order (statements are sometimes newest first). */
  ordered: ParsedRow[];
}

function mismatches(rows: ParsedRow[]): number[] {
  const bad: number[] = [];
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1].balanceAfter;
    const cur = rows[i].balanceAfter;
    if (prev === null || cur === null) continue;
    if (prev + rows[i].amount !== cur) bad.push(rows[i].line);
  }
  return bad;
}

/**
 * Checks that each running balance equals the previous balance plus the row amount,
 * trying both file orders, and returns the rows oldest first.
 */
export function checkBalances(rows: ParsedRow[]): BalanceCheck {
  const withBalance = rows.filter((r) => r.balanceAfter !== null).length;
  const asIs = [...rows];
  const reversed = [...rows].reverse();
  if (withBalance < 2) {
    const ordered = asIs.length > 1 && asIs[0].txnDate > asIs[asIs.length - 1].txnDate ? reversed : asIs;
    return { status: "unavailable", note: "The file has no running balance column.", ordered };
  }
  const a = mismatches(asIs);
  const b = mismatches(reversed);
  const [ordered, bad] = b.length < a.length ? [reversed, b] : [asIs, a];
  if (bad.length === 0) return { status: "ok", note: null, ordered };
  return {
    status: "mismatch",
    note: `${bad.length} row(s) do not reconcile with the running balance, first at line ${bad[0] + 1}.`,
    ordered,
  };
}
