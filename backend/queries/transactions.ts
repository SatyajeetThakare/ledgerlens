import { and, desc, eq, gte, isNull, like, lte, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import type { Payee, PaymentCardSection, PaymentGroup, PaymentGroupCard, PaymentSection } from "@/shared/analysis";
import { readPayee } from "../categorize/payee";
import { groupOf, groupRank } from "@/shared/categoryGroups";
import type { DB } from "../db/client";
import { accounts, categories, merchants, transactions } from "../db/schema";

export const TransactionFilters = z.object({
  accountId: z.coerce.number().int().positive().optional(),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  q: z.string().trim().max(100).optional(),
  direction: z.enum(["debit", "credit"]).optional(),
  /** Exact payee name, as the By payee view gives it. */
  payee: z.string().trim().max(200).optional(),
  /** A category id, or "none" for payments without one. */
  category: z.union([z.literal("none"), z.coerce.number().int().positive()]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(500).default(100),
});
export type TransactionFilters = z.infer<typeof TransactionFilters>;

function condition(f: TransactionFilters) {
  const where: SQL[] = [];
  if (f.accountId) where.push(eq(transactions.accountId, f.accountId));
  if (f.from) where.push(gte(transactions.txnDate, f.from));
  if (f.to) where.push(lte(transactions.txnDate, f.to));
  if (f.direction) where.push(eq(transactions.direction, f.direction));
  if (f.q) where.push(like(transactions.descriptionRaw, `%${f.q.replace(/[%_]/g, "")}%`));
  if (f.category) where.push(f.category === "none" ? isNull(transactions.categoryId) : eq(transactions.categoryId, f.category));
  return where.length ? and(...where) : undefined;
}

const selectRows = (db: DB, cond: SQL | undefined) =>
  db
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
      categoryId: transactions.categoryId,
      category: categories.name,
      kind: categories.kind,
      excluded: transactions.excluded,
    })
    .from(transactions)
    .innerJoin(accounts, eq(accounts.id, transactions.accountId))
    .leftJoin(merchants, eq(merchants.id, transactions.merchantId))
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .where(cond)
    .orderBy(desc(transactions.txnDate), desc(transactions.id))
    .$dynamic();

const selectTotals = (db: DB, cond: SQL | undefined) =>
  db
    .select({
      count: sql<number>`count(*)`,
      debits: sql<number>`coalesce(sum(case when ${transactions.amount} < 0 then ${transactions.amount} end), 0)`,
      credits: sql<number>`coalesce(sum(case when ${transactions.amount} > 0 then ${transactions.amount} end), 0)`,
    })
    .from(transactions)
    .where(cond)
    .get()!;

type Row = ReturnType<typeof withPayee>[number];
const withPayee = <T extends { descriptionRaw: string }>(rows: T[]) => rows.map((r) => ({ ...r, payee: readPayee(r.descriptionRaw) as Payee | null }));
const samePayee = (r: Row, name: string) => r.payee?.name.toUpperCase() === name.toUpperCase();

export function listTransactions(db: DB, f: TransactionFilters) {
  const cond = condition(f);
  if (!f.payee) {
    const rows = withPayee(selectRows(db, cond).limit(f.pageSize).offset((f.page - 1) * f.pageSize).all());
    return { rows, totals: selectTotals(db, cond), page: f.page, pageSize: f.pageSize };
  }
  // The payee is read from the narration in code, so this filter runs here rather than in SQL.
  const all = withPayee(selectRows(db, cond).all()).filter((r) => samePayee(r, f.payee!));
  const totals = {
    count: all.length,
    debits: all.reduce((n, r) => n + (r.amount < 0 ? r.amount : 0), 0),
    credits: all.reduce((n, r) => n + (r.amount > 0 ? r.amount : 0), 0),
  };
  return { rows: all.slice((f.page - 1) * f.pageSize, f.page * f.pageSize), totals, page: f.page, pageSize: f.pageSize };
}

export interface PayeeTotal {
  name: string;
  /** False when the narration names nobody and the merchant name stands in. */
  exact: boolean;
  via: string | null;
  channel: Payee["channel"];
  /** Positive paise, excluded payments left out. */
  out: number;
  in: number;
  count: number;
  lastDate: string;
  /** The categories used for this payee, most payments first. */
  categories: string[];
}

/** Everyone you paid or were paid by, biggest first, with the exact name from the statement where there is one. */
export function paymentsByPayee(db: DB, f: TransactionFilters) {
  const cond = condition(f);
  let rows = withPayee(selectRows(db, cond).all());
  if (f.payee) rows = rows.filter((r) => samePayee(r, f.payee!));
  const byName = new Map<string, PayeeTotal & { cats: Map<string, number> }>();
  for (const r of rows) {
    const name = r.payee?.name ?? r.merchant ?? (r.descriptionClean || "No description");
    const key = name.toUpperCase();
    const p = byName.get(key) ?? { name, exact: r.payee !== null, via: r.payee?.via ?? null, channel: r.payee?.channel ?? null, out: 0, in: 0, count: 0, lastDate: r.txnDate, categories: [], cats: new Map() };
    p.count++;
    if (!r.excluded) {
      if (r.amount < 0) p.out -= r.amount;
      else p.in += r.amount;
    }
    if (r.txnDate > p.lastDate) p.lastDate = r.txnDate;
    p.via ??= r.payee?.via ?? null;
    const cat = r.category ?? "Needs a category";
    p.cats.set(cat, (p.cats.get(cat) ?? 0) + 1);
    byName.set(key, p);
  }
  const payees = [...byName.values()]
    .map(({ cats, ...p }) => ({ ...p, categories: [...cats].sort((a, b) => b[1] - a[1]).map(([c]) => c) }))
    .sort((a, b) => b.out + b.in - (a.out + a.in) || a.name.localeCompare(b.name));
  return { payees, totals: selectTotals(db, cond) };
}

const SECTIONS: PaymentSection["id"][] = ["spending", "income", "investment", "transfer"];

/**
 * Matching payments grouped by category, biggest first, in the sections the overview uses: money out counts as
 * spending unless it is a transfer or investment, and uncategorized money out is spending too. Excluded payments are
 * listed but left out of the totals. Each group carries its latest `perGroup` payments.
 */
export function paymentsByCategory(db: DB, f: TransactionFilters, perGroup = 50) {
  const cond = condition(f);
  const groups = new Map<string, { section: PaymentSection["id"]; g: PaymentGroup }>();
  for (const t of withPayee(selectRows(db, cond).all()).filter((r) => !f.payee || samePayee(r, f.payee))) {
    const section = t.kind === null || (t.kind === "expense" && t.amount > 0) ? (t.amount < 0 ? "spending" : "income") : t.kind === "expense" ? "spending" : t.kind;
    const key = `${section}:${t.categoryId}`;
    const { g } = groups.get(key) ?? { g: { categoryId: t.categoryId, name: t.category ?? "Needs a category", out: 0, in: 0, count: 0, excluded: 0, share: 0, payments: [] } as PaymentGroup };
    g.count++;
    if (t.excluded) g.excluded++;
    else if (t.amount < 0) g.out -= t.amount;
    else g.in += t.amount;
    if (g.payments.length < perGroup) {
      g.payments.push({ id: t.id, date: t.txnDate, merchant: t.merchant ?? (t.descriptionClean || t.descriptionRaw), payee: t.payee, description: t.descriptionRaw, account: [t.bank, t.last4].filter(Boolean).join(" "), amount: t.amount, excluded: t.excluded });
    }
    groups.set(key, { section, g });
  }
  const sections = SECTIONS.flatMap((id): PaymentSection[] => {
    const mine = [...groups.values()].filter((x) => x.section === id).map((x) => x.g);
    if (mine.length === 0) return [];
    const size = (g: PaymentGroup) => g.out + g.in;
    const all = mine.reduce((n, g) => n + size(g), 0);
    return [{
      id,
      out: mine.reduce((n, g) => n + g.out, 0),
      in: mine.reduce((n, g) => n + g.in, 0),
      groups: mine.sort((a, b) => size(b) - size(a)).map((g) => ({ ...g, share: all ? size(g) / all : 0 })),
    }];
  });
  return { sections, totals: selectTotals(db, cond) };
}

/**
 * The same payments one level up: each section's categories gathered into their groups from shared/categoryGroups.ts,
 * biggest group first. Totals are the sum of the categories, so they match the overview the same way.
 */
export function paymentCards(db: DB, f: TransactionFilters, perGroup = 50) {
  const { sections, totals } = paymentsByCategory(db, f, perGroup);
  const size = (x: { out: number; in: number }) => x.out + x.in;
  const cards: PaymentCardSection[] = sections.map((s) => {
    const byGroup = new Map<string, PaymentGroupCard>();
    for (const c of s.groups) {
      const g = groupOf(c.categoryId === null ? null : c.name);
      const card = byGroup.get(g.id) ?? { key: `${s.id}.${g.id}`, name: g.name, icon: g.icon, out: 0, in: 0, count: 0, excluded: 0, share: 0, categories: [] };
      card.out += c.out;
      card.in += c.in;
      card.count += c.count;
      card.excluded += c.excluded;
      card.categories.push(c);
      byGroup.set(g.id, card);
    }
    const all = size(s);
    const groups = [...byGroup.entries()]
      .sort(([a, x], [b, y]) => size(y) - size(x) || groupRank(a) - groupRank(b))
      .map(([, g]) => ({ ...g, share: all ? size(g) / all : 0, categories: g.categories.map((c) => ({ ...c, share: size(g) ? size(c) / size(g) : 0 })) }));
    return { id: s.id, out: s.out, in: s.in, groups };
  });
  return { sections: cards, totals };
}
