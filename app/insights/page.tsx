import { getDb } from "@/backend/db/client";
import { getInsights } from "@/backend/insights/service";
import { InsightsView } from "@/frontend/components/spending/InsightsView";

export const dynamic = "force-dynamic";

export default function InsightsPage() {
  return <InsightsView ins={getInsights(getDb())} />;
}
