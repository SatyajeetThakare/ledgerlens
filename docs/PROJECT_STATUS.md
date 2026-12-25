# LedgerLens project status

As of 2026-12-25: Phase 1 (Import) is complete: CSV and PDF statements of any length, with the account read from
the statement. Phase 2 (Categorize) is 8 of 9: exact payees, seed rules, local-AI categorization, a review queue and learning
from corrections. Phase 3 (Analyze) is 11 of 14: an overview board (spending dial, live bars, category tiles) with a page per category, insights for the
year (peak month, above usual, could cut, missing) and money to prepare for policies and yearly payments, worded
by local AI and fact-checked. Overall, 28 of 36 planned features (78%) are shipped. This doc is shown live as
the **Status** page (`/status`) in the app; the **Features** page (`/features`) shows the same features by phase.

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
| 1. Import | A full year imports with balances matching | 9 of 9 | CSV and PDF, accounts detected, statements kept out of git |
| 2. Categorize | Under 5% of rows need manual review | 8 of 9 | Rules, local AI, review, learning; merchant resolution next |
| 3. Analyze | Every analysis has a page and a test | 11 of 14 | Overview board, insights, money to prepare; budgets, insurance, comparisons next |
| 4. Ask | 20 test questions return the right numbers | 0 of 4 | Not started |

## What works today

| Capability | What you can do |
| --- | --- |
| Import | Drop PDF or CSV statements (the Import page lists what you imported so far) covering two days or a whole year. The bank and account are read from the statement, password PDFs are opened with a password used once, balances are reconciled, and re-imports never duplicate. Files are read in memory and never saved. |
| Categories | About 90 rules sort common Indian merchants on import; transfers between your accounts are paired; the local AI sorts the rest with a progress bar. `/review` holds what nobody was sure about, and every correction becomes a rule. |
| Overview | At a glance: what you spent in the period against your usual (counting only days a statement covers), a spending dial, bars that follow the category you point at, recent and biggest payments, and what is coming up. Investments, own transfers and excluded payments are kept apart; months with no statement are named. |
| Category detail | Click a category: totals, usual, trend, who you paid, and every payment with change-category and exclude. |
| Insights | Month by month with the peak and what drove it; categories above their usual; fees, subscriptions and habits you could cut; payments that stopped and months with no statement; double charges and big one-offs; regular payments. |
| Money to prepare | A 13-month look-ahead: last year's policy or yearly fee becomes "keep ₹X ready by <date>, set aside ₹Y a month", plus regular bills per month. |
| Local AI notes | Short summaries on the dashboard, category and prepare panels, written by `qwen3:8b` on this Mac. Any number, month or date not in the computed facts, or a number given the wrong meaning, gets the note rejected and the plain facts shown. |
| Payees | Every payment shows exactly who was paid, as the bank printed it, with UPI, NEFT, card or auto-debit, the app or bank, the UPI id and your note. Payments has a **By payee** view of everyone you paid, biggest first. |
| Payments | Cards by group (loans with bank charges, food together, from one map in `shared/categoryGroups.ts`), then its categories, then the payments, where you can fix a category; or a list by date. Filter by account, category, date, direction and text. |
| Feature brewery | Animated roadmap: shipped features dock into the product, brewing ones show progress. |
| Status café | This doc as a coffee house: served cups, the brewing machine, order tickets, pantry and an ideas board. |
| Privacy and health | `/health` lists every check; a bar on every page flags anything off: AI host not local, app reachable from the network, cloud AI keys, telemetry, Ollama down or missing models, cloud models, statements that don't reconcile, payments with no description, payee names that lost letters, payees that cannot be read, statement files that git could commit. |
| Network guard | The server cannot connect anywhere but this machine, and the browser page can only talk to the app. Any attempt is blocked and raises a red alert naming the host and the code. |
| Local AI gateway | All AI goes through `backend/ai/` to Ollama on localhost (`qwen3:8b`, `nomic-embed-text`). Other hosts and cloud models are blocked, and every call is logged without its content. |

Not yet: scanned (image-only) PDFs, merchant resolution by similarity, budgets, insurance tracking, period
comparisons, and Ask.

## Privacy

Finance data stays on this machine. The app's only AI path is the local gateway, which refuses any host but
localhost and any Ollama cloud model. Statements are read in memory and never written to disk, and git ignores statement files (a health check
alerts if one could be committed). Next.js telemetry is off. The web server listens on 127.0.0.1 only, so other
devices on your Wi-Fi cannot open it. A network guard blocks every outgoing connection from the server to another
machine, and a Content-Security-Policy does the same in the browser; any attempt shows as a red alert at once. `/health` re-checks all of this on every visit and raises a red bar if anything
changes.

## Codebase shape

One Next.js app split into `backend/` (data and logic), `frontend/` (UI) and `shared/` (types), with `app/` as a
thin routing shell. ESLint and tests enforce the split. Details, tools and guardrails:
[ARCHITECTURE.md](./ARCHITECTURE.md). Change history by feature: [FEATURE_LOG.md](./FEATURE_LOG.md).

Health on 2026-12-16: typecheck, lint and 110 tests pass (plus 3 live Ollama tests via `npm run test:ai`); all
health checks OK on a scratch database.

## Next steps

1. **Budgets:** a monthly budget per category from your own history, using the same "usual" numbers.
2. **Insurance tracking:** link premiums to policies (on time, late, missed, changed), building on money to prepare.
3. **Period comparisons:** any two months, quarters or years side by side.
4. **Merchant resolution:** fuzzy and embedding matches so one merchant's spellings merge.
5. **Phase 4, Ask:** read-only SQL views, then text-to-SQL with a guard.

## Keeping this current

Update this file whenever a feature starts, ships or is brainstormed. Feature states live in
`backend/features/registry.ts`. Tests fail if the phase table or the shipped count in the opening paragraph
disagree with the registry. The `/status` page re-reads this file on every visit, so any section added here shows
up there as a chalkboard.
