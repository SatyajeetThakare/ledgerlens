# LedgerLens project status

As of 2026-12-09: Phase 1 (Import) is 5 of 6 features done. CSV import, transaction browsing, the overview and
the feature brewery work. PDF import is next and not started. Phases 2 to 4 are not started. Overall, 5 of 22
planned features (23%) are shipped. The live view is the **Features** page (`/features`) in the app.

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
| 1. Import | A full year imports with balances matching | 5 of 6 | CSV done; PDF next |
| 2. Categorize | Under 5% of rows need manual review | 0 of 5 | Not started |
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

Not yet: PDF statements (rejected with a clear message), categorization (the schema has the columns and 27 seed
categories, but nothing fills them), analysis pages, and Ask.

## Codebase shape

One Next.js app split into `backend/` (data and logic), `frontend/` (UI) and `shared/` (types), with `app/` as a
thin routing shell. ESLint and tests enforce the split. Details, tools and guardrails:
[ARCHITECTURE.md](./ARCHITECTURE.md). Change history by feature: [FEATURE_LOG.md](./FEATURE_LOG.md).

Health on 2026-12-09: typecheck, lint and 36 tests pass.

## Next steps

1. **PDF import:** text PDFs via position-aware extraction. Needs approval to add `pdfjs-dist` (or `unpdf`).
   Before starting, gather one anonymized PDF per bank as a fixture.
2. **Phase 2, Categorize:** merchant resolution and seed rules first (no LLM), then Ollama batches, the review
   queue and learning from corrections.

## Keeping this current

Update this file when a phase or capability changes. Feature states live in `backend/features/registry.ts`; the
brewery page and the counts above come from there.
