import { and, desc, eq, gte, like, lte, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { DB } from "../db/client";
import { accounts, categories, merchants, transactions } from "../db/schema";

export const TransactionFilters = z.object({
  accountId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  q: z.string().trim().max(100).optional(),
  direction: z.enum(["debit", "credit"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(100),
});
export type TransactionFilters = z.infer<typeof TransactionFilters>;

export function listTransactions(db: DB, f: TransactionFilters) {
  const where: SQL[] = [];
  if (f.accountId) where.push(eq(transactions.accountId, f.accountId));
  if (f.from) where.push(gte(transactions.txnDate, f.from));
  if (f.to) where.push(lte(transactions.txnDate, f.to));
  if (f.direction) where.push(eq(transactions.direction, f.direction));
  if (f.q) where.push(like(transactions.descriptionRaw, `%${f.q.replace(/[%_]/g, "")}%`));
  const cond = where.length ? and(...where) : undefined;

  const rows = db
    .select({
      id: transactions.id,
      txnDate: transactions.txnDate,
      descriptionRaw: transactions.descriptionRaw,
      descriptionClean: transactions.descriptionClean,
      amount: transactions.amount,
      balanceAfter: transactions.balanceAfter,
      txnType: transactions.txnType,
      bank: accounts.bank,
      last4: accounts.last4,
      currency: accounts.currency,
      merchant: merchants.canonicalName,
      category: categories.name,
      excluded: transactions.excluded,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(cond)
    .orderBy(desc(transactions.txnDate), desc(transactions.id))
    .limit(f.pageSize)
    .offset((f.page - 1) * f.pageSize)
    .all();

  const totals = db
    .select({
      count: sql<number>`count(*)`,
      debits: sql<number>`coalesce(sum(case when ${transactions.amount} < 0 then ${transactions.amount} end), 0)`,
      credits: sql<number>`coalesce(sum(case when ${transactions.amount} > 0 then ${transactions.amount} end), 0)`,
    })
    .from(transactions)
    .where(cond)
    .get()!;

  return { rows, totals, page: f.page, pageSize: f.pageSize };
}
