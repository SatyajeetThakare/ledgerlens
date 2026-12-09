import { getDb } from "@/backend/db/client";
import { getRoadmap } from "@/backend/features/registry";
import { getOverview } from "@/backend/queries/overview";
import { BrewerySummary } from "@/frontend/components/BrewerySummary";
import { OverviewView } from "@/frontend/components/OverviewView";

export const dynamic = "force-dynamic";

export default function OverviewPage() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="overview-title" className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Your local-first finance workspace
        </p>
        <h1 id="overview-title" className="text-3xl font-semibold">LedgerLens overview</h1>
        <p className="max-w-2xl text-sm text-zinc-600 dark:text-zinc-400">
          See what is ready today and what is brewing next.
        </p>
      </section>
      <BrewerySummary roadmap={getRoadmap()} />
      <OverviewView overview={getOverview(getDb())} />
    </div>
  );
}
