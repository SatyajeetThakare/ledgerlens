import Link from "next/link";
import type { CategoryTotal } from "@/shared/analysis";
import { formatRupees } from "@/shared/money";
import m from "./motion.module.css";

/** Above a category's usual when 25% and ₹1,000 over it (never for categories you usually spend nothing on: those are one-offs). The amber chip always carries text, never color alone. */
export const isAboveUsual = (c: Pick<CategoryTotal, "spend" | "usual">) => c.usual !== null && c.usual > 0 && c.spend > c.usual * 1.25 && c.spend - c.usual > 100_000;

/** Every category in the period, biggest first. Each row opens that category's detail page. */
export function CategoryBars({ categories, href }: { categories: CategoryTotal[]; href: (id: number | null) => string }) {
  const max = Math.max(1, ...categories.map((c) => c.spend));
  return (
    <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {categories.map((c, i) => (
        <li key={c.categoryId ?? "none"} className={m.rise} style={{ animationDelay: `${Math.min(i * 40, 600)}ms` }}>
          <Link href={href(c.categoryId)} className="group -mx-2 grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 rounded-md px-2 py-2.5 hover:bg-zinc-50 dark:hover:bg-zinc-800/60">
            <span className="flex min-w-0 items-center gap-2 text-sm">
              <span className="truncate font-medium group-hover:underline">{c.name}</span>
              {c.categoryId === null && <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">needs a category</span>}
              {isAboveUsual(c) && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-300">
                  ▲ above usual {formatRupees(c.usual!)}
                </span>
              )}
            </span>
            <span className="text-right text-sm tabular-nums">
              {formatRupees(c.spend)} <span className="text-zinc-400">· {Math.round(c.share * 100)}%</span>
            </span>
            <span className="col-span-2 flex items-center gap-3">
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                <span className={`${m.growX} block h-full rounded-full ${c.categoryId === null ? "bg-zinc-400" : "bg-emerald-600 dark:bg-emerald-500"}`}
                  style={{ width: `${(c.spend / max) * 100}%`, animationDelay: `${Math.min(i * 40, 600) + 120}ms` }} />
              </span>
              <span className="w-24 text-right text-xs text-zinc-500">{c.count} payment{c.count === 1 ? "" : "s"}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
