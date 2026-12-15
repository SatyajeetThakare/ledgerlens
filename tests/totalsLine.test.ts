import { describe, expect, it } from "vitest";
import { seedCategory } from "@/backend/categorize/applyRules";
import { merchantName } from "@/backend/categorize/merchant";
import { parseCsv } from "@/backend/parsers/csv";
import { linesToTable, type Line } from "@/backend/parsers/pdf";
import { cleanDescription } from "@/backend/parsers/normalize";

/** Words at x positions, as readPdfLines gives them. Made-up data in the HDFC layout. */
let y = 800;
const line = (...cells: [string, number][]): Line => ({ y: (y -= 12), height: 8, page: 1, cells: cells.map(([text, x]) => ({ text, x0: x, x1: x + text.length * 4 })) });

describe("a statement's summary is not a payment", () => {
  it("drops the HDFC summary line and keeps undated rows that have text", () => {
    const { table } = linesToTable([
      line(["Date", 30], ["Narration", 80], ["Withdrawal Amt.", 300], ["Deposit Amt.", 400], ["Closing Balance", 500]),
      line(["30/10/26", 30], ["UPI-SHOP ONE", 80], ["100.00", 320], ["900.00", 520]),
      line(["UPI-SHOP TWO", 80], ["50.00", 320], ["850.00", 520]),
      line(["STATEMENT SUMMARY :-", 30]),
      line(["Opening Balance", 30], ["Dr Count", 150], ["Cr Count", 220], ["Debits", 320], ["Credits", 420], ["Closing Bal", 510]),
      line(["1,000.00", 300], ["2", 160], ["0", 230], ["150.00", 420], ["850.00", 520]),
    ]);
    expect(table.slice(1).map((r) => r[1])).toEqual(["UPI-SHOP ONE", "UPI-SHOP TWO"]);
  });

  it("skips a CSV line with both a debit and a credit", () => {
    const r = parseCsv("Date,Narration,Debit,Credit,Balance\n01/10/26,SHOP,100,,900\n31/10/26,,100,500,900");
    expect(r.rows).toHaveLength(1);
    expect(r.skipped[0].reason).toBe("totals line");
  });
});

describe("names the cleaner used to lose", () => {
  const name = (raw: string) => merchantName(cleanDescription(raw), raw);
  it("keeps a name glued to digits, and keeps nameless payees apart", () => {
    expect(name("UPI-RAVIKUMAR431OKAX-****43 -1@OKAXIS-UBIN0000001-600000000001-UPI")).toBe("Ravikumar");
    expect(name("UPI-100000000001-ABC5EC668D6868-50200000001111")).toBe("No name (ref 1111)");
    expect(name("UPI-100000000002-ABC5EC668D6868-50200000002222")).toBe("No name (ref 2222)");
  });
  it("recognises dividends and US stock purchases", () => {
    const row = (raw: string, amount: number) => seedCategory({ clean: cleanDescription(raw), raw, amount, txnType: "other", accountType: "savings" });
    expect(row("ACH C- XYZ2NDINTDIV30102026-1000001", 4800)).toBe("Interest & Dividends");
    expect(row("UPI-SOME PERSON-TOWARDS US S TOCKS", -499800)).toBe("Investments");
  });
});
