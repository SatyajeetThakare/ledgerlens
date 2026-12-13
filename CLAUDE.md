# LedgerLens: instructions for coding agents

Local-first personal finance analyzer. Full architecture and algorithms:
https://claude.ai/code/artifact/1cf77b38-c721-4ffc-9f29-9786d87b404f

## Stack
Next.js 15 App Router, TypeScript strict, SQLite (better-sqlite3) + Drizzle ORM, Tailwind CSS,
zod, papaparse, Ollama via the `ollama` package, Vitest. Ask before adding other dependencies.

## Rules
- Money is integer minor units (paise). Never floats.
- Layers: `backend/` (server logic, DB, parsers, LLM), `frontend/` (React components), `shared/` (pure types and
  helpers), `app/` (thin routes: pages call backend and render frontend; API handlers validate with zod and call
  backend). No `"use client"` in `app/`. Frontend imports backend types only. ESLint and `tests/architecture.test.ts`
  enforce this; see `docs/ARCHITECTURE.md`.
- Business logic lives in `backend/`, never in components or route handlers.
- All arithmetic, detection and statistics are deterministic TypeScript. The LLM is used only to
  categorize unmatched transactions, map unknown CSV headers, write short insight text, and turn
  questions into SQL on read-only views.
- Every LLM call: temperature 0 (0.4 for prose), JSON schema `format`, zod-validated reply, one retry.
- AI is local only and centralized: call `backend/ai/calls.ts` (`chatJson`, `writeProse`, `embedTexts`); put each
  task's prompt in its own `backend/ai/tasks/<task>.ts`. Only `backend/ai/client.ts` imports `ollama`. Never add a
  cloud AI SDK, a non-localhost host or a `-cloud` model.
- No outbound network: the server's network guard (`backend/privacy/egress.ts`) and the browser CSP block anything
  not on this machine. Never add a cloud SDK, remote font, CDN script, analytics or `LEDGERLENS_EGRESS_ALLOW` entry
  without asking the user. Run `npm run test:ai` after changing `backend/ai/`.
- Off radar: when you notice anything that could leak data or silently go wrong, tell the user in chat AND, if it
  can be detected at runtime, add a check to `backend/health/checks.ts` so the in-app alert bar shows it.
- Transfers between own accounts, card bill payments and investments never count as spend.
- Imports must stay idempotent (file hash + per-row dedupe hash).
- Schema change → edit `backend/db/schema.ts`, run `npm run db:generate`, commit the migration.
- Before finishing: `npm run typecheck && npm run lint && npm test`.

## Tracker duty (every change, every brainstorm)
You are also the project tracker. Never remove or let these drift: `/features`, `/status`, `/health`, the overview strip,
and the three docs below. Tests enforce the sync.
- `backend/features/registry.ts`: set the feature `brewing` with tasks when you start (first commit on the branch),
  tick tasks as they land, set `shipped` + `shippedOn` when it merges. New work not on the list gets an entry first.
  This drives `/features`, `/status` and the overview.
- Brainstormed ideas the user wants to keep → registry entry with status `idea` (shows on the café specials board).
- `docs/FEATURE_LOG.md`: add a `### YYYY-MM-DD · `feature-id` · Name` entry (why, changes, files). A test checks it.
- `docs/PROJECT_STATUS.md`: update the headline count, phase table and capabilities. It renders live at `/status`.
- `docs/ARCHITECTURE.md`: update when a tool, dependency, layer or guardrail changes.

## Git workflow
- Never commit directly to `main`.
- For every change: `git checkout main && git pull`, then `git checkout -b feature/<topic>`, commit there,
  `git push -u origin feature/<topic>`, then `git checkout main && git merge --no-ff feature/<topic> && git push origin main`.
- Run the checks above before merging.

## Build plan
1. Import and store (CSV and PDF done, accounts detected)
2. Categorize: seed rules, Ollama batch categorization, review queue, learning done; merchant resolution next
3. Analyze: transfers, recurring, unnecessary, spikes, dashboard, money to prepare done; budgets, insurance, comparisons next
4. Ask: SQL views, text-to-SQL with guard and repair, semantic search, chat page
