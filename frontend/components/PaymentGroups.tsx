import Link from "next/link";
import type { PaymentGroup, PaymentSection } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import { categoryHue } from "../ui";
import { CategoryIcon } from "./icons";
import { TxnActions, type CategoryOption } from "./spending/TxnActions";
import b from "./spending/board.module.css";

const TITLES: Record<PaymentSection["id"], string> = { spending: "Spending", income: "Money in", investment: "Investments", transfer: "Transfers between accounts and card bills" };

type Props = {
  sections: PaymentSection[];
  categories: CategoryOption[];
  /** The by-date list for one category, for groups too long to show here. */
  allHref: (category: string, direction?: "debit" | "credit") => string;
};

/** Payments under their categories, biggest first. A category opens to show its payments. */
export function PaymentGroups({ sections, categories, allHref }: Props) {
  return (
    <div className="space-y-8">
      {sections.map((s) => (
        <section key={s.id}>
          <h2 className="mb-3 flex items-baseline justify-between gap-4 px-1 text-sm">
            <span className="font-semibold">{TITLES[s.id]}</span>
            <Amounts out={s.out} in={s.in} className="text-zinc-400" />
          </h2>
          <div className="divide-y divide-zinc-800/70 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
            {s.groups.map((g) => (
              <Group key={g.categoryId ?? "none"} g={g} categories={categories}
                allHref={allHref(String(g.categoryId ?? "none"), s.id === "spending" ? "debit" : s.id === "income" && !g.out ? "credit" : undefined)} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Amounts({ out, in: received, className = "" }: { out: number; in: number; className?: string }) {
  return (
    <span className={`text-right tabular-nums ${className}`}>
      {(out > 0 || received === 0) && formatRupees(out)}
      {out > 0 && received > 0 && " · "}
      {received > 0 && <span className="text-emerald-400">+{formatRupees(received)}</span>}
    </span>
  );
}

function Group({ g, categories, allHref }: { g: PaymentGroup; categories: CategoryOption[]; allHref: string }) {
  const percent = g.share * 100;
  return (
    <details className={`${b.fold} group`}>
      <summary className="flex cursor-pointer list-none items-center gap-4 px-4 py-3.5 outline-none transition-colors hover:bg-zinc-800/50 focus-visible:bg-zinc-800 [&::-webkit-details-marker]:hidden">
        <span className={`${b.swatch} flex h-11 w-11 shrink-0 items-center justify-center rounded-xl`} style={{ "--hue": categoryHue(g.categoryId), "--angle": "35deg" } as React.CSSProperties}>
          <CategoryIcon name={g.categoryId === null ? "" : g.name} glow />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{g.name}</span>
          <span className="block text-xs text-zinc-500">
            {g.count} payment{g.count === 1 ? "" : "s"}{g.excluded > 0 ? ` · ${g.excluded} excluded, not in the total` : ""}
          </span>
          <span aria-hidden className="mt-2 block h-1 overflow-hidden rounded-full bg-zinc-800">
            <span className="block h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400" style={{ width: `${percent}%` }} />
          </span>
        </span>
        <span className="min-w-24 text-right sm:min-w-32">
          <Amounts out={g.out} in={g.in} className="block text-sm font-semibold" />
          <span className="block text-xs text-zinc-500">{percent > 0 && percent < 1 ? "under 1" : Math.round(percent)}%</span>
        </span>
        <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-300 group-open:rotate-180 motion-reduce:transition-none" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      </summary>
      <ul className="divide-y divide-zinc-800/50 border-t border-zinc-800/70 bg-zinc-950/40 px-4">
        {g.payments.map((t) => (
          <li key={t.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${t.excluded ? "opacity-50" : ""}`}>
            <span className="min-w-40 flex-1">
              <span className="block truncate text-sm font-medium" title={t.description}>{t.merchant}</span>
              <span className="block text-xs text-zinc-500">{t.date} · {t.account}{t.excluded ? " · excluded" : ""}</span>
            </span>
            <TxnActions id={t.id} merchant={t.merchant} categoryId={g.categoryId} excluded={t.excluded} categories={categories} />
            <span className={`ml-auto w-28 text-right text-sm font-semibold tabular-nums ${t.amount > 0 ? "text-emerald-400" : ""}`}>{t.amount > 0 ? "+" : ""}{formatMoney(Math.abs(t.amount))}</span>
          </li>
        ))}
        {g.count > g.payments.length && (
          <li className="py-3 text-sm"><Link href={allHref} className="text-emerald-400 hover:underline">Show all {g.count} payments</Link> <span className="text-zinc-500">(latest {g.payments.length} shown here)</span></li>
        )}
      </ul>
    </details>
  );
}
