import Link from "next/link";
import type { Account } from "@/backend/db/schema";
import type { listTransactions } from "@/backend/queries/transactions";
import { formatMoney } from "@/shared/money";
import { button, input } from "../ui";
import { CategoryIcon } from "./icons";

type Props = {
  result: ReturnType<typeof listTransactions>;
  accounts: Account[];
  /** Raw search params, used to keep the filter form and pager in sync with the URL. */
  params: Record<string, string>;
};

export function TransactionsView({ result, accounts, params }: Props) {
  const { rows, totals, page, pageSize } = result;
  const pages = Math.max(1, Math.ceil(totals.count / pageSize));
  const pageHref = (p: number) => `?${new URLSearchParams({ ...params, page: String(p) })}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Payments</h1>
      <form className="flex flex-wrap items-end gap-2">
        <select name="accountId" defaultValue={params.accountId ?? ""} className={input}>
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || a.bank} {a.last4 ?? ""}</option>)}
        </select>
        <input type="date" name="from" defaultValue={params.from} className={input} />
        <input type="date" name="to" defaultValue={params.to} className={input} />
        <select name="direction" defaultValue={params.direction ?? ""} className={input}>
          <option value="">In and out</option>
          <option value="debit">Money out</option>
          <option value="credit">Money in</option>
        </select>
        <input name="q" placeholder="Search description" defaultValue={params.q} className={input} />
        <button className={button}>Filter</button>
      </form>

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {totals.count.toLocaleString("en-IN")} transactions · out {formatMoney(-totals.debits)} · in {formatMoney(totals.credits)}
      </p>

      <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80 text-sm">
        {rows.map((t) => (
          <li key={t.id} className={`flex items-center gap-4 px-4 py-3 transition-colors hover:bg-zinc-800/50 ${t.excluded ? "opacity-50" : ""}`}>
            <CategoryIcon name={t.category ?? ""} glow />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{t.merchant ?? (t.descriptionClean || t.descriptionRaw)}</p>
              <p className="truncate text-xs text-zinc-500" title={t.descriptionRaw}>{t.descriptionRaw || "No description in the statement"}</p>
            </div>
            <div className="hidden w-48 text-xs text-zinc-400 sm:block">
              <p className="truncate">{t.category ?? "Needs a category"}{t.excluded ? " · excluded" : ""}</p>
              <p className="text-zinc-500">{t.txnDate} · {t.bank} {t.last4}</p>
            </div>
            <div className="text-right tabular-nums">
              <p className={t.amount < 0 ? "" : "text-emerald-400"}>{t.amount > 0 ? "+" : ""}{formatMoney(t.amount, t.currency)}</p>
              <p className="text-xs text-zinc-500">{t.balanceAfter === null ? "" : `balance ${formatMoney(t.balanceAfter, t.currency)}`}</p>
            </div>
          </li>
        ))}
      </ul>

      {pages > 1 && (
        <div className="flex gap-4 text-sm">
          {page > 1 && <Link href={pageHref(page - 1)}>Previous</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link href={pageHref(page + 1)}>Next</Link>}
        </div>
      )}
    </div>
  );
}
