import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { loadLedger } from "@/backend/analysis/ledger";
import { buildInsights } from "@/backend/analysis/patterns";
import { summarize } from "@/backend/analysis/spending";
import { openDb } from "@/backend/db/client";
import { detectAccount } from "@/backend/import/detectAccount";
import { importStatement } from "@/backend/import/importStatement";

// A made-up two-week ICICI-style statement printed to PDF by Chrome (fixtures/icici-two-weeks.pdf).
const pdf = () => readFileSync("fixtures/icici-two-weeks.pdf");

describe("PDF statements", () => {
  it("imports a two-week PDF: account found, directions from the balance, balance reconciled", async () => {
    const db = openDb(":memory:");
    const r = await importStatement(db, { fileName: "icici.pdf", content: pdf() });
    expect(r).toMatchObject({ rowsImported: 8, balanceCheck: "ok", periodStart: "2026-06-01", periodEnd: "2026-06-14", account: { label: "ICICI 7788", created: true } });
    const txns = loadLedger(db);
    expect(txns.find((t) => t.merchant.includes("Zomato"))).toMatchObject({ amount: -64_500, category: "Food Delivery" });
    expect(txns.find((t) => t.description.includes("SALARY"))).toMatchObject({ amount: 9_500_000, category: "Salary" });
    expect(txns.find((t) => t.description.includes("DMART"))?.amount).toBe(-284_050);
    expect(txns.find((t) => t.description.includes("LIC"))?.category).toBe("Insurance");

    // A short statement still gets a daily view and a policy to prepare for next June.
    const s = summarize(txns, {})!;
    expect(s.bucketUnit).toBe("day");
    const ins = buildInsights(txns, "2026-06-20");
    expect(ins.prepare.find((p) => p.amount === 1_825_000)?.date).toBe("2027-06-03");
  });

  it("re-importing the same PDF adds nothing", async () => {
    const db = openDb(":memory:");
    await importStatement(db, { fileName: "icici.pdf", content: pdf() });
    await expect(importStatement(db, { fileName: "icici-again.pdf", content: pdf() })).rejects.toThrow(/already imported/i);
  });

  it("reads the bank and account from statement text", () => {
    expect(detectAccount("HDFC BANK Ltd.\nAccount No : XXXXXXXX4321")).toMatchObject({ bank: "HDFC", last4: "4321" });
    expect(detectAccount("Axis Bank Credit Card Statement\nCard Number: 5123 XXXX XXXX 9012")).toMatchObject({ bank: "Axis", last4: "9012", accountType: "credit_card" });
  });
});
