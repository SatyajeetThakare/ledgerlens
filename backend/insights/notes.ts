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
const TIME = new Set(["paid", "due", "next", "last"]);
const DATE = /\d{4}-\d{2}-\d{2}/g;
const norm = (n: string) => n.replace(/,/g, "").replace(/\.0+$/, "");

/** Words that say what a number is. A number in the note must not carry one its own fact does not. */
const ROLES = ["paid", "due", "next", "last", "average", "highest", "peak", "lowest", "most", "least", "usual", "typical", "normal", "total", "month", "monthly", "week", "weekly", "day", "daily", "year", "yearly", "annual", "share", "payment", "single", "per"];
const words = (s: string) => new Set((s.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => w.replace(/s$/, "")));
const rolesIn = (s: string) => { const w = words(s); return ROLES.filter((r) => w.has(r)); };
const numbersIn = (s: string) => (s.match(NUMBER) ?? []).map(norm);

/**
 * True when the note only restates the facts: every number and month in it appears in the facts, and every
 * number is used with words its own fact supports (so a month's total cannot become "the highest single payment").
 */
export function groundedIn(text: string, facts: string[]): boolean {
  const all = facts.join(" ");
  const nums = new Set(numbersIn(all));
  const months = new Set((all.match(MONTHS) ?? []).map((m) => m.toLowerCase().slice(0, 3)));
  if (!numbersIn(text).every((n) => nums.has(n))) return false;
  const dates = new Set(all.match(DATE) ?? []);
  if (!(text.match(DATE) ?? []).every((d) => dates.has(d))) return false;
  if (!(text.match(MONTHS) ?? []).every((m) => months.has(m.toLowerCase().slice(0, 3)))) return false;
  for (const clause of text.split(/[;:()]|[.,](?!\d)|\b(?:with|while|and|but|which|whereas)\b/i)) {
    const ns = numbersIn(clause.replace(DATE, ""));
    const ds = clause.match(DATE) ?? [];
    if (ns.length === 0 && ds.length === 0) continue;
    const allowed = new Set(facts.filter((f) => ds.some((d) => f.includes(d)) || numbersIn(f.replace(DATE, "")).some((n) => ns.includes(n))).flatMap(rolesIn));
    if (rolesIn(clause).some((r) => !allowed.has(r))) return false;
    // "paid", "due", "next", "last" must match the fact that holds the date itself.
    const time = rolesIn(clause).filter((r) => TIME.has(r));
    if (ds.some((d) => !facts.some((f) => f.includes(d) && time.every((r) => rolesIn(f).includes(r))))) return false;
  }
  return true;
}

/** A cached, fact-checked note from the local AI, or the facts themselves when that is not possible. */
export async function getNote(db: DB, topic: string, facts: string[], port?: AiPort): Promise<Note> {
  const plain: Note = { text: facts.join(" "), source: "facts" };
  if (facts.length === 0) return plain;
  const key = crypto.createHash("sha256").update(JSON.stringify(["v2", topic, facts])).digest("hex");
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
