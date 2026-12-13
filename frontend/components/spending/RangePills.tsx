import Link from "next/link";
import type { Range } from "@/shared/analysis";

/** Period choices that fit the data you have: a few days of data gets "All", a year gets months, 90 days and more. */
export function RangePills({ presets, current, href }: { presets: Range[]; current: string; href: (preset: string) => string }) {
  return (
    <nav aria-label="Period" className="flex flex-wrap gap-1 rounded-full border border-zinc-200 bg-white p-1 text-sm dark:border-zinc-800 dark:bg-zinc-900">
      {presets.map((p) => (
        <Link key={p.preset} href={href(p.preset)} aria-current={p.preset === current ? "page" : undefined}
          className={`rounded-full px-3 py-1 transition-colors ${p.preset === current
            ? "bg-zinc-900 text-white dark:bg-white dark:text-zinc-900"
            : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"}`}>
          {p.label}
        </Link>
      ))}
    </nav>
  );
}
