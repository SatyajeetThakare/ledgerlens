import Link from "next/link";
import { featureProgress, type Roadmap } from "@/shared/features";
import styles from "./FeatureBrewery.module.css";

/** Compact roadmap strip for the overview: shipped share, what is brewing, what is next. */
export function BrewerySummary({ roadmap }: { roadmap: Roadmap }) {
  const { features, counts, total, percentShipped } = roadmap;
  const brewing = features.filter((f) => f.status === "brewing");
  const next = features.filter((f) => f.status === "next");

  return (
    <section aria-labelledby="brewery-summary-title" className={`${styles.brewery} rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700 dark:text-emerald-400">Feature brewery</p>
          <h2 id="brewery-summary-title" className="mt-1 font-semibold">
            {counts.shipped} of {total} features shipped · {counts.brewing} brewing
          </h2>
        </div>
        <Link href="/features" className="text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">
          Open the brewery →
        </Link>
        <Link href="/status" className="text-sm font-medium text-amber-700 hover:underline dark:text-amber-400">
          Status café →
        </Link>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800" role="progressbar" aria-valuenow={percentShipped} aria-valuemin={0} aria-valuemax={100} aria-label="Features shipped">
        <div className={`${styles.progress} h-full rounded-full bg-emerald-500`} style={{ width: `${percentShipped}%` }} />
      </div>
      <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
        {brewing.length > 0
          ? `Brewing: ${brewing.map((f) => `${f.name} (${featureProgress(f)}%)`).join(", ")}.`
          : "Nothing is brewing right now."}
        {next.length > 0 && ` Up next: ${next.map((f) => f.name).join(", ")}.`}
      </p>
    </section>
  );
}
