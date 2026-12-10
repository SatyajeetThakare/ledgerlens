/**
 * The public AI API for the rest of the backend. Feature code imports from here, never from ./client.
 * Rules from CLAUDE.md: temperature 0 (0.4 for prose), JSON-schema `format`, zod-validated reply, one retry.
 * Task prompts live in their own files under backend/ai/tasks/ and call these helpers.
 */
import { z } from "zod";
import { recordAiCall } from "./audit";
import { getAiPort, type AiPort } from "./client";
import { AiPolicyError, isCloudModel } from "./config";

export class AiReplyError extends Error {
  readonly name = "AiReplyError";
}

export interface JsonCall<T extends z.ZodType> {
  /** Short name for the audit log, e.g. "categorize". */
  task: string;
  schema: T;
  system: string;
  user: string;
  temperature?: number;
  model?: string;
  port?: AiPort;
}

/** One structured chat call: schema-constrained, validated, retried once with the validation error. */
export async function chatJson<T extends z.ZodType>(call: JsonCall<T>): Promise<z.infer<T>> {
  const port = call.port ?? getAiPort();
  const model = call.model ?? port.config.chatModel;
  if (isCloudModel(model)) throw new AiPolicyError(`Model ${model} is an Ollama cloud model; LedgerLens only uses local models.`);
  const format = z.toJSONSchema(call.schema);
  const started = Date.now();
  let user = call.user;
  let lastError = "";

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const raw = await port.chat({ model, system: call.system, user, format, temperature: call.temperature ?? 0 });
      const parsed = call.schema.safeParse(JSON.parse(raw));
      if (parsed.success) {
        recordAiCall({ at: new Date().toISOString(), task: call.task, kind: "chat", model, host: port.config.host, ok: true, ms: Date.now() - started, attempts: attempt });
        return parsed.data;
      }
      lastError = z.prettifyError(parsed.error);
    } catch (e) {
      if (e instanceof AiPolicyError) throw e;
      lastError = e instanceof Error ? e.message : String(e);
    }
    user = `${call.user}\n\nYour previous reply was invalid:\n${lastError}\nReply again with JSON that matches the schema exactly.`;
  }

  recordAiCall({ at: new Date().toISOString(), task: call.task, kind: "chat", model, host: port.config.host, ok: false, ms: Date.now() - started, attempts: 2, error: lastError.slice(0, 200) });
  throw new AiReplyError(`AI task "${call.task}" failed after a retry: ${lastError}`);
}

const Prose = z.object({ text: z.string().min(1).max(600) });

/** Short insight text. Same rules, temperature 0.4. */
export async function writeProse(call: Omit<JsonCall<typeof Prose>, "schema" | "temperature">): Promise<string> {
  return (await chatJson({ ...call, schema: Prose, temperature: 0.4 })).text;
}

/** Embeddings with the local embedding model. */
export async function embedTexts(task: string, texts: string[], port: AiPort = getAiPort()): Promise<number[][]> {
  const model = port.config.embedModel;
  if (isCloudModel(model)) throw new AiPolicyError(`Model ${model} is an Ollama cloud model.`);
  const started = Date.now();
  try {
    const out = await port.embed(model, texts);
    recordAiCall({ at: new Date().toISOString(), task, kind: "embed", model, host: port.config.host, ok: true, ms: Date.now() - started, attempts: 1 });
    return out;
  } catch (e) {
    recordAiCall({ at: new Date().toISOString(), task, kind: "embed", model, host: port.config.host, ok: false, ms: Date.now() - started, attempts: 1, error: String(e).slice(0, 200) });
    throw e;
  }
}
