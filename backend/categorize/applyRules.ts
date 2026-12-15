import { and, eq, inArray, isNull, ne, or } from "drizzle-orm";
import type { DB } from "../db/client";
import { accounts, categories, categoryRules, merchants, transactions } from "../db/schema";
import { merchantName } from "./merchant";
import { SEED_RULES } from "./rules";

interface Row {
  clean: string;
  raw: string;
  amount: number;
  txnType: string;
  accountType: string;
}

/** Category from the built-in rules, or null when only a person or the local AI can tell. */
export function seedCategory(r: Row): string | null {
  if (r.amount > 0) {
    if (r.accountType === "credit_card") return /payment|thank you|autopay/i.test(r.raw) ? "Credit Card Payment" : "Refunds & Cashback";
    if (/\b(SALARY|PAYROLL|STIPEND)\b/.test(r.clean)) return "Salary";
    if (/\b(REFUND|REVERSAL|REVERSED|CASHBACK)\b/i.test(r.raw)) return "Refunds & Cashback";
    if (r.txnType === "interest" || /\bDIVIDEND\b/.test(r.clean) || /(INT|FIN|SPL)DIV\d/i.test(r.raw)) return "Interest & Dividends";
    const rule = SEED_RULES.find((s) => s.pattern.test(r.clean));
    if (!rule) return null;
    // Money back from a fund or your own account stays what it is; money back from a shop is a refund.
    return ["Investments", "Self Transfer"].includes(rule.category) ? rule.category : "Refunds & Cashback";
  }
  // PDF lines wrap inside words ("US S TOCKS"), so this one is matched without spaces.
  if (/USSTOCKS/i.test(r.raw.replace(/\s/g, ""))) return "Investments";
  const rule = SEED_RULES.find((s) => s.pattern.test(r.clean));
  if (rule) return rule.category;
  if (r.txnType === "atm") return "Cash Withdrawal";
  if (r.txnType === "fee" || r.txnType === "interest") return "Bank Charges & Fees";
  if (r.txnType === "emi") return "Loan EMI";
  return null;
}

/**
 * Names merchants and applies your corrections, then the built-in rules, then transfer matching. Safe to re-run:
 * rows you categorized yourself are never touched, and AI answers are kept unless a rule or correction covers them.
 */
export function applyRules(db: DB) {
  db.transaction((tx) => {
    const catId = new Map(tx.select().from(categories).all().map((c) => [c.name, c.id]));
    const merchantId = new Map(tx.select().from(merchants).all().map((x) => [x.canonicalName, x.id]));
    const learned = new Map(tx.select().from(categoryRules).all().map((r) => [`${r.merchantId}|${r.direction}`, r.categoryId]));
    const rows = tx
      .select({ t: transactions, accountType: accounts.accountType })
      .from(transactions)
      .innerJoin(accounts, eq(accounts.id, transactions.accountId))
      .where(or(isNull(transactions.categorizedBy), ne(transactions.categorizedBy, "user")))
      .all();

    for (const { t, accountType } of rows) {
      const name = merchantName(t.descriptionClean, t.descriptionRaw);
      let mid = merchantId.get(name);
      if (mid === undefined) {
        mid = tx.insert(merchants).values({ canonicalName: name }).returning({ id: merchants.id }).get().id;
        merchantId.set(name, mid);
      }
      const seed = seedCategory({ clean: t.descriptionClean, raw: t.descriptionRaw, amount: t.amount, txnType: t.txnType, accountType });
      const categoryId = learned.get(`${mid}|${t.direction}`) ?? (seed ? catId.get(seed) : undefined);
      if (categoryId !== undefined) {
        if (t.merchantId !== mid || t.categoryId !== categoryId || t.categorizedBy !== "rule") {
          tx.update(transactions).set({ merchantId: mid, categoryId, categorizedBy: "rule", confidence: 1 }).where(eq(transactions.id, t.id)).run();
        }
      } else if (t.categorizedBy === "llm") {
        if (t.merchantId !== mid) tx.update(transactions).set({ merchantId: mid }).where(eq(transactions.id, t.id)).run();
      } else {
        tx.update(transactions).set({ merchantId: mid, categoryId: null, categorizedBy: null, confidence: null }).where(eq(transactions.id, t.id)).run();
      }
    }
  });
  matchTransfers(db);
}

const DAY = 86_400_000;

/**
 * Pairs a debit in one of your accounts with the same amount arriving in another within 3 days. Only rows no rule
 * recognised (or already marked as a transfer) are considered, so a shop payment is never mistaken for one.
 */
export function matchTransfers(db: DB) {
  const self = db.select().from(categories).where(eq(categories.name, "Self Transfer")).get();
  if (!self) return;
  const open = db
    .select({ id: transactions.id, accountId: transactions.accountId, date: transactions.txnDate, amount: transactions.amount })
    .from(transactions)
    .where(and(or(isNull(transactions.categoryId), eq(transactions.categoryId, self.id), eq(transactions.categorizedBy, "llm")), or(isNull(transactions.categorizedBy), ne(transactions.categorizedBy, "user"))))
    .all();
  const credits = open.filter((t) => t.amount > 0);
  const used = new Set<number>();
  const pairs: number[] = [];
  for (const d of open.filter((t) => t.amount < 0)) {
    const gap = (c: (typeof open)[number]) => Math.abs(Date.parse(c.date) - Date.parse(d.date)) / DAY;
    const match = credits
      .filter((c) => !used.has(c.id) && c.accountId !== d.accountId && c.amount === -d.amount && gap(c) <= 3)
      .sort((a, b) => gap(a) - gap(b))[0];
    if (!match) continue;
    used.add(match.id);
    pairs.push(d.id, match.id);
  }
  for (let i = 0; i < pairs.length; i += 500) {
    db.update(transactions).set({ categoryId: self.id, categorizedBy: "rule", confidence: 1 }).where(inArray(transactions.id, pairs.slice(i, i + 500))).run();
  }
}
