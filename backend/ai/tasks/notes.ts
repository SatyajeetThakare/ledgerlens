import { writeProse } from "../calls";
import type { AiPort } from "../client";

/**
 * A short note in plain English from facts the app already computed. The AI only words them: the caller rejects
 * any reply with a number or month that is not in the facts (see backend/insights/notes.ts).
 */
export async function writeNote(topic: string, facts: string[], port?: AiPort): Promise<string> {
  return writeProse({
    task: `note:${topic.split(":")[0]}`,
    port,
    system: [
      "You write 2 or 3 short, plain sentences for someone reviewing their own spending.",
      "Use only the facts given. Copy every amount, date and month exactly as written, and keep each number with the words of its own fact (a month total stays a month total, an average stays an average). Never calculate or add new numbers.",
      "Say what stands out and one practical next step. No greetings, no headings, no emoji, no advice to invest.",
      'Reply as JSON: {"text": "..."}.',
    ].join(" "),
    user: `Topic: ${topic}\nFacts:\n${facts.map((f) => `- ${f}`).join("\n")}`,
  });
}
