import type { Metadata } from "next";
import { getDb } from "@/backend/db/client";
import { getHealthReport } from "@/backend/health/checks";
import { EgressWatcher } from "@/frontend/components/EgressWatcher";
import { HealthAlertBar, HealthDot } from "@/frontend/components/HealthAlertBar";
import { SideNav } from "@/frontend/components/SideNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "LedgerLens",
  description: "Local-first bank statement analyzer",
};

/** Health checks run on every request (cached 15 s), so the alert bar is always current. */
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const health = await getHealthReport(getDb());
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-zinc-950 text-zinc-100 antialiased">
        <SideNav health={<HealthDot report={health} />} />
        <div className="pb-24 md:pb-0 md:pl-24">
          <HealthAlertBar report={health} />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-8">{children}</main>
        </div>
        <EgressWatcher />
      </body>
    </html>
  );
}
