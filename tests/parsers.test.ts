import { describe, expect, it } from "vitest";
import { parseMoney } from "@/backend/parsers/money";
import { detectDateOrder, parseDate } from "@/backend/parsers/dates";
import { cleanDescription, detectTxnType } from "@/backend/parsers/normalize";
import { mapColumns } from "@/backend/parsers/columns";

describe("parseMoney", () => {
  it.each([
    ["1,23,456.78", 12345678],
    ["₹ 500", 50000],
    ["INR 50.5", 5050],
    ["(250.00)", -25000],
    ["1,200.00 Dr", -120000],
    ["75 Cr", 7500],
    ["-75", -7500],
    ["0.105", 11],
    ["", null],
    ["abc", null],
  ])("%s → %s", (input, expected) => expect(parseMoney(input)).toBe(expected));
});

describe("parseDate", () => {
  it.each([
    ["01/04/25", "DMY", "2025-04-01"],
    ["04/01/2025", "MDY", "2025-04-01"],
    ["01-Apr-2025", "DMY", "2025-04-01"],
    ["01 Apr 2025", "DMY", "2025-04-01"],
    ["2025-04-01", "DMY", "2025-04-01"],
    ["01/04/2025 10:22:01", "DMY", "2025-04-01"],
    ["31/02/2025", "DMY", null],
    ["STATEMENT SUMMARY", "DMY", null],
  ] as const)("%s (%s) → %s", (input, order, expected) => expect(parseDate(input, order)).toBe(expected));

  it("detects date order", () => {
    expect(detectDateOrder(["13/01/25", "02/02/25"])).toBe("DMY");
    expect(detectDateOrder(["01/13/25"])).toBe("MDY");
    expect(detectDateOrder(["01/02/25"])).toBe("DMY");
  });
});

describe("normalize", () => {
  it("cleans UPI narrations down to the merchant", () => {
    expect(cleanDescription("UPI-SWIGGY-SWIGGY@ICICI-ICIC0000001-412345678901-PAYMENT")).toBe("SWIGGY");
    expect(cleanDescription("TO TRANSFER-UPI/DR/512300/NETFLIX/netflix@hdfc")).toBe("NETFLIX");
  });
  it("detects transaction types", () => {
    expect(detectTxnType("UPI-SWIGGY")).toBe("upi");
    expect(detectTxnType("ACH D- HDFC LIFE INSURANCE")).toBe("autodebit");
    expect(detectTxnType("ATW-512345XXXXXX1234")).toBe("atm");
    expect(detectTxnType("ANNUAL FEE GST")).toBe("fee");
  });
});

describe("mapColumns", () => {
  it("maps HDFC headers", () => {
    expect(
      mapColumns(["Date", "Narration", "Chq./Ref.No.", "Value Dt", "Withdrawal Amt.", "Deposit Amt.", "Closing Balance"]),
    ).toEqual({ date: 0, description: 1, ref: 2, valueDate: 3, debit: 4, credit: 5, balance: 6 });
  });
  it("maps ICICI headers", () => {
    expect(
      mapColumns([
        "S No.", "Value Date", "Transaction Date", "Cheque Number", "Transaction Remarks",
        "Withdrawal Amount (INR )", "Deposit Amount (INR )", "Balance (INR )",
      ]),
    ).toEqual({ valueDate: 1, date: 2, ref: 3, description: 4, debit: 5, credit: 6, balance: 7 });
  });
  it("maps card exports with an amount and Dr/Cr column", () => {
    expect(mapColumns(["Date", "Description", "Amount", "Dr/Cr"])).toEqual({
      date: 0, description: 1, amount: 2, drcr: 3,
    });
  });
});

describe("cleanDescription noise", () => {
  it("drops stray letters and bank prefixes", () => {
    expect(cleanDescription("ACH D- HDFC LIFE INSURANCE-POL123456")).toBe("HDFC LIFE INSURANCE");
    expect(cleanDescription("BY TRANSFER-INB IMPS/P2A/512345/FRIEND")).toBe("FRIEND");
  });
});
