import { getRoadmap } from "@/backend/features/registry";
import { getProjectStatus } from "@/backend/status/projectStatus";
import { StatusCafe } from "@/frontend/components/StatusCafe";

/** Re-read docs/PROJECT_STATUS.md on every request. */
export const dynamic = "force-dynamic";

export default function StatusPage() {
  return <StatusCafe doc={getProjectStatus()} roadmap={getRoadmap()} />;
}
