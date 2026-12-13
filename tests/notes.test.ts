import { describe, expect, it } from "vitest";
import { groundedIn } from "@/backend/insights/notes";

const facts = [
  "Category: Food Delivery. Period: All (12 months) (2025-04-01 to 2026-03-25).",
  "Total spent on Food Delivery in this period: ₹41,520.",
  "Number of payments: 96.",
  "Average per payment: ₹433.",
  "Share of all spending: 6%.",
  "Paid to Swiggy: ₹41,520 total over 96 payments.",
  "Highest month: Apr 2025, with a month total of ₹3,460.",
];

describe("local AI notes may word the facts, never change them", () => {
  it("accepts a faithful note", () => {
    expect(groundedIn("You spent ₹41,520 on Food Delivery in 96 payments, about ₹433 per payment. April 2025 was the highest month at ₹3,460. Try cooking a few more evenings.", facts)).toBe(true);
  });

  it("rejects a number that is not in the facts", () => {
    expect(groundedIn("Average monthly spending was ₹3,460.50.", facts)).toBe(false);
    expect(groundedIn("You spent ₹45,000 on food.", facts)).toBe(false);
  });

  it("rejects a real number given the wrong meaning", () => {
    expect(groundedIn("You spent ₹41,520 over 12 months, with ₹3,460 in April '25 being the highest single payment.", facts)).toBe(false);
    expect(groundedIn("Average monthly spending was ₹433.", facts)).toBe(false);
  });

  it("rejects a month that is not in the facts", () => {
    expect(groundedIn("December was the busiest.", facts)).toBe(false);
  });
});

describe("dates keep their meaning", () => {
  const prep = ["Next HDFC Life payment (Insurance, yearly): ₹24,500 due around 2027-05-12.", "Last HDFC Life payment: ₹24,500 paid on 2025-05-12."];
  it("accepts the right due date and rejects the paid date called due", () => {
    expect(groundedIn("Your next HDFC Life payment of ₹24,500 is due around 2027-05-12.", prep)).toBe(true);
    expect(groundedIn("A yearly payment of ₹24,500 is due on 2025-05-12.", prep)).toBe(false);
    expect(groundedIn("A payment is due on 2027-06-12.", prep)).toBe(false);
  });
});
