import Link from "next/link";
import type { PayeeTotal } from "@/backend/queries/transactions";
import { formatRupees } from "@/shared/money";
import { CategoryIcon } from "./icons";

/** Everyone you paid or were paid by, biggest first. A row opens their payments by date. */
export function PayeeList({ payees, href }: { payees: PayeeTotal[]; href: (name: string) => string }) {
  const max = Math.max(1, ...payees.map((p) => p.out + p.in));
  return (
    <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
      {payees.map((p) => (
        <li key={p.name}>
          <Link href={href(p.name)} className="flex items-center gap-4 px-4 py-3 outline-none transition-colors hover:bg-zinc-800/60 focus-visible:bg-zinc-800">
            <CategoryIcon name={p.categories[0] ?? ""} glow className="h-7 w-7" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{p.name}{!p.exact && <span className="ml-2 text-xs font-normal text-zinc-500">(no name in the statement)</span>}</span>
              <span className="block truncate text-xs text-zinc-500">
                {[p.channel, p.via, `${p.count} payment${p.count === 1 ? "" : "s"}`, `last ${p.lastDate}`, p.categories.slice(0, 2).join(", ")].filter(Boolean).join(" · ")}
              </span>
              <span aria-hidden className="mt-1.5 block h-1 overflow-hidden rounded-full bg-zinc-800">
                <span className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" style={{ width: `${((p.out + p.in) / max) * 100}%` }} />
              </span>
            </span>
            <span className="min-w-24 text-right text-sm font-semibold tabular-nums">
              {p.out > 0 && formatRupees(p.out)}
              {p.out > 0 && p.in > 0 && <br />}
              {p.in > 0 && <span className="text-emerald-400">+{formatRupees(p.in)}</span>}
              {p.out === 0 && p.in === 0 && <span className="text-zinc-500">excluded</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
