import Link from "next/link";
import type { Insights, Summary } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import { button, card } from "../../ui";
import { AiNote } from "./AiNote";
import { CategoryBars } from "./CategoryBars";
import { Findings } from "./Findings";
import { Prepare } from "./Prepare";
import { RangePills } from "./RangePills";
import { TrendBars } from "./TrendBars";
import m from "./motion.module.css";

const UNIT = { day: "Daily", week: "Weekly", month: "Monthly" } as const;

/** The home screen: where the money went in the chosen period, what is coming up, and what is worth a look. */
export function SpendingDashboard({ summary: s, insights }: { summary: Summary | null; insights: Insights }) {
  if (!s) {
    return (
      <section className="rounded-xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
        <h2 className="text-lg font-semibold">Drop in a statement to see your spending</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          A PDF or CSV from your bank or card, covering a few days or a whole year. It is read on this Mac and never stored as a file.
        </p>
        <Link href="/import" className={`${button} mt-4 inline-block`}>Import a statement</Link>
      </section>
    );
  }
  const preset = s.range.preset;
  const q = preset === "custom" ? `from=${s.range.from}&to=${s.range.to}` : `range=${preset}`;
  const notCounted = s.invested + s.movedBetweenAccounts + s.excluded;
  const tiles = [
    { label: `Spent · ${s.range.label}`, value: formatRupees(s.spend), sub: `${s.count} payments · ${formatRupees(s.perDay)} a day` },
    { label: "Money in", value: formatRupees(s.income), sub: s.income > s.spend ? `${formatRupees(s.income - s.spend)} more than you spent` : "Salary, refunds, interest" },
    { label: "Not counted as spending", value: formatRupees(notCounted), sub: [s.invested && `${formatRupees(s.invested)} invested`, s.movedBetweenAccounts && `${formatRupees(s.movedBetweenAccounts)} own transfers`, s.excluded && `${formatRupees(s.excluded)} excluded`].filter(Boolean).join(" · ") || "Investments and own transfers" },
  ];
  const worthALook = [...insights.checks.filter((f) => f.kind === "duplicate"), ...insights.aboveUsual, ...insights.couldCut, ...insights.missing];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Where your money went</h2>
          <p className="text-sm text-zinc-500">{s.range.from} to {s.range.to}</p>
        </div>
        <RangePills presets={s.presets} current={preset} href={(p) => `/?range=${p}`} />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {tiles.map((t, i) => (
          <div key={t.label} className={`${card} ${m.rise}`} style={{ animationDelay: `${i * 60}ms` }}>
            <div className="text-xs uppercase tracking-wide text-zinc-500">{t.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</div>
            <div className="mt-0.5 truncate text-xs text-zinc-500" title={t.sub}>{t.sub}</div>
          </div>
        ))}
      </div>

      {s.needsReview > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 text-sm dark:border-zinc-800 dark:bg-zinc-900">
          <span><strong className="tabular-nums">{s.needsReview}</strong> payment{s.needsReview === 1 ? "" : "s"} need a category or a quick check.</span>
          <Link href="/review" className="font-medium text-emerald-700 hover:underline dark:text-emerald-400">Review →</Link>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className={card} aria-labelledby="trend-title">
            <h3 id="trend-title" className="mb-4 text-sm font-semibold">{UNIT[s.bucketUnit]} spending</h3>
            <TrendBars buckets={s.buckets} caption={`${UNIT[s.bucketUnit]} totals, excluding investments and transfers between your accounts`}
              reference={s.bucketUnit === "month" && insights.monthlyAverage ? { value: insights.monthlyAverage, label: `usual ${formatRupees(insights.monthlyAverage)}` } : null} />
          </section>
          <section className={card} aria-labelledby="cat-title">
            <div className="mb-2 flex items-baseline justify-between">
              <h3 id="cat-title" className="text-sm font-semibold">By category</h3>
              <span className="text-xs text-zinc-500">Click a category for the details</span>
            </div>
            <CategoryBars categories={s.categories} href={(id) => `/spending/${id ?? "none"}?${q}`} />
          </section>
        </div>

        <aside className="space-y-6">
          <AiNote query={{ topic: "overview", ...(preset === "custom" ? { from: s.range.from, to: s.range.to } : { range: preset }) }} />
          <section aria-labelledby="prep-title" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 id="prep-title" className="text-sm font-semibold">Get ready for</h3>
              <Link href="/insights#prepare" className="text-xs text-emerald-700 hover:underline dark:text-emerald-400">12-month view →</Link>
            </div>
            <Prepare items={insights.prepare} limit={3} />
          </section>
          <section aria-labelledby="look-title" className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h3 id="look-title" className="text-sm font-semibold">Worth a look</h3>
              <Link href="/insights" className="text-xs text-emerald-700 hover:underline dark:text-emerald-400">All insights →</Link>
            </div>
            <Findings items={worthALook} limit={4} empty="Nothing unusual so far. More history makes these sharper." />
          </section>
        </aside>
      </div>
    </div>
  );
}
