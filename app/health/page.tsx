import { recentAiCalls } from "@/backend/ai/audit";
import { getDb } from "@/backend/db/client";
import { runHealthChecks } from "@/backend/health/checks";
import { HealthView } from "@/frontend/components/HealthView";

export const dynamic = "force-dynamic";

/** Always a fresh run (no cache) so "Review" shows the current state. */
export default async function HealthPage() {
  return <HealthView report={await runHealthChecks({ db: getDb() })} calls={recentAiCalls()} />;
}
