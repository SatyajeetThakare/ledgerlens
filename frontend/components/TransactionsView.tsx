import Link from "next/link";
import type { Account } from "@/backend/db/schema";
import type { listTransactions, paymentCards, paymentsByPayee } from "@/backend/queries/transactions";
import { formatMoney } from "@/shared/money";
import { button, input } from "../ui";
import { CategoryIcon } from "./icons";
import { PaymentCards } from "./PaymentCards";
import { PayeeLine } from "./PayeeLine";
import { PayeeList } from "./PayeeList";
import type { CategoryOption } from "./spending/TxnActions";

type ListResult = ReturnType<typeof listTransactions>;
type Props = {
  /** One of the three: payments as group and category cards, a page of them by date, or totals per payee. */
  grouped: ReturnType<typeof paymentCards> | null;
  list: ListResult | null;
  payees: ReturnType<typeof paymentsByPayee> | null;
  categories: CategoryOption[];
  accounts: Account[];
  /** Raw search params, used to keep the filter form and pager in sync with the URL. */
  params: Record<string, string>;
};

const VIEWS = [["category", "By category"], ["payee", "By payee"], ["date", "By date"]] as const;

export function TransactionsView({ grouped, list, payees, categories, accounts, params }: Props) {
  const view = grouped ? "category" : payees ? "payee" : "date";
  const totals = (grouped ?? list ?? payees)!.totals;
  const filters = Object.fromEntries(Object.entries(params).filter(([k]) => k !== "page"));
  const href = (change: Record<string, string>) => `?${new URLSearchParams(Object.entries({ ...filters, ...change }).filter(([, v]) => v !== ""))}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Payments</h1>
        <nav aria-label="View" className="flex gap-1 rounded-full border border-zinc-800 bg-zinc-900 p-1 text-sm">
          {VIEWS.map(([id, label]) => (
            <Link key={id} href={href({ view: id, group: "", cat: "" })} aria-current={id === view ? "page" : undefined}
              className={`rounded-full px-4 py-1.5 transition-colors ${id === view ? "bg-white text-zinc-900" : "text-zinc-400 hover:bg-zinc-800"}`}>{label}</Link>
          ))}
        </nav>
      </div>
      {/* Keyed so the fields follow the URL when a link changes the filters. */}
      <form key={JSON.stringify(filters)} className="flex flex-wrap items-end gap-2">
        <input type="hidden" name="view" value={view} />
        {grouped && params.group && <input type="hidden" name="group" value={params.group} />}
        {grouped && params.cat && <input type="hidden" name="cat" value={params.cat} />}
        {params.payee && <input type="hidden" name="payee" value={params.payee} />}
        <select name="accountId" aria-label="Account" defaultValue={params.accountId ?? ""} className={input}>
          <option value="">All accounts</option>
          {accounts.map((a) => <option key={a.id} value={a.id}>{a.nickname || a.bank} {a.last4 ?? ""}</option>)}
        </select>
        <select name="category" aria-label="Category" defaultValue={params.category ?? ""} className={input}>
          <option value="">All categories</option>
          <option value="none">Needs a category</option>
          {[...categories].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <input type="date" name="from" aria-label="From" defaultValue={params.from} className={input} />
        <input type="date" name="to" aria-label="To" defaultValue={params.to} className={input} />
        <select name="direction" aria-label="Direction" defaultValue={params.direction ?? ""} className={input}>
          <option value="">In and out</option>
          <option value="debit">Money out</option>
          <option value="credit">Money in</option>
        </select>
        <input name="q" aria-label="Search description" placeholder="Search description" defaultValue={params.q} className={input} />
        <button className={button}>Filter</button>
      </form>

      {params.payee && (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full border border-emerald-400/50 bg-emerald-400/10 px-3 py-1 text-emerald-200">Paid to or from: {params.payee}</span>
          <Link href={href({ payee: "" })} className="text-zinc-400 hover:text-white">Show everyone</Link>
        </p>
      )}
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        {totals.count.toLocaleString("en-IN")} payment{totals.count === 1 ? "" : "s"} · out {formatMoney(-totals.debits)} · in {formatMoney(totals.credits)}
      </p>

      {totals.count === 0 && <p className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 text-sm text-zinc-400">No payments match. Try a wider date range or fewer filters.</p>}
      {grouped && totals.count > 0 && <PaymentCards sections={grouped.sections} group={params.group} cat={params.cat} categories={categories} href={href} />}
      {payees && totals.count > 0 && <PayeeList payees={payees.payees} href={(name) => href({ view: "date", payee: name, group: "", cat: "" })} />}
      {list && totals.count > 0 && <PaymentList list={list} pageHref={(p) => href({ page: String(p) })} />}
    </div>
  );
}

function PaymentList({ list: { rows, totals, page, pageSize }, pageHref }: { list: ListResult; pageHref: (page: number) => string }) {
  const pages = Math.max(1, Math.ceil(totals.count / pageSize));
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-zinc-800/70 overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80 text-sm">
        {rows.map((t) => (
          <li key={t.id} className={`flex items-center gap-4 px-4 py-3 transition-colors hover:bg-zinc-800/50 ${t.excluded ? "opacity-50" : ""}`}>
            <CategoryIcon name={t.category ?? ""} glow />
            <div className="min-w-0 flex-1">
              <PayeeLine payee={t.payee} fallback={t.merchant ?? (t.descriptionClean || t.descriptionRaw)} description={t.descriptionRaw} />
            </div>
            <div className="hidden w-48 text-xs text-zinc-400 sm:block">
              <p className="truncate">{t.category ?? "Needs a category"}{t.excluded ? " · excluded" : ""}</p>
              <p className="text-zinc-500">{t.txnDate} · {t.bank} {t.last4}</p>
            </div>
            <div className="min-w-28 text-right tabular-nums sm:min-w-40">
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
