/**
 * AI settings and the local-only policy. LedgerLens talks to Ollama on this machine and nowhere else.
 *
 *   LEDGERLENS_OLLAMA_URL    default http://127.0.0.1:11434 (must be localhost / 127.0.0.1 / ::1)
 *   LEDGERLENS_CHAT_MODEL    default qwen3:8b
 *   LEDGERLENS_EMBED_MODEL   default nomic-embed-text
 *
 * Ollama "cloud" models (names like `gpt-oss:120b-cloud`) run on ollama.com even when called through the local
 * daemon, so they are refused too.
 */
export interface AiConfig {
  host: string;
  chatModel: string;
  embedModel: string;
}

export class AiPolicyError extends Error {
  readonly name = "AiPolicyError";
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function isLocalUrl(url: string | URL): boolean {
  try {
    const u = typeof url === "string" ? new URL(url) : url;
    return (u.protocol === "http:" || u.protocol === "https:") && LOOPBACK.has(u.hostname);
  } catch {
    return false;
  }
}

/** True for Ollama models that are served from ollama.com rather than this machine. */
export function isCloudModel(name: string): boolean {
  return /(^|[-:])cloud\b/i.test(name);
}

/** Policy problems with the given environment, without throwing. Empty means the config is safe. */
export function aiConfigProblems(env: Record<string, string | undefined> = process.env): string[] {
  const c = readAiConfig(env);
  const problems: string[] = [];
  if (!isLocalUrl(c.host)) problems.push(`AI host ${c.host} is not on this machine.`);
  for (const m of [c.chatModel, c.embedModel]) if (isCloudModel(m)) problems.push(`Model ${m} is an Ollama cloud model.`);
  return problems;
}

function readAiConfig(env: Record<string, string | undefined>): AiConfig {
  return {
    host: env.LEDGERLENS_OLLAMA_URL?.trim() || "http://127.0.0.1:11434",
    chatModel: env.LEDGERLENS_CHAT_MODEL?.trim() || "qwen3:8b",
    embedModel: env.LEDGERLENS_EMBED_MODEL?.trim() || "nomic-embed-text",
  };
}

/** The AI config, or an AiPolicyError if it would send data off this machine. */
export function loadAiConfig(env: Record<string, string | undefined> = process.env): AiConfig {
  const problems = aiConfigProblems(env);
  if (problems.length) throw new AiPolicyError(`Local AI policy: ${problems.join(" ")}`);
  return readAiConfig(env);
}
