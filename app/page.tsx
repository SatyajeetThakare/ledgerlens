import { getDb } from "@/backend/db/client";
import { getRoadmap } from "@/backend/features/registry";
import { getInsights, getSummary } from "@/backend/insights/service";
import { getOverview } from "@/backend/queries/overview";
import { BrewerySummary } from "@/frontend/components/BrewerySummary";
import { OverviewView } from "@/frontend/components/OverviewView";
import { SpendingDashboard } from "@/frontend/components/spending/SpendingDashboard";

export const dynamic = "force-dynamic";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { range, from, to } = await searchParams;
  const db = getDb();
  return (
    <div className="space-y-10">
      <section aria-labelledby="overview-title" className="space-y-2">
        <p className="text-sm font-medium uppercase tracking-wide text-emerald-700 dark:text-emerald-400">
          Your local-first finance workspace
        </p>
        <h1 id="overview-title" className="text-3xl font-semibold">LedgerLens overview</h1>
      </section>
      <SpendingDashboard summary={getSummary(db, { range, from, to })} insights={getInsights(db)} />
      <BrewerySummary roadmap={getRoadmap()} />
      <OverviewView overview={getOverview(db)} />
    </div>
  );
}
