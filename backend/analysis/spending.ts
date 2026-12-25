import type { Bucket, CategoryDetail, CategoryTotal, Range, Summary, Txn, Payment } from "@/shared/analysis";
import { addDays, addMonths, dayLabel, daysBetween, median, monthEnd, monthLabel, monthOf, monthsBetween, monthStart } from "./dates";
import { isSpend } from "./ledger";

const AVG_MONTH = 30.44;

/** Months the data covers end to end (a statement starting on the 3rd still counts). Averages use only these. */
/** Per account: its first and last date, and the months it has any transaction in. */
function coverage(txns: Txn[]) {
  const m = new Map<number, { from: string; to: string; months: Set<string> }>();
  for (const t of txns) {
    const c = m.get(t.accountId) ?? { from: t.date, to: t.date, months: new Set<string>() };
    if (t.date < c.from) c.from = t.date;
    if (t.date > c.to) c.to = t.date;
    c.months.add(monthOf(t.date));
    m.set(t.accountId, c);
  }
  return [...m.values()];
}

/**
 * Months some statement covers end to end (within 3 days at either edge) and that has transactions in it. A month
 * with nothing in it is missing data, not a month without spending, so it never counts toward averages or "usual".
 */
export function fullMonths(txns: Txn[]): string[] {
  if (txns.length === 0) return [];
  const accounts = coverage(txns);
  return monthsBetween(txns[0].date, txns[txns.length - 1].date).filter((m) =>
    accounts.some((a) => a.months.has(m) && daysBetween(a.from, monthStart(m)) >= -3 && daysBetween(monthEnd(m), a.to) >= -3));
}

/** Months between the first and last transaction with no transaction in any account: a statement is missing. */
export function uncoveredMonths(txns: Txn[]): string[] {
  if (txns.length === 0) return [];
  const accounts = coverage(txns);
  return monthsBetween(txns[0].date, txns[txns.length - 1].date).filter((m) => !accounts.some((a) => a.months.has(m)));
}

/** Period choices that make sense for the data: a 2-day statement gets only "All", a year gets more. */
export function presets(dataFrom: string | null, dataTo: string | null): Range[] {
  if (!dataFrom || !dataTo) return [];
  const span = daysBetween(dataFrom, dataTo) + 1;
  const all: Range = { preset: "all", label: span <= 1 ? "All" : `All (${spanLabel(span)})`, from: dataFrom, to: dataTo };
  const out: Range[] = [];
  const add = (preset: string, label: string, from: string) => {
    if (from > dataFrom) out.push({ preset, label, from, to: dataTo });
  };
  add("month", monthLabel(monthOf(dataTo)), monthStart(monthOf(dataTo)));
  if (span > 45) add("30d", "Last 30 days", addDays(dataTo, -29));
  if (span > 120) add("90d", "Last 3 months", addDays(dataTo, -89));
  if (span > 400) add("1y", "Last 12 months", addDays(addMonths(dataTo, -12), 1));
  out.push(all);
  return out;
}

const spanLabel = (days: number) =>
  days < 14 ? `${days} days` : days < 60 ? `${Math.round(days / 7)} weeks` : days < 365 ? `${Math.round(days / AVG_MONTH)} months` : `${(days / 365).toFixed(1).replace(/\.0$/, "")} years`;

/** The chosen period: a preset id, or custom from/to, clamped to the data. Defaults to the last year (or all). */
export function resolveRange(all: Range[], q: { range?: string; from?: string; to?: string }): Range {
  if (q.from && q.to && q.from <= q.to) return { preset: "custom", label: `${q.from} to ${q.to}`, from: q.from, to: q.to };
  return all.find((r) => r.preset === q.range) ?? all.find((r) => r.preset === "1y") ?? all[all.length - 1];
}

export function bucketUnit(range: Range): Summary["bucketUnit"] {
  const days = daysBetween(range.from, range.to) + 1;
  return days <= 31 ? "day" : days <= 120 ? "week" : "month";
}

/** Spending per day, week or month across the period. Buckets the data only partly covers are marked. */
/** `gaps`: months no statement covers; their buckets are marked partial. */
export function buckets(txns: Txn[], range: Range, dataFrom: string, dataTo: string, gaps: string[] = []): Bucket[] {
  const unit = bucketUnit(range);
  const out: Bucket[] = [];
  let start = range.from;
  if (unit === "week") start = addDays(start, -((new Date(`${start}T00:00:00Z`).getUTCDay() + 6) % 7));
  if (unit === "month") start = monthStart(monthOf(start));
  while (start <= range.to) {
    const end = unit === "day" ? start : unit === "week" ? addDays(start, 6) : monthEnd(monthOf(start));
    const label = unit === "month" ? monthLabel(monthOf(start)).replace(" 20", " '") : unit === "week" ? `Week of ${dayLabel(start)}` : dayLabel(start);
    out.push({ key: start, label, from: start, to: end, spend: 0, partial: start < dataFrom || end > dataTo || start < range.from || end > range.to || gaps.includes(monthOf(start)) || gaps.includes(monthOf(end)) });
    start = addDays(end, 1);
  }
  for (const t of txns) {
    if (!isSpend(t) || t.date < range.from || t.date > range.to) continue;
    const b = out.find((x) => t.date >= x.from && t.date <= x.to);
    if (b) b.spend += -t.amount;
  }
  return out;
}

/** Usual spend per category for a period of `days`, from the median of full months. Null with under 2 full months. */
export function usualByCategory(txns: Txn[], days: number): Map<number | null, number> | null {
  const full = fullMonths(txns);
  if (full.length < 2) return null;
  const per = new Map<number | null, Map<string, number>>();
  for (const t of txns) {
    if (!isSpend(t) || !full.includes(monthOf(t.date))) continue;
    const m = per.get(t.categoryId) ?? new Map<string, number>();
    m.set(monthOf(t.date), (m.get(monthOf(t.date)) ?? 0) + -t.amount);
    per.set(t.categoryId, m);
  }
  const scale = Math.min(days, 366) / AVG_MONTH;
  return new Map([...per].map(([id, months]) => [id, Math.round(median(full.map((m) => months.get(m) ?? 0)) * scale)]));
}

/** The name to show: the exact payee when the narration has one, else the merchant. */
export const shownName = (t: Txn) => t.payee?.name ?? t.merchant;

const toPayment = (t: Txn): Payment => ({ id: t.id, date: t.date, merchant: shownName(t), category: t.category, categoryId: t.categoryId, amount: -t.amount });

/** Usual total spending for a period this many days long: the median full month, scaled. Null under 2 full months. */
export function usualTotal(txns: Txn[], days: number): number | null {
  const full = fullMonths(txns);
  if (full.length < 2) return null;
  const totals = new Map<string, number>();
  for (const t of txns) if (isSpend(t) && full.includes(monthOf(t.date))) totals.set(monthOf(t.date), (totals.get(monthOf(t.date)) ?? 0) - t.amount);
  return Math.round(median(full.map((m) => totals.get(m) ?? 0)) * (Math.min(days, 366) / AVG_MONTH));
}

export function summarize(txns: Txn[], q: { range?: string; from?: string; to?: string }): Summary | null {
  if (txns.length === 0) return null;
  const dataFrom = txns[0].date;
  const dataTo = txns[txns.length - 1].date;
  const all = presets(dataFrom, dataTo);
  const range = resolveRange(all, q);
  const inRange = txns.filter((t) => t.date >= range.from && t.date <= range.to);
  const spendRows = inRange.filter(isSpend);
  const spend = spendRows.reduce((s, t) => s - t.amount, 0);
  const days = daysBetween(range.from, range.to) + 1;
  const usual = usualByCategory(txns, days);
  const uncovered = uncoveredMonths(txns);
  const trend = buckets(txns, range, dataFrom, dataTo, uncovered);
  // Months with no statement: say so, and compare only the covered days with your usual.
  const gaps = uncovered.filter((m) => monthEnd(m) >= range.from && monthStart(m) <= range.to);
  const gapDays = gaps.reduce((n, m) => n + daysBetween(range.from > monthStart(m) ? range.from : monthStart(m), range.to < monthEnd(m) ? range.to : monthEnd(m)) + 1, 0);

  const byCat = new Map<number | null, CategoryTotal>();
  for (const t of spendRows) {
    const c = byCat.get(t.categoryId) ?? { categoryId: t.categoryId, name: t.category, essential: t.essential, spend: 0, share: 0, count: 0, usual: usual?.get(t.categoryId) ?? null, series: trend.map(() => 0) };
    c.spend += -t.amount;
    c.count++;
    const i = trend.findIndex((b) => t.date >= b.from && t.date <= b.to);
    if (i >= 0) c.series[i] += -t.amount;
    byCat.set(t.categoryId, c);
  }
  const categories = [...byCat.values()].map((c) => ({ ...c, share: spend ? c.spend / spend : 0 })).sort((a, b) => b.spend - a.spend);
  const sum = (f: (t: Txn) => boolean) => inRange.filter(f).reduce((s, t) => s + Math.abs(t.amount), 0);

  return {
    range,
    presets: all,
    dataFrom,
    dataTo,
    spend,
    income: sum((t) => t.amount > 0 && !t.excluded && (t.kind === "income" || t.kind === null)),
    invested: sum((t) => t.amount < 0 && t.kind === "investment" && !t.excluded),
    movedBetweenAccounts: sum((t) => t.amount < 0 && t.kind === "transfer" && !t.excluded),
    excluded: sum((t) => t.amount < 0 && t.excluded),
    count: spendRows.length,
    days,
    perDay: Math.round(spend / days),
    usual: usualTotal(txns, days - gapDays),
    gaps,
    buckets: trend,
    bucketUnit: bucketUnit(range),
    categories,
    recent: [...spendRows].reverse().slice(0, 5).map(toPayment),
    biggest: [...spendRows].sort((a, b) => a.amount - b.amount).slice(0, 4).map(toPayment),
    needsReview: txns.filter((t) => t.categoryId === null || (t.by === "llm" && (t.confidence ?? 0) < 0.7)).length,
  };
}

/** One category in the period: totals, trend, top merchants and every payment. `categoryId` null = uncategorized. */
export function categoryDetail(txns: Txn[], categoryId: number | null, q: { range?: string; from?: string; to?: string }): CategoryDetail | null {
  const s = summarize(txns, q);
  if (!s) return null;
  const mine = txns.filter((t) => t.categoryId === categoryId && t.amount < 0);
  const inRange = mine.filter((t) => t.date >= s.range.from && t.date <= s.range.to);
  const counted = inRange.filter((t) => !t.excluded);
  const spend = counted.reduce((sum, t) => sum - t.amount, 0);
  const merchants = new Map<string, { merchant: string; spend: number; count: number }>();
  for (const t of counted) {
    const m = merchants.get(shownName(t)) ?? { merchant: shownName(t), spend: 0, count: 0 };
    m.spend += -t.amount;
    m.count++;
    merchants.set(shownName(t), m);
  }
  const sample = mine[0] ?? txns.find((t) => t.categoryId === categoryId);
  return {
    summary: { range: s.range, presets: s.presets, bucketUnit: s.bucketUnit },
    categoryId,
    name: sample?.category ?? "Category",
    kind: sample?.kind ?? null,
    spend,
    count: counted.length,
    average: counted.length ? Math.round(spend / counted.length) : 0,
    share: s.spend ? spend / s.spend : 0,
    usual: s.categories.find((c) => c.categoryId === categoryId)?.usual ?? usualByCategory(txns, s.days)?.get(categoryId) ?? null,
    buckets: buckets(mine.map((t) => ({ ...t, kind: t.kind === "expense" || t.kind === null ? t.kind : "expense" })), s.range, s.dataFrom!, s.dataTo!, uncoveredMonths(txns)),
    merchants: [...merchants.values()].sort((a, b) => b.spend - a.spend),
    transactions: counted.sort((a, b) => b.date.localeCompare(a.date) || a.amount - b.amount),
    excludedHere: inRange.filter((t) => t.excluded),
  };
}
