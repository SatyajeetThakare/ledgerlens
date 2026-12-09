import { asc } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts } from "../db/schema";

export function listAccounts(db: DB) {
  return db.select().from(accounts).orderBy(asc(accounts.id)).all();
}

export type NewAccount = typeof accounts.$inferInsert;

export function createAccount(db: DB, input: NewAccount) {
  return db.insert(accounts).values(input).returning().get();
}
