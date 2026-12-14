import type { Metadata } from "next";
import Link from "next/link";
import { getDb } from "@/backend/db/client";
import { getHealthReport } from "@/backend/health/checks";
import { EgressWatcher } from "@/frontend/components/EgressWatcher";
import { HealthAlertBar, HealthDot } from "@/frontend/components/HealthAlertBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "LedgerLens",
  description: "Local-first bank statement analyzer",
};

/** Health checks run on every request (cached 15 s), so the alert bar is always current. */
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/insights", label: "Insights" },
  { href: "/import", label: "Import" },
  { href: "/review", label: "Review" },
  { href: "/transactions", label: "Transactions" },
  { href: "/features", label: "Features" },
  { href: "/status", label: "Status" },
];

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const health = await getHealthReport(getDb());
  return (
    <html lang="en">
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased dark:bg-zinc-950 dark:text-zinc-100">
        <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <nav className="mx-auto flex max-w-6xl items-center gap-6 overflow-x-auto whitespace-nowrap px-4 py-3">
            <span className="font-semibold">LedgerLens</span>
            {NAV.map((n) => (
              <Link key={n.href} href={n.href} className="text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
                {n.label}
              </Link>
            ))}
            <Link href="/health" className="ml-auto text-sm text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white">
              Health<HealthDot report={health} />
            </Link>
          </nav>
        </header>
        <HealthAlertBar report={health} />
        <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        <EgressWatcher />
      </body>
    </html>
  );
}
