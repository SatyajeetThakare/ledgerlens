"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UiIcon, type UI } from "./icons";

const NAV: { href: string; label: string; icon: keyof typeof UI }[] = [
  { href: "/", label: "Overview", icon: "overview" },
  { href: "/insights", label: "Insights", icon: "insights" },
  { href: "/transactions", label: "Payments", icon: "transactions" },
  { href: "/review", label: "Review", icon: "review" },
  { href: "/import", label: "Import", icon: "import" },
  { href: "/features", label: "Features", icon: "features" },
  { href: "/status", label: "Status", icon: "status" },
];

/** Icon rail on the left; a scrolling bar along the bottom on phones. `health` is the live status dot. */
export function SideNav({ health }: { health: React.ReactNode }) {
  const path = usePathname();
  const isOn = (href: string) => (href === "/" ? path === "/" || path.startsWith("/spending") : path.startsWith(href));
  const item = (href: string) =>
    `relative flex min-w-16 flex-col items-center gap-1 rounded-2xl px-2 py-2.5 text-[11px] transition-colors duration-200 ${
      isOn(href) ? "bg-zinc-800 text-white" : "text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200"}`;
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 overflow-x-auto border-t border-zinc-800 bg-zinc-900/95 p-2 backdrop-blur md:inset-y-0 md:right-auto md:w-24 md:flex-col md:overflow-y-auto md:border-t-0 md:border-r md:py-5">
      <span className="mb-3 hidden bg-gradient-to-r from-emerald-300 to-sky-400 bg-clip-text text-center text-sm font-bold text-transparent md:block">Ledger<br />Lens</span>
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} aria-current={isOn(n.href) ? "page" : undefined} className={item(n.href)}>
          <UiIcon name={n.icon} glow={isOn(n.href)} />{n.label}
        </Link>
      ))}
      <Link href="/health" aria-current={isOn("/health") ? "page" : undefined} className={`${item("/health")} md:mt-auto`}>
        <UiIcon name="health" glow={isOn("/health")} /><span>Health{health}</span>
      </Link>
    </nav>
  );
}
