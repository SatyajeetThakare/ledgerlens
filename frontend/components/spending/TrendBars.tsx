"use client";

import { useState } from "react";
import type { Bucket } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import m from "./motion.module.css";

type Props = {
  buckets: Bucket[];
  /** Draws a dashed reference line, e.g. your monthly average. */
  reference?: { value: number; label: string } | null;
  /** Bucket keys to call out (e.g. the peak month), with a short label shown above the bar. */
  marks?: Record<string, string>;
  height?: number;
  caption: string;
};

/** Spending over time: one hue, thin bars from a shared baseline, hover or focus a bar for its exact amount. */
export function TrendBars({ buckets, reference, marks = {}, height = 168, caption }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const [table, setTable] = useState(false);
  const max = Math.max(1, ...buckets.map((b) => b.spend), reference?.value ?? 0);
  const every = Math.max(1, Math.ceil(buckets.length / 12));
  const hasPartial = buckets.some((b) => b.partial);

  return (
    <figure className="space-y-2">
      <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
        {reference && reference.value > 0 && (
          <div className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-zinc-400 dark:border-zinc-500"
            style={{ bottom: `${(reference.value / max) * 100}%` }}>
            <span className="absolute -top-5 right-0 bg-zinc-50/90 px-1 text-xs text-zinc-500 dark:bg-zinc-950/90">{reference.label}</span>
          </div>
        )}
        <div className="absolute inset-0 flex items-end gap-[2px] border-b border-zinc-300 dark:border-zinc-700">
          {buckets.map((b, i) => {
            const h = (b.spend / max) * 100;
            const on = active === b.key;
            return (
              <button key={b.key} type="button" aria-label={`${b.label}: ${formatMoney(b.spend)}${b.partial ? " (partial)" : ""}`}
                onMouseEnter={() => setActive(b.key)} onFocus={() => setActive(b.key)} onBlur={() => setActive(null)}
                className="group relative flex h-full min-w-0 flex-1 items-end justify-center outline-none">
                {marks[b.key] && (
                  <span className="absolute z-10 whitespace-nowrap text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                    style={{ bottom: `calc(${h}% + 4px)` }}>{marks[b.key]}</span>
                )}
                <span className={`${m.growY} ${b.partial ? m.partial : ""} block w-full max-w-7 rounded-t-[4px] transition-colors ${
                  marks[b.key] ? "bg-emerald-800 dark:bg-emerald-300" : on ? "bg-emerald-700 dark:bg-emerald-400" : "bg-emerald-600/85 dark:bg-emerald-500/80"}`}
                  style={{ height: `${Math.max(h, b.spend > 0 ? 1.5 : 0)}%`, animationDelay: `${Math.min(i * 25, 500)}ms` }} />
                {on && (
                  <span role="tooltip" className="absolute bottom-full z-20 mb-1 whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs text-white shadow-lg dark:bg-white dark:text-zinc-900">
                    <span className="block font-medium">{b.label}</span>
                    <span className="tabular-nums">{formatMoney(b.spend)}</span>
                    {b.partial && <span className="block text-zinc-400 dark:text-zinc-500">partial period</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex gap-[2px] text-[11px] text-zinc-500">
        {buckets.map((b, i) => (
          <span key={b.key} className="min-w-0 flex-1 truncate text-center">{i % every === 0 ? b.label.replace(/ \d{4}$/, "") : ""}</span>
        ))}
      </div>
      <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
        <span>{caption}{hasPartial ? " · striped bars cover only part of their period or have no statement" : ""}</span>
        <button type="button" className="underline-offset-2 hover:underline" onClick={() => setTable(!table)}>
          {table ? "Hide table" : "Show as table"}
        </button>
      </figcaption>
      {table && (
        <table className="w-full text-sm">
          <tbody>
            {buckets.map((b) => (
              <tr key={b.key} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-1">{b.label}{b.partial ? " (partial)" : ""}</td>
                <td className="text-right tabular-nums">{formatRupees(b.spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </figure>
  );
}
