import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db/client";
import { accounts, statements, transactions } from "@/lib/db/schema";
import { formatMoney } from "@/lib/parsers/money";

export const dynamic = "force-dynamic";

export default function Overview() {
  const db = getDb();
  const stats = db
    .select({
      count: sql<number>`count(*)`,
      first: sql<string | null>`min(${transactions.txnDate})`,
      last: sql<string | null>`max(${transactions.txnDate})`,
      out: sql<number>`coalesce(sum(case when ${transactions.amount} < 0 then -${transactions.amount} end), 0)`,
      in: sql<number>`coalesce(sum(case when ${transactions.amount} > 0 then ${transactions.amount} end), 0)`,
    })
    .from(transactions)
    .get()!;
  const recent = db
    .select({ s: statements, bank: accounts.bank })
    .from(statements)
    .innerJoin(accounts, eq(accounts.id, statements.accountId))
    .orderBy(desc(statements.id))
    .limit(10)
    .all();

  if (stats.count === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
        <h1 className="text-xl font-semibold">No transactions yet</h1>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">Import a CSV statement to get started.</p>
        <Link href="/import" className="mt-4 inline-block rounded-md bg-zinc-900 px-4 py-2 text-sm text-white dark:bg-white dark:text-zinc-900">
          Import statements
        </Link>
      </div>
    );
  }

  const tiles = [
    { label: "Transactions", value: stats.count.toLocaleString("en-IN") },
    { label: "Period", value: `${stats.first} to ${stats.last}` },
    { label: "Money out", value: formatMoney(stats.out) },
    { label: "Money in", value: formatMoney(stats.in) },
  ];

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">Overview</h1>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="text-xs uppercase tracking-wide text-zinc-500">{t.label}</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">{t.value}</div>
          </div>
        ))}
      </div>
      <section>
        <h2 className="mb-3 font-semibold">Recent imports</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-zinc-500">
            <tr><th className="py-2">File</th><th>Bank</th><th>Period</th><th className="text-right">Rows</th><th>Balance check</th></tr>
          </thead>
          <tbody>
            {recent.map(({ s, bank }) => (
              <tr key={s.id} className="border-t border-zinc-200 dark:border-zinc-800">
                <td className="py-2">{s.fileName}</td>
                <td>{bank}</td>
                <td>{s.periodStart} to {s.periodEnd}</td>
                <td className="text-right tabular-nums">{s.rowsImported} new, {s.rowsDuplicate} dup</td>
                <td className={s.balanceCheck === "mismatch" ? "text-red-600" : ""}>{s.balanceCheck}{s.balanceNote ? `: ${s.balanceNote}` : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
