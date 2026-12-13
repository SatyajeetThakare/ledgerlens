import Link from "next/link";
import type { Overview } from "@/backend/queries/overview";
import { formatMoney } from "@/shared/money";
import { button, card } from "../ui";

export function OverviewView({ overview: { stats, recentImports } }: { overview: Overview }) {
  const tiles = [
    { label: "Transactions", value: stats.count.toLocaleString("en-IN") },
    { label: "Period", value: stats.first && stats.last ? `${stats.first} to ${stats.last}` : "No data yet" },
    { label: "Money out", value: formatMoney(stats.out) },
    { label: "Money in", value: formatMoney(stats.in) },
  ];

  return (
    <>
      <section aria-label="Your finance data">
        <h2 className="mb-3 font-semibold">Your data</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {tiles.map((tile) => (
            <div key={tile.label} className={card}>
              <div className="text-xs uppercase tracking-wide text-zinc-500">{tile.label}</div>
              <div className="mt-1 text-lg font-semibold tabular-nums">{tile.value}</div>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="imports-title">
        <h2 id="imports-title" className="mb-3 font-semibold">Recent imports</h2>
        {recentImports.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700">
            <p className="text-sm text-zinc-600 dark:text-zinc-400">No transactions yet. Import a CSV statement to get started.</p>
            <Link href="/import" className={`${button} mt-3 inline-block`}>Import statements</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-zinc-500">
                <tr><th className="py-2">File</th><th>Bank</th><th>Period</th><th className="text-right">Rows</th><th className="pl-4">Balance check</th></tr>
              </thead>
              <tbody>
                {recentImports.map((s) => (
                  <tr key={s.id} className="border-t border-zinc-200 dark:border-zinc-800">
                    <td className="py-2">{s.fileName}</td>
                    <td>{s.bank}</td>
                    <td>{s.periodStart} to {s.periodEnd}</td>
                    <td className="text-right tabular-nums">{s.rowsImported} new, {s.rowsDuplicate} dup</td>
                    <td className={`pl-4 ${s.balanceCheck === "mismatch" ? "text-red-600" : ""}`}>
                      {s.balanceCheck}{s.balanceNote ? `: ${s.balanceNote}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
