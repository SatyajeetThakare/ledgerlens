import type { CategoryDetail, Insights, Summary } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";

/**
 * Facts for the local AI to word. One labelled number per fact ("Average per payment: ₹433"), pre-formatted, so
 * the AI never does arithmetic and the checker in notes.ts can tell which words belong with which number.
 */
const r = formatRupees;
const pct = (x: number) => `${Math.round(x * 100)}%`;
/** "12 May 2027 (2027-05-12)": the readable form for the AI, the exact one for the checker. */
const when = (d: string) => `${new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })} (${d})`;

export function overviewFacts(s: Summary, ins: Insights): string[] {
  const f = [`Period: ${s.range.label} (${s.range.from} to ${s.range.to}).`, `Total spending in this period: ${r(s.spend)}.`, `Number of payments: ${s.count}.`];
  for (const c of s.categories.slice(0, 3)) {
    f.push(`${c.name} total: ${r(c.spend)}, a ${pct(c.share)} share of spending.`);
    if (c.usual !== null && c.usual > 0 && c.spend > c.usual * 1.25 && c.spend - c.usual > 200_000) f.push(`${c.name} usual total for a period this long: ${r(c.usual)}.`);
  }
  const next = ins.prepare[0];
  if (next) f.push(`Next big payment due: ${next.merchant} (${next.category}), ${r(next.amount)} due around ${when(next.date)}.`);
  if (ins.couldCut[0]) f.push(`Could cut: ${ins.couldCut[0].title}.`);
  return f;
}

export function categoryFacts(d: CategoryDetail): string[] {
  const f = [
    `Category: ${d.name}. Period: ${d.summary.range.label} (${d.summary.range.from} to ${d.summary.range.to}).`,
    `Total spent on ${d.name} in this period: ${r(d.spend)}.`,
    `Number of payments: ${d.count}.`,
    `Average per payment: ${r(d.average)}.`,
    `Share of all spending: ${pct(d.share)}.`,
  ];
  if (d.usual !== null && d.usual > 0) f.push(`Usual total for a period this long: ${r(d.usual)}.`);
  for (const m of d.merchants.slice(0, 3)) f.push(`Paid to ${m.merchant}: ${r(m.spend)} total over ${m.count} payment${m.count === 1 ? "" : "s"}.`);
  const peak = [...d.buckets].sort((a, b) => b.spend - a.spend)[0];
  if (peak && peak.spend > 0 && d.buckets.length > 1) f.push(`Highest ${d.summary.bucketUnit}: ${peak.label}, with a ${d.summary.bucketUnit} total of ${r(peak.spend)}.`);
  return f;
}

export function prepareFacts(ins: Insights): string[] {
  const f: string[] = [];
  for (const p of ins.prepare.slice(0, 4)) {
    f.push(`Next ${p.merchant} payment (${p.category}${p.basis === "likely-yearly" ? ", yearly" : ""}): ${r(p.amount)} due around ${when(p.date)}.`);
    if (p.monthsAway > 1) f.push(`To be ready for ${p.merchant}, set aside ${r(p.setAsidePerMonth)} a month for the next ${p.monthsAway} months.`);
  }
  const regular = ins.upcoming.find((u) => u.regular > 0);
  if (regular) f.push(`Regular monthly bills total about ${r(regular.regular)} a month.`);
  return f;
}
