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
    expect(d.merchants[0].merchant).toBe("SWIGGY"); // the exact payee, as the statement prints it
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

describe("a bill that varies month to month", () => {
  it("stays one monthly series and is not a 'get ready' item", async () => {
    const { db } = await yearDb();
    const ins = buildInsights(loadLedger(db), "2026-04-10");
    const power = ins.recurring.filter((r) => r.merchant.startsWith("Bescom"));
    expect(power).toHaveLength(1);
    expect(power[0]).toMatchObject({ cadence: "monthly", payments: 12 });
    expect(ins.prepare.map((p) => p.merchant)).toEqual(["HDFC Life"]);
  });
});

describe("missing statements", () => {
  it("leaves months no statement covers out of averages and says so", async () => {
    const db = openDb(":memory:");
    const rows = sampleYearCsv().split("\n");
    // Drop June and July 2025 from the statement: a gap, not two months without spending.
    const gap = rows.filter((l) => !/^\d\d\/0[67]\/25,/.test(l)).join("\n");
    const r = await importStatement(db, { fileName: "gap.csv", content: Buffer.from(gap) });
    expect(r.balanceCheck).toBe("mismatch"); // rows cut out: the running balance says so too
    const ins = buildInsights(loadLedger(db), "2026-04-10");
    expect(ins.fullMonths).not.toContain("2025-06");
    expect(ins.fullMonths).toHaveLength(9);
    expect(ins.missing.find((f) => f.id === "gap-all")?.title).toBe("No statement covers Jun 2025, Jul 2025");
  });

  it("flags months between two accounts' statements that nothing covers", async () => {
    const { db } = await yearDb();
    const csv = ["ICICI Bank", "Account Number: XXXXXXXX7788", "Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance", "01/06/26,UPI-SWIGGY-SWIGGY@ICICI,400,,9600", "20/06/26,POS DMART,600,,9000"].join("\n");
    await importStatement(db, { fileName: "june.csv", content: Buffer.from(csv) });
    const ins = buildInsights(loadLedger(db), "2026-06-25");
    expect(ins.fullMonths).not.toContain("2026-04");
    expect(ins.fullMonths).not.toContain("2026-05");
    expect(ins.months.find((m) => m.key === "2026-04")?.partial).toBe(true);
    expect(ins.missing.find((f) => f.id === "gap-all")?.title).toBe("No statement covers Apr 2026, May 2026");
    expect(ins.checks.some((f) => f.kind === "price-change" && f.title.startsWith("Bescom"))).toBe(false);
  });
});

describe("the overview numbers", () => {
  it("compares a period with your usual, counting only days a statement covers", async () => {
    const { db } = await yearDb();
    const csv = ["ICICI Bank", "Account Number: XXXXXXXX7788", "Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance", "01/06/26,UPI-SWIGGY-SWIGGY@ICICI,400,,9600", "20/06/26,POS DMART,600,,9000"].join("\n");
    await importStatement(db, { fileName: "june.csv", content: Buffer.from(csv) });
    const txns = loadLedger(db);
    const s = summarize(txns, { range: "1y" })!;
    expect(s.gaps).toEqual(["2026-04", "2026-05"]);
    const full = summarize(txns, { range: "all" })!;
    expect(full.usual).toBeGreaterThan(s.usual!); // longer period, and no gap days removed from it... still scaled down for its own gaps
    const food = s.categories.find((c) => c.name === "Food Delivery")!;
    expect(food.series).toHaveLength(s.buckets.length);
    expect(food.series.reduce((a, b) => a + b, 0)).toBe(food.spend);
  });
});
