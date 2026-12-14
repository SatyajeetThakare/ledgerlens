import Link from "next/link";
import type { CategoryTotal, Insights, Summary } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import { button } from "../../ui";
import { AiNote } from "./AiNote";
import { AreaTrend } from "./AreaTrend";
import { isAboveUsual } from "./CategoryBars";
import { CountUp } from "./CountUp";
import { RangePills } from "./RangePills";
import { Sparkline } from "./Sparkline";
import m from "./motion.module.css";

const SHOWN = 8;

/**
 * The home page, readable at a glance: how much went out in the period and how that compares with usual, the
 * trend, where it went (one card per category), and what is coming up. Everything else lives on its own page.
 */
export function CalmOverview({ summary: s, insights }: { summary: Summary | null; insights: Insights }) {
  if (!s) {
    return (
      <section className="mx-auto max-w-xl rounded-2xl border border-dashed border-zinc-300 p-12 text-center dark:border-zinc-700">
        <h1 className="text-2xl font-semibold">See where your money goes</h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Drop in a PDF or CSV statement from your bank or card, a few days or a whole year. It is read on this Mac and never saved as a file.
        </p>
        <Link href="/import" className={`${button} mt-5 inline-block`}>Import a statement</Link>
      </section>
    );
  }

  const preset = s.range.preset;
  const rangeQuery: Record<string, string> = preset === "custom" ? { from: s.range.from, to: s.range.to } : { range: preset };
  const q = new URLSearchParams(rangeQuery).toString();
  const lookCount = insights.aboveUsual.length + insights.couldCut.length + insights.missing.length + insights.checks.filter((f) => f.kind === "duplicate").length;
  const elsewhere = [
    s.income > 0 && `${formatRupees(s.income)} came in`,
    s.invested > 0 && `${formatRupees(s.invested)} invested`,
    s.movedBetweenAccounts > 0 && `${formatRupees(s.movedBetweenAccounts)} moved between your accounts`,
    s.excluded > 0 && `${formatRupees(s.excluded)} excluded`,
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-10">
      {/* 1. How much, compared with usual, and the trend. */}
      <section aria-labelledby="spent-title" className={`${m.rise} relative overflow-hidden rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8 dark:border-zinc-800 dark:bg-zinc-900`}>
        <div aria-hidden className="pointer-events-none absolute -top-32 -right-24 h-72 w-72 rounded-full bg-emerald-400/10 blur-3xl dark:bg-emerald-500/10" />
        <div className="relative flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 id="spent-title" className="text-sm font-medium text-zinc-500">Spent · {s.range.label}</h1>
            <p className="mt-1 text-5xl font-semibold tracking-tight sm:text-6xl"><CountUp value={s.spend} /></p>
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <VsUsual spend={s.spend} usual={s.usual} />
              {s.gaps.length > 0 && (
                <Link href="/import" className="rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-900 hover:underline dark:bg-amber-400/15 dark:text-amber-300">
                  ▲ No statement for {s.gaps.map(monthName).join(", ")}
                </Link>
              )}
              <span className="text-zinc-500">{formatRupees(s.perDay)} a day · {s.count} payments · {s.range.from} to {s.range.to}</span>
            </div>
          </div>
          <RangePills presets={s.presets} current={preset} href={(p) => `/?range=${p}`} />
        </div>
        <div className="relative mt-8">
          <AreaTrend buckets={s.buckets} usual={s.bucketUnit === "month" ? (insights.monthlyAverage ?? null) : null} />
        </div>
        {(elsewhere.length > 0 || s.needsReview > 0) && (
          <p className="relative mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
            {elsewhere.length > 0 && <span>Not counted as spending: {elsewhere.join(" · ")}</span>}
            {s.needsReview > 0 && (
              <Link href="/review" className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700">
                {s.needsReview} to review →
              </Link>
            )}
          </p>
        )}
      </section>

      <AiNote query={{ topic: "overview", ...rangeQuery }} />

      {/* 2. Where it went. */}
      <section aria-labelledby="where-title" className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 id="where-title" className="text-lg font-semibold">Where it went</h2>
          <span className="text-xs text-zinc-500">{s.categories.length} categories · click one for details</span>
        </div>
        <CategoryGrid items={s.categories.slice(0, SHOWN)} q={q} offset={0} />
        {s.categories.length > SHOWN && (
          <details className="group">
            <summary className="cursor-pointer list-none text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
              <span className="group-open:hidden">Show {s.categories.length - SHOWN} more</span>
              <span className="hidden group-open:inline">Show fewer</span>
            </summary>
            <div className="mt-4"><CategoryGrid items={s.categories.slice(SHOWN)} q={q} offset={SHOWN} /></div>
          </details>
        )}
      </section>

      {/* 3. Coming up. */}
      <section aria-labelledby="coming-title" className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 id="coming-title" className="text-lg font-semibold">Coming up</h2>
          <Link href="/insights#prepare" className="text-xs text-emerald-700 hover:underline dark:text-emerald-400">12-month view →</Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {insights.prepare.slice(0, 2).map((p) => (
            <Link key={`${p.merchant}-${p.date}`} href="/insights#prepare" className={`${m.lift} flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700`}>
              <DateChip date={p.date} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{p.merchant}</p>
                <p className="text-xs text-zinc-500">{p.monthsAway > 1 ? `Set aside ${formatRupees(p.setAsidePerMonth)} a month` : "Due soon"}</p>
              </div>
              <p className="text-sm font-semibold tabular-nums">{formatRupees(p.amount)}</p>
            </Link>
          ))}
          {insights.prepare.length === 0 && (
            <p className="rounded-2xl border border-dashed border-zinc-300 p-4 text-sm text-zinc-500 dark:border-zinc-700">No big payments ahead that your statements show.</p>
          )}
          <Link href="/insights" className={`${m.lift} flex items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700`}>
            <span className="text-sm">
              <span className="block font-medium">{lookCount ? `${lookCount} thing${lookCount === 1 ? "" : "s"} worth a look` : "Nothing unusual"}</span>
              <span className="text-xs text-zinc-500">{lookCount ? "Unusual months, fees, double charges, gaps" : "Your insights are all quiet"}</span>
            </span>
            <span aria-hidden className="text-zinc-400">→</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

const monthName = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });

function VsUsual({ spend, usual }: { spend: number; usual: number | null }) {
  if (usual === null || usual <= 0) return null;
  const diff = (spend - usual) / usual;
  if (Math.abs(diff) < 0.08) {
    return <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">≈ about your usual {formatRupees(usual)}</span>;
  }
  return diff > 0 ? (
    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">▲ {Math.round(diff * 100)}% above your usual {formatRupees(usual)}</span>
  ) : (
    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-300">▼ {Math.round(-diff * 100)}% below your usual {formatRupees(usual)}</span>
  );
}

function CategoryGrid({ items, q, offset }: { items: CategoryTotal[]; q: string; offset: number }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.map((c, i) => {
        const above = isAboveUsual(c);
        return (
          <li key={c.categoryId ?? "none"} className={m.rise} style={{ animationDelay: `${Math.min((i + offset) * 45, 500)}ms` }}>
            <Link href={`/spending/${c.categoryId ?? "none"}?${q}`}
              className={`${m.lift} group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-4 hover:border-zinc-300 hover:shadow-lg hover:shadow-zinc-900/5 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:shadow-black/30`}>
              <div className="flex items-start justify-between gap-2">
                <span className="truncate text-sm text-zinc-600 dark:text-zinc-400">{c.name}</span>
                <span className="text-xs tabular-nums text-zinc-400">{Math.round(c.share * 100)}%</span>
              </div>
              <span className="mt-1 text-xl font-semibold tabular-nums">{formatRupees(c.spend)}</span>
              <Sparkline values={c.series} className={above ? "text-amber-500" : c.categoryId === null ? "text-zinc-400" : "text-emerald-500"} />
              <span className="mt-1 text-xs text-zinc-500">
                {c.categoryId === null ? "Needs a category" : above ? <span className="font-medium text-amber-700 dark:text-amber-400">▲ above usual {formatRupees(c.usual!)}</span>
                  : `${c.count} payment${c.count === 1 ? "" : "s"}${c.usual ? ` · usual ${formatRupees(c.usual)}` : ""}`}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function DateChip({ date }: { date: string }) {
  return (
    <div className="w-12 shrink-0 rounded-xl bg-zinc-100 py-1 text-center dark:bg-zinc-800">
      <div className="text-[10px] uppercase tracking-wide text-zinc-500">{new Date(`${date}T00:00:00Z`).toLocaleString("en-IN", { month: "short", timeZone: "UTC" })}</div>
      <div className="text-base font-semibold leading-tight tabular-nums">{date.slice(8)}</div>
    </div>
  );
}
