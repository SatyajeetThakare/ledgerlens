import { useId } from "react";

/** Line icons drawn for LedgerLens on a 24×24 grid. No icon package and nothing downloaded. */
const CATEGORY: Record<string, string> = {
  "Rent & Housing": "M3 11l9-7 9 7M5 9.5V20h14V9.5M10 20v-6h4v6",
  Groceries: "M5 9h14l-1.2 11H6.2zM9 9V7a3 3 0 0 1 6 0v2M9.5 13v3M14.5 13v3",
  "Utilities & Bills": "M13 3L5 14h6l-1 7 8-11h-6z",
  "Mobile & Internet": "M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2M10 6h4",
  Insurance: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4",
  Healthcare: "M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11zM7.5 11.5H10l1.2-2.5 1.8 4 1-1.5h2.5",
  Education: "M2 9l10-5 10 5-10 5zM6 11.5V16c3 2.5 9 2.5 12 0v-4.5M22 9v6",
  "Loan EMI": "M3 9l9-5 9 5zM5 9v8M10 9v8M14 9v8M19 9v8M3 20h18",
  "Fuel & Transport": "M5 21V5a1 1 0 0 1 1-1h7a1 1 0 0 1 1 1v16M3.5 21h12M7 7h5v4H7zM14 12h2a1 1 0 0 1 1 1v4a1.5 1.5 0 0 0 3 0V9l-3-3",
  "Food Delivery": "M4 11a8 6 0 0 1 16 0zM3 14h18M5 17h14a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM9 8h.01M13 7.5h.01",
  "Dining Out": "M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-3 1-4 5-4 9h4",
  Shopping: "M3 4h2.5l2.3 11h10L20 7H6.3M9 18.5a1 1 0 1 0 .01 0M17 18.5a1 1 0 1 0 .01 0",
  "Entertainment & Subscriptions": "M4 6h16v11H4zM10 9l4.5 2.5L10 14zM8 20h8",
  Travel: "M10.5 13.5L3.5 11l1-1.5 8 .5 5-5c1-1 2.7-1.3 3.2-.8s.2 2.2-.8 3.2l-5 5 .5 8-1.5 1-2.5-7-3 3v2.5l-1.2 1-1-2.8-2.8-1 1-1.2h2.5z",
  "Personal Care": "M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8zM19 17v3M17.5 18.5h3",
  "Gifts & Donations": "M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20M12 7.5C8 7.5 7 3 9.5 3S12 7.5 12 7.5s0-4.5 2.5-4.5S16 7.5 12 7.5z",
  "Payments to People": "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6M18 14.5c2 .8 3.5 2.5 3.5 5.5",
  "Cash Withdrawal": "M3 7h18v10H3zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM6 10v4M18 10v4",
  "Bank Charges & Fees": "M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21zM9.5 14l5-6M9.5 8.5h.01M14.5 13.5h.01",
  Taxes: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  Salary: "M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 7l11-3v3M16 13.5h.01",
  "Interest & Dividends": "M4 19h16M5 15l5-5 3 3 6-7M15 6h4v4",
  "Refunds & Cashback": "M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10H8",
  "Self Transfer": "M4 8h15l-3.5-3.5M20 16H5l3.5 3.5",
  "Credit Card Payment": "M3 6h18v12H3zM3 10h18M6 14.5h4",
  Investments: "M4 20h16M6 20v-5M10.5 20v-9M15 20v-6M19 20V7M5 10l5-4 4 3 5-5",
};
const OTHER = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12h.01M12 12h.01M16 12h.01";
const UNKNOWN = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5h.01";

export const UI = {
  overview: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  insights: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.5.4.5 1.1.5 2.1h6c0-1 0-1.7.5-2.1A6 6 0 0 0 12 3z",
  import: "M12 4v11M7.5 10.5L12 15l4.5-4.5M4 16v4h16v-4",
  review: "M4 5h16v14H4zM8 12l3 3 5-6",
  transactions: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01",
  features: "M9 3h6M10 3v6l-5 10a1.5 1.5 0 0 0 1.5 2h11A1.5 1.5 0 0 0 19 19L14 9V3M7.5 15h9",
  status: "M5 9h12v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM17 10h1.5a2.5 2.5 0 0 1 0 5H17M9 3v3M13 3v3",
  health: "M3 12h4l2.5-7 5 14 2.5-7h4",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5",
  hide: "M4 4l16 16M10 6.3A9 9 0 0 1 21 12a12 12 0 0 1-2.5 3.2M6.5 7.8A12 12 0 0 0 3 12a9 9 0 0 0 12.5 5",
  show: "M3 12a10 10 0 0 1 18 0 10 10 0 0 1-18 0zM12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
} as const;

type Look = { className?: string; /** Mint-to-sky stroke; otherwise the text colour. */ glow?: boolean };

function Glyph({ d, className = "h-6 w-6", glow }: Look & { d: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} fill="none" stroke={glow ? `url(#${id})` : "currentColor"} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {glow && (
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="18" y2="22">
            <stop stopColor="#7cf0c4" /><stop offset="1" stopColor="#57b8f5" />
          </linearGradient>
        </defs>
      )}
      <path d={d} />
    </svg>
  );
}

export const UiIcon = ({ name, ...look }: Look & { name: keyof typeof UI }) => <Glyph d={UI[name]} {...look} />;
export const CategoryIcon = ({ name, ...look }: Look & { name: string }) =>
  <Glyph d={CATEGORY[name] ?? (/^other/i.test(name) ? OTHER : UNKNOWN)} {...look} />;
