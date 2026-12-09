/**
 * Feature roadmap contract shared by the backend registry and the frontend brewery dashboard.
 *
 * shipped  – merged into main and usable in the product
 * brewing  – actively being built on a feature branch
 * next     – the next thing to start; nothing written yet
 * planned  – on the build plan, not started
 * idea     – brainstormed, not yet on the build plan; excluded from progress numbers
 */
export const FEATURE_STATUSES = ["shipped", "brewing", "next", "planned", "idea"] as const;
export type FeatureStatus = (typeof FEATURE_STATUSES)[number];

export interface Phase {
  id: 1 | 2 | 3 | 4;
  name: string;
  goal: string;
}

export interface FeatureTask {
  label: string;
  done: boolean;
}

export interface Feature {
  /** Stable kebab-case id. Also used as the anchor in docs/FEATURE_LOG.md. */
  id: string;
  phase: Phase["id"];
  name: string;
  summary: string;
  status: FeatureStatus;
  /** Steps for brewing features; drives the progress bar. */
  tasks?: FeatureTask[];
  /** Page where a shipped feature can be used. */
  href?: string;
  /** ISO date the feature was merged into main. */
  shippedOn?: string;
}

export interface Roadmap {
  phases: Phase[];
  features: Feature[];
  counts: Record<FeatureStatus, number>;
  /** Features on the build plan (everything except ideas). */
  total: number;
  /** Shipped share of the build plan, 0–100. */
  percentShipped: number;
}

/** Progress of a feature, 0–100. Shipped is 100; brewing is the share of tasks done. */
export function featureProgress(f: Feature): number {
  if (f.status === "shipped") return 100;
  if (f.status !== "brewing" || !f.tasks?.length) return 0;
  return Math.round((f.tasks.filter((t) => t.done).length / f.tasks.length) * 100);
}
