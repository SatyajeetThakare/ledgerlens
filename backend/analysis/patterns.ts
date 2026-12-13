import type { Bucket, Cadence, Finding, Insights, Recurring, Txn, UpcomingMonth } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import { addDays, addMonths, cv, daysBetween, mean, median, monthEnd, monthLabel, monthOf, monthsBetween, monthStart } from "./dates";
import { isSpend } from "./ledger";
import { fullMonths, uncoveredMonths } from "./spending";

const CADENCES: [Cadence, number, number, number][] = [
  // name, min gap, max gap, months per step (0 = weekly)
  ["weekly", 6, 8, 0],
  ["monthly", 26, 34, 1],
  ["quarterly", 84, 98, 3],
  ["half-yearly", 172, 192, 6],
  ["yearly", 345, 385, 12],
];
/** Paid about once a year even when seen only once: policies, taxes, school fees, annual memberships. */
const YEARLY_CATEGORIES = new Set(["Insurance", "Taxes", "Education"]);
const YEARLY_WORDS = /\b(annual|yearly|renewal|membership|premium|policy)\b/i;
const DISCRETIONARY = new Set(["Food Delivery", "Dining Out", "Shopping", "Entertainment & Subscriptions", "Personal Care", "Travel"]);
const MIN_EXCESS = 200_000; // ₹2,000: smaller differences are noise, not news
const rupees = (p: number) => formatRupees(p);

const step = (date: string, c: Cadence, gap: number) => {
  const months = CADENCES.find((x) => x[0] === c)![3];
  return months ? addMonths(date, months) : addDays(date, Math.round(gap));
};

/** Repeating payments: 3+ with steady gaps, plus yearly-type payments seen once or twice a year apart. */
export function findRecurring(txns: Txn[]): Recurring[] {
  const accountEnd = new Map<number, string>();
  for (const t of txns) if ((accountEnd.get(t.accountId) ?? "") < t.date) accountEnd.set(t.accountId, t.date);
  const groups = new Map<string, Txn[]>();
  for (const t of txns) {
    if (t.amount >= 0 || t.excluded || t.kind === "transfer") continue;
    const k = `${t.accountId}|${t.merchant}`;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const out: Recurring[] = [];
  for (const list of groups.values()) {
    // A bill that varies (electricity, phone) but arrives on a steady weekly or monthly rhythm is one series.
    // Otherwise several products from one merchant (two policies, two plans) are split by amount, within ±15%.
    const byDate = [...list].sort((a, b) => a.date.localeCompare(b.date));
    const allGaps = byDate.slice(1).map((p, i) => daysBetween(byDate[i].date, p.date));
    const rhythm = CADENCES.find(([, lo, hi]) => median(allGaps) >= lo && median(allGaps) <= hi)?.[0];
    const oneSeries = byDate.length >= 3 && (rhythm === "weekly" || rhythm === "monthly") && cv(allGaps) < 0.25 && cv(byDate.map((t) => t.amount)) < 0.35;
    const bands: Txn[][] = oneSeries ? [byDate] : [];
    for (const t of oneSeries ? [] : [...list].sort((a, b) => a.amount - b.amount)) {
      const band = bands.find((b) => Math.abs(b[0].amount - t.amount) <= Math.abs(b[0].amount) * 0.15);
      if (band) band.push(t);
      else bands.push([t]);
    }
    for (const band of bands) {
      const pays = band.sort((a, b) => a.date.localeCompare(b.date));
      const end = accountEnd.get(pays[0].accountId)!;
      const latest = pays[pays.length - 1];
      const amounts = pays.map((p) => -p.amount);
      const base = { merchant: latest.merchant, category: latest.category, typical: median(amounts), latest: -latest.amount, lastDate: latest.date, payments: pays.length, accountId: latest.accountId };
      const gaps = pays.slice(1).map((p, i) => daysBetween(pays[i].date, p.date));
      const g = median(gaps);
      const cadence = CADENCES.find(([, lo, hi]) => g >= lo && g <= hi);
      const steady = pays.length >= 3 && cv(gaps) < 0.25 && (cv(amounts) < 0.15 || oneSeries);
      if (cadence && (steady || (cadence[0] === "yearly" && pays.length >= 2))) {
        const next = step(latest.date, cadence[0], g);
        const late = daysBetween(next, end);
        const status = late > g * 0.5 ? "stopped" : late > Math.max(7, g * 0.15) ? "late" : "active";
        out.push({ ...base, cadence: cadence[0], basis: "pattern", nextDate: next, status, varies: oneSeries && cv(amounts) >= 0.05 });
        continue;
      }
      const yearlyType = YEARLY_CATEGORIES.has(latest.category) || YEARLY_WORDS.test(latest.description);
      if (yearlyType && -latest.amount >= 100_000 && (pays.length === 1 || gaps.every((x) => x > 300))) {
        const next = addMonths(latest.date, 12);
        out.push({ ...base, cadence: "yearly", basis: "likely-yearly", nextDate: next, status: daysBetween(next, end) > 20 ? "late" : "active" });
      }
    }
  }
  return out.sort((a, b) => b.typical - a.typical);
}

/** The next 12 months from `asOf`: regular bills every month plus specific bigger payments in the month they fall. */
export function lookAhead(recurring: Recurring[], asOf: string) {
  // One extra month so a yearly payment made early this month a year ago (due again a year on) is not missed.
  const months = monthsBetween(asOf, addMonths(asOf, 12)).slice(0, 13);
  const upcoming: UpcomingMonth[] = months.map((m) => ({ month: m, label: monthLabel(m), regular: 0, special: [], total: 0 }));
  const prepare: Insights["prepare"] = [];
  for (const r of recurring.filter((x) => x.status !== "stopped")) {
    let next = r.nextDate;
    const gap = 7; // only used for weekly; other cadences step by calendar months
    while (next < asOf) next = step(next, r.cadence, gap);
    for (; next <= monthEnd(months[months.length - 1]); next = step(next, r.cadence, gap)) {
      const slot = upcoming.find((u) => u.month === monthOf(next));
      if (!slot) continue;
      if (r.cadence === "weekly" || r.cadence === "monthly") slot.regular += r.typical;
      else {
        slot.special.push({ merchant: r.merchant, category: r.category, amount: r.latest, date: next, basis: r.basis });
        if (!prepare.some((p) => p.merchant === r.merchant && p.amount === r.latest)) {
          const monthsAway = Math.max(0, monthsBetween(asOf, next).length - 1);
          prepare.push({
            merchant: r.merchant,
            category: r.category,
            amount: r.latest,
            date: next,
            monthsAway,
            setAsidePerMonth: Math.round(r.latest / Math.max(1, monthsAway)),
            basis: r.basis,
            note: `You paid ${r.merchant} ${rupees(r.latest)} on ${r.lastDate}${r.basis === "likely-yearly" ? " (a yearly-type payment)" : ` (${r.cadence})`}. Keep ${rupees(r.latest)} ready by ${next}.`,
          });
        }
      }
    }
  }
  for (const u of upcoming) u.total = u.regular + u.special.reduce((s, x) => s + x.amount, 0);
  return { upcoming: upcoming.slice(0, 12), prepare: prepare.sort((a, b) => a.date.localeCompare(b.date)) };
}

function monthTotals(txns: Txn[], months: string[], full: string[]): Bucket[] {
  return months.map((m) => ({
    key: m, label: monthLabel(m), from: monthStart(m), to: monthEnd(m), partial: !full.includes(m),
    spend: txns.filter((t) => isSpend(t) && monthOf(t.date) === m).reduce((s, t) => s - t.amount, 0),
  }));
}

/** Everything on the Insights page. Pure arithmetic over the ledger; `asOf` is today. */
export function buildInsights(txns: Txn[], asOf: string): Insights {
  const dataFrom = txns[0]?.date ?? null;
  const dataTo = txns[txns.length - 1]?.date ?? null;
  const full = fullMonths(txns);
  const months = dataFrom && dataTo ? monthTotals(txns, monthsBetween(dataFrom, dataTo), full) : [];
  const fullBuckets = months.filter((b) => !b.partial);
  const monthlyAverage = fullBuckets.length >= 2 ? Math.round(mean(fullBuckets.map((b) => b.spend))) : null;
  const spend = txns.filter(isSpend);

  // Per category per full month.
  const cats = new Map<string, { id: number | null; months: Map<string, number> }>();
  for (const t of spend) {
    if (!full.includes(monthOf(t.date))) continue;
    const c = cats.get(t.category) ?? { id: t.categoryId, months: new Map() };
    c.months.set(monthOf(t.date), (c.months.get(monthOf(t.date)) ?? 0) - t.amount);
    cats.set(t.category, c);
  }

  // Peak month and what drove it.
  let peak: Insights["peak"] = null;
  if (fullBuckets.length >= 2) {
    const top = [...fullBuckets].sort((a, b) => b.spend - a.spend)[0];
    let driver: string | null = null;
    let driverExcess = 0;
    for (const [name, c] of cats) {
      const others = full.filter((m) => m !== top.key).map((m) => c.months.get(m) ?? 0);
      const excess = (c.months.get(top.key) ?? 0) - median(others);
      if (excess > driverExcess) [driver, driverExcess] = [name, excess];
    }
    peak = { ...top, driver, driverExcess };
  }

  // Months where a category ran well above its own usual (robust z-score on the other full months).
  const aboveUsual: Finding[] = [];
  if (full.length >= 3) {
    for (const [name, c] of cats) {
      const present = full.filter((m) => c.months.has(m)).length;
      if (present < Math.ceil(full.length / 2)) continue; // occasional categories are one-offs, handled elsewhere
      for (const m of full) {
        const v = c.months.get(m) ?? 0;
        const others = full.filter((x) => x !== m).map((x) => c.months.get(x) ?? 0);
        const med = median(others);
        const mad = median(others.map((x) => Math.abs(x - med)));
        const sigma = Math.max(1.4826 * mad, med * 0.1, 1);
        const avg = Math.round(mean(others));
        if ((v - med) / sigma > 2.5 && v - med > MIN_EXCESS) {
          const top = spend.filter((t) => t.category === name && monthOf(t.date) === m).sort((a, b) => a.amount - b.amount).slice(0, 3);
          aboveUsual.push({
            id: `above-${name}-${m}`, kind: "above-usual", severity: "watch", categoryId: c.id, amount: v - med,
            title: `${name} in ${monthLabel(m, true)}: ${rupees(v)}, usually ${rupees(med)}`,
            detail: `${rupees(v - med)} more than a typical month (average ${rupees(avg)}). Biggest: ${top.map((t) => `${t.merchant} ${rupees(-t.amount)} on ${t.date}`).join("; ")}.`,
            txnIds: top.map((t) => t.id),
          });
        }
      }
    }
  }

  // Large one-off payments: far above what that category usually costs per payment.
  const checks: Finding[] = [];
  const byCategory = new Map<string, Txn[]>();
  for (const t of spend) byCategory.set(t.category, [...(byCategory.get(t.category) ?? []), t]);
  const monthSpend = new Map<string, number>();
  for (const t of spend) monthSpend.set(monthOf(t.date), (monthSpend.get(monthOf(t.date)) ?? 0) - t.amount);
  const typicalMonth = median([...monthSpend.values()]);
  for (const [name, list] of byCategory) {
    if (list.length < 5) {
      // A category you rarely pay into: flag single payments that are a big share of a usual month.
      if (YEARLY_CATEGORIES.has(name)) continue; // policies, taxes, fees: covered by "money to prepare"
      for (const t of list) {
        if (-t.amount >= 1_000_000 && -t.amount > typicalMonth * 0.2) {
          checks.push({ id: `large-${t.id}`, kind: "large-one-off", severity: "info", categoryId: t.categoryId, txnIds: [t.id], amount: -t.amount,
            title: `${t.merchant}: ${rupees(-t.amount)} on ${t.date}`,
            detail: `A one-off ${name} payment, ${Math.round((-t.amount / typicalMonth) * 100)}% of a usual month's spending (${rupees(typicalMonth)}). Exclude it if it should not shape your averages.` });
        }
      }
      continue;
    }
    const typical = median(list.map((t) => -t.amount));
    for (const t of list) {
      if (-t.amount > typical * 4 && -t.amount - typical > 500_000) {
        checks.push({ id: `large-${t.id}`, kind: "large-one-off", severity: "info", categoryId: t.categoryId, txnIds: [t.id], amount: -t.amount,
          title: `${t.merchant}: ${rupees(-t.amount)} on ${t.date}`,
          detail: `About ${Math.round(-t.amount / typical)}× a usual ${name} payment (${rupees(typical)}). Exclude it if it should not shape your averages.` });
      }
    }
  }

  // Same merchant, same amount, same day: possibly charged twice.
  const seen = new Map<string, Txn[]>();
  for (const t of spend) seen.set(`${t.date}|${t.merchant}|${t.amount}|${t.accountId}`, [...(seen.get(`${t.date}|${t.merchant}|${t.amount}|${t.accountId}`) ?? []), t]);
  for (const list of seen.values()) {
    if (list.length < 2 || -list[0].amount < 20_000) continue;
    checks.push({ id: `dup-${list[0].id}`, kind: "duplicate", severity: "watch", txnIds: list.map((t) => t.id), categoryId: list[0].categoryId, amount: -list[0].amount * (list.length - 1),
      title: `${list[0].merchant} charged ${list.length}× ${rupees(-list[0].amount)} on ${list[0].date}`,
      detail: "Same amount, same day, same account. Fine if you bought twice; otherwise ask for a refund." });
  }

  const recurring = findRecurring(txns);

  // Could cut: fees, overlapping subscriptions, very frequent discretionary spending.
  const couldCut: Finding[] = [];
  const fees = spend.filter((t) => t.category === "Bank Charges & Fees");
  if (fees.length) {
    const total = fees.reduce((s, t) => s - t.amount, 0);
    couldCut.push({ id: "fees", kind: "fees", severity: "act", categoryId: fees[0].categoryId, txnIds: fees.map((t) => t.id), amount: total,
      title: `${rupees(total)} in bank charges and fees`,
      detail: `${fees.length} charge${fees.length === 1 ? "" : "s"}: ${[...new Set(fees.map((t) => t.merchant))].slice(0, 4).join(", ")}. Annual card fees, late fees and minimum-balance charges can often be waived or avoided.` });
  }
  const subs = recurring.filter((r) => r.category === "Entertainment & Subscriptions" && r.status === "active");
  if (subs.length >= 2) {
    const yearly = subs.reduce((s, r) => s + r.typical * ({ weekly: 52, monthly: 12, quarterly: 4, "half-yearly": 2, yearly: 1 })[r.cadence], 0);
    couldCut.push({ id: "subs", kind: "subscriptions", severity: "watch", amount: yearly,
      title: `${subs.length} subscriptions cost ${rupees(yearly)} a year`,
      detail: subs.map((r) => `${r.merchant} ${rupees(r.typical)} ${r.cadence}`).join(" · ") + ". Check which you still use." });
  }
  const span = dataFrom && dataTo ? Math.max(1, daysBetween(dataFrom, dataTo) + 1) : 1;
  const perMerchant = new Map<string, Txn[]>();
  for (const t of spend) if (DISCRETIONARY.has(t.category)) perMerchant.set(t.merchant, [...(perMerchant.get(t.merchant) ?? []), t]);
  for (const [merchant, list] of perMerchant) {
    const perMonth = (list.length / span) * 30.44;
    const total = list.reduce((s, t) => s - t.amount, 0);
    if (perMonth >= 6 && list.length >= 6 && total > MIN_EXCESS) {
      couldCut.push({ id: `freq-${merchant}`, kind: "frequent", severity: "watch", categoryId: list[0].categoryId, txnIds: list.map((t) => t.id), amount: total,
        title: `${merchant}: ${list.length} payments, ${rupees(total)}`,
        detail: `About ${Math.round(perMonth)} a month, ${rupees(Math.round(total / list.length))} each. Halving it would save about ${rupees(Math.round((total / span) * 365 / 2))} a year.` });
    }
  }
  for (const r of recurring) {
    if (r.payments >= 3 && r.basis === "pattern" && !r.varies && r.latest > r.typical * 1.1 && r.latest - r.typical >= 5_000) {
      checks.push({ id: `price-${r.merchant}`, kind: "price-change", severity: "info", amount: r.latest - r.typical,
        title: `${r.merchant} went up to ${rupees(r.latest)}`, detail: `It was usually ${rupees(r.typical)} (${r.cadence}).` });
    }
  }

  // Missing: regular payments that did not arrive, and gaps in the statements you uploaded.
  const missing: Finding[] = [];
  for (const r of recurring.filter((x) => x.status !== "active")) {
    missing.push({ id: `missing-${r.merchant}-${r.lastDate}`, kind: "missing-payment", severity: r.basis === "likely-yearly" || r.category === "Insurance" ? "act" : "watch", amount: r.typical,
      title: r.status === "late" ? `${r.merchant} not seen since ${r.lastDate}` : `${r.merchant} seems to have stopped`,
      detail: `Paid ${r.cadence} (${rupees(r.typical)}); the next was due about ${r.nextDate}. ${r.category === "Insurance" ? "A missed premium can lapse a policy: check it." : "Cancelled, moved to another account, or not in the statements yet?"}` });
  }
  const none = uncoveredMonths(txns);
  if (none.length) {
    missing.push({ id: "gap-all", kind: "coverage-gap", severity: "watch", amount: null,
      title: `No statement covers ${none.map((m) => monthLabel(m)).join(", ")}`,
      detail: "Import the statements for these months. Until then they are left out of averages and “usual”, and their totals show as zero." });
  }
  const byAccount = new Map<number, Txn[]>();
  for (const t of txns) byAccount.set(t.accountId, [...(byAccount.get(t.accountId) ?? []), t]);
  for (const list of byAccount.values()) {
    const have = new Set(list.map((t) => monthOf(t.date)));
    const gaps = monthsBetween(list[0].date, list[list.length - 1].date).filter((m) => !have.has(m) && !none.includes(m));
    if (gaps.length) {
      missing.push({ id: `gap-${list[0].accountId}`, kind: "coverage-gap", severity: "info", amount: null,
        title: `${list[0].account}: no transactions in ${gaps.map((m) => monthLabel(m)).join(", ")}`,
        detail: "A statement for that period may be missing, so totals and averages there are low." });
    }
  }

  const { upcoming, prepare } = lookAhead(recurring, asOf);
  return { asOf, dataFrom, dataTo, fullMonths: full, months, monthlyAverage, peak, aboveUsual: aboveUsual.sort((a, b) => (b.amount ?? 0) - (a.amount ?? 0)), couldCut, missing, checks, recurring, upcoming, prepare };
}
