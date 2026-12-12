import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { AiPolicyError } from "../ai/config";
import type { AiPort } from "../ai/client";
import { writeNote } from "../ai/tasks/notes";
import type { DB } from "../db/client";
import { aiNotes } from "../db/schema";

export interface Note {
  text: string;
  /** "ai" = written by the local model and checked; "facts" = the plain facts, because the AI was off or failed the check. */
  source: "ai" | "facts";
  reason?: string;
}

const NUMBER = /\d[\d,]*(?:\.\d+)?/g;
const MONTHS = /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/gi;
const norm = (n: string) => n.replace(/,/g, "").replace(/\.0+$/, "");

/** True when every number and month in `text` appears in the facts: the AI may word things, not invent them. */
export function groundedIn(text: string, facts: string[]): boolean {
  const all = facts.join(" ");
  const nums = new Set((all.match(NUMBER) ?? []).map(norm));
  const months = new Set((all.match(MONTHS) ?? []).map((m) => m.toLowerCase().slice(0, 3)));
  return (
    (text.match(NUMBER) ?? []).every((n) => nums.has(norm(n))) &&
    (text.match(MONTHS) ?? []).every((m) => months.has(m.toLowerCase().slice(0, 3)))
  );
}

/** A cached, fact-checked note from the local AI, or the facts themselves when that is not possible. */
export async function getNote(db: DB, topic: string, facts: string[], port?: AiPort): Promise<Note> {
  const plain: Note = { text: facts.join(" "), source: "facts" };
  if (facts.length === 0) return plain;
  const key = crypto.createHash("sha256").update(JSON.stringify([topic, facts])).digest("hex");
  const cached = db.select().from(aiNotes).where(eq(aiNotes.key, key)).get();
  if (cached) return { text: cached.text, source: "ai" };
  try {
    let text = await writeNote(topic, facts, port);
    if (!groundedIn(text, facts)) {
      text = await writeNote(`${topic}. Your last reply used a number or month that is not in the facts; use only theirs`, facts, port);
    }
    if (!groundedIn(text, facts)) {
      return { ...plain, reason: "The local AI's wording used a number that is not in the facts, so the facts are shown instead." };
    }
    db.insert(aiNotes).values({ key, text, model: "local" }).onConflictDoNothing().run();
    return { text, source: "ai" };
  } catch (e) {
    if (e instanceof AiPolicyError) return { ...plain, reason: e.message };
    return { ...plain, reason: "The local AI is not available right now (is Ollama running?), so the plain facts are shown." };
  }
}
