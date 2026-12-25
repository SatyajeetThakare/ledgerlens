# LedgerLens feature log

One entry per feature or meaningful feature change, newest first. Each entry says why the change was made, what
changed, and which files it touched. Git history has the line-by-line detail; this log is the readable summary.

Every entry heading carries the feature id from `backend/features/registry.ts` in backticks. A test fails if a
shipped or brewing feature has no entry.

Template:

```markdown
### YYYY-MM-DD · `feature-id` · Feature name
Branch: `feature/<topic>` · Status: shipped | brewing

Why: one or two sentences.

Changes:
- What a user or developer can now do.

Files:
- `path/to/file.ts`: what changed there.
```

---

### 2026-12-25 · `exact-payees` · Exact payees
Branch: `feature/exact-payees` · Status: shipped

Why: payee names were cut to four words with words like "INDIA" or a city dropped, so you could not see exactly
who or which business you paid, or the note you wrote on the payment.

Changes:
- `readPayee` reads the payee from HDFC UPI, slash-style UPI, NEFT, IMPS, RTGS, ACH/NACH, card and card-bill
  narrations: the full name as printed, the (masked) UPI id, the app (Google Pay, PhonePe, Paytm, Amazon Pay and
  more, from the UPI id) or the payee's bank (from the IFSC), and the payment note when it says something.
- Every payment row (Payments cards and list, category pages) shows the exact payee, how it was paid and the note.
  Overview's recent and biggest payments and "Who you paid" use the exact name too.
- New **By payee** view on Payments: everyone you paid or were paid by, biggest first; a row opens their payments.
- Display only: the merchant key that rules and your corrections use is unchanged, so nothing learned is lost.
- New `payee-unread` health check: a warning when the payee cannot be read for 20% or more of payments.

Files:
- `backend/categorize/payee.ts` (new), `backend/analysis/ledger.ts`, `backend/analysis/spending.ts`,
  `backend/queries/transactions.ts` (`paymentsByPayee`, `payee` filter), `backend/health/checks.ts`, `shared/analysis.ts`.
- `frontend/components/PayeeLine.tsx`, `PayeeList.tsx` (new), `PaymentCards.tsx`, `TransactionsView.tsx`,
  `spending/CategoryDetailView.tsx`, `app/transactions/page.tsx`, `tests/payee.test.ts`.

### 2026-12-24 · `category-groups` · Category groups and cards
Branch: `feature/category-cards` · Status: shipped

Why: a flat list of 25 categories was hard to take in, loan repayments were not shown beside bank charges, and
"L&T Finance" showed as "&tfinancelimited".

Changes:
- One map, `shared/categoryGroups.ts`, puts every category in a group: Home & Bills, Food, Getting Around, Health &
  Insurance, Shopping & Lifestyle, Loans, Bank Charges & Fees, and so on. A test checks every category is in exactly
  one; a new category lands in "Other" until it is added.
- Payments opens on group cards per section. A card opens to its category cards and payments; a category card
  narrows the list. Every card is a single link with nothing clickable inside it, so a click anywhere opens it.
  Breadcrumbs lead back, and the URL keeps the place.
- Names with "&" keep the letters the cleaner dropped (L&TFINANCELIMITED, M&M Financial), and L&T Finance, Tata
  Capital, HDB Financial and Muthoot are sorted as Loan EMI.
- New `payee-names` health check: a warning if a payee name starts with a symbol, meaning letters were lost.

Files:
- `shared/categoryGroups.ts` (new), `shared/analysis.ts`, `backend/queries/transactions.ts` (`paymentCards`).
- `frontend/components/PaymentCards.tsx` (new; replaces `PaymentGroups.tsx`), `TransactionsView.tsx`, `frontend/ui.ts`.
- `backend/categorize/merchant.ts`, `backend/categorize/rules.ts`, `backend/health/checks.ts`,
  `tests/paymentsByCategory.test.ts`.

### 2026-12-16 · `payments-by-category` · Payments by category
Branch: `feature/payments-by-category` · Status: shipped

Why: the Payments page was one long list by date, so it was hard to see what the payments were for.

Changes:
- Payments opens grouped by category, in four sections: spending, money in, investments, transfers. Each category shows
  its total, share and count, and opens to its payments, where you can change the category or exclude one.
- A switch goes back to the list by date; filters carry over, and there is a new category filter.
- Spending totals use the overview's rules, and a test checks they agree. Excluded payments are listed but not added.
- A category shows its latest 50 payments, with a link to all of them.

Files:
- `backend/queries/transactions.ts`: `paymentsByCategory` and the `category` filter. `shared/analysis.ts`: its types.
- `frontend/components/PaymentGroups.tsx` (new), `TransactionsView.tsx`, `frontend/ui.ts` (`categoryHue`),
  `spending/board.module.css`, `app/transactions/page.tsx`, `tests/paymentsByCategory.test.ts`.

### 2026-12-16 · `neon-ui` · Neon dashboard look
Branch: `feature/neon-ui` · Status: shipped

Why: the interface was plain, its controls were stock form elements, and the motion was not smooth.

Changes:
- Deep navy theme with mint-to-sky accents on every page, set once in the palette. Always dark.
- An icon rail on the left (a bottom bar on phones) and a hand-drawn line icon for every category. No icon package.
- Overview: your four biggest categories, a spending dial (against your usual, or against money in until there is
  enough history), bars that glide to show whichever category you point at, coloured tiles for the rest, search,
  recent and biggest payments, and what is coming up.
- Categories are changed from an icon picker with a "remember" switch; payment lists are rows with icons.
- All motion stops for people who ask for reduced motion.

Files:
- `app/globals.css`, `app/layout.tsx`, `frontend/ui.ts`, `frontend/components/{icons,SideNav,TransactionsView}.tsx`.
- `frontend/components/spending/{OverviewBoard,Gauge,TxnActions,CategoryDetailView}.tsx`, `board.module.css`;
  `CalmOverview`, `AreaTrend`, `Sparkline` and `curve` removed.
- `backend/analysis/spending.ts` (`recent`, `biggest`), `backend/queries/transactions.ts` (merchant and category).

### 2026-12-16 · `pdf-import` · Fix: summary line read as a payment
Branch: `feature/totals-line-fix` · Status: shipped

Why: the totals at the end of an HDFC PDF (opening balance, debits, credits, closing balance) were stored as one
large payment with no description, which inflated spending.

Changes:
- A line with amounts but no date and no text is never a payment; nor is one with both a debit and a credit.
- A health check alerts when any stored payment has no description.
- Payees glued to digits keep their name; payments with no name at all are kept apart by reference digits, so a
  correction to one no longer applies to all. Dividend credits and "US stocks" payments get their category.

Files:
- `backend/parsers/{pdf,csv}.ts`, `backend/categorize/{merchant,applyRules}.ts`, `backend/health/checks.ts`.
  Tests: `tests/totalsLine.test.ts`.

### 2026-12-14 · `calm-overview` · Calm overview
Branch: `feature/overview-redesign` · Status: shipped

Why: the first overview was long, cluttered, plain and hard to read at a glance: four stacked sections, repeated
totals, the roadmap card and an imports table on the home page.

Changes:
- One clear answer first: how much went out in the period, counted up, with a chip saying whether that is above,
  below or about your usual. "Usual" counts only days a statement covers, and months with no statement are named.
- A smooth area trend with a dashed usual line, hover crosshair, hollow markers for partial or missing periods,
  and a table view. The line draws itself in.
- "Where it went": one card per category with amount, share, a sparkline and its usual (amber when above it);
  the top 8, with the rest a click away.
- "Coming up": the next two big payments and how much to set aside, plus how many things are worth a look.
- The roadmap strip is one quiet line at the bottom; recent imports moved to the Import page; repeated tiles gone.
- The nav scrolls sideways on narrow screens instead of widening the page.

Files:
- `frontend/components/spending/{CalmOverview,AreaTrend,Sparkline,CountUp,curve}.tsx|ts`, `motion.module.css`.
- `frontend/components/{RoadmapLine,RecentImports}.tsx` (new); `OverviewView`, `BrewerySummary`, `SpendingDashboard` removed.
- `backend/analysis/spending.ts`, `shared/analysis.ts`: `Summary.usual`, `Summary.gaps`, `CategoryTotal.series`.
- `app/page.tsx`, `app/import/page.tsx`, `app/layout.tsx`. Tests: `tests/analysis.test.ts`.

### 2026-12-13 · `spending-dashboard` `money-to-prepare` `ai-notes` `spike-detection` `recurring-detection` `unnecessary-score` · Spending insights
Branch: `feature/spending-insights` · Status: shipped

Why: the point of the app is to see where the money went, for any period a statement covers (two days to a year),
what is unusual or avoidable, and what big payments (policies, yearly fees) to keep money ready for.

Changes:
- Overview is now a spending dashboard: period pills that fit your data (days, weeks or months), totals, a trend
  with your usual month, every category with an animated bar, "Get ready for" and "Worth a look". Investments,
  own-account transfers and excluded payments are shown separately, never as spend.
- Clicking a category opens `/spending/<id>`: totals, usual for a period that long, its trend, who you paid, and
  every payment with change-category ("all" remembers it for the merchant) and exclude/include.
- `/insights`: month by month with the peak month and what drove it, categories above their usual month (robust
  z-score), could-cut (fees, stacked subscriptions, frequent habits, price rises), missing (regular payments that
  stopped, months no statement covers), checks (double charges, big one-offs), regular payments, and a 13-month
  look-ahead that turns last year's policy into "keep ₹X ready by <date>, set aside ₹Y a month".
- Short notes on the dashboard, category and prepare panels are written by the local AI from computed facts. A note
  is rejected (and the facts shown) if it has any number, month or date not in the facts, or uses a number with
  words its fact does not support (a month total can't become "the highest single payment").
- Months with no statement are missing data, not zero spend: they are left out of averages and flagged.

Files:
- `backend/analysis/{dates,ledger,spending,patterns}.ts`: periods, buckets, totals, recurring, insights, look-ahead.
- `backend/insights/{facts,notes,service}.ts`, `backend/ai/tasks/notes.ts`: AI notes with the fact check, cached in `ai_notes`.
- `frontend/components/spending/*`: dashboard, category detail, insights, review, trend bars, AI note, motion CSS.
- `app/page.tsx`, `app/spending/[id]`, `app/insights`, `app/review`, `app/api/notes`, `app/api/transactions/[id]`.
- `shared/analysis.ts`, `shared/money.ts` (`formatRupees`). Tests: `tests/analysis.test.ts`, `tests/notes.test.ts`.

### 2026-12-13 · `seed-rules` `llm-categorization` `review-queue` `correction-learning` `transfer-detection` · Categorization
Branch: `feature/spending-insights` · Status: shipped

Why: spending by category needs every payment in a category, mostly without asking you.

Changes:
- About 90 seed rules for Indian merchants and patterns name the merchant and pick the category on import.
- Equal and opposite amounts between two of your accounts within 3 days become Self Transfer (not spend).
- The rest go to the local AI (`qwen3:8b` on localhost) in batches of 12 with a progress bar. It only sees cleaned
  merchant names, a sample narration and a typical amount, and may only answer with spending or income categories,
  so it can never hide spend as a transfer. Unknown answers fall back to Other with confidence 0.
- `/review` lists uncategorized and low-confidence merchants; a choice there or on a category page with "all"
  ticked becomes a rule for that merchant, now and in future imports.

Files:
- `backend/categorize/{rules,merchant,applyRules,aiCategorize,correct}.ts`, `backend/ai/tasks/categorize.ts`.
- `backend/db/schema.ts` (`category_rules`, `ai_notes`, `transactions.excluded`), `drizzle/0001_*`, `backend/db/seed.ts`.
- `app/api/categorize`, `frontend/components/spending/{CategorizeRunner,ReviewView,TxnActions}.tsx`. Tests: `tests/categorize.test.ts`.

### 2026-12-13 · `pdf-import` `account-detection` · PDF statements and automatic accounts
Branch: `feature/spending-insights` · Status: shipped

Why: banks mostly hand out PDFs, and you should not have to set up an account before dropping a file.

Changes:
- PDF statements (with `unpdf`, local, no network): words are grouped into rows and columns by position; two-line
  headers, wrapped narrations, amounts on the next line and dates printed once are handled. Password-protected
  PDFs ask for the password, used once and never stored. Scanned PDFs get a clear message.
- Debit or credit comes from Dr/Cr marks, signs, or the running balance; unsigned amounts with none of these are
  refused instead of guessed.
- The bank, account type and last 4 digits are read from the statement; the account is found or created. A
  manual account picker appears only when a statement does not show them.

Files:
- `backend/parsers/pdf.ts`, `backend/parsers/csv.ts`, `backend/import/{importStatement,detectAccount}.ts`,
  `app/api/import/route.ts`, `frontend/components/ImportForm.tsx`, `fixtures/icici-two-weeks.pdf` (made up).
  Tests: `tests/pdf.test.ts`, `tests/import.test.ts`.

### 2026-12-13 · `statement-safety` · Statement files never reach git
Branch: `feature/spending-insights` · Status: shipped

Why: statements must stay on this machine and never be pushed to GitHub.

Changes:
- Uploads are read in memory and never written to disk.
- `.gitignore` blocks PDF, CSV, XLS(X), OFX and QIF anywhere except the made-up `/fixtures`.
- A health check (and a test) raises an alert if a statement file is tracked by git, or sits in the project
  folder without being ignored.

Files:
- `.gitignore`, `backend/privacy/statementFiles.ts`, `backend/health/checks.ts`, `tests/statementSafety.test.ts`.
- `next.config.ts`: `NEXT_DIST_DIR` lets a test build run beside your own `npm run dev`.

### 2026-12-10 · `network-guard` · Network guard and live privacy alerts
Branch: `feature/network-guard` · Status: shipped

Why: the AI gateway only covered AI calls. Any code (a library, a future feature, the browser page) could still
send data to a cloud server. Now nothing can leave the machine without being blocked and shown as an alert.

Changes:
- Server: `instrumentation.ts` installs the guard at startup. It wraps `net.Socket.prototype.connect`, the path
  every outgoing TCP connection in Node takes (fetch, http, https, tls, the ollama client). Connections to
  anything other than this machine are refused before DNS lookup or connect, and recorded with the calling code.
  This machine's own network addresses count as local, so the LAN-exposure probe works.
  `LEDGERLENS_EGRESS=monitor` lets connections through but still alerts. `LEDGERLENS_EGRESS_ALLOW` lists
  exceptions (none by default).
- Browser: a Content-Security-Policy on every page lets it load from and send to this app only. The browser
  reports blocked requests to `/api/csp-report`, and they join the same alert log.
- Alerts: a `network-guard` health check turns red (alert bar plus red Health dot) on any blocked or leaked
  attempt and names the host and the code that tried. A live toast (`EgressWatcher`) polls `/api/egress` every
  5 s and pops up as soon as an attempt happens, without a reload.
- `npm run test:ai` runs a live smoke test against the local Ollama with made-up text and the guard on. On the dev
  machine, `qwen3:8b` categorized "NETFLIX.COM" correctly and `nomic-embed-text` returned a vector in about 13 s,
  with no connection off the machine.

Files:
- `backend/privacy/egress.ts`, `backend/privacy/csp.ts`, `instrumentation.ts` (new).
- `app/api/egress/route.ts`, `app/api/csp-report/route.ts`, `frontend/components/EgressWatcher.tsx` (new).
- `next.config.ts`: security headers. `app/layout.tsx`: live toast. `backend/health/checks.ts`: `network-guard`
  check; the cache refreshes when the guard records something.
- `tests/egress.test.ts`, `tests/ai.live.test.ts` (new); `tests/ai.test.ts`. `package.json`: `test:ai`.
- `backend/features/registry.ts`, `docs/*`, `CLAUDE.md`.

### 2026-12-10 · `privacy-health` · Keep the web server off the network
Branch: `feature/lan-lockdown` · Status: shipped

Why: plain `next dev` listens on every network interface, so anyone on the same Wi-Fi could open the app and read
every transaction through `/transactions` and `/api/accounts`. That was confirmed on the dev machine.

Changes:
- `npm run dev` and `npm start` listen on 127.0.0.1 only.
- New `app-exposed` health check (red when failing): it tries the app's port on each of the machine's network
  addresses and names any that answer.

Files:
- `package.json`: `-H 127.0.0.1` on `dev` and `start`.
- `backend/health/lanProbe.ts`: network-address listing and TCP probe (no data sent).
- `backend/health/checks.ts`: the `app-exposed` check; `lanProbe` is injectable for tests.
- `tests/lanProbe.test.ts`, `tests/ai.test.ts`: probe against real sockets; check severities.
- `docs/ARCHITECTURE.md`, `docs/PROJECT_STATUS.md`, `README.md`: guardrail and privacy notes.

### 2026-12-10 · `local-ai-gateway` + `privacy-health` · Local AI gateway, privacy and health alerts
Branch: `feature/local-ai-gateway` · Status: shipped

Why: AI must run only on this machine, through one place that can be checked. Anything that could quietly send
data elsewhere, or otherwise go off radar, should be flagged in the app.

Changes:
- `backend/ai/` is the only AI path, one file per job:
  - `config.ts`: settings and the local-only policy (loopback hosts, no `-cloud` models).
  - `client.ts`: the only `ollama` import; every request passes `localOnlyFetch`, which blocks other hosts,
    including the package's ollama.com web search.
  - `calls.ts`: what features use. `chatJson` (JSON schema, temperature 0, zod-validated, one retry),
    `writeProse` (0.4), `embedTexts`.
  - `audit.ts`: logs task, model, host and time of every call, never content.
  - `probe.ts`: read-only probes for health checks.
- `backend/health/checks.ts` holds 8 checks:
  - Privacy: AI host local, cloud AI keys in the environment, telemetry, Ollama exposed on the network, cloud
    models installed.
  - AI: Ollama up, required models present, every recorded call local.
  - Data: statements whose balances don't reconcile.
- The alert bar shows under the nav on every page when a check fails (red for errors, amber for warnings). A
  coloured dot sits on the new **Health** link. `/health` lists all checks with fixes and the AI call log.
  `GET /api/health` returns the same as JSON.
- Next.js telemetry is off. `npm run dev|build|start` set `NEXT_TELEMETRY_DISABLED=1`, and
  `next telemetry disable` was run on the dev machine.
- Guards: ESLint lets only `backend/ai/client.ts` import `ollama` and keeps feature code off the client. Tests
  cover the policy, the fetch block, JSON calls with retry, the audit log and the health checks.

Files:
- `backend/ai/{config,client,calls,audit,probe}.ts`, `backend/health/checks.ts`, `shared/health.ts` (new).
- `frontend/components/HealthAlertBar.tsx`, `HealthView.tsx`; `app/health/page.tsx`, `app/api/health/route.ts` (new).
- `app/layout.tsx`: alert bar, Health link, dynamic rendering. `eslint.config.mjs`: AI import rules.
- `package.json`: telemetry off in scripts. `tests/ai.test.ts` (new); `tests/architecture.test.ts`.
- `backend/features/registry.ts`, `docs/*`, `CLAUDE.md`.

### 2026-12-09 · `status-cafe` · Status café
Branch: `feature/status-cafe` · Status: shipped

Why: a playful, animated view of project status, built from `docs/PROJECT_STATUS.md` so the doc and the page
never drift. Also a place for brainstormed ideas so they are tracked, not lost.

Changes:
- New **Status** page (`/status`), laid out as a coffee house:
  - The sign flickers on. A coffee pot fills to the shipped share of the plan.
  - The espresso machine shows brewing features as cups filling to their task progress, with drips and steam.
  - The order rail shows "next" features as swinging tickets.
  - The pickup counter shows shipped features as served cups sliding in.
  - The pantry holds planned features by phase, and the specials board holds brainstormed ideas.
- Every section of `PROJECT_STATUS.md` is rendered below as a chalkboard. The phase table becomes cups filled to
  each phase's progress. The file is re-read on every visit, so edits show without a rebuild.
- New feature status `idea` for brainstormed features. Ideas are excluded from progress percentages.
- Tracker tests: the status doc's phase table and headline count must match the registry, and the tracker pages
  and docs must exist.
- `CLAUDE.md` now has tracker rules: every start, ship or brainstorm updates the registry and the docs.

Files:
- `backend/status/projectStatus.ts` (new): reads and parses the status doc; `phaseProgressFromDoc`.
- `shared/statusDoc.ts` (new): parsed doc types. `shared/features.ts`: `idea` status, `Roadmap.total`.
- `frontend/components/StatusCafe.tsx`, `StatusCafe.module.css`, `InlineMd.tsx` (new).
- `app/status/page.tsx` (new); `app/layout.tsx`: Status nav link.
- `backend/features/registry.ts`: `status-cafe` entry, plan totals exclude ideas.
- `frontend/components/FeatureBrewery.tsx`, `BrewerySummary.tsx`: idea status, plan totals, link to the café.
- `tests/statusDoc.test.ts` (new); `docs/*`, `CLAUDE.md`.

### 2026-12-09 · `feature-brewery` · Feature brewery, backend/frontend split, project docs
Branch: `feature/structure-docs-brewery` · Status: shipped

Why: to see at a glance what is shipped, brewing and next; to keep UI and server code apart as the app grows; and
to keep a written record of architecture, guardrails and progress.

Changes:
- New **Features** page (`/features`). Each phase is a pipe whose fill level shows its shipped share. Shipped
  features dock into the "live product" core one after another. Brewing features bubble and show task progress.
  Features that shipped since your last visit are announced and glow. Reduced-motion settings turn the animation off.
- The overview shows a compact brewery strip linking to `/features`. It replaces an earlier hardcoded pipeline,
  so the roadmap now has one source.
- `GET /api/features` returns the roadmap as JSON.
- Code is split into `backend/` (was `lib/`), `frontend/` and `shared/`. Pages and API routes in `app/` are now
  thin. Page-level SQL moved into `backend/queries/overview.ts` and `backend/queries/accounts.ts`.
- `formatMoney` moved to `shared/money.ts` so UI code no longer imports a backend parser.
- ESLint rules block cross-layer runtime imports. `tests/architecture.test.ts` checks the registry, the boundaries
  and this log.
- Added `docs/ARCHITECTURE.md`, `docs/PROJECT_STATUS.md` and this log. Updated `CLAUDE.md` and `README.md`.

Files:
- `backend/features/registry.ts` (new): phases and all 22 planned features with status.
- `shared/features.ts`, `shared/money.ts` (new): roadmap types, `featureProgress`, `formatMoney`.
- `frontend/components/FeatureBrewery.tsx`, `FeatureBrewery.module.css` (new): the animated dashboard.
- `frontend/components/BrewerySummary.tsx`, `OverviewView.tsx`, `TransactionsView.tsx` (new), `ImportForm.tsx`
  (moved from `app/import/page.tsx`), `frontend/ui.ts` (new).
- `app/page.tsx`, `app/import/page.tsx`, `app/transactions/page.tsx`, `app/api/accounts/route.ts`: now thin.
- `app/features/page.tsx`, `app/api/features/route.ts` (new); `app/layout.tsx`: Features nav link.
- `backend/queries/overview.ts`, `backend/queries/accounts.ts` (new); `backend/parsers/money.ts`: `formatMoney` removed.
- `eslint.config.mjs`, `drizzle.config.ts`, `tests/*.ts`: new paths and rules.

### 2026-12-06 · `overview` · Overview
Branch: Phase 1 commit · Status: shipped

Changes:
- Transaction count, period covered, money in and out, and the last 10 imports with their balance check.

Files:
- `app/page.tsx` (now `frontend/components/OverviewView.tsx` + `backend/queries/overview.ts`).

### 2026-12-06 · `transaction-explorer` · Transaction explorer
Branch: Phase 1 commit · Status: shipped

Changes:
- Paginated list filtered by account, date range, direction and description, with in and out totals.
- `GET /api/transactions` with zod-validated filters.

Files:
- `backend/queries/transactions.ts`, `app/transactions/page.tsx`, `app/api/transactions/route.ts`.

### 2026-12-06 · `csv-import` · CSV statement import
Branch: Phase 1 commit · Status: shipped

Changes:
- Accounts: create and list savings, current and credit-card accounts.
- Multi-file CSV import. Finds the header row and maps HDFC, ICICI, SBI, Axis, Kotak and card `Amount` + `Dr/Cr`
  layouts.
- Indian amounts to integer paise. `DD/MM/YY`, `01-Apr-2025` and ISO dates, with day/month order detection.
- Running-balance reconciliation in either file order. Mismatches are flagged.
- Same file rejected by hash. Overlapping statements add only new rows. Identical same-day rows are kept apart
  by an occurrence counter.
- Narration cleanup (`UPI-SWIGGY-...` → `SWIGGY`) and transaction type tags.

Files:
- `backend/parsers/*`, `backend/import/*`, `app/api/import/route.ts`, `app/api/accounts/route.ts`,
  `frontend/components/ImportForm.tsx`, `fixtures/*`, `tests/parsers.test.ts`, `tests/import.test.ts`.

### 2026-12-06 · `foundation` · Project foundation
Branch: Phase 1 commit · Status: shipped

Changes:
- Next.js 15, TypeScript strict, Tailwind, Vitest, ESLint.
- SQLite schema for accounts, statements, transactions, merchants and categories. The first migration is applied
  on startup, and 27 starter categories are seeded.

Files:
- `backend/db/schema.ts`, `backend/db/client.ts`, `backend/db/seed.ts`, `drizzle/0000_init.sql`, config files.
