import { describe, expect, it } from "vitest";
import type { AiPort, ChatParams } from "@/backend/ai/client";
import { loadLedger } from "@/backend/analysis/ledger";
import { categorizeNextBatch, pendingMerchants } from "@/backend/categorize/aiCategorize";
import { setCategory, setExcluded } from "@/backend/categorize/correct";
import { openDb } from "@/backend/db/client";
import { importStatement } from "@/backend/import/importStatement";
import { createAccount } from "@/backend/queries/accounts";
import { summarize } from "@/backend/analysis/spending";

/** A tiny made-up statement with a running balance, so directions are certain. */
function csv(rows: [string, string, number][], opening = 100_000) {
  let bal = opening;
  const lines = ["Date,Narration,Withdrawal Amt.,Deposit Amt.,Closing Balance"];
  for (const [d, n, a] of rows) {
    bal += a;
    lines.push(`${d},${n},${a < 0 ? -a : ""},${a > 0 ? a : ""},${bal}`);
  }
  return Buffer.from(lines.join("\n"));
}

/** A stand-in for Ollama that answers by merchant name: `answer` maps a word in the merchant to a category. */
function fakeAi(answer: Record<string, [string, number]>) {
  const seen: ChatParams[] = [];
  const port: AiPort = {
    config: { host: "http://127.0.0.1:11434", chatModel: "qwen3:8b", embedModel: "nomic-embed-text" },
    chat: async (p) => {
      seen.push(p);
      const items = (JSON.parse(p.user) as { id: number; merchant: string }[]).flatMap(({ id, merchant }) => {
        const hit = Object.entries(answer).find(([word]) => merchant.toLowerCase().includes(word));
        return hit ? [{ id, category: hit[1][0], confidence: hit[1][1] }] : [];
      });
      return JSON.stringify({ items });
    },
    embed: async (_m, input) => input.map(() => [0]),
    listModels: async () => ["qwen3:8b"],
  };
  return { port, seen };
}

describe("categorizing", () => {
  it("pairs a transfer between your own accounts so it is not spending", async () => {
    const db = openDb(":memory:");
    const a = createAccount(db, { bank: "HDFC", accountType: "savings", last4: "1111" });
    const b = createAccount(db, { bank: "SBI", accountType: "savings", last4: "2222" });
    await importStatement(db, { accountId: a.id, fileName: "a.csv", content: csv([["02/05/26", "NEFT DR-SBIN0001-SATYA-SELF", -25_000], ["04/05/26", "POS DMART", -1_200]]) });
    await importStatement(db, { accountId: b.id, fileName: "b.csv", content: csv([["03/05/26", "NEFT CR-HDFC0001-SATYA", 25_000]]) });
    const t = loadLedger(db);
    expect(t.filter((x) => Math.abs(x.amount) === 2_500_000).map((x) => x.category)).toEqual(["Self Transfer", "Self Transfer"]);
    const s = summarize(t, { range: "all" })!;
    expect(s.spend).toBe(120_000);
    expect(s.movedBetweenAccounts).toBe(2_500_000);
  });

  it("asks the local AI only about unknown merchants, offers only spending categories, and sends no account numbers", async () => {
    const db = openDb(":memory:");
    const acc = createAccount(db, { bank: "HDFC", accountType: "savings", last4: "1111" });
    await importStatement(db, { accountId: acc.id, fileName: "x.csv", content: csv([
      ["01/05/26", "UPI-ZORBA ENTERPRISES-zorba@ybl-412345678901", -450],
      ["03/05/26", "UPI-RAMESH KUMAR-ramesh@okaxis-998877665544", -2_000],
      ["05/05/26", "UPI-SWIGGY-SWIGGY@ICICI", -300],
    ]) });
    expect(pendingMerchants(db)).toBe(2);
    const { port, seen } = fakeAi({ zorba: ["Shopping", 0.9], ramesh: ["Payments to People", 0.55] });
    expect(await categorizeNextBatch(db, port)).toEqual({ done: 2, remaining: 0 });

    const sent = JSON.stringify(seen[0]);
    expect(sent).not.toMatch(/412345678901|998877665544|1111/);
    expect(sent).not.toMatch(/Self Transfer|Investments|Credit Card Payment/);
    expect(seen[0].temperature).toBe(0);
    const t = loadLedger(db);
    expect(t.find((x) => x.merchant.includes("Zorba"))).toMatchObject({ category: "Shopping", by: "llm" });
    expect(t.find((x) => x.merchant.includes("Ramesh"))).toMatchObject({ category: "Payments to People", confidence: 0.55 });
  });

  it("an AI answer outside the list falls back to Other Expense instead of failing", async () => {
    const db = openDb(":memory:");
    const acc = createAccount(db, { bank: "HDFC", accountType: "savings", last4: "1111" });
    await importStatement(db, { accountId: acc.id, fileName: "x.csv", content: csv([["01/05/26", "POS ZZYZX TRADERS", -999]]) });
    const { port } = fakeAi({});
    await categorizeNextBatch(db, port);
    expect(loadLedger(db)[0]).toMatchObject({ category: "Other Expense", confidence: 0 });
  });

  it("remembers a correction for that merchant, now and in future imports, and exclusion keeps a payment out", async () => {
    const db = openDb(":memory:");
    const acc = createAccount(db, { bank: "HDFC", accountType: "savings", last4: "1111" });
    await importStatement(db, { accountId: acc.id, fileName: "m.csv", content: csv([["01/05/26", "UPI-RAMESH KUMAR-ramesh@okaxis", -15_000], ["01/05/26", "POS DMART", -800]]) });
    const ramesh = loadLedger(db).find((x) => x.merchant.includes("Ramesh"))!;
    const rent = loadLedger(db).find((x) => x.description.includes("DMART"))!.categoryId!;
    expect(setCategory(db, ramesh.id, rent, true)).toBe(true);

    await importStatement(db, { accountId: acc.id, fileName: "j.csv", content: csv([["01/06/26", "UPI-RAMESH KUMAR-ramesh@okaxis", -15_000]], 84_200) });
    const later = loadLedger(db).filter((x) => x.merchant.includes("Ramesh"));
    expect(later.map((x) => x.categoryId)).toEqual([rent, rent]);

    setExcluded(db, later[1].id, true);
    expect(summarize(loadLedger(db), { range: "all" })!.excluded).toBe(1_500_000);
  });
});
