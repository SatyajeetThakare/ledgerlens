/** Shapes returned by backend/analysis and drawn by the frontend. Money is integer paise; dates are YYYY-MM-DD. */
export type CategoryKind = "income" | "expense" | "transfer" | "investment";

/** Who was paid, read from the narration as the bank printed it (see backend/categorize/payee.ts). */
export interface Payee {
  name: string;
  channel: "UPI" | "NEFT" | "IMPS" | "RTGS" | "ACH" | "Card" | null;
  /** UPI id; banks often mask part of it. */
  handle: string | null;
  /** The payment app (from the UPI id) or the payee's bank (from the IFSC). */
  via: string | null;
  /** The note written on the payment, when it says something. */
  note: string | null;
}

export interface Txn {
  id: number;
  date: string;
  accountId: number;
  account: string;
  /** Signed paise: negative = money out. */
  amount: number;
  merchant: string;
  /** The exact payee, when the narration names one. */
  payee: Payee | null;
  description: string;
  categoryId: number | null;
  category: string;
  kind: CategoryKind | null;
  essential: boolean;
  by: "rule" | "llm" | "user" | null;
  confidence: number | null;
  excluded: boolean;
}

export interface Range {
  from: string;
  to: string;
  /** Preset id or "custom". */
  preset: string;
  label: string;
}

export interface Bucket {
  key: string;
  label: string;
  from: string;
  to: string;
  spend: number;
  /** True when the data covers only part of this bucket. */
  partial: boolean;
}

export interface CategoryTotal {
  categoryId: number | null;
  name: string;
  essential: boolean;
  spend: number;
  share: number;
  count: number;
  /** Usual spend for a period this long, from your full months; null without enough history. */
  usual: number | null;
  /** Spend per trend bucket, for a sparkline (same buckets as Summary.buckets). */
  series: number[];
}

export interface Summary {
  range: Range;
  presets: Range[];
  dataFrom: string | null;
  dataTo: string | null;
  spend: number;
  income: number;
  invested: number;
  movedBetweenAccounts: number;
  excluded: number;
  count: number;
  days: number;
  perDay: number;
  /** Usual total spending for the covered days of this period (median full month, scaled); null under 2 full months. */
  usual: number | null;
  /** Months in this period with no statement (YYYY-MM); their spending is unknown, not zero. */
  gaps: string[];
  buckets: Bucket[];
  bucketUnit: "day" | "week" | "month";
  categories: CategoryTotal[];
  /** Latest and largest payments in the period. */
  recent: Payment[];
  biggest: Payment[];
  needsReview: number;
}

/** A payment as shown in short lists. `amount` is positive paise. */
export interface Payment { id: number; date: string; merchant: string; category: string; categoryId: number | null; amount: number }

/** One category on the Payments page. `out` and `in` are positive paise and leave excluded payments out. */
export interface PaymentGroup {
  categoryId: number | null;
  name: string;
  out: number;
  in: number;
  /** Every matching payment, excluded ones included. */
  count: number;
  excluded: number;
  /** Part of its section, 0 to 1. */
  share: number;
  /** The latest payments; `count` can be higher. `amount` is signed paise. */
  payments: { id: number; date: string; merchant: string; payee: Payee | null; description: string; account: string; amount: number; excluded: boolean }[];
}

export interface PaymentSection { id: "spending" | "income" | "investment" | "transfer"; out: number; in: number; groups: PaymentGroup[] }

/** A group of categories (see shared/categoryGroups.ts) on the Payments page. Its categories' `share` is of the group. */
export interface PaymentGroupCard {
  /** `<section>.<group id>`, unique on the page and used in the URL. */
  key: string;
  name: string;
  icon: string;
  out: number;
  in: number;
  count: number;
  excluded: number;
  /** Part of its section, 0 to 1. */
  share: number;
  categories: PaymentGroup[];
}

export interface PaymentCardSection { id: PaymentSection["id"]; out: number; in: number; groups: PaymentGroupCard[] }

export interface MerchantTotal { merchant: string; spend: number; count: number }

export interface CategoryDetail {
  summary: Pick<Summary, "range" | "presets" | "bucketUnit">;
  categoryId: number | null;
  name: string;
  kind: CategoryKind | null;
  spend: number;
  count: number;
  average: number;
  share: number;
  usual: number | null;
  buckets: Bucket[];
  merchants: MerchantTotal[];
  transactions: Txn[];
  excludedHere: Txn[];
}

export type Cadence = "weekly" | "monthly" | "quarterly" | "half-yearly" | "yearly";

export interface Recurring {
  merchant: string;
  category: string;
  cadence: Cadence;
  /** "pattern" = 3+ steady payments; "likely-yearly" = a policy, tax or fee seen once or twice a year apart. */
  basis: "pattern" | "likely-yearly";
  typical: number;
  latest: number;
  lastDate: string;
  nextDate: string;
  payments: number;
  status: "active" | "late" | "stopped";
  accountId: number;
  /** A bill whose amount changes every time (electricity, phone): no "price went up" alerts for it. */
  varies?: boolean;
}

export interface UpcomingMonth {
  month: string;
  label: string;
  regular: number;
  special: { merchant: string; category: string; amount: number; date: string; basis: Recurring["basis"] }[];
  total: number;
}

export interface Finding {
  id: string;
  kind: "above-usual" | "peak" | "fees" | "subscriptions" | "frequent" | "duplicate" | "price-change" | "missing-payment" | "coverage-gap" | "large-one-off";
  severity: "info" | "watch" | "act";
  title: string;
  detail: string;
  amount: number | null;
  /** Where to look: a category page or transaction ids. */
  categoryId?: number | null;
  txnIds?: number[];
}

export interface Insights {
  asOf: string;
  dataFrom: string | null;
  dataTo: string | null;
  fullMonths: string[];
  months: Bucket[];
  monthlyAverage: number | null;
  peak: (Bucket & { driver: string | null; driverExcess: number }) | null;
  aboveUsual: Finding[];
  couldCut: Finding[];
  missing: Finding[];
  checks: Finding[];
  recurring: Recurring[];
  upcoming: UpcomingMonth[];
  prepare: { merchant: string; category: string; amount: number; date: string; monthsAway: number; setAsidePerMonth: number; basis: Recurring["basis"]; note: string }[];
}
