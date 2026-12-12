import type { CategoryDetail, Insights, Summary } from "@/shared/analysis";
import { formatMoney } from "@/shared/money";

/** Facts for the local AI to word. Every number is pre-formatted here, so the AI never does arithmetic. */
const r = (p: number) => formatMoney(p).replace(/\.00$/, "");
const pct = (x: number) => `${Math.round(x * 100)}%`;

export function overviewFacts(s: Summary, ins: Insights): string[] {
  const f = [`Period: ${s.range.label} (${s.range.from} to ${s.range.to}).`, `Total spending: ${r(s.spend)} over ${s.count} payments.`];
  for (const c of s.categories.slice(0, 3)) {
    f.push(`${c.name}: ${r(c.spend)} (${pct(c.share)} of spending)${c.usual !== null && c.spend > c.usual * 1.25 && c.spend - c.usual > 200_000 ? `, above its usual ${r(c.usual)}` : ""}.`);
  }
  if (ins.prepare[0]) f.push(`Coming up: ${ins.prepare[0].note}`);
  if (ins.couldCut[0]) f.push(`Could cut: ${ins.couldCut[0].title}.`);
  return f;
}

export function categoryFacts(d: CategoryDetail): string[] {
  const f = [`Category: ${d.name}. Period: ${d.summary.range.label}.`, `Spent ${r(d.spend)} in ${d.count} payments, ${r(d.average)} each on average, ${pct(d.share)} of all spending.`];
  if (d.usual !== null) f.push(`Usual for a period this long: ${r(d.usual)}.`);
  for (const m of d.merchants.slice(0, 3)) f.push(`${m.merchant}: ${r(m.spend)} in ${m.count} payment${m.count === 1 ? "" : "s"}.`);
  const peak = [...d.buckets].sort((a, b) => b.spend - a.spend)[0];
  if (peak && peak.spend > 0 && d.buckets.length > 1) f.push(`Highest: ${peak.label} with ${r(peak.spend)}.`);
  return f;
}

export function prepareFacts(ins: Insights): string[] {
  const f = ins.prepare.slice(0, 4).map((p) => `${p.note} That is ${r(p.setAsidePerMonth)} a month if you start now.`);
  const regular = ins.upcoming.find((u) => u.regular > 0);
  if (regular) f.push(`Regular bills come to about ${r(regular.regular)} a month.`);
  return f;
}
