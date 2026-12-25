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
    summary: "Text PDFs rebuilt into rows by position, password-protected ones too; scanned PDFs get a clear message (no OCR yet).",
    status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Read text by position", done: true }, { label: "Password support", done: true }, { label: "Balance-checked directions", done: true }],
  },

  { id: "account-detection", phase: 1, name: "Automatic accounts", summary: "Reads the bank, account type and last 4 digits from the statement, so you only drop the file.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Detect or create the account on upload", done: true }] },
  { id: "statement-safety", phase: 1, name: "Statement safety", summary: "Uploads are never saved as files and statements cannot slip into git.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Git ignore, test and health check", done: true }] },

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
    status: "shipped",
    href: "/health",
    shippedOn: "2026-12-10",
  },
  { id: "exact-payees", phase: 2, name: "Exact payees", summary: "The person or business as the bank printed it, with the UPI app or bank and the payment note, plus a By payee view.", status: "shipped", shippedOn: "2026-12-25", tasks: [{ label: "Read payee, UPI id, bank or app and note from narrations", done: true }, { label: "Show them on every payment row", done: true }, { label: "By payee view on Payments", done: true }, { label: "Alert when payees cannot be read", done: true }] },
  { id: "smart-sorting", phase: 2, name: "Smarter local sorting", summary: "Give the local AI your past corrections, the payment note and repeat patterns, and let it say it is not sure.", status: "idea" },
  { id: "merchant-resolution", phase: 2, name: "Merchant resolution", summary: "Alias, fuzzy and embedding match to one canonical merchant.", status: "planned" },
  { id: "seed-rules", phase: 2, name: "Seed rules", summary: "About 90 rules for common Indian merchants and patterns, plus salary, refunds, card bills and fees.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Rules for common merchants", done: true }] },
  { id: "llm-categorization", phase: 2, name: "LLM categorization", summary: "Ollama batches for what rules miss, JSON-schema replies.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Local AI batches with progress", done: true }] },
  { id: "review-queue", phase: 2, name: "Review queue", summary: "Low-confidence rows wait for a human decision.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Review page", done: true }] },
  { id: "correction-learning", phase: 2, name: "Learning from corrections", summary: "Every correction becomes a rule so it never repeats.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Corrections become rules", done: true }] },

  // Phase 3: Analyze
  { id: "transfer-detection", phase: 3, name: "Transfer detection", summary: "Own-account moves, card bills and investments excluded from spend.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Match between own accounts", done: true }] },
  { id: "recurring-detection", phase: 3, name: "Recurring and one-time", summary: "Cadence from payment gaps; large one-offs set aside.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Cadence from payment gaps", done: true }] },
  { id: "unnecessary-score", phase: 3, name: "Unnecessary spend", summary: "Weighted score with reasons; fees always flagged.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Could-cut list with reasons", done: true }] },
  { id: "budgets", phase: 3, name: "Budgets", summary: "Per-category monthly budget from your own history.", status: "planned" },
  { id: "spike-detection", phase: 3, name: "Spike months", summary: "Robust z-score per category, explained by top transactions.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Months above your usual", done: true }] },
  { id: "insurance-tracking", phase: 3, name: "Insurance tracking", summary: "Premiums linked to policies: on time, late, missed, changed.", status: "planned" },
  { id: "period-comparisons", phase: 3, name: "Period comparisons", summary: "Any two months, quarters or years side by side.", status: "planned" },

  { id: "spending-dashboard", phase: 3, name: "Spending dashboard", summary: "Any period by category, with a detail page behind every category and the trend over time.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Dashboard", done: true }, { label: "Category detail", done: true }, { label: "Insights page", done: true }] },
  { id: "money-to-prepare", phase: 3, name: "Money to prepare", summary: "Looks ahead 12 months: policies, yearly payments and regular bills, with what to set aside.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "12-month look-ahead", done: true }] },
  { id: "ai-notes", phase: 3, name: "Local AI notes", summary: "Short summaries written by local AI from computed facts; any number it invents is rejected.", status: "shipped", shippedOn: "2026-12-13", tasks: [{ label: "Notes with a number check", done: true }] },
  { id: "calm-overview", phase: 3, name: "Calm overview", summary: "The home page at a glance: one number for the period against your usual, a smooth trend, category cards with sparklines, and what is coming up.", status: "shipped", shippedOn: "2026-12-14", tasks: [{ label: "Hero number with usual", done: true }, { label: "Smooth trend", done: true }, { label: "Category cards", done: true }, { label: "Coming up strip", done: true }, { label: "Move imports and roadmap off the main view", done: true }] },
  { id: "neon-ui", phase: 3, name: "Neon dashboard look", summary: "Deep navy theme, an icon for every category, a spending gauge, live bars and a one-click category picker.", status: "shipped", shippedOn: "2026-12-16", tasks: [{ label: "Theme, icons and side navigation", done: true }, { label: "Overview with gauge and live bars", done: true }, { label: "Category picker and payment rows", done: true }] },
  { id: "payments-by-category", phase: 3, name: "Payments by category", summary: "The Payments page grouped by category: totals and shares, and every payment one click away.", status: "shipped", shippedOn: "2026-12-16", tasks: [{ label: "Group payments with the same rules as the overview", done: true }, { label: "By category and by date switch", done: true }, { label: "Filter by category", done: true }] },
  { id: "category-groups", phase: 3, name: "Category groups and cards", summary: "Categories sit in groups set in one map (loans with bank charges, food together); Payments shows them as cards to open.", status: "shipped", shippedOn: "2026-12-24", tasks: [{ label: "One category-to-group map for the whole app", done: true }, { label: "Payments as group cards, then categories, then payments", done: true }, { label: "Keep names like L&T whole", done: true }] },

  { id: "card-statements", phase: 3, name: "Credit card statements", summary: "Read card statements: each purchase, plus interest, late fees and GST month by month; the bill payment counts as a transfer.", status: "idea" },
  { id: "receipt-items", phase: 3, name: "Items from receipts", summary: "Import order invoices (shopping, food) and match them to payments to see what was bought.", status: "idea" },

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
