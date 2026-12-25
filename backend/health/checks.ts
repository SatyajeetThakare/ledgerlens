/**
 * Privacy and health checks behind the in-app alert bar and /health. Each check says what is off and how to fix
 * it. Add a check here whenever something could quietly go off radar (see CLAUDE.md).
 */
import { eq, sql } from "drizzle-orm";
import { recentAiCalls } from "../ai/audit";
import type { AiPort } from "../ai/client";
import { aiConfigProblems, isCloudModel, isLocalUrl } from "../ai/config";
import { listInstalledModels, safeAiPort } from "../ai/probe";
import type { DB } from "../db/client";
import { getEgressState, type EgressState } from "../privacy/egress";
import { accounts, merchants, statements, transactions } from "../db/schema";
import { scanStatementFiles, type StatementScan } from "../privacy/statementFiles";
import { readPayee } from "../categorize/payee";
import { defaultLanProbe, type LanProbe } from "./lanProbe";
import { formatMoney } from "@/shared/money";
import type { HealthCheck, HealthReport } from "@/shared/health";

/** Environment variables that would let code reach a cloud AI service. LedgerLens never reads them. */
const CLOUD_AI_KEYS = [
  "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "GOOGLE_GENERATIVE_AI_API_KEY",
  "MISTRAL_API_KEY", "GROQ_API_KEY", "COHERE_API_KEY", "OLLAMA_API_KEY", "AZURE_OPENAI_API_KEY", "HF_TOKEN",
];

export interface HealthDeps {
  env?: Record<string, string | undefined>;
  db?: DB;
  /** Null when the AI config itself is unsafe (no port is built). */
  port?: AiPort | null;
  timeoutMs?: number;
  /** Finds network addresses where the app is reachable. Tests pass a stub. */
  lanProbe?: LanProbe;
  /** Network guard state; defaults to the live one. */
  egress?: EgressState;
  /** Statement files git would commit; defaults to a local `git ls-files` scan. */
  statementScan?: () => StatementScan;
}

export async function runHealthChecks(deps: HealthDeps = {}): Promise<HealthReport> {
  const env = deps.env ?? process.env;
  const checks: HealthCheck[] = [];

  // 1. AI stays on this machine.
  const policy = aiConfigProblems(env);
  checks.push(
    policy.length
      ? { id: "ai-local-only", area: "privacy", severity: "error", title: "AI settings point off this machine", detail: `${policy.join(" ")} LedgerLens will refuse every AI call until this is fixed.`, fix: "Unset LEDGERLENS_OLLAMA_URL or point it at http://127.0.0.1:11434, and use local model names." }
      : { id: "ai-local-only", area: "privacy", severity: "ok", title: "AI runs only on this machine", detail: "AI calls go to Ollama on localhost through one guarded client. Other hosts and cloud models are blocked." },
  );

  // 1b. Network guard: nothing may connect to a server off this machine.
  const egress = deps.egress ?? getEgressState();
  const leaked = egress.events.filter((e) => !e.blocked);
  const blocked = egress.events.filter((e) => e.blocked);
  const hosts = (list: typeof egress.events) => [...new Set(list.map((e) => `${e.host} (${e.source})`))].join(", ");
  if (!egress.installed) {
    checks.push({ id: "network-guard", area: "privacy", severity: "warning", title: "Network guard is not running", detail: "The server is not blocking connections to other machines.", fix: "Start the app with npm run dev or npm start so instrumentation.ts installs the guard." });
  } else if (leaked.length) {
    checks.push({ id: "network-guard", area: "privacy", severity: "error", title: "Something connected to a server off this machine", detail: `${leaked.length} connection(s) went out in monitor mode: ${hosts(leaked)}. Latest from: ${leaked[0].origin}.`, fix: "Find the code named above. Set LEDGERLENS_EGRESS=block (the default) to stop it." });
  } else if (blocked.length) {
    checks.push({ id: "network-guard", area: "privacy", severity: "error", title: "Blocked an attempt to reach a cloud server", detail: `${blocked.length} attempt(s) stopped before connecting: ${hosts(blocked)}. Nothing was sent. Latest from: ${blocked[0].origin}.`, fix: "Find what made the request (named above) and remove it. The alert clears when the app restarts." });
  } else {
    checks.push({ id: "network-guard", area: "privacy", severity: "ok", title: "No connections to other machines", detail: `The network guard is on (${egress.mode} mode). The server and the browser page may only talk to this machine; any attempt to reach elsewhere is blocked and shown here.` });
  }

  // 2. Cloud AI keys in the environment.
  const keys = CLOUD_AI_KEYS.filter((k) => env[k]);
  checks.push(
    keys.length
      ? { id: "cloud-ai-keys", area: "privacy", severity: "warning", title: "Cloud AI keys are visible to the app", detail: `${keys.join(", ")} ${keys.length === 1 ? "is" : "are"} set in the environment the app runs in. LedgerLens never uses ${keys.length === 1 ? "it" : "them"}, but nothing should need ${keys.length === 1 ? "it" : "them"} here.`, fix: "Start the app from a shell without these variables, or unset them for this project." }
      : { id: "cloud-ai-keys", area: "privacy", severity: "ok", title: "No cloud AI keys in the app's environment", detail: "No OpenAI, Anthropic, Gemini or similar keys are visible to the app." },
  );

  // 3. Next.js usage telemetry.
  checks.push(
    env.NEXT_TELEMETRY_DISABLED === "1"
      ? { id: "telemetry", area: "privacy", severity: "ok", title: "Next.js telemetry is off", detail: "The framework sends no usage statistics." }
      : { id: "telemetry", area: "privacy", severity: "warning", title: "Next.js telemetry may be on", detail: "Next.js can send anonymous build and usage statistics (no finance data).", fix: "Start the app with npm run dev or npm start (they set NEXT_TELEMETRY_DISABLED=1), and run npx next telemetry disable once." },
  );

  // 4. Ollama daemon exposed to the network.
  const daemonHost = env.OLLAMA_HOST;
  if (daemonHost && /^(https?:\/\/)?0\.0\.0\.0/.test(daemonHost)) {
    checks.push({ id: "ollama-exposed", area: "privacy", severity: "warning", title: "Ollama may be listening on your network", detail: `OLLAMA_HOST=${daemonHost} lets other devices on your network use your Ollama.`, fix: "Unset OLLAMA_HOST, or set it to 127.0.0.1." });
  }

  // 4b. The LedgerLens web server itself reachable from other devices.
  try {
    const exposed = await withTimeout((deps.lanProbe ?? defaultLanProbe(env))(), deps.timeoutMs ?? 1500);
    checks.push(
      exposed.length
        ? { id: "app-exposed", area: "privacy", severity: "error", title: "LedgerLens is reachable from your network", detail: `Other devices on your Wi-Fi or LAN can open this app, and your transactions, at ${exposed.join(", ")}.`, fix: "Stop the server and start it with npm run dev or npm start, which listen on 127.0.0.1 only. Don't run next dev directly." }
        : { id: "app-exposed", area: "privacy", severity: "ok", title: "LedgerLens is reachable only from this machine", detail: "The web server does not answer on any network address, only on localhost." },
    );
  } catch (e) {
    checks.push({ id: "app-exposed", area: "privacy", severity: "warning", title: "Could not check network exposure", detail: `The check failed (${e instanceof Error ? e.message : e}).`, fix: "Start the app with npm run dev or npm start, which listen on 127.0.0.1 only." });
  }

  // 5–6. Ollama reachable, models installed, no cloud models pulled.
  const port = deps.port === undefined ? safeAiPort(env) : deps.port;
  if (port) {
    try {
      const models = await withTimeout(listInstalledModels(port), deps.timeoutMs ?? 1500);
      const has = (want: string) => models.some((m) => m === want || m === `${want}:latest`);
      checks.push({ id: "ollama-up", area: "ai", severity: "ok", title: "Ollama is running", detail: `${models.length} model${models.length === 1 ? "" : "s"} installed at ${port.config.host}.` });
      const missing = [port.config.chatModel, port.config.embedModel].filter((m) => !has(m));
      checks.push(
        missing.length
          ? { id: "ollama-models", area: "ai", severity: "warning", title: "AI models missing", detail: `${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} not installed.`, fix: missing.map((m) => `ollama pull ${m}`).join("; ") }
          : { id: "ollama-models", area: "ai", severity: "ok", title: "AI models installed", detail: `${port.config.chatModel} (chat) and ${port.config.embedModel} (embeddings).` },
      );
      const cloud = models.filter(isCloudModel);
      if (cloud.length) {
        checks.push({ id: "ollama-cloud-models", area: "privacy", severity: "warning", title: "Ollama cloud models are installed", detail: `${cloud.join(", ")} run on ollama.com, not on this machine. LedgerLens refuses them, but other apps could use them.`, fix: cloud.map((m) => `ollama rm ${m}`).join("; ") });
      }
    } catch (e) {
      checks.push({ id: "ollama-up", area: "ai", severity: "warning", title: "Ollama is not reachable", detail: `Could not reach ${port.config.host} (${e instanceof Error ? e.message : e}). Import and browsing still work; AI features will wait.`, fix: "Open the Ollama app or run ollama serve." });
    }
  }

  // 7. Every AI call so far went to this machine.
  const calls = recentAiCalls();
  const offMachine = calls.filter((c) => !isLocalUrl(c.host));
  const failed = calls.filter((c) => !c.ok);
  const real = calls.filter((c) => c.kind !== "list").length;
  checks.push(
    offMachine.length
      ? { id: "ai-calls", area: "privacy", severity: "error", title: "An AI call went off this machine", detail: `${offMachine.length} recorded call(s) targeted ${[...new Set(offMachine.map((c) => c.host))].join(", ")}.`, fix: "Stop the app and check LEDGERLENS_OLLAMA_URL." }
      : { id: "ai-calls", area: "ai", severity: failed.length ? "warning" : "ok", title: real ? `${real} AI call${real === 1 ? "" : "s"} since start, all local` : "No AI calls with your data yet", detail: failed.length ? `${failed.length} failed after a retry; the latest: ${failed[0].task}: ${failed[0].error ?? "unknown error"}` : `Every call is recorded (task, model, host, time), never the data sent.${calls.length > real ? ` Health checks also listed installed models ${calls.length - real} time${calls.length - real === 1 ? "" : "s"}.` : ""}` },
  );

  // 8. Data: statements whose running balance did not reconcile.
  if (deps.db) {
    const bad = deps.db
      .select({ fileName: statements.fileName, bank: accounts.bank, note: statements.balanceNote })
      .from(statements)
      .innerJoin(accounts, eq(accounts.id, statements.accountId))
      .where(eq(statements.balanceCheck, "mismatch"))
      .all();
    checks.push(
      bad.length
        ? { id: "balance-mismatch", area: "data", severity: "warning", title: `${bad.length} statement${bad.length === 1 ? "" : "s"} did not reconcile`, detail: bad.slice(0, 5).map((b) => `${b.bank}: ${b.fileName}${b.note ? ` (${b.note})` : ""}`).join("; "), fix: "Check the file for missing rows; totals from these statements may be off." }
        : { id: "balance-mismatch", area: "data", severity: "ok", title: "All statement balances reconcile", detail: "Every imported statement with a balance column adds up." },
    );
  }

  // A stored row with no description is almost always a totals line misread as a payment.
  if (deps.db) {
    const blank = deps.db.select({ date: transactions.txnDate, amount: transactions.amount }).from(transactions).where(eq(transactions.descriptionRaw, "")).all();
    checks.push(
      blank.length
        ? { id: "blank-payments", area: "data", severity: "warning", title: `${blank.length} payment${blank.length === 1 ? " has" : "s have"} no description`, detail: `${blank.slice(0, 5).map((b) => `${formatMoney(b.amount)} on ${b.date}`).join("; ")}. This is often a statement's totals line read as a payment, which inflates your spending.`, fix: "Compare with the statement. Open Transactions, find the row, and exclude it if it is not a real payment." }
        : { id: "blank-payments", area: "data", severity: "ok", title: "Every payment has a description", detail: "No totals or summary lines were read as payments." },
    );
  }

  // A payee name that starts with a symbol lost letters while the narration was cleaned ("&tfinance" for L&T).
  if (deps.db) {
    const odd = deps.db.selectDistinct({ name: merchants.canonicalName }).from(merchants)
      .innerJoin(transactions, eq(transactions.merchantId, merchants.id))
      .where(sql`${merchants.canonicalName} glob '[^A-Za-z0-9]*'`).all();
    checks.push(
      odd.length
        ? { id: "payee-names", area: "data", severity: "warning", title: `${odd.length} payee name${odd.length === 1 ? "" : "s"} lost letters`, detail: `${odd.slice(0, 5).map((o) => `"${o.name}"`).join(", ")} start${odd.length === 1 ? "s" : ""} with a symbol, so part of the name was cut while reading the statement. Rules and corrections may not match it.`, fix: "Compare with the statement and report the narration so the name reader can be fixed." }
        : { id: "payee-names", area: "data", severity: "ok", title: "Payee names read whole", detail: "No payee name starts with a symbol." },
    );
  }

  // Payee names are read from each narration. If a bank's layout is not understood, names quietly fall back.
  if (deps.db) {
    const out = deps.db.select({ raw: transactions.descriptionRaw }).from(transactions).where(sql`${transactions.amount} < 0 and ${transactions.descriptionRaw} <> ''`).all();
    const unread = out.filter((r) => readPayee(r.raw) === null).length;
    const share = out.length ? unread / out.length : 0;
    checks.push(
      unread >= 5 && share >= 0.2
        ? { id: "payee-unread", area: "data", severity: "warning", title: `Could not read who was paid for ${unread} payments (${Math.round(share * 100)}%)`, detail: "These show a shortened merchant name instead of the exact payee. A bank's narration layout may not be understood yet.", fix: "Open Payments, By payee: rows marked \"no name in the statement\" are the ones. Report the bank so its layout can be added." }
        : { id: "payee-unread", area: "data", severity: "ok", title: "Payees read from narrations", detail: out.length ? `The exact payee was read for ${out.length - unread} of ${out.length} payments.` : "No payments yet." },
    );
  }

  // 9. Statement files must never reach git (and from there GitHub).
  try {
    const { tracked, unignored } = (deps.statementScan ?? scanStatementFiles)();
    const list = (f: string[]) => f.slice(0, 5).join(", ") + (f.length > 5 ? ` and ${f.length - 5} more` : "");
    checks.push(
      tracked.length
        ? { id: "statement-files", area: "privacy", severity: "error", title: "A statement file is in git", detail: `${list(tracked)} ${tracked.length === 1 ? "is" : "are"} tracked, so the next push would send ${tracked.length === 1 ? "it" : "them"} to GitHub.`, fix: "Run git rm --cached on the file, commit, and keep statements outside the project folder." }
        : unignored.length
          ? { id: "statement-files", area: "privacy", severity: "warning", title: "A statement file could be committed", detail: `${list(unignored)} ${unignored.length === 1 ? "sits" : "sit"} in the project folder and .gitignore does not cover ${unignored.length === 1 ? "it" : "them"}.`, fix: "Move the file out of the project folder. LedgerLens never needs statement files kept on disk." }
          : { id: "statement-files", area: "privacy", severity: "ok", title: "No statement files can reach git", detail: "Uploads are read in memory and never saved, and .gitignore blocks PDF, CSV and spreadsheet files." },
    );
  } catch {
    // Not a git checkout (e.g. a deployed copy): nothing can be pushed from here.
  }

  const counts = { ok: 0, warning: 0, error: 0 };
  for (const c of checks) counts[c.severity]++;
  return { checks, counts, checkedAt: new Date().toISOString() };
}

const cache: { at: number; egressCount: number; report?: Promise<HealthReport> } = { at: 0, egressCount: 0 };

/** Health report for page renders, cached for 15 seconds; refreshed at once when the network guard records something. */
export function getHealthReport(db: DB): Promise<HealthReport> {
  const egressCount = getEgressState().events.length;
  if (!cache.report || Date.now() - cache.at > 15_000 || egressCount !== cache.egressCount) {
    cache.at = Date.now();
    cache.egressCount = egressCount;
    cache.report = runHealthChecks({ db });
  }
  return cache.report;
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms))]);
}
