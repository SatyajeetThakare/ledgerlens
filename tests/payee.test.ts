import { describe, expect, it } from "vitest";
import { readPayee } from "@/backend/categorize/payee";
import { openDb } from "@/backend/db/client";
import { runHealthChecks } from "@/backend/health/checks";
import { importStatement } from "@/backend/import/importStatement";
import { listTransactions, paymentsByPayee, TransactionFilters } from "@/backend/queries/transactions";
import { sampleYearCsv } from "./helpers/sampleYear";

/** Made-up narrations in the shapes banks print. No real names, ids or references. */
describe("reading the exact payee", () => {
  it("reads an HDFC UPI payment: full name, masked UPI id, app and note", () => {
    expect(readPayee("UPI-SHARMA KIRANA AND GENERAL STORE-******9876@OKAXIS-UTIB0000001-600000000001-MILK AND BREAD")).toEqual({
      name: "SHARMA KIRANA AND GENERAL STORE", channel: "UPI", handle: "******9876@OKAXIS", via: "Google Pay", note: "MILK AND BREAD",
    });
  });

  it("keeps words the merchant key drops, like INDIA or a city", () => {
    expect(readPayee("UPI-ACME FOODS INDIA PVT LTD MUMBAI-ACME.PAY@YBL-YESB0YBLUPI-600000000002-UPI")?.name).toBe("ACME FOODS INDIA PVT LTD MUMBAI");
  });

  it("copes with PDF line wraps and a handle masked across a dash", () => {
    const p = readPayee("UPI-RAVI KUMAR -*************** ******7@OKSBI-SBIN0000001-600000000 003-UPI");
    expect(p).toMatchObject({ name: "RAVI KUMAR", handle: "*********************7@OKSBI", via: "Google Pay", note: null });
    expect(readPayee("UPI-ASHA DEVI-************1-2 3@PTYES-YESB0PTMUPI-600000000004-RENT SHARE")).toMatchObject({ name: "ASHA DEVI", via: "Paytm", note: "RENT SHARE" });
  });

  it("names the payee's bank when there is no app in the UPI id", () => {
    expect(readPayee("UPI-ZED TRADERS-ZEDTRADERS@HDFCBANK-HDFC0000001-600000000005-UPI")).toMatchObject({ name: "ZED TRADERS", via: "HDFC Bank" });
  });

  it("keeps the letters of a name glued to its UPI id, and gives up on a payment with no name", () => {
    expect(readPayee("UPI-RAVIKUMAR431OKAX-****43 -1@OKAXIS-UBIN0000001-600000000006-UPI")?.name).toBe("RAVIKUMAR");
    expect(readPayee("UPI-100000000001-ABC5EC668D6868-50200000001111")).toBeNull();
  });

  it("reads slash-style UPI, NEFT, IMPS, auto-debits, cards and card bills", () => {
    expect(readPayee("UPI/412345678901/SWIGGY/swiggy@icici/Food order")).toMatchObject({ name: "SWIGGY", channel: "UPI", note: "Food order" });
    expect(readPayee("TO TRANSFER-UPI/DR/512300/NETFLIX/netflix@hdfc")).toMatchObject({ name: "NETFLIX", channel: "UPI" });
    expect(readPayee("NEFT DR-UTIB0000001-PRIYA MEHTA-NETBANK, MUM-N123456789012-SCHOOL FEES")).toMatchObject({ name: "PRIYA MEHTA", channel: "NEFT", via: "Axis Bank" });
    expect(readPayee("IMPS-512345678901-ANIL JOSHI-KKBK-XXXXXXXX1234-LOAN RETURN")).toMatchObject({ name: "ANIL JOSHI", channel: "IMPS", note: "LOAN RETURN" });
    expect(readPayee("ACH D- L&TFINANCELIMITED-C0100000000001")).toMatchObject({ name: "L&TFINANCELIMITED", channel: "ACH" });
    expect(readPayee("ACH D- HDFC LIFE INSURANCE-POL998877")?.name).toBe("HDFC LIFE INSURANCE");
    expect(readPayee("POS 416021XXXXXX1234 CROMA RETAIL")).toMatchObject({ name: "CROMA RETAIL", channel: "Card" });
    expect(readPayee("ABCDE12345FGH/ICICI BANK CREDIT CA")?.name).toBe("ICICI BANK CREDIT CA");
  });

  it("returns nothing for text that names nobody", () => {
    expect(readPayee("")).toBeNull();
    expect(readPayee("SALARY ACME TECH PVT LTD")).toBeNull();
  });
});

describe("payees in the app", () => {
  async function yearDb() {
    const db = openDb(":memory:");
    await importStatement(db, { fileName: "year.csv", content: Buffer.from(sampleYearCsv()) });
    return db;
  }

  it("totals each payee by the exact name, and the payee filter shows just their payments", async () => {
    const db = await yearDb();
    const { payees, totals } = paymentsByPayee(db, TransactionFilters.parse({}));
    expect(payees.reduce((n, p) => n + p.count, 0)).toBe(totals.count);
    const landlord = payees.find((p) => p.name === "LANDLORD RAMESH HOUSE RENT")!;
    expect(landlord).toMatchObject({ exact: true, channel: "UPI", out: 12 * 3_500_000, count: 12, categories: ["Rent & Housing"] });
    const list = listTransactions(db, TransactionFilters.parse({ payee: "landlord ramesh house rent", pageSize: 5 }));
    expect(list.totals).toMatchObject({ count: 12, debits: -12 * 3_500_000 });
    expect(list.rows).toHaveLength(5);
    expect(list.rows.every((r) => r.payee?.name === "LANDLORD RAMESH HOUSE RENT")).toBe(true);
  });

  it("raises a health warning when many payees cannot be read", async () => {
    const db = await yearDb();
    const ok = (await runHealthChecks({ db, env: {}, port: null, statementScan: () => ({ tracked: [], unignored: [] }) })).checks.find((c) => c.id === "payee-unread");
    expect(ok?.severity).toBe("ok");
    const head = "HDFC BANK Ltd.\nStatement of account\nAccount No :,XXXXXXXX9999\n\nDate,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance\n";
    const csv = head + Array.from({ length: 28 }, (_, i) => { const d = `${String(i + 1).padStart(2, "0")}/01/26`; return `${d},ZZ${i}QQ,,${d},"10.00",,"${(1000 - (i + 1) * 10).toFixed(2)}"`; }).join("\n");
    const other = openDb(":memory:");
    await importStatement(other, { fileName: "odd.csv", content: Buffer.from(csv) });
    const warn = (await runHealthChecks({ db: other, env: {}, port: null, statementScan: () => ({ tracked: [], unignored: [] }) })).checks.find((c) => c.id === "payee-unread");
    expect(warn?.severity).toBe("warning");
  });
});
