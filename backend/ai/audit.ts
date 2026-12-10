/** In-memory record of AI calls since the server started, shown on /health. Never stores prompts or replies. */
export interface AiCallRecord {
  at: string;
  task: string;
  kind: "chat" | "embed" | "list";
  model: string;
  host: string;
  ok: boolean;
  ms: number;
  attempts: number;
  error?: string;
}

const MAX = 200;
const g = globalThis as unknown as { __ledgerlensAiAudit?: AiCallRecord[] };

export function recordAiCall(r: AiCallRecord) {
  const log = (g.__ledgerlensAiAudit ??= []);
  log.push(r);
  if (log.length > MAX) log.splice(0, log.length - MAX);
}

export function recentAiCalls(): AiCallRecord[] {
  return [...(g.__ledgerlensAiAudit ?? [])].reverse();
}

/** Tests only: start from an empty log. */
export function clearAiCalls() {
  g.__ledgerlensAiAudit = [];
}
