/** Read-only probes of the local AI setup, for health checks. Sends no user data. */
import { recordAiCall } from "./audit";
import { getAiPort, type AiPort } from "./client";
import { aiConfigProblems } from "./config";

/** The AI port, or null when the config breaks the local-only policy (no client is built then). */
export function safeAiPort(env: Record<string, string | undefined> = process.env): AiPort | null {
  return aiConfigProblems(env).length ? null : getAiPort();
}

/** Installed Ollama model names. */
export async function listInstalledModels(port: AiPort): Promise<string[]> {
  const started = Date.now();
  const models = await port.listModels();
  recordAiCall({ at: new Date().toISOString(), task: "health-check", kind: "list", model: "-", host: port.config.host, ok: true, ms: Date.now() - started, attempts: 1 });
  return models;
}
