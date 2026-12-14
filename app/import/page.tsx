import { getDb } from "@/backend/db/client";
import { getOverview } from "@/backend/queries/overview";
import { ImportForm } from "@/frontend/components/ImportForm";
import { RecentImports } from "@/frontend/components/RecentImports";

export const dynamic = "force-dynamic";

export default function ImportPage() {
  return (
    <div className="space-y-12">
      <ImportForm />
      <RecentImports imports={getOverview(getDb()).recentImports} />
    </div>
  );
}
