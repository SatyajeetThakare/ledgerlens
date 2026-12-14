import { getDb } from "@/backend/db/client";
import { getRoadmap } from "@/backend/features/registry";
import { getInsights, getSummary } from "@/backend/insights/service";
import { RoadmapLine } from "@/frontend/components/RoadmapLine";
import { CalmOverview } from "@/frontend/components/spending/CalmOverview";

export const dynamic = "force-dynamic";

export default async function OverviewPage({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { range, from, to } = await searchParams;
  const db = getDb();
  return (
    <div className="space-y-12">
      <CalmOverview summary={getSummary(db, { range, from, to })} insights={getInsights(db)} />
      <RoadmapLine roadmap={getRoadmap()} />
    </div>
  );
}
