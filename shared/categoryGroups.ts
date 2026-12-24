/**
 * The one map from categories to groups. Anything that groups categories (the Payments cards today) reads it from
 * here, so a category moves group in one place. Names match the seeded categories in backend/db/seed.ts; a test
 * checks that every seeded category is in exactly one group. A category added later and not listed falls in "Other".
 */
export interface CategoryGroup {
  id: string;
  name: string;
  /** The category whose icon stands for the group. */
  icon: string;
  categories: readonly string[];
}

export const CATEGORY_GROUPS: readonly CategoryGroup[] = [
  { id: "home", name: "Home & Bills", icon: "Rent & Housing", categories: ["Rent & Housing", "Utilities & Bills", "Mobile & Internet"] },
  { id: "food", name: "Food", icon: "Food Delivery", categories: ["Groceries", "Food Delivery", "Dining Out"] },
  { id: "travel", name: "Getting Around", icon: "Travel", categories: ["Fuel & Transport", "Travel"] },
  { id: "health", name: "Health & Insurance", icon: "Insurance", categories: ["Healthcare", "Insurance"] },
  { id: "lifestyle", name: "Shopping & Lifestyle", icon: "Shopping", categories: ["Shopping", "Entertainment & Subscriptions", "Personal Care"] },
  { id: "loans", name: "Loans, Bank Charges & Fees", icon: "Bank Charges & Fees", categories: ["Loan EMI", "Bank Charges & Fees"] },
  { id: "people", name: "People & Giving", icon: "Payments to People", categories: ["Payments to People", "Gifts & Donations"] },
  { id: "education", name: "Education", icon: "Education", categories: ["Education"] },
  { id: "taxes", name: "Taxes", icon: "Taxes", categories: ["Taxes"] },
  { id: "cash", name: "Cash & Other", icon: "Cash Withdrawal", categories: ["Cash Withdrawal", "Other Expense"] },
  { id: "income", name: "Income", icon: "Salary", categories: ["Salary", "Interest & Dividends", "Refunds & Cashback", "Other Income"] },
  { id: "investments", name: "Investments", icon: "Investments", categories: ["Investments"] },
  { id: "transfers", name: "Own Transfers & Card Bills", icon: "Self Transfer", categories: ["Self Transfer", "Credit Card Payment"] },
];

export const UNSORTED_GROUP: CategoryGroup = { id: "unsorted", name: "Needs a category", icon: "", categories: [] };
export const OTHER_GROUP: CategoryGroup = { id: "other", name: "Other", icon: "Other Expense", categories: [] };

/** The group a category belongs to. `null` (no category yet) has its own group so it is easy to find. */
export function groupOf(category: string | null): CategoryGroup {
  if (category === null) return UNSORTED_GROUP;
  return CATEGORY_GROUPS.find((g) => g.categories.includes(category)) ?? OTHER_GROUP;
}

/** Order of groups on screen: the map's order, then Other, then Needs a category. */
export const groupRank = (id: string) => {
  const i = CATEGORY_GROUPS.findIndex((g) => g.id === id);
  return i >= 0 ? i : id === OTHER_GROUP.id ? CATEGORY_GROUPS.length : CATEGORY_GROUPS.length + 1;
};
