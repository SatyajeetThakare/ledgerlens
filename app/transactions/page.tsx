import Link from "next/link";
import { asc } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { accounts } from "@/lib/db/schema";
import { formatMoney } from "@/lib/parsers/money";
import { listTransactions, TransactionFilters } from "@/lib/queries/transactions";

export const dynamic = "force-dynamic";

const input = "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const params = await searchParams;
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== ""));
  const filters = TransactionFilters.catch(TransactionFilters.parse({})).parse(clean);
  const db = getDb();
  const { rows, totals, page, pageSize } = listTransactions(db, filters);
  const accountList = db.select().from(accounts).orderBy(asc(accounts.id)).all();
  const pages = Math.max(1, Math.ceil(totals.count / pageSize));
  const pageHref = (p: number) => `?${new URLSearchParams({ ...clean, page: String(p) })}`;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Transactions</h1>
      <form className="flex flex-wrap items-end gap-2">
        <select name="accountId" defaultValue={params.accountId ?? ""} className={input}>
          <option value="">All accounts</option>
          {accountList.map((a) => <option key={a.id} value={a.id}>{a.nickname || a.bank} {a.last4 ?? ""}</option>)}
        </select>
        <input type="date" name="from" defaultValue={params.from} className={input} />
        <input type="date" name="to" defaultValue={params.to} className={input} />
        <select name="direction" defaultValue={params.direction ?? ""} className={input}>
          <option value="">In and out</option>
          <option value="debit">Money out</option>
          <option value="credit">Money in</option>
        </select>
        <input name="q" placeholder="Search description" defaultValue={params.q} className={input} />
        <button className="rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-white dark:text-zinc-900">Filter</button>
      </form>

      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {totals.count.toLocaleString("en-IN")} transactions · out {formatMoney(-totals.debits)} · in {formatMoney(totals.credits)}
      </p>

      <table className="w-full text-sm">
        <thead className="text-left text-zinc-500">
          <tr><th className="py-2">Date</th><th>Description</th><th>Type</th><th>Account</th><th className="text-right">Amount</th><th className="text-right">Balance</th></tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id} className="border-t border-zinc-200 dark:border-zinc-800">
              <td className="whitespace-nowrap py-2">{t.txnDate}</td>
              <td>
                <div>{t.descriptionClean || t.descriptionRaw}</div>
                <div className="text-xs text-zinc-500">{t.descriptionRaw}</div>
              </td>
              <td className="text-zinc-500">{t.txnType}</td>
              <td>{t.bank}</td>
              <td className={`text-right tabular-nums ${t.amount < 0 ? "" : "text-emerald-600"}`}>{formatMoney(t.amount, t.currency)}</td>
              <td className="text-right tabular-nums text-zinc-500">{t.balanceAfter === null ? "" : formatMoney(t.balanceAfter, t.currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>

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
