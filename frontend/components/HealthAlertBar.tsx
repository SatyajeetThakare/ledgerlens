import Link from "next/link";
import type { HealthReport } from "@/shared/health";

/** Shown under the nav on every page when a privacy, AI or data check is off. Silent when all is well. */
export function HealthAlertBar({ report }: { report: HealthReport }) {
  const issues = report.checks.filter((c) => c.severity !== "ok");
  if (issues.length === 0) return null;
  const error = report.counts.error > 0;
  return (
    <div
      role="alert"
      className={`border-b ${error ? "border-red-500/40 bg-red-50 text-red-900 dark:bg-red-950/40 dark:text-red-200" : "border-amber-500/40 bg-amber-50 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200"}`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-sm">
        <span className="font-semibold">{error ? "Privacy alert" : `${issues.length} thing${issues.length === 1 ? "" : "s"} to look at`}</span>
        <span className="min-w-0 flex-1 truncate">{issues.map((c) => c.title).join(" · ")}</span>
        <Link href="/health" className="font-medium underline underline-offset-2">Review</Link>
      </div>
    </div>
  );
}

/** Coloured dot for the Health nav link. */
export function HealthDot({ report }: { report: HealthReport }) {
  const color = report.counts.error ? "bg-red-500" : report.counts.warning ? "bg-amber-500" : "bg-emerald-500";
  const label = report.counts.error ? "errors" : report.counts.warning ? "warnings" : "all clear";
  return <span className={`ml-1.5 inline-block h-2 w-2 rounded-full align-middle ${color}`} aria-label={label} />;
}
