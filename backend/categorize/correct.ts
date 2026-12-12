import { and, eq } from "drizzle-orm";
import type { DB } from "../db/client";
import { categories, categoryRules, transactions } from "../db/schema";

/** Sets a category by hand. With `always`, every payment to that merchant follows, now and in future imports. */
export function setCategory(db: DB, id: number, categoryId: number, always: boolean): boolean {
  const t = db.select().from(transactions).where(eq(transactions.id, id)).get();
  const c = db.select().from(categories).where(eq(categories.id, categoryId)).get();
  if (!t || !c) return false;
  const values = { categoryId, categorizedBy: "user" as const, confidence: 1 };
  db.transaction((tx) => {
    if (always && t.merchantId !== null) {
      tx.insert(categoryRules).values({ merchantId: t.merchantId, direction: t.direction, categoryId })
        .onConflictDoUpdate({ target: [categoryRules.merchantId, categoryRules.direction], set: { categoryId } }).run();
      tx.update(transactions).set(values).where(and(eq(transactions.merchantId, t.merchantId), eq(transactions.direction, t.direction))).run();
    } else tx.update(transactions).set(values).where(eq(transactions.id, id)).run();
  });
  return true;
}

export function setExcluded(db: DB, id: number, excluded: boolean): boolean {
  return db.update(transactions).set({ excluded }).where(eq(transactions.id, id)).run().changes > 0;
}
