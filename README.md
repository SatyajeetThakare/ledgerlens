# LedgerLens

Local-first bank statement analyzer. Import a year (or more) of bank and card statements, keep every
transaction in a local SQLite file, and (in later phases) categorize and analyze spending with a local
Ollama model. Nothing leaves your machine.

## Run it

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # optional; defaults work
npm run dev                  # http://localhost:3000 (this machine only)
```

The database is created at `data/finance.db` on first run, with migrations applied and starter categories seeded.

1. Open **Import**, add an account (bank, type, last 4 digits).
2. Drop one or more CSV statements for that account and press **Import**.
3. Browse and filter on **Transactions**.

## What Phase 1 does

- Finds the header row automatically, even with account details above it, and maps columns for HDFC,
  ICICI, SBI, Axis and Kotak style exports, plus card exports with an `Amount` + `Dr/Cr` column.
- Parses Indian amount formats (`1,23,456.78`, `Dr`/`Cr` suffixes) into integer paise. Money is never a float.
- Parses `DD/MM/YY`, `01-Apr-2025`, `2025-04-01` and detects day/month order.
- Checks that every running balance reconciles, in either file order, and flags statements that don't.
- Skips duplicates: the same file twice is rejected; overlapping statements only add new rows.
- Cleans narrations (`UPI-SWIGGY-SWIGGY@ICICI-...` → `SWIGGY`) and tags the type (UPI, NEFT, ATM, auto-debit, fee...).

Not yet: PDF statements, categorization, analysis pages and the Ask chat. See the build plan in `CLAUDE.md`.

## Project documentation

- [Architecture and guardrails](docs/ARCHITECTURE.md): frontend/backend boundaries, tools, technology choices, and engineering rules.
- [Project status](docs/PROJECT_STATUS.md): intended product, implemented functionality, and remaining work.
- [Feature log](docs/FEATURE_LOG.md): feature summaries and the code paths changed.
- **Features** page in the app (`/features`): live roadmap of shipped, brewing and planned features.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the app |
| `npm test` | Unit and import tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run db:generate` | Create a migration after editing `backend/db/schema.ts` |

## Layout

```
app/                 thin routing shell: pages and API route handlers
backend/db/          Drizzle schema, client (migrate + seed), seed categories
backend/parsers/     CSV, column detection, money, dates, narration cleanup
backend/import/      import service and balance reconciliation
backend/queries/     read queries used by pages and APIs
backend/features/    feature roadmap registry (drives /features)
frontend/components/ React views and forms
shared/              types and helpers used by both sides
drizzle/             SQL migrations
docs/                architecture, project status, feature log
fixtures/            anonymized sample statements used by tests
tests/               Vitest tests, including layer-boundary checks
```
