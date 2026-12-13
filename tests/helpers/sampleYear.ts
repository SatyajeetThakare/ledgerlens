/**
 * A made-up year of an HDFC-style savings statement (Apr 2025 – Mar 2026) for analysis tests. No real data.
 * Salary, rent, bills, subscriptions, frequent food delivery, a yearly policy in May, a December travel spike,
 * fees and one double charge.
 */
type Row = [date: string, narration: string, amount: number]; // amount in rupees, negative = out

export function sampleYearRows(): Row[] {
  const rows: Row[] = [];
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(2025, 3 + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  months.forEach((m, i) => {
    rows.push([`${m}-01`, "SALARY ACME TECH PVT LTD", 150000]);
    rows.push([`${m}-03`, "UPI-LANDLORD RAMESH HOUSE RENT-RENT@OKSBI", -35000]);
    rows.push([`${m}-05`, "ACH D- AIRTEL POSTPAID-AIRTEL123", -799]);
    rows.push([`${m}-07`, "BESCOM ELECTRICITY BILL", -(1800 + (i % 3) * 250)]);
    rows.push([`${m}-09`, "POS NETFLIX.COM", -649]);
    rows.push([`${m}-11`, "UPI-SPOTIFY INDIA-SPOTIFY@HDFC", -119]);
    rows.push([`${m}-14`, "UPI-BIGBASKET-BB@ICICI", -(5200 + (i % 4) * 300)]);
    for (let k = 0; k < 8; k++) rows.push([`${m}-${String(2 + k * 3).padStart(2, "0")}`, `UPI-SWIGGY-SWIGGY@ICICI-${k}`, -(380 + k * 15)]);
    rows.push([`${m}-20`, "UPI-AMAZON PAY-AMAZON@APL", -(1500 + (i % 5) * 400)]);
    rows.push([`${m}-25`, "UPI-ZERODHA BROKING-ZERODHA@HDFC SIP", -10000]);
  });
  rows.push(["2025-05-12", "ACH D- HDFC LIFE INSURANCE-POL998877", -24500]);
  rows.push(["2025-12-18", "MAKEMYTRIP FLIGHT BOOKING", -48000]);
  rows.push(["2025-12-22", "GOA BEACH RESORT", -26000]);
  rows.push(["2025-09-30", "ANNUAL FEE GST", -590]);
  rows.push(["2026-01-15", "LATE PAYMENT FEE", -500]);
  rows.push(["2025-08-16", "POS CROMA RETAIL", -3999]);
  rows.push(["2025-08-16", "POS CROMA RETAIL", -3999]);
  return rows.sort((a, b) => a[0].localeCompare(b[0]));
}

const fmt = (n: number) => Math.abs(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const ddmmyy = (d: string) => `${d.slice(8)}/${d.slice(5, 7)}/${d.slice(2, 4)}`;

/** The year as an HDFC-style CSV with a running balance. */
export function sampleYearCsv(): string {
  let balance = 80000;
  const lines = ["HDFC BANK Ltd.", "Statement of account", "Account No :,XXXXXXXX4321", "", "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance"];
  for (const [d, n, a] of sampleYearRows()) {
    balance += a;
    lines.push([ddmmyy(d), n, "", ddmmyy(d), a < 0 ? `"${fmt(a)}"` : "", a > 0 ? `"${fmt(a)}"` : "", `"${fmt(balance)}"`].join(","));
  }
  return lines.join("\n");
}
