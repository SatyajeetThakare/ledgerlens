import { eq } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, type Account } from "../db/schema";
import { detectBank } from "../parsers/columns";

export interface DetectedAccount {
  bank: string | null;
  last4: string | null;
  accountType: "savings" | "current" | "credit_card";
}

/** Reads the bank, last 4 digits and account type from the text above the transaction table. */
export function detectAccount(preamble: string): DetectedAccount {
  const bank = detectBank(preamble);
  const number = preamble.match(/(?:a\/?c|acct|account|card)\s*(?:no|number|num)?\b[\s.:#,-]*((?:[\dX*•][\dX*• -]{2,24})\d{4})(?!\d)/i);
  const card = /credit card|card (?:number|no)|minimum (?:amount|payment) due|total (?:amount|payment) due/i.test(preamble);
  return {
    bank: bank === "generic" ? null : bank,
    last4: number ? number[1].replace(/\D/g, "").slice(-4) : null,
    accountType: card ? "credit_card" : /current a(?:\/?c|ccount)/i.test(preamble) ? "current" : "savings",
  };
}

/**
 * The account a statement belongs to: an existing one with the same last 4 digits and bank, else a new one.
 * Returns null when the statement does not say enough, so nothing is ever filed under a guess.
 */
export function resolveAccount(db: DB, d: DetectedAccount): { account: Account; created: boolean } | null {
  if (!d.bank || !d.last4) return null;
  const match = db.select().from(accounts).where(eq(accounts.last4, d.last4)).all()
    .find((a) => a.bank.toLowerCase().includes(d.bank!.toLowerCase()) && (a.accountType === "credit_card") === (d.accountType === "credit_card"));
  if (match) return { account: match, created: false };
  const account = db.insert(accounts).values({ bank: d.bank, last4: d.last4, accountType: d.accountType }).returning().get();
  return { account, created: true };
}
