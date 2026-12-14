"use client";

import { useId, useState } from "react";
import type { Bucket } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import { areaPath, smoothPath, type Pt } from "./curve";
import m from "./motion.module.css";

const W = 1000;

/**
 * Spending over time as a smooth line with a soft fill. One hue; a dashed line marks your usual. Hover or focus
 * anywhere on the chart for that period's exact amount. Partial periods and months without a statement are hollow.
 */
export function AreaTrend({ buckets, usual, height = 150 }: { buckets: Bucket[]; usual: number | null; height?: number }) {
  const id = useId().replace(/:/g, "");
  const [active, setActive] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  if (buckets.length < 2) return null;

  const pad = 8;
  const max = Math.max(1, ...buckets.map((b) => b.spend), usual ?? 0) * 1.08;
  const x = (i: number) => (i / (buckets.length - 1)) * W;
  const y = (v: number) => pad + (1 - v / max) * (height - pad * 2);
  const pts: Pt[] = buckets.map((b, i) => [x(i), y(b.spend)]);
  const every = Math.max(1, Math.ceil(buckets.length / 6));
  const a = active === null ? null : buckets[active];

  return (
    <figure className="space-y-2">
      <div className="relative" style={{ height }} onMouseLeave={() => setActive(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={`fill-${id}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="rgb(16 185 129)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="rgb(16 185 129)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={areaPath(pts, height)} fill={`url(#fill-${id})`} className={m.fadeIn} />
          {usual !== null && usual > 0 && (
            <line x1="0" x2={W} y1={y(usual)} y2={y(usual)} stroke="currentColor" strokeDasharray="6 6" strokeWidth="1" vectorEffect="non-scaling-stroke" className="text-zinc-400 dark:text-zinc-600" />
          )}
          <path d={smoothPath(pts)} fill="none" stroke="rgb(16 185 129)" strokeWidth="2.25" vectorEffect="non-scaling-stroke" strokeLinecap="round" pathLength={1} className={m.draw} />
          {active !== null && <line x1={x(active)} x2={x(active)} y1="0" y2={height} stroke="currentColor" strokeWidth="1" vectorEffect="non-scaling-stroke" className="text-zinc-300 dark:text-zinc-700" />}
        </svg>
        {/* Markers in HTML so they stay round however wide the chart is. */}
        {buckets.map((b, i) => (b.partial || active === i) && (
          <span key={b.key} className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-500 ${b.partial && active !== i ? "bg-zinc-50 dark:bg-zinc-950" : "bg-emerald-500"}`}
            style={{ left: `${(x(i) / W) * 100}%`, top: y(b.spend) }} />
        ))}
        {usual !== null && usual > 0 && (
          <span className="pointer-events-none absolute right-0 -translate-y-full pb-0.5 text-[11px] text-zinc-500" style={{ top: y(usual) }}>usual {formatRupees(usual)}</span>
        )}
        <div className="absolute inset-0 flex">
          {buckets.map((b, i) => (
            <button key={b.key} type="button" className="h-full flex-1 outline-none" aria-label={`${b.label}: ${formatMoney(b.spend)}${b.partial ? " (partial)" : ""}`}
              onMouseEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)} />
          ))}
        </div>
        {a && active !== null && (
          <div role="tooltip" className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs text-white shadow-xl dark:bg-white dark:text-zinc-900"
            style={{ left: `${Math.min(92, Math.max(8, (x(active) / W) * 100))}%`, top: y(a.spend) - 10 }}>
            <div className="font-medium">{a.label}</div>
            <div className="tabular-nums">{formatMoney(a.spend)}</div>
            {a.partial && <div className="text-zinc-400 dark:text-zinc-500">partial or no statement</div>}
          </div>
        )}
      </div>
      <div className="relative h-4 text-[11px] text-zinc-500">
        {buckets.map((b, i) => ((i % every === 0 && buckets.length - 1 - i >= every / 2) || i === buckets.length - 1) && (
          <span key={b.key} className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0 last:-translate-x-full" style={{ left: `${(x(i) / W) * 100}%` }}>
            {b.label.replace(/ \d{4}$/, "")}
          </span>
        ))}
      </div>
      <figcaption className="flex justify-end text-xs text-zinc-500">
        <button type="button" className="hover:underline" onClick={() => setTable(!table)}>{table ? "Hide table" : "Show as table"}</button>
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
