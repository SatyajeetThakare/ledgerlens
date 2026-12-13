import type { Insights } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import m from "./motion.module.css";

/** Big payments coming up (policies, yearly fees, taxes, regular bills), soonest first, with what to set aside. */
export function Prepare({ items, limit }: { items: Insights["prepare"]; limit?: number }) {
  const shown = limit ? items.slice(0, limit) : items;
  if (shown.length === 0) {
    return <p className="text-sm text-zinc-500">Nothing large coming up that your statements show. A year of history finds yearly policies and fees.</p>;
  }
  return (
    <ol className="space-y-2">
      {shown.map((p, i) => (
        <li key={`${p.merchant}-${p.date}`} className={`${m.rise} flex items-center gap-3 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900`}
          style={{ animationDelay: `${i * 60}ms` }}>
          <div className="w-14 shrink-0 rounded-md bg-zinc-100 py-1 text-center dark:bg-zinc-800">
            <div className="text-[10px] uppercase tracking-wide text-zinc-500">{new Date(p.date + "T00:00:00Z").toLocaleString("en-IN", { month: "short", timeZone: "UTC" })}</div>
            <div className="text-lg font-semibold leading-tight tabular-nums">{p.date.slice(8)}</div>
          </div>
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate font-medium">{p.merchant} <span className="font-normal text-zinc-500">· {p.category}</span></p>
            <p className="text-xs text-zinc-500">
              {p.monthsAway <= 0 ? "Due this month" : `In ${p.monthsAway} month${p.monthsAway === 1 ? "" : "s"}`}
              {p.monthsAway > 1 ? ` · set aside ${formatRupees(p.setAsidePerMonth)} a month` : ""}
              {p.basis === "likely-yearly" ? " · yearly-type payment" : ""}
            </p>
          </div>
          <div className="text-right text-sm font-semibold tabular-nums">{formatRupees(p.amount)}</div>
        </li>
      ))}
    </ol>
  );
}
