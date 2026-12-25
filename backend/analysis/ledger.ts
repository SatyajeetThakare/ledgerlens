import { asc, eq } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, categories, merchants, transactions } from "../db/schema";
import type { Txn } from "@/shared/analysis";
import { readPayee } from "../categorize/payee";

/** Every transaction with its account, merchant and category, oldest first. */
export function loadLedger(db: DB): Txn[] {
  return db
    .select({ t: transactions, bank: accounts.bank, last4: accounts.last4, nickname: accounts.nickname, merchant: merchants.canonicalName, c: categories })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .orderBy(asc(transactions.txnDate), asc(transactions.id))
    .all()
    .map(({ t, bank, last4, nickname, merchant, c }) => ({
      id: t.id,
      date: t.txnDate,
      accountId: t.accountId,
      account: [nickname || bank, last4].filter(Boolean).join(" "),
      amount: t.amount,
      merchant: merchant ?? t.descriptionClean,
      payee: readPayee(t.descriptionRaw),
      description: t.descriptionRaw,
      categoryId: t.categoryId,
      category: c?.name ?? (t.amount < 0 ? "Not yet categorized" : "Money in, not yet categorized"),
      kind: c?.kind ?? null,
      essential: c?.isEssential ?? false,
      by: t.categorizedBy,
      confidence: t.confidence,
      excluded: t.excluded,
    }));
}

/** Money out that counts as spending: not a transfer, investment or something you excluded. Uncategorized counts. */
export const isSpend = (t: Txn) => t.amount < 0 && !t.excluded && (t.kind === "expense" || t.kind === null);
