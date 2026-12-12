import { and, eq, isNull, sql } from "drizzle-orm";
import type { AiPort } from "../ai/client";
import { categorizeMerchants } from "../ai/tasks/categorize";
import type { DB } from "../db/client";
import { categories, merchants, transactions } from "../db/schema";
import { formatMoney } from "@/shared/money";

const BATCH = 12;
/** AI answers below this wait on the Review page. They still count in totals, under the suggested category. */
export const REVIEW_BELOW = 0.7;

function pending(db: DB) {
  return db
    .select({
      merchantId: transactions.merchantId,
      merchant: merchants.canonicalName,
      direction: transactions.direction,
      sample: sql<string>`min(${transactions.descriptionClean})`,
      count: sql<number>`count(*)`,
      typical: sql<number>`cast(avg(abs(${transactions.amount})) as integer)`,
    })
    .from(transactions)
    .innerJoin(merchants, eq(merchants.id, transactions.merchantId))
    .where(isNull(transactions.categoryId))
    .groupBy(transactions.merchantId, transactions.direction)
    .orderBy(transactions.direction)
    .all();
}

/** Merchants the local AI still has to look at. */
export const pendingMerchants = (db: DB) => pending(db).length;

/** Sends one batch to the local AI. Call until `remaining` is 0; each call always makes progress or throws. */
export async function categorizeNextBatch(db: DB, port?: AiPort): Promise<{ done: number; remaining: number }> {
  const all = pending(db);
  if (all.length === 0) return { done: 0, remaining: 0 };
  const direction = all[0].direction;
  const batch = all.filter((r) => r.direction === direction).slice(0, BATCH);
  const cats = db.select().from(categories).where(eq(categories.kind, direction === "debit" ? "expense" : "income")).all();
  const answers = await categorizeMerchants(
    batch.map((b) => ({ ...b, typical: formatMoney(b.typical) })), cats.map((c) => c.name), direction, port,
  );
  const fallback = cats.find((c) => c.name === (direction === "debit" ? "Other Expense" : "Other Income"))!;
  db.transaction((tx) => {
    batch.forEach((b, i) => {
      const a = answers[i];
      const categoryId = cats.find((c) => c.name === a?.category)?.id ?? fallback.id;
      tx.update(transactions)
        .set({ categoryId, categorizedBy: "llm", confidence: a?.confidence ?? 0 })
        .where(and(eq(transactions.merchantId, b.merchantId!), eq(transactions.direction, b.direction), isNull(transactions.categoryId)))
        .run();
    });
  });
  return { done: batch.length, remaining: all.length - batch.length };
}
