import type { Category } from "./schema";

type SeedCategory = Pick<Category, "name" | "kind" | "isEssential">;

/** Starter category list. Users can edit these later; ids are not stable across databases. */
export const SEED_CATEGORIES: SeedCategory[] = [
  { name: "Salary", kind: "income", isEssential: false },
  { name: "Interest & Dividends", kind: "income", isEssential: false },
  { name: "Refunds & Cashback", kind: "income", isEssential: false },
  { name: "Other Income", kind: "income", isEssential: false },
  { name: "Rent & Housing", kind: "expense", isEssential: true },
  { name: "Groceries", kind: "expense", isEssential: true },
  { name: "Utilities & Bills", kind: "expense", isEssential: true },
  { name: "Mobile & Internet", kind: "expense", isEssential: true },
  { name: "Insurance", kind: "expense", isEssential: true },
  { name: "Healthcare", kind: "expense", isEssential: true },
  { name: "Education", kind: "expense", isEssential: true },
  { name: "Loan EMI", kind: "expense", isEssential: true },
  { name: "Fuel & Transport", kind: "expense", isEssential: true },
  { name: "Food Delivery", kind: "expense", isEssential: false },
  { name: "Dining Out", kind: "expense", isEssential: false },
  { name: "Shopping", kind: "expense", isEssential: false },
  { name: "Entertainment & Subscriptions", kind: "expense", isEssential: false },
  { name: "Travel", kind: "expense", isEssential: false },
  { name: "Personal Care", kind: "expense", isEssential: false },
  { name: "Gifts & Donations", kind: "expense", isEssential: false },
  { name: "Payments to People", kind: "expense", isEssential: false },
  { name: "Cash Withdrawal", kind: "expense", isEssential: false },
  { name: "Bank Charges & Fees", kind: "expense", isEssential: false },
  { name: "Taxes", kind: "expense", isEssential: true },
  { name: "Other Expense", kind: "expense", isEssential: false },
  { name: "Self Transfer", kind: "transfer", isEssential: false },
  { name: "Credit Card Payment", kind: "transfer", isEssential: false },
  { name: "Investments", kind: "investment", isEssential: false },
];
