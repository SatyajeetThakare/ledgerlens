import { FEATURE_STATUSES, type Feature, type FeatureStatus, type Phase, type Roadmap } from "@/shared/features";

/**
 * Single source of truth for the feature roadmap. The brewery dashboard (/features), the overview strip and
 * /api/features all read from here.
 *
 * When you start a feature: set status "brewing" and list its tasks. When it merges: set "shipped", add
 * shippedOn, and add a `### <date> · <id>` entry to docs/FEATURE_LOG.md (tests/architecture.test.ts checks this).
 * Brainstormed ideas go in with status "idea" so they are never lost; they show on the /status specials board.
 */
export const PHASES: Phase[] = [
  { id: 1, name: "Import", goal: "A full year imports with balances matching" },
  { id: 2, name: "Categorize", goal: "Fewer than 5% of rows need manual review" },
  { id: 3, name: "Analyze", goal: "Every analysis has a page and a test with sample data" },
  { id: 4, name: "Ask", goal: "20 test questions return the right numbers" },
];

export const FEATURES: Feature[] = [
  // Phase 1: Import and store
  {
    id: "foundation",
    phase: 1,
    name: "Project foundation",
    summary: "Next.js scaffold, SQLite schema, migrations and seed categories.",
    status: "shipped",
    shippedOn: "2026-12-06",
  },
  {
    id: "csv-import",
    phase: 1,
    name: "CSV statement import",
    summary: "Bank and card CSVs: header detection, paise amounts, dates, balance check, dedupe.",
    status: "shipped",
    href: "/import",
    shippedOn: "2026-12-06",
  },
  {
    id: "transaction-explorer",
    phase: 1,
    name: "Transaction explorer",
    summary: "Browse, search and filter transactions across accounts.",
    status: "shipped",
    href: "/transactions",
    shippedOn: "2026-12-06",
  },
  {
    id: "overview",
    phase: 1,
    name: "Overview",
    summary: "Totals, period covered and recent imports at a glance.",
    status: "shipped",
    href: "/",
    shippedOn: "2026-12-06",
  },
  {
    id: "feature-brewery",
    phase: 1,
    name: "Feature brewery",
    summary: "This dashboard: what is shipped, brewing and next, joining the product live.",
    status: "shipped",
    href: "/features",
    shippedOn: "2026-12-09",
  },
  {
    id: "status-cafe",
    phase: 1,
    name: "Status café",
    summary: "Project status as a coffee house, read live from docs/PROJECT_STATUS.md.",
    status: "shipped",
    href: "/status",
    shippedOn: "2026-12-09",
  },
  {
    id: "pdf-import",
    phase: 1,
    name: "PDF statement import",
    summary: "Text PDFs rebuilt into rows by position; OCR only for image-only pages.",
    status: "next",
  },

  // Phase 2: Categorize
  {
    id: "local-ai-gateway",
    phase: 2,
    name: "Local AI gateway",
    summary: "One guarded entry point to Ollama on this machine; cloud hosts and cloud models are refused.",
    status: "shipped",
    href: "/health",
    shippedOn: "2026-12-10",
  },
  {
    id: "privacy-health",
    phase: 2,
    name: "Privacy and health alerts",
    summary: "Checks for anything off radar (AI host, cloud keys, telemetry, Ollama, data) with an in-app alert bar.",
    status: "shipped",
    href: "/health",
    shippedOn: "2026-12-10",
  },
  {
    id: "network-guard",
    phase: 2,
    name: "Network guard",
    summary: "Blocks and reports any connection from the app to a non-local server, server side and in the browser.",
    status: "brewing",
    href: "/health",
    tasks: [
      { label: "Server: block non-local TCP connections at startup", done: false },
      { label: "Browser: Content-Security-Policy with violation reports", done: false },
      { label: "Live alert toast and health checks", done: false },
      { label: "Live local AI smoke test", done: false },
    ],
  },
  { id: "merchant-resolution", phase: 2, name: "Merchant resolution", summary: "Alias, fuzzy and embedding match to one canonical merchant.", status: "planned" },
  { id: "seed-rules", phase: 2, name: "Seed rules", summary: "About 150 rules for common Indian merchants and patterns.", status: "planned" },
  { id: "llm-categorization", phase: 2, name: "LLM categorization", summary: "Ollama batches for what rules miss, JSON-schema replies.", status: "planned" },
  { id: "review-queue", phase: 2, name: "Review queue", summary: "Low-confidence rows wait for a human decision.", status: "planned" },
  { id: "correction-learning", phase: 2, name: "Learning from corrections", summary: "Every correction becomes a rule so it never repeats.", status: "planned" },

  // Phase 3: Analyze
  { id: "transfer-detection", phase: 3, name: "Transfer detection", summary: "Own-account moves, card bills and investments excluded from spend.", status: "planned" },
  { id: "recurring-detection", phase: 3, name: "Recurring and one-time", summary: "Cadence from payment gaps; large one-offs set aside.", status: "planned" },
  { id: "unnecessary-score", phase: 3, name: "Unnecessary spend", summary: "Weighted score with reasons; fees always flagged.", status: "planned" },
  { id: "budgets", phase: 3, name: "Budgets", summary: "Per-category monthly budget from your own history.", status: "planned" },
  { id: "spike-detection", phase: 3, name: "Spike months", summary: "Robust z-score per category, explained by top transactions.", status: "planned" },
  { id: "insurance-tracking", phase: 3, name: "Insurance tracking", summary: "Premiums linked to policies: on time, late, missed, changed.", status: "planned" },
  { id: "period-comparisons", phase: 3, name: "Period comparisons", summary: "Any two months, quarters or years side by side.", status: "planned" },

  // Phase 4: Ask
  { id: "sql-views", phase: 4, name: "Read-only views", summary: "Five clean SQL views the assistant may query.", status: "planned" },
  { id: "text-to-sql", phase: 4, name: "Text-to-SQL", summary: "Questions to guarded SELECTs with one repair attempt.", status: "planned" },
  { id: "semantic-search", phase: 4, name: "Semantic search", summary: "Find “that gym I used to pay” by meaning.", status: "planned" },
  { id: "ask-chat", phase: 4, name: "Ask chat", summary: "Answer, table or chart, and a show-SQL toggle.", status: "planned" },
];

export function getRoadmap(): Roadmap {
  const counts = Object.fromEntries(FEATURE_STATUSES.map((s) => [s, 0])) as Record<FeatureStatus, number>;
  for (const f of FEATURES) counts[f.status]++;
  const total = FEATURES.length - counts.idea;
  return {
    phases: PHASES,
    features: FEATURES,
    counts,
    total,
    percentShipped: Math.round((counts.shipped / total) * 100),
  };
}
