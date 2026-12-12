import fs from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { openDb, type DB } from "@/backend/db/client";
import { accounts, transactions } from "@/backend/db/schema";
import { importStatement, ImportError } from "@/backend/import/importStatement";
import { asc } from "drizzle-orm";

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "..", "fixtures", name));

let db: DB;
let accountId: number;

beforeEach(() => {
  db = openDb(":memory:");
  accountId = db.insert(accounts).values({ bank: "HDFC", accountType: "savings" }).returning().get().id;
});

describe("importStatement", async () => {
  it("imports an HDFC CSV, keeps same-day identical payments, and reconciles balances", async () => {
    const r = await importStatement(db, { accountId, fileName: "hdfc.csv", content: fixture("hdfc-sample.csv") });
    expect(r).toMatchObject({
      profile: "HDFC",
      rowsTotal: 7,
      rowsImported: 7,
      rowsDuplicate: 0,
      balanceCheck: "ok",
      periodStart: "2025-04-01",
      periodEnd: "2025-04-30",
    });
    const rows = db.select().from(transactions).all();
    expect(rows.filter((t) => t.descriptionClean === "SWIGGY")).toHaveLength(2);
    expect(rows.find((t) => t.txnType === "autodebit")?.amount).toBe(-1250000);
  });

  it("rejects the same file twice", async () => {
    await importStatement(db, { accountId, fileName: "a.csv", content: fixture("hdfc-sample.csv") });
    await expect(importStatement(db, { accountId, fileName: "b.csv", content: fixture("hdfc-sample.csv") })).rejects.toThrow(ImportError);
  });

  it("skips rows already imported from an overlapping statement", async () => {
    await importStatement(db, { accountId, fileName: "a.csv", content: fixture("hdfc-sample.csv") });
    const overlap = fixture("hdfc-sample.csv").toString().replace("ANNUAL FEE GST", "ANNUAL FEE  GST ");
    const r = await importStatement(db, { accountId, fileName: "b.csv", content: Buffer.from(overlap + "\n") });
    expect(r.rowsImported).toBe(0);
    expect(r.rowsDuplicate).toBe(7);
  });

  it("stores newest-first statements oldest first and reconciles them", async () => {
    const r = await importStatement(db, { accountId, fileName: "sbi.csv", content: fixture("sbi-newest-first.csv") });
    expect(r).toMatchObject({ profile: "SBI", balanceCheck: "ok", rowsImported: 3 });
    const first = db.select().from(transactions).orderBy(asc(transactions.id)).get();
    expect(first?.txnDate).toBe("2025-05-01");
  });

  it("handles card exports with a Dr/Cr column", async () => {
    const r = await importStatement(db, { accountId, fileName: "card.csv", content: fixture("card-drcr.csv") });
    expect(r).toMatchObject({ rowsImported: 4, balanceCheck: "unavailable" });
    const sum = db.select().from(transactions).all().reduce((s, t) => s + t.amount, 0);
    expect(sum).toBe(1000000 - 234900 - 61240 - 11900);
  });

  it("explains an unreadable PDF instead of failing silently", async () => {
    await expect(importStatement(db, { accountId, fileName: "x.pdf", content: Buffer.from("%PDF-1.4 broken") })).rejects.toThrow(/could not be opened/);
  });
});
