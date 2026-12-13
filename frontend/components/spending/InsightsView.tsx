import Link from "next/link";
import type { Insights } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import { card } from "../../ui";
import { AiNote } from "./AiNote";
import { Findings } from "./Findings";
import { Prepare } from "./Prepare";
import { TrendBars } from "./TrendBars";

const CADENCE = { weekly: "Weekly", monthly: "Monthly", quarterly: "Quarterly", "half-yearly": "Every 6 months", yearly: "Yearly" } as const;
const STATUS = { active: "On track", late: "Late?", stopped: "Stopped" } as const;

/** The year at a glance and the look-ahead: peak month, above-usual months, what to cut, what is missing, what is due. */
export function InsightsView({ ins }: { ins: Insights }) {
  if (!ins.dataFrom) {
    return <p className="text-sm text-zinc-500">Import a statement first. <Link href="/import" className="underline">Import</Link></p>;
  }
  const upcoming = ins.upcoming.map((u) => ({ key: u.month, label: u.label, from: u.month, to: u.month, spend: u.total, partial: false }));
  const bigMonths = Object.fromEntries(ins.upcoming.filter((u) => u.special.length).map((u) => [u.month, u.special.map((x) => x.merchant).join(", ").slice(0, 18)]));
  const enoughHistory = ins.fullMonths.length >= 3;

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Insights</h1>
        <p className="text-sm text-zinc-500">From {ins.dataFrom} to {ins.dataTo}. {ins.fullMonths.length} full month{ins.fullMonths.length === 1 ? "" : "s"} of history{enoughHistory ? "" : "; three or more make “above usual” and the look-ahead reliable"}.</p>
      </header>

      <section className={card} aria-labelledby="year-title">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="year-title" className="text-sm font-semibold">Month by month</h2>
          {ins.peak && (
            <p className="text-sm">
              Most spent in <strong>{ins.peak.label}</strong>: {formatRupees(ins.peak.spend)}
              {ins.peak.driver && <span className="text-zinc-500"> · mostly {ins.peak.driver}{ins.peak.driverExcess > 0 ? ` (+${formatRupees(ins.peak.driverExcess)} over usual)` : ""}</span>}
            </p>
          )}
        </div>
        <TrendBars buckets={ins.months} marks={ins.peak ? { [ins.peak.key]: "Peak" } : {}}
          reference={ins.monthlyAverage ? { value: ins.monthlyAverage, label: `usual ${formatRupees(ins.monthlyAverage)}` } : null}
          caption="Spending per month, excluding investments and transfers between your accounts" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Above your usual</h2>
          <Findings items={ins.aboveUsual} empty={enoughHistory ? "No category went well above its usual month." : "Needs three full months of history."} />
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Could cut</h2>
          <Findings items={ins.couldCut} empty="No fees, stacked subscriptions or habits that stand out." />
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Missing</h2>
          <Findings items={ins.missing} empty="No regular payment has gone quiet, and your statements have no gaps." />
        </section>
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Check or exclude</h2>
          <Findings items={ins.checks} empty="No double charges or big one-offs." />
        </section>
      </div>

      <section id="prepare" className="scroll-mt-20 space-y-4">
        <h2 className="text-lg font-semibold">Money to prepare</h2>
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className={card}>
              <h3 className="mb-4 text-sm font-semibold">Next 12 months: expected outgoings</h3>
              <TrendBars buckets={upcoming} marks={bigMonths} height={150}
                caption="Regular bills plus policies and yearly payments, from what you paid before" />
            </div>
            <Prepare items={ins.prepare} />
          </div>
          <AiNote title="Plan ahead" query={{ topic: "prepare" }} />
        </div>
      </section>

      {ins.recurring.length > 0 && (
        <section className={card}>
          <h2 className="mb-3 text-sm font-semibold">Regular payments</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-zinc-500">
                <tr><th className="py-2 font-normal">Merchant</th><th className="font-normal">How often</th><th className="text-right font-normal">Usually</th><th className="pl-4 font-normal">Last paid</th><th className="font-normal">Next</th><th className="font-normal">Status</th></tr>
              </thead>
              <tbody>
                {ins.recurring.map((r) => (
                  <tr key={`${r.merchant}-${r.accountId}`} className="border-t border-zinc-100 dark:border-zinc-800">
                    <td className="py-2">{r.merchant} <span className="text-zinc-500">· {r.category}</span></td>
                    <td>{CADENCE[r.cadence]}{r.basis === "likely-yearly" ? " (likely)" : ""}</td>
                    <td className="text-right tabular-nums">{formatRupees(r.typical)}</td>
                    <td className="pl-4 tabular-nums text-zinc-500">{r.lastDate}</td>
                    <td className="tabular-nums text-zinc-500">{r.status === "stopped" ? "–" : r.nextDate}</td>
                    <td className={r.status === "active" ? "" : "text-amber-700 dark:text-amber-400"}>{r.status === "active" ? "" : "▲ "}{STATUS[r.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
