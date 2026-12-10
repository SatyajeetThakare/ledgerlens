# LedgerLens project status

As of 2026-12-10: Phase 1 (Import) is 6 of 7 features done; PDF import is next. Phase 2 (Categorize) has its
groundwork in place: a local-only AI gateway to Ollama, privacy and health alerts, and a network guard that blocks
any connection off this machine. No feature sends data to AI yet. Phases 3 and 4 are not started. Overall, 9 of
26 planned features (35%) are shipped. This doc is shown live as the **Status** page (`/status`) in
the app; the **Features** page (`/features`) shows the same features by phase.

## What we set out to build

A private personal finance analyzer that runs entirely on your laptop. It should:

1. Import a year or more of bank and card statements (CSV and PDF) from several banks.
2. Categorize every transaction, learning from your corrections.
3. Flag recurring, one-time and likely unnecessary spending.
4. Build monthly budgets per category from your own history, and find spike months.
5. Track insurance premiums: due dates, amounts, missed or changed payments.
6. Compare any two months, quarters or years.
7. Answer plain-language questions ("food delivery in Q2 vs Q3?") with exact numbers.

All arithmetic is deterministic code. A local Ollama model only handles language: messy merchant names, short
insight text and turning questions into read-only SQL. No data leaves the machine.

## Where we are

| Phase | Done when | Shipped | State |
| --- | --- | --- | --- |
| 1. Import | A full year imports with balances matching | 6 of 7 | CSV done; PDF next |
| 2. Categorize | Under 5% of rows need manual review | 3 of 8 | AI gateway, health checks, network guard done |
| 3. Analyze | Every analysis has a page and a test | 0 of 7 | Not started |
| 4. Ask | 20 test questions return the right numbers | 0 of 4 | Not started |

## What works today

| Capability | What you can do |
| --- | --- |
| Accounts | Add savings, current and credit-card accounts. |
| CSV import | Drop several CSVs at once. Common Indian bank and card layouts are detected, amounts become exact paise, balances are reconciled, and re-imports never duplicate. |
| Transactions | Browse and filter by account, date, direction and text, with totals. |
| Overview | Totals, period covered, recent imports, and a roadmap strip. |
| Feature brewery | Animated roadmap: shipped features dock into the product, brewing ones show progress. |
| Status café | This doc as a coffee house: served cups, the brewing machine, order tickets, pantry and an ideas board. |
| Privacy and health | `/health` lists every check; a bar on every page flags anything off: AI host not local, app reachable from the network, cloud AI keys, telemetry, Ollama down or missing models, cloud models, statements that don't reconcile. |
| Network guard | The server cannot connect anywhere but this machine, and the browser page can only talk to the app. Any attempt is blocked and raises a red alert (bar, Health dot and a live pop-up) naming the host and the code. |
| Local AI gateway | All AI goes through `backend/ai/` to Ollama on localhost (`qwen3:8b`, `nomic-embed-text`). Other hosts and cloud models are blocked, and every call is logged without its content. |

Not yet: PDF statements (rejected with a clear message), categorization (the schema has the columns and 27 seed
categories, and the AI gateway is ready, but nothing fills them), analysis pages, and Ask.

## Privacy

Finance data stays on this machine. The app's only AI path is the local gateway, which refuses any host but
localhost and any Ollama cloud model. Next.js telemetry is off. The web server listens on 127.0.0.1 only, so other
devices on your Wi-Fi cannot open it. A network guard blocks every outgoing connection from the server to another
machine, and a Content-Security-Policy does the same in the browser; any attempt shows as a red alert at once. `/health` re-checks all of this on every visit and raises a red bar if anything
changes.

## Codebase shape

One Next.js app split into `backend/` (data and logic), `frontend/` (UI) and `shared/` (types), with `app/` as a
thin routing shell. ESLint and tests enforce the split. Details, tools and guardrails:
[ARCHITECTURE.md](./ARCHITECTURE.md). Change history by feature: [FEATURE_LOG.md](./FEATURE_LOG.md).

Health on 2026-12-10: typecheck, lint and 67 tests pass (plus 3 live Ollama tests via `npm run test:ai`); all 9
health checks OK on the dev machine.

## Next steps

1. **PDF import:** text PDFs via position-aware extraction. Needs approval to add `pdfjs-dist` (or `unpdf`).
   Before starting, gather one anonymized PDF per bank as a fixture.
2. **Phase 2, Categorize:** merchant resolution and seed rules first (no LLM), then Ollama batches through
   `backend/ai/calls.ts` (first task file: `backend/ai/tasks/categorize.ts`), the review queue and learning from
   corrections.

## Keeping this current

Update this file whenever a feature starts, ships or is brainstormed. Feature states live in
`backend/features/registry.ts`. Tests fail if the phase table or the shipped count in the opening paragraph
disagree with the registry. The `/status` page re-reads this file on every visit, so any section added here shows
up there as a chalkboard.
