import { describe, expect, it } from "vitest";
import { loadLedger } from "@/backend/analysis/ledger";
import { buildInsights } from "@/backend/analysis/patterns";
import { categoryDetail, summarize } from "@/backend/analysis/spending";
import { openDb } from "@/backend/db/client";
import { importStatement } from "@/backend/import/importStatement";
import { sampleYearCsv } from "./helpers/sampleYear";

async function yearDb() {
  const db = openDb(":memory:");
  const r = await importStatement(db, { fileName: "year.csv", content: Buffer.from(sampleYearCsv()) });
  return { db, r };
}

describe("a year of spending", () => {
  it("detects the account, reconciles, and categorizes almost everything without AI", async () => {
    const { db, r } = await yearDb();
    expect(r).toMatchObject({ balanceCheck: "ok", account: { label: "HDFC 4321", created: true } });
    const txns = loadLedger(db);
    expect(txns.filter((t) => t.categoryId === null)).toEqual([]);
    expect(txns.find((t) => t.description.includes("HOUSE RENT"))?.category).toBe("Rent & Housing");
    expect(txns.find((t) => t.merchant === "Zerodha")?.kind).toBe("investment");
  });

  it("totals spending without investments, and finds the categories", async () => {
    const { db } = await yearDb();
    const s = summarize(loadLedger(db), { range: "all" })!;
    expect(s.bucketUnit).toBe("month");
    expect(s.buckets).toHaveLength(12);
    expect(s.invested).toBe(12 * 1_000_000);
    const names = s.categories.map((c) => c.name);
    expect(names[0]).toBe("Rent & Housing");
    expect(names).toEqual(expect.arrayContaining(["Food Delivery", "Groceries", "Insurance", "Travel", "Entertainment & Subscriptions"]));
    expect(s.spend).toBe(s.categories.reduce((a, c) => a + c.spend, 0));
  });

  it("drills into a category with merchants, trend and every payment", async () => {
    const { db } = await yearDb();
    const txns = loadLedger(db);
    const food = txns.find((t) => t.category === "Food Delivery")!;
    const d = categoryDetail(txns, food.categoryId, { range: "all" })!;
    expect(d.count).toBe(96);
    expect(d.merchants[0].merchant).toBe("Swiggy");
    expect(d.buckets.every((b) => b.spend > 0)).toBe(true);
  });

  it("finds the December peak, the policy to prepare for in May, fees, subscriptions and the double charge", async () => {
    const { db } = await yearDb();
    const ins = buildInsights(loadLedger(db), "2026-04-10");
    expect(ins.peak).toMatchObject({ key: "2025-12", driver: "Travel" });
    expect(ins.aboveUsual.map((f) => f.title)).toEqual([expect.stringMatching(/^Shopping in August 2025/)]);
    expect(ins.checks.filter((f) => f.kind === "large-one-off").map((f) => f.title)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^Makemytrip.*₹48,000/i), expect.stringMatching(/₹26,000/)]),
    );
    expect(ins.checks.some((f) => f.title.includes("HDFC Life"))).toBe(false); // the policy is a "prepare", not a surprise
    const policy = ins.prepare.find((p) => p.merchant === "HDFC Life")!;
    expect(policy).toMatchObject({ amount: 2_450_000, date: "2026-05-12", basis: "likely-yearly" });
    expect(policy.note).toContain("Keep ₹24,500 ready by 2026-05-12");
    expect(ins.upcoming.find((u) => u.month === "2026-05")!.special.map((s) => s.merchant)).toContain("HDFC Life");
    expect(ins.couldCut.map((f) => f.kind)).toEqual(expect.arrayContaining(["fees", "subscriptions", "frequent"]));
    expect(ins.checks.find((f) => f.kind === "duplicate")?.title).toMatch(/Croma charged 2×/);
    expect(ins.recurring.find((r) => r.merchant === "Netflix")).toMatchObject({ cadence: "monthly", status: "active" });
  });

  it("works on a statement of only a few days", async () => {
    const db = openDb(":memory:");
    const csv = sampleYearCsv().split("\n").filter((l, i) => i < 5 || l.startsWith("0") && l.includes("/04/25")).slice(0, 12).join("\n");
    await importStatement(db, { fileName: "short.csv", content: Buffer.from(csv) });
    const txns = loadLedger(db);
    const s = summarize(txns, {})!;
    expect(s.bucketUnit).toBe("day");
    expect(s.presets.map((p) => p.preset)).toEqual(["all"]);
    const ins = buildInsights(txns, "2025-04-15");
    expect(ins.monthlyAverage).toBeNull();
    expect(ins.aboveUsual).toEqual([]);
  });
});
