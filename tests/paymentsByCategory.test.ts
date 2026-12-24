import { describe, expect, it } from "vitest";
import { loadLedger } from "@/backend/analysis/ledger";
import { summarize } from "@/backend/analysis/spending";
import { setCategory, setExcluded } from "@/backend/categorize/correct";
import { openDb } from "@/backend/db/client";
import { importStatement } from "@/backend/import/importStatement";
import { seedCategory } from "@/backend/categorize/applyRules";
import { merchantName } from "@/backend/categorize/merchant";
import { SEED_CATEGORIES } from "@/backend/db/seed";
import { cleanDescription } from "@/backend/parsers/normalize";
import { listTransactions, paymentCards, paymentsByCategory, TransactionFilters } from "@/backend/queries/transactions";
import { CATEGORY_GROUPS, groupOf } from "@/shared/categoryGroups";
import { sampleYearCsv } from "./helpers/sampleYear";

const all = TransactionFilters.parse({});
async function yearDb() {
  const db = openDb(":memory:");
  await importStatement(db, { fileName: "year.csv", content: Buffer.from(sampleYearCsv()) });
  return db;
}

describe("payments by category", () => {
  it("agrees with the overview, category by category, and loses no payment", async () => {
    const db = await yearDb();
    const { sections, totals } = paymentsByCategory(db, all);
    const s = summarize(loadLedger(db), { range: "all" })!;
    const spending = sections.find((x) => x.id === "spending")!;
    expect(spending.out).toBe(s.spend);
    expect(spending.groups.map((g) => [g.name, g.out])).toEqual(s.categories.map((c) => [c.name, c.spend]));
    expect(sections.find((x) => x.id === "investment")!.out).toBe(s.invested);
    expect(sections.flatMap((x) => x.groups).reduce((n, g) => n + g.count, 0)).toBe(totals.count);
  });

  it("lists an excluded payment but leaves it out of the total", async () => {
    const db = await yearDb();
    const before = paymentsByCategory(db, all).sections[0].groups[0];
    const p = before.payments[0];
    setExcluded(db, p.id, true);
    const after = paymentsByCategory(db, all).sections[0].groups.find((g) => g.categoryId === before.categoryId)!;
    expect(after).toMatchObject({ count: before.count, excluded: 1, out: before.out + p.amount });
  });

  it("keeps a refund in a spending category under money in, so spending still matches the overview", async () => {
    const db = await yearDb();
    const credit = loadLedger(db).find((t) => t.amount > 0)!;
    const shop = loadLedger(db).find((t) => t.category === "Groceries")!;
    setCategory(db, credit.id, shop.categoryId!, false);
    const { sections } = paymentsByCategory(db, all);
    expect(sections.find((x) => x.id === "spending")!.out).toBe(summarize(loadLedger(db), { range: "all" })!.spend);
    expect(sections.find((x) => x.id === "income")!.groups.find((g) => g.name === "Groceries")?.in).toBe(credit.amount);
  });

  it("caps the payments per category while counting all, and the date list can show the rest", async () => {
    const db = await yearDb();
    const food = paymentsByCategory(db, all, 10).sections[0].groups.find((g) => g.name === "Food Delivery")!;
    expect(food.payments).toHaveLength(10);
    const list = listTransactions(db, TransactionFilters.parse({ category: String(food.categoryId) }));
    expect(list.totals.count).toBe(food.count);
    expect(list.rows.every((r) => r.category === "Food Delivery")).toBe(true);
    expect(listTransactions(db, TransactionFilters.parse({ category: "none" })).totals.count).toBe(0);
  });
});

describe("category groups", () => {
  it("puts every seeded category in exactly one group", () => {
    for (const c of SEED_CATEGORIES) expect(CATEGORY_GROUPS.filter((g) => g.categories.includes(c.name)).map((g) => g.id), c.name).toHaveLength(1);
    expect(groupOf("Loan EMI")).toBe(groupOf("Bank Charges & Fees"));
    expect(groupOf("Something new").id).toBe("other");
    expect(groupOf(null).id).toBe("unsorted");
  });

  it("gathers categories into group cards whose totals add up", async () => {
    const db = await yearDb();
    const flat = paymentsByCategory(db, all);
    const { sections } = paymentCards(db, all);
    const spending = sections.find((s) => s.id === "spending")!;
    expect(spending.groups.reduce((n, g) => n + g.out, 0)).toBe(flat.sections.find((s) => s.id === "spending")!.out);
    const food = spending.groups.find((g) => g.key === "spending.food")!;
    expect(food.categories.map((c) => c.name).sort()).toEqual(["Food Delivery", "Groceries"]);
    for (const g of spending.groups) for (const c of g.categories) expect(groupOf(c.categoryId === null ? null : c.name).id, c.name).toBe(g.key.split(".")[1]);
    expect(food.out).toBe(food.categories.reduce((n, c) => n + c.out, 0));
    expect(food.categories.reduce((n, c) => n + c.share, 0)).toBeCloseTo(1);
  });
});

describe("names with an ampersand", () => {
  const name = (raw: string) => merchantName(cleanDescription(raw), raw);
  it("keeps the letters the cleaner drops, and sorts L&T Finance as a loan", () => {
    const raw = "ACH D- L&TFINANCELIMITED-C0100000000001";
    expect(name(raw)).toBe("L&TFINANCELIMITED");
    expect(name("NACH DR M&M FINANCIAL-123456")).toBe("M&M Financial");
    expect(seedCategory({ clean: cleanDescription(raw), raw, amount: -1_000_000, txnType: "autodebit", accountType: "savings" })).toBe("Loan EMI");
  });
});
