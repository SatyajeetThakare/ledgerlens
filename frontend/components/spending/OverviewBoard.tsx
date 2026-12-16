"use client";

import Link from "next/link";
import { useState } from "react";
import type { CategoryTotal, Insights, Payment, Summary } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import { button, card } from "../../ui";
import { CategoryIcon, UiIcon } from "../icons";
import { AiNote } from "./AiNote";
import b from "./board.module.css";
import { CountUp } from "./CountUp";
import { Gauge } from "./Gauge";
import m from "./motion.module.css";
import { Prepare } from "./Prepare";
import { RangePills } from "./RangePills";

/** A steady colour per category: the step spreads neighbouring ids around the wheel. */
const hue = (id: number | null) => ((id ?? 0) * 137) % 360;
const monthName = (x: string) => new Date(`${x}-01T00:00:00Z`).toLocaleString("en-IN", { month: "short", year: "numeric", timeZone: "UTC" });
const pct = (x: number) => `${x > 0 && x < 0.01 ? "<1" : Math.round(x * 100)}%`;

/**
 * The home page. Pointing at a category redraws the bars for it; clicking opens its detail page. The dial shows
 * spending against your usual (top centre = usual), or against money in until there is enough history for a usual.
 */
export function OverviewBoard({ summary: s, insights }: { summary: Summary | null; insights: Insights }) {
  const [focus, setFocus] = useState<CategoryTotal | null>(null);
  const [bar, setBar] = useState<number | null>(null);
  if (!s) return <Empty />;

  const preset = s.range.preset;
  const range: Record<string, string> = preset === "custom" ? { from: s.range.from, to: s.range.to } : { range: preset };
  const href = (id: number | null) => `/spending/${id ?? "none"}?${new URLSearchParams(range)}`;
  const tile = (c: CategoryTotal) => ({
    href: href(c.categoryId), onMouseEnter: () => setFocus(c), onFocus: () => setFocus(c), onMouseLeave: () => setFocus(null), onBlur: () => setFocus(null),
  });

  const vsUsual = s.usual ? (s.spend - s.usual) / s.usual : null;
  const vsIncome = s.income > 0 ? s.spend / s.income : null;
  const dial = s.usual ? s.spend / s.usual / 2 : vsIncome;

  const values = focus?.series.length === s.buckets.length ? focus.series : s.buckets.map((x) => x.spend);
  const max = Math.max(1, ...values);
  const shown = bar === null ? null : s.buckets[bar];
  const aside = [s.income > 0 && `${formatRupees(s.income)} came in`, s.invested > 0 && `${formatRupees(s.invested)} invested`,
    s.movedBetweenAccounts > 0 && `${formatRupees(s.movedBetweenAccounts)} between your accounts`, s.excluded > 0 && `${formatRupees(s.excluded)} excluded`].filter(Boolean);
  const look = insights.aboveUsual.length + insights.couldCut.length + insights.missing.length + insights.checks.filter((f) => f.kind === "duplicate").length;

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">Overview</h1>
            <p className="text-sm text-zinc-500">{s.range.from} to {s.range.to}</p>
          </div>
          {s.presets.length > 1 && <RangePills presets={s.presets} current={preset} href={(p) => `/?range=${p}`} />}
        </header>

        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {s.categories.slice(0, 4).map((c, i) => (
            <li key={c.categoryId ?? "none"} className={m.rise} style={{ animationDelay: `${i * 70}ms` }}>
              <Link {...tile(c)} className={`${b.tile} flex h-full flex-col items-center rounded-2xl px-3 py-5 text-center outline-none hover:bg-zinc-800 hover:shadow-xl hover:shadow-black/40 focus-visible:bg-zinc-800`}>
                <CategoryIcon name={c.name} glow className="h-16 w-16" />
                <span className="mt-4 text-xl font-semibold tabular-nums">{formatRupees(c.spend)}</span>
                <span className="mt-0.5 text-sm text-zinc-400">{c.name}</span>
                <span className="mt-1 text-xs text-emerald-400">{pct(c.share)} of spending</span>
              </Link>
            </li>
          ))}
        </ul>

        <section aria-label="Spending" className={`${card} ${m.rise} grid items-center gap-8 p-6 lg:grid-cols-[17rem_minmax(0,1fr)]`}>
          <div className="flex flex-col items-center text-center">
            {dial !== null && <Gauge value={dial} />}
            <p className="mt-3 text-4xl font-medium"><CountUp value={s.spend} /></p>
            <p className="text-sm text-zinc-500">Total spend · {s.count} payments</p>
            {vsUsual !== null ? (
              <p className={`mt-3 rounded-full border px-3 py-1 text-sm ${vsUsual > 0.08 ? "border-amber-400/40 text-amber-300" : "border-emerald-400/40 text-emerald-300"}`}>
                {Math.abs(vsUsual) <= 0.08 ? "About your usual" : `${vsUsual > 0 ? "▲" : "▼"} ${pct(Math.abs(vsUsual))} ${vsUsual > 0 ? "above" : "below"} usual`} {formatRupees(s.usual!)}
              </p>
            ) : vsIncome !== null && (
              <p className={`mt-3 rounded-full border px-3 py-1 text-sm ${vsIncome > 1 ? "border-amber-400/40 text-amber-300" : "border-emerald-400/40 text-emerald-300"}`}>{pct(vsIncome)} of what came in</p>
            )}
          </div>

          <div className="min-w-0">
            <div className="mb-4 flex min-h-10 items-baseline justify-between gap-3">
              <h2 className="truncate text-sm font-semibold">{focus ? focus.name : "All spending"} <span className="font-normal text-zinc-500">by {s.bucketUnit}</span></h2>
              <p className="whitespace-nowrap text-sm tabular-nums text-zinc-400">
                {shown ? <>{shown.label} · <span className="text-zinc-100">{formatMoney(values[bar!])}</span>{shown.partial ? " · partial" : ""}</> : `${formatRupees(s.perDay)} a day`}
              </p>
            </div>
            <div className="flex h-44 items-end gap-1" aria-hidden onMouseLeave={() => setBar(null)}>
              {s.buckets.map((x, i) => (
                <div key={x.key} className="flex h-full min-w-0 flex-1 items-end justify-center" onMouseEnter={() => setBar(i)}>
                  <div className={`${b.bar} w-full max-w-6 rounded-t bg-gradient-to-t from-sky-500/70 to-emerald-400 ${bar !== null && bar !== i ? "opacity-35" : x.partial ? "opacity-60" : ""}`}
                    style={{ height: `${Math.max((values[i] / max) * 100, values[i] > 0 ? 2 : 0)}%`, transitionDelay: `${Math.min(i * 8, 200)}ms` }} />
                </div>
              ))}
            </div>
            <div className="mt-2 flex justify-between border-t border-zinc-800 pt-2 text-xs text-zinc-500" aria-hidden>
              <span>{s.buckets[0]?.label}</span>{s.buckets.length > 2 && <span>{s.buckets[Math.floor(s.buckets.length / 2)].label}</span>}{s.buckets.length > 1 && <span>{s.buckets[s.buckets.length - 1].label}</span>}
            </div>
            <table className="sr-only">
              <caption>Spending by {s.bucketUnit}</caption>
              <tbody>{s.buckets.map((x) => <tr key={x.key}><th scope="row">{x.label}</th><td>{formatMoney(x.spend)}</td></tr>)}</tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500 lg:col-span-2">
            {aside.length > 0 && <span>Not counted as spending: {aside.join(" · ")}</span>}
            {s.gaps.length > 0 && <Link href="/import" className="rounded-full border border-amber-400/40 px-2.5 py-0.5 text-amber-300">▲ No statement for {s.gaps.map(monthName).join(", ")}</Link>}
            {s.needsReview > 0 && <Link href="/review" className="rounded-full border border-emerald-400/40 px-2.5 py-0.5 text-emerald-300">{s.needsReview} to review →</Link>}
          </div>
        </section>

        {s.categories.length > 4 && (
          <section aria-labelledby="more-title">
            <h2 id="more-title" className="mb-3 text-sm font-semibold">More categories</h2>
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {s.categories.slice(4).map((c, i) => (
                <li key={c.categoryId ?? "none"}>
                  <Link {...tile(c)} className={`${b.tile} ${b.swatch} flex h-36 flex-col items-center justify-center rounded-2xl px-2 text-center outline-none hover:shadow-xl hover:shadow-black/50 focus-visible:ring-2 focus-visible:ring-emerald-400`}
                    style={{ "--hue": hue(c.categoryId), "--angle": `${(i * 37) % 180}deg` } as React.CSSProperties}>
                    <CategoryIcon name={c.name} glow className="h-10 w-10" />
                    <span className="mt-2 line-clamp-2 text-xs text-zinc-100">{c.name}</span>
                    <span className="mt-0.5 text-sm font-semibold tabular-nums text-white">{formatRupees(c.spend)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <aside className="min-w-0 space-y-6">
        <form action="/transactions" className="relative">
          <UiIcon name="search" className="pointer-events-none absolute top-3 left-3.5 h-5 w-5 text-zinc-500" />
          <input name="q" aria-label="Search payments" placeholder="Search payments" className="w-full rounded-full border border-zinc-800 bg-zinc-900 py-2.5 pr-4 pl-11 text-sm outline-none transition-colors placeholder:text-zinc-500 focus:border-emerald-400" />
        </form>
        <Link href="/import" className={`${b.tile} flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-3.5 text-sm font-medium hover:bg-zinc-800`}>
          <UiIcon name="import" glow className="h-7 w-7" /> Add a statement
        </Link>
        <Payments title="Recent" items={s.recent} href={href} />
        <Payments title="Biggest" items={s.biggest} href={href} />
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-xs tracking-wider text-zinc-500 uppercase">Coming up</h2>
            <Link href="/insights" className="text-xs text-emerald-400 hover:underline">{look ? `${look} worth a look →` : "Insights →"}</Link>
          </div>
          <Prepare items={insights.prepare} limit={2} />
        </section>
        <AiNote query={{ topic: "overview", ...range }} />
      </aside>
    </div>
  );
}

function Payments({ title, items, href }: { title: string; items: Payment[]; href: (id: number | null) => string }) {
  if (items.length === 0) return null;
  return (
    <section>
      <h2 className="mb-1 text-xs tracking-wider text-zinc-500 uppercase">{title}</h2>
      <ul>
        {items.map((p) => (
          <li key={p.id}>
            <Link href={href(p.categoryId)} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-zinc-800/70">
              <CategoryIcon name={p.category} glow className="h-7 w-7" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{p.merchant}</span>
                <span className="block truncate text-xs text-zinc-500">{p.date} · {p.category}</span>
              </span>
              <span className="text-sm tabular-nums text-zinc-300">{formatRupees(p.amount)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Empty() {
  return (
    <section className={`${card} mx-auto mt-16 max-w-xl p-12 text-center`}>
      <UiIcon name="import" glow className="mx-auto h-16 w-16" />
      <h1 className="mt-4 text-2xl font-semibold">See where your money goes</h1>
      <p className="mt-2 text-sm text-zinc-400">Drop in a PDF or CSV statement, a few days or a whole year. It is read on this Mac and never saved as a file.</p>
      <Link href="/import" className={`${button} mt-6 inline-block`}>Add a statement</Link>
    </section>
  );
}
