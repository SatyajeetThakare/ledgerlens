import Link from "next/link";
import type { CategoryDetail } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import { card } from "../../ui";
import { AiNote } from "./AiNote";
import { isAboveUsual } from "./CategoryBars";
import { RangePills } from "./RangePills";
import { TrendBars } from "./TrendBars";
import { TxnActions, type CategoryOption } from "./TxnActions";
import m from "./motion.module.css";

/** One category in depth: the numbers, its trend, who you paid, and every payment with a way to fix or exclude it. */
export function CategoryDetailView({ d, categories, slug }: { d: CategoryDetail; categories: CategoryOption[]; slug: string }) {
  const preset = d.summary.range.preset;
  const back = preset === "custom" ? `/?from=${d.summary.range.from}&to=${d.summary.range.to}` : `/?range=${preset}`;
  const tiles = [
    { label: "Spent", value: formatRupees(d.spend) },
    { label: "Payments", value: String(d.count) },
    { label: "Average payment", value: formatRupees(d.average) },
    { label: "Share of spending", value: `${Math.round(d.share * 100)}%` },
  ];
  const maxMerchant = Math.max(1, ...d.merchants.map((x) => x.spend));
  const above = isAboveUsual(d);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <Link href={back} className="text-sm text-zinc-500 hover:underline">← All categories</Link>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h1 className="text-2xl font-semibold">{d.name}</h1>
          <RangePills presets={d.summary.presets} current={preset} href={(p) => `/spending/${slug}?range=${p}`} />
        </div>
        <p className="text-sm text-zinc-500">
          {d.summary.range.from} to {d.summary.range.to}
          {d.usual !== null && (
            <span className={above ? "ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-300" : ""}>
              {above ? "▲ " : " · "}usually {formatRupees(d.usual)} for a period this long
            </span>
          )}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map((t, i) => (
          <div key={t.label} className={`${card} ${m.rise}`} style={{ animationDelay: `${i * 50}ms` }}>
            <div className="text-xs uppercase tracking-wide text-zinc-500">{t.label}</div>
            <div className="mt-1 text-xl font-semibold tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className={`${card} lg:col-span-2`}>
          <h2 className="mb-4 text-sm font-semibold">Over time</h2>
          <TrendBars buckets={d.buckets} caption={`${d.name} per ${d.summary.bucketUnit}`} height={140} />
        </section>
        <div className="space-y-6">
          <AiNote title={`About ${d.name}`} query={{ topic: "category", id: slug, ...(preset === "custom" ? { from: d.summary.range.from, to: d.summary.range.to } : { range: preset }) }} />
          <section className={card}>
            <h2 className="mb-3 text-sm font-semibold">Who you paid</h2>
            <ul className="space-y-2.5">
              {d.merchants.slice(0, 8).map((x, i) => (
                <li key={x.merchant} className="text-sm">
                  <div className="flex justify-between gap-2"><span className="truncate">{x.merchant}</span><span className="tabular-nums">{formatRupees(x.spend)}</span></div>
                  <div className="mt-1 flex items-center gap-2">
                    <span className="h-1 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                      <span className={`${m.growX} block h-full rounded-full bg-emerald-600 dark:bg-emerald-500`} style={{ width: `${(x.spend / maxMerchant) * 100}%`, animationDelay: `${i * 50}ms` }} />
                    </span>
                    <span className="w-10 text-right text-xs text-zinc-500">{x.count}×</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <section className={card}>
        <h2 className="mb-1 text-sm font-semibold">Every payment</h2>
        <p className="mb-3 text-xs text-zinc-500">Wrong category? Change it here; tick “all” to remember it for that merchant. Exclude a payment to keep it out of your spending and averages.</p>
        <TxnTable rows={d.transactions} categories={categories} />
        {d.excludedHere.length > 0 && (
          <details className="mt-4">
            <summary className="cursor-pointer text-sm text-zinc-600 dark:text-zinc-400">{d.excludedHere.length} excluded payment{d.excludedHere.length === 1 ? "" : "s"}</summary>
            <div className="mt-2 opacity-70"><TxnTable rows={d.excludedHere} categories={categories} /></div>
          </details>
        )}
      </section>
    </div>
  );
}

function TxnTable({ rows, categories }: { rows: CategoryDetail["transactions"]; categories: CategoryOption[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="text-left text-xs text-zinc-500">
          <tr><th className="py-2 font-normal">Date</th><th className="font-normal">Merchant</th><th className="font-normal">Account</th><th className="text-right font-normal">Amount</th><th className="pl-4 font-normal">Category</th></tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-zinc-100 align-middle dark:border-zinc-800">
              <td className="whitespace-nowrap py-2 pr-3 tabular-nums text-zinc-500">{t.date}</td>
              <td className="max-w-64 pr-3"><span className="block truncate" title={t.description}>{t.merchant}</span>
                {t.by === "llm" && <span className="text-[11px] text-zinc-500">sorted by local AI{t.confidence !== null ? ` · ${Math.round(t.confidence * 100)}% sure` : ""}</span>}
              </td>
              <td className="whitespace-nowrap pr-3 text-zinc-500">{t.account}</td>
              <td className="whitespace-nowrap text-right tabular-nums">{formatMoney(-t.amount)}</td>
              <td className="pl-4"><TxnActions id={t.id} merchant={t.merchant} categoryId={t.categoryId} excluded={t.excluded} categories={categories} compact /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
