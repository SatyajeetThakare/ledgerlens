import { desc, eq, sql } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, statements, transactions } from "../db/schema";

/** Headline totals and the latest imports for the overview page. */
export function getOverview(db: DB) {
  const stats = db
    .select({
      count: sql<number>`count(*)`,
      first: sql<string | null>`min(${transactions.txnDate})`,
      last: sql<string | null>`max(${transactions.txnDate})`,
      out: sql<number>`coalesce(sum(case when ${transactions.amount} < 0 then -${transactions.amount} end), 0)`,
      in: sql<number>`coalesce(sum(case when ${transactions.amount} > 0 then ${transactions.amount} end), 0)`,
    })
    .from(transactions)
    .get()!;
  const recentImports = db
    .select({
      id: statements.id,
      fileName: statements.fileName,
      bank: accounts.bank,
      periodStart: statements.periodStart,
      periodEnd: statements.periodEnd,
      rowsImported: statements.rowsImported,
      rowsDuplicate: statements.rowsDuplicate,
      balanceCheck: statements.balanceCheck,
      balanceNote: statements.balanceNote,
    })
    .from(statements)
    .innerJoin(accounts, eq(accounts.id, statements.accountId))
    .orderBy(desc(statements.id))
    .limit(10)
    .all();
  return { stats, recentImports };
}

export type Overview = ReturnType<typeof getOverview>;
