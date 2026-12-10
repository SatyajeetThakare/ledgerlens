/**
 * The ONLY file allowed to import the `ollama` package (ESLint and tests/architecture.test.ts enforce it).
 * Every request goes through `localOnlyFetch`, so even a library feature that targets another host (such as the
 * package's ollama.com web search) is blocked before any byte leaves the machine.
 */
import { Ollama } from "ollama";
import { AiPolicyError, isLocalUrl, loadAiConfig, type AiConfig } from "./config";

export interface ChatParams {
  model: string;
  system: string;
  user: string;
  /** JSON schema for Ollama's `format`. */
  format: object;
  temperature: number;
}

/** What the rest of the AI layer needs from Ollama. Tests pass a fake. */
export interface AiPort {
  readonly config: AiConfig;
  chat(p: ChatParams): Promise<string>;
  embed(model: string, input: string[]): Promise<number[][]>;
  listModels(): Promise<string[]>;
}

export const localOnlyFetch: typeof fetch = (input, init) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!isLocalUrl(url)) return Promise.reject(new AiPolicyError(`Blocked AI request to ${new URL(url).host}: only this machine is allowed.`));
  return fetch(input, init);
};

let port: AiPort | null = null;

export function getAiPort(): AiPort {
  if (port) return port;
  const config = loadAiConfig();
  const ollama = new Ollama({ host: config.host, fetch: localOnlyFetch });
  port = {
    config,
    async chat(p) {
      const res = await ollama.chat({
        model: p.model,
        stream: false,
        think: false,
        format: p.format,
        options: { temperature: p.temperature },
        messages: [
          { role: "system", content: p.system },
          { role: "user", content: p.user },
        ],
      });
      return res.message.content;
    },
    async embed(model, input) {
      return (await ollama.embed({ model, input })).embeddings;
    },
    async listModels() {
      return (await ollama.list()).models.map((m) => m.name);
    },
  };
  return port;
}
