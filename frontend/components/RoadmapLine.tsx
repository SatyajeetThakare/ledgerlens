import Link from "next/link";
import type { Roadmap } from "@/shared/features";

/** The overview's roadmap strip, kept to one quiet line: how much of the plan is shipped, with links to the details. */
export function RoadmapLine({ roadmap: { counts, total, percentShipped } }: { roadmap: Roadmap }) {
  return (
    <aside aria-label="Roadmap" className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-zinc-200 pt-5 text-xs text-zinc-500 dark:border-zinc-800">
      <span>LedgerLens roadmap · {counts.shipped} of {total} features shipped{counts.brewing ? ` · ${counts.brewing} brewing` : ""}</span>
      <span className="h-1 w-24 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" role="progressbar" aria-valuenow={percentShipped} aria-valuemin={0} aria-valuemax={100} aria-label="Features shipped">
        <span className="block h-full rounded-full bg-emerald-500" style={{ width: `${percentShipped}%` }} />
      </span>
      <Link href="/features" className="hover:text-zinc-900 dark:hover:text-white">Features →</Link>
      <Link href="/status" className="hover:text-zinc-900 dark:hover:text-white">Status →</Link>
    </aside>
  );
}
