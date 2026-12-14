import type { Overview } from "@/backend/queries/overview";

/** Statements imported so far, newest first, with their balance check. Shown on the Import page. */
export function RecentImports({ imports }: { imports: Overview["recentImports"] }) {
  if (imports.length === 0) return null;
  return (
    <section aria-labelledby="imports-title" className="mx-auto max-w-3xl space-y-3">
      <h2 id="imports-title" className="font-semibold">Imported so far</h2>
      <ul className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white text-sm dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        {imports.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
            <span className="min-w-0">
              <span className="block truncate font-medium">{s.fileName}</span>
              <span className="text-xs text-zinc-500">{s.bank} · {s.periodStart} to {s.periodEnd} · {s.rowsImported} new{s.rowsDuplicate ? `, ${s.rowsDuplicate} already here` : ""}</span>
            </span>
            <span className={`text-xs ${s.balanceCheck === "mismatch" ? "text-red-600" : "text-zinc-500"}`}>
              {s.balanceCheck === "ok" ? "✓ balance matches" : s.balanceCheck === "mismatch" ? `▲ balance off${s.balanceNote ? `: ${s.balanceNote}` : ""}` : "no balance to check"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
