# LedgerLens architecture and guardrails

LedgerLens is a local-first personal finance analyzer. It runs as one Next.js application on your machine, split into
a **backend** layer (data, parsing, rules, analysis) and a **frontend** layer (UI components). `app/` is the thin
routing shell that joins them. The split is enforced by ESLint and tests, so it holds as the code grows.

Design rationale and algorithms: [Architecture & Build Plan](https://claude.ai/code/artifact/1cf77b38-c721-4ffc-9f29-9786d87b404f).

## Layers

```
          browser
             │  HTTP (fetch /api/*)          server render (props)
             ▼                                     ▲
 ┌───────────────────────── app/ (routing shell) ──┴──────────────────────┐
 │  app/**/page.tsx      call backend functions, render frontend components │
 │  app/api/**/route.ts  validate input with zod, call backend, return JSON │
 └──────────────┬─────────────────────────────────────────┬───────────────┘
                ▼                                         ▼
   backend/  (server only)                   frontend/  (UI only)
   db/        schema, client, seed           components/  views, forms, brewery, café
   parsers/   CSV, PDF, columns, money, dates ui.ts       shared class strings
   import/    import service, balances,      components/spending/  dashboard, category,
              account detection                insights, review, charts, AI note
   categorize/ seed rules, merchants, payees, transfers, local-AI batches, corrections
   analysis/  periods, totals, recurring, insights, look-ahead (pure functions)
   insights/  page services, facts for AI notes, the note fact-check
   queries/   read models for pages/APIs
   features/  feature roadmap registry
   status/    reads docs/PROJECT_STATUS.md
   ai/        the only AI path (see below)
   health/    privacy and health checks
   privacy/   network guard, CSP, statement-file scan
                ▲                                         ▲
                └──────────────── shared/ ────────────────┘
                     pure types + helpers (formatMoney, Feature types, categoryGroups: the one
                     category-to-group map)
```

| Folder | Owns | May import | Must not import |
| --- | --- | --- | --- |
| `backend/` | SQLite access, parsing, import, queries, analysis, LLM calls, feature registry | `shared/`, server libraries | `frontend/`, `app/`, React, Next.js |
| `frontend/` | React components, client interactions, styling | `shared/`, `next/link`, React; **types only** from `backend/` | runtime `backend/` code, Drizzle, SQLite, Ollama, `node:*` |
| `shared/` | Types and pure functions safe on both sides | nothing project-internal | `backend/`, `frontend/`, `app/`, server libraries |
| `app/` | Routes: pages and API handlers. No business logic, no `"use client"` | `backend/`, `frontend/`, `shared/` | Drizzle or SQLite directly in pages |
| `drizzle/` | Generated SQL migrations, committed | — | — |
| `tests/` | Vitest unit, import and architecture tests | everything | — |

A page is a server component: it calls a backend function and passes plain data to a frontend component. Client
components (forms, the brewery) live in `frontend/` and talk to the backend only through `/api/*`.

## Tools and technologies

| Tool | What it is | What LedgerLens uses it for | State |
| --- | --- | --- | --- |
| Next.js 15 (App Router) | React framework with server rendering and route handlers | Pages, navigation, `/api/*` endpoints; one process serves UI and API | In use |
| React 19 | UI library | Components in `frontend/` | In use |
| TypeScript (strict) | Typed JavaScript | All code; `npm run typecheck` | In use |
| Tailwind CSS 4 | Utility-first CSS | Styling; CSS modules for animation (`FeatureBrewery.module.css`) | In use |
| Node.js 20+ | JavaScript runtime | Runs Next.js and the SQLite driver | Required |
| SQLite + better-sqlite3 | Embedded database + synchronous Node driver | All data in one local file, `data/finance.db` | In use |
| Drizzle ORM + Drizzle Kit | Typed SQL query builder + migration generator | Schema in `backend/db/schema.ts`, migrations in `drizzle/` | In use |
| Papa Parse | CSV parser | Reading bank and card CSV exports | In use |
| unpdf | PDF text extraction (a packaged pdf.js), pure JavaScript, no network | Reading text PDFs with word positions, including password-protected ones; rows are rebuilt in `backend/parsers/pdf.ts` | In use |
| Zod | Runtime schema validation | API input validation and every LLM JSON reply | In use |
| Ollama (`ollama` package) | Local LLM runtime and client | Categorizing unknown merchants and wording insight notes (later header mapping, text-to-SQL), via `backend/ai/` only, localhost only | In use |
| Vitest | Test runner | Parser, import and architecture tests | In use |
| ESLint | Linter | Code quality and layer boundaries | In use |
| Git + GitHub | Version control | Feature-branch workflow (see CLAUDE.md) | In use |

Planned by the design doc, not installed yet (each needs approval before adding): sqlite-vec (embeddings),
Playwright (end-to-end test), an OCR engine for scanned PDFs. Charts are plain HTML, CSS and SVG
(`frontend/components/spending/TrendBars.tsx`, `Gauge.tsx`, `OverviewBoard.tsx`), icons are drawn in
`frontend/components/icons.tsx`, so Recharts is not needed for now.

## Local AI layer

All AI lives in `backend/ai/`, one file per job. Nothing else may import `ollama`.

| File | Job |
| --- | --- |
| `config.ts` | Settings (`LEDGERLENS_OLLAMA_URL`, `LEDGERLENS_CHAT_MODEL`, `LEDGERLENS_EMBED_MODEL`) and the local-only policy |
| `client.ts` | The only `ollama` import. `localOnlyFetch` blocks any request not to localhost |
| `calls.ts` | The API features use: `chatJson`, `writeProse`, `embedTexts`, with the schema, temperature and retry rules |
| `audit.ts` | In-memory log of every call (task, model, host, time, result), never prompts or replies |
| `probe.ts` | Read-only probes for health checks |
| `tasks/*.ts` | One file per AI task (categorize, map headers, insights, text-to-SQL), added with each feature |

Defaults: `qwen3:8b` for chat, `nomic-embed-text` for embeddings, at `http://127.0.0.1:11434`. Ollama "cloud"
models (`*-cloud`) are refused because they run on ollama.com.

## Privacy and health checks

| Layer | Guard | Alert |
| --- | --- | --- |
| Server outbound | `backend/privacy/egress.ts` blocks non-local TCP connects (`LEDGERLENS_EGRESS=block` default, `monitor` to observe) | `network-guard` check, live pop-up |
| Browser outbound | CSP `default-src 'self'`, `connect-src 'self'`, violations reported to `/api/csp-report` | same |
| AI | `backend/ai/` local-only config and fetch | `ai-local-only`, `ai-calls` |
| Inbound | `-H 127.0.0.1` on dev and start | `app-exposed` |
| Statement files | Uploads read in memory, never written; `.gitignore` blocks PDF, CSV, XLS(X), OFX, QIF outside `/fixtures` | `statement-files` |
| AI notes | Facts computed first; a note with a number, month or date not in them, or a number given the wrong meaning, is replaced by the facts (`backend/insights/notes.ts`) | note badge says "Plain facts" with the reason |

`backend/health/checks.ts` runs on every page render (cached 15 s) and in full on `/health`. Failed checks show
as a bar under the nav (red = privacy error, amber = warning). When anything new could go off radar, add a check
there, so the app warns about it.

## Guardrails

Enforced automatically:

- **Local AI only.** ESLint lets only `backend/ai/client.ts` import `ollama`, and `tests/architecture.test.ts`
  checks it. `localOnlyFetch` blocks off-machine AI requests at runtime. The health bar turns red if the AI
  config points off the machine.
- **Nothing leaves the machine.** `backend/privacy/egress.ts`, installed by `instrumentation.ts`, refuses every
  outgoing TCP connection to another host, from any code, before it connects. A Content-Security-Policy
  (`backend/privacy/csp.ts`, set in `next.config.ts`) limits the browser page to this app. Attempts appear as a red
  alert bar, a live pop-up and the `network-guard` check on `/health`.
- **Statements stay off git.** Uploads are parsed from memory and never saved. `.gitignore` blocks statement file
  types outside `/fixtures` (made-up samples only); `tests/statementSafety.test.ts` and the `statement-files`
  health check fail or alert if one is tracked or could be committed.
- **The AI cannot hide spend or invent numbers.** Categorization may only answer with spending or income
  categories (never transfer or investment). Insight notes are checked against the computed facts.
- **Localhost-only web server.** `npm run dev` and `npm start` pass `-H 127.0.0.1` (plain `next dev` listens on
  every interface). `backend/health/lanProbe.ts` tries the app port on each network address; if it answers, the
  `app-exposed` check turns the bar red.

- **Layer boundaries.** ESLint `@typescript-eslint/no-restricted-imports` in `eslint.config.mjs` blocks the imports
  listed in the table above. `tests/architecture.test.ts` fails if `app/` contains `"use client"` or a page talks
  to Drizzle directly.
- **Feature log.** `tests/architecture.test.ts` fails if a shipped or brewing feature in
  `backend/features/registry.ts` has no entry in [FEATURE_LOG.md](./FEATURE_LOG.md).
- **Status doc in sync.** `tests/statusDoc.test.ts` fails if the phase table or headline count in
  [PROJECT_STATUS.md](./PROJECT_STATUS.md) disagrees with the registry, or if a tracker page
  (`/features`, `/status`, `/health`) or doc file is deleted.
- **Checks before merge:** `npm run typecheck && npm run lint && npm test`.

Rules everyone follows:

1. **Categories are grouped in one place.** `shared/categoryGroups.ts` maps every category to a group; screens that
   group categories read it rather than keeping their own lists.
1. **Money is integer paise.** Never a float. Format only at the edge with `shared/money.ts`.
2. **Deterministic numbers.** Arithmetic, detection and statistics are plain TypeScript in `backend/`. The LLM only
   categorizes unmatched transactions, maps unknown CSV headers, writes short insight text and turns questions
   into SQL on read-only views.
3. **Every LLM call:** temperature 0 (0.4 for prose), JSON-schema `format`, zod-validated reply, one retry. The
   LLM never writes to the database; its connection is read-only. No data goes to a remote model.
4. **Spend is spend.** Transfers between own accounts, card bill payments and investments never count as spending.
5. **Idempotent imports.** File hash per account plus a per-row dedupe hash. Re-importing never duplicates.
6. **No silent failures.** Balance mismatches and parse errors are shown, never hidden or "fixed".
7. **Validate at the edge.** Route handlers parse input with zod before calling the backend.
8. **Schema changes** go through `backend/db/schema.ts` → `npm run db:generate` → commit the migration.
9. **Dependencies** need approval. Prefer what is already installed.
10. **Tests with behaviour.** New backend logic comes with a Vitest test; fixtures are anonymized.

## Tracker pages

| Page | Source | Shows |
| --- | --- | --- |
| `/features` (Feature brewery) | `backend/features/registry.ts` | Features by phase as pipes feeding the product |
| `/health` (Privacy and health) | `backend/health/checks.ts` | Every check with fixes, plus the AI call log; failures also show as a bar on every page |
| `/status` (Status café) | `docs/PROJECT_STATUS.md` + the registry | The status doc as chalkboards; features as cups being served, brewed, ordered, stored or pitched as specials |
| Overview strip | the registry | Shipped count, what is brewing, what is next |

Feature statuses: `shipped` (served) · `brewing` (in progress, with tasks) · `next` (order ticket) · `planned`
(pantry) · `idea` (specials board; brainstormed, excluded from progress).

## Per-feature workflow

1. Branch: `git checkout main && git pull && git checkout -b feature/<topic>`.
2. In `backend/features/registry.ts`, set the feature to `brewing` and list its tasks. The brewery and café show it.
3. Build: backend logic and tests first, then the route or page, then the frontend component.
4. Tick tasks as they land. When done: set `shipped` and `shippedOn`, and add a FEATURE_LOG entry.
5. Update [PROJECT_STATUS.md](./PROJECT_STATUS.md): the headline count, phase table and capabilities.
6. Run the checks, push the branch, merge with `--no-ff` into `main`, push `main`.

Brainstorming: any idea worth keeping goes into the registry as `idea` (with a phase and one-line summary) and
appears on the café's specials board. Promote it to `planned` when it joins the build plan.
