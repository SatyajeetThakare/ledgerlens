import { pendingMerchants } from "@/backend/categorize/aiCategorize";
import { getDb } from "@/backend/db/client";
import { getReviewQueue, listCategories } from "@/backend/insights/service";
import { ReviewView } from "@/frontend/components/spending/ReviewView";

export const dynamic = "force-dynamic";

export default function ReviewPage() {
  const db = getDb();
  const categories = listCategories(db).map(({ id, name, kind }) => ({ id, name, kind }));
  return <ReviewView groups={getReviewQueue(db)} pendingForAi={pendingMerchants(db)} categories={categories} />;
}
