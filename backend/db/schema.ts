import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text, uniqueIndex, index } from "drizzle-orm/sqlite-core";

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`;

export const accounts = sqliteTable("accounts", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bank: text("bank").notNull(),
  accountType: text("account_type", { enum: ["savings", "current", "credit_card"] }).notNull(),
  last4: text("last4"),
  nickname: text("nickname"),
  currency: text("currency").notNull().default("INR"),
  createdAt: text("created_at").notNull().default(now),
});

export const statements = sqliteTable(
  "statements",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id").notNull().references(() => accounts.id),
    fileName: text("file_name").notNull(),
    fileHash: text("file_hash").notNull(),
    profile: text("profile").notNull(),
    periodStart: text("period_start"),
    periodEnd: text("period_end"),
    rowsTotal: integer("rows_total").notNull().default(0),
    rowsImported: integer("rows_imported").notNull().default(0),
    rowsDuplicate: integer("rows_duplicate").notNull().default(0),
    balanceCheck: text("balance_check", { enum: ["ok", "mismatch", "unavailable"] }).notNull(),
    balanceNote: text("balance_note"),
    importedAt: text("imported_at").notNull().default(now),
  },
  (t) => [uniqueIndex("statements_file_hash_uq").on(t.accountId, t.fileHash)],
);

export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull().unique(),
  parentId: integer("parent_id"),
  kind: text("kind", { enum: ["income", "expense", "transfer", "investment"] }).notNull(),
  isEssential: integer("is_essential", { mode: "boolean" }).notNull().default(false),
});

export const merchants = sqliteTable("merchants", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  canonicalName: text("canonical_name").notNull().unique(),
  aliases: text("aliases", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
  defaultCategoryId: integer("default_category_id").references(() => categories.id),
});

export const transactions = sqliteTable(
  "transactions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    accountId: integer("account_id").notNull().references(() => accounts.id),
    statementId: integer("statement_id").notNull().references(() => statements.id),
    txnDate: text("txn_date").notNull(), // YYYY-MM-DD
    valueDate: text("value_date"),
    descriptionRaw: text("description_raw").notNull(),
    descriptionClean: text("description_clean").notNull(),
    /** Signed amount in minor units (paise): negative = money out. */
    amount: integer("amount").notNull(),
    direction: text("direction", { enum: ["debit", "credit"] }).notNull(),
    balanceAfter: integer("balance_after"),
    refNo: text("ref_no"),
    txnType: text("txn_type").notNull().default("other"),
    merchantId: integer("merchant_id").references(() => merchants.id),
    categoryId: integer("category_id").references(() => categories.id),
    subcategory: text("subcategory"),
    isTransfer: integer("is_transfer", { mode: "boolean" }).notNull().default(false),
    isRecurring: integer("is_recurring", { mode: "boolean" }).notNull().default(false),
    recurringGroupId: integer("recurring_group_id"),
    isOneTime: integer("is_one_time", { mode: "boolean" }).notNull().default(false),
    necessity: text("necessity", { enum: ["essential", "discretionary", "avoidable"] }),
    /** Left out of every spending figure because the user said so. */
    excluded: integer("excluded", { mode: "boolean" }).notNull().default(false),
    flags: text("flags", { mode: "json" }).$type<string[]>().notNull().default(sql`'[]'`),
    categorizedBy: text("categorized_by", { enum: ["rule", "llm", "user"] }),
    confidence: real("confidence"),
    dedupeHash: text("dedupe_hash").notNull(),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [
    uniqueIndex("transactions_dedupe_uq").on(t.dedupeHash),
    index("transactions_date_idx").on(t.txnDate),
    index("transactions_account_idx").on(t.accountId),
    index("transactions_category_idx").on(t.categoryId),
  ],
);

/** Categories the user corrected, by merchant and direction. They beat built-in rules and the AI. */
export const categoryRules = sqliteTable(
  "category_rules",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    merchantId: integer("merchant_id").notNull().references(() => merchants.id),
    direction: text("direction", { enum: ["debit", "credit"] }).notNull(),
    categoryId: integer("category_id").notNull().references(() => categories.id),
    createdAt: text("created_at").notNull().default(now),
  },
  (t) => [uniqueIndex("category_rules_merchant_uq").on(t.merchantId, t.direction)],
);

/** Notes written by the local AI, keyed by a hash of the facts they describe, so changed facts get a new note. */
export const aiNotes = sqliteTable("ai_notes", {
  key: text("key").primaryKey(),
  text: text("text").notNull(),
  model: text("model").notNull(),
  createdAt: text("created_at").notNull().default(now),
});

export type Account = typeof accounts.$inferSelect;
export type Statement = typeof statements.$inferSelect;
export type Transaction = typeof transactions.$inferSelect;
export type Category = typeof categories.$inferSelect;
