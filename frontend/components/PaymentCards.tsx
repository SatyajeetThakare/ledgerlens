import Link from "next/link";
import type { PaymentCardSection, PaymentGroup, PaymentGroupCard } from "@/shared/analysis";
import { formatMoney, formatRupees } from "@/shared/money";
import { categoryHue, groupHue } from "../ui";
import { CategoryIcon } from "./icons";
import { TxnActions, type CategoryOption } from "./spending/TxnActions";
import b from "./spending/board.module.css";

const TITLES: Record<PaymentCardSection["id"], string> = { spending: "Spending", income: "Money in", investment: "Investments", transfer: "Not spending: your own accounts and card bills" };
const SHOWN = 50;

type Props = {
  sections: PaymentCardSection[];
  /** The open group (`<section>.<group>`) and category (an id or "none"), from the URL. */
  group?: string;
  cat?: string;
  categories: CategoryOption[];
  /** A link to this page with some parameters changed ("" removes one). */
  href: (change: Record<string, string>) => string;
};

/**
 * Payments as cards: groups first, then the categories of the open group, then its payments. Every card is one link
 * with nothing clickable inside it, so a click anywhere on it opens it.
 */
export function PaymentCards({ sections, group, cat, categories, href }: Props) {
  const open = sections.flatMap((s) => s.groups.map((g) => ({ s, g }))).find((x) => x.g.key === group);
  if (!open) {
    return (
      <div className="space-y-10">
        {group && <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-200">Nothing in that group matches these filters. Here are all the groups.</p>}
        {sections.map((s) => (
          <section key={s.id}>
            <SectionHead title={TITLES[s.id]} out={s.out} received={s.in} />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {s.groups.map((g) => <GroupCard key={g.key} g={g} href={href({ group: g.key, cat: "" })} />)}
            </div>
          </section>
        ))}
      </div>
    );
  }

  const { s, g } = open;
  const chosen = cat ? g.categories.find((c) => String(c.categoryId ?? "none") === cat) : undefined;
  const shown = chosen ? [chosen] : g.categories;
  const payments = shown.flatMap((c) => c.payments.map((p) => ({ ...p, categoryId: c.categoryId, category: c.name })))
    .sort((x, y) => y.date.localeCompare(x.date) || x.id - y.id).slice(0, SHOWN);
  const count = shown.reduce((n, c) => n + c.count, 0);
  const direction = s.id === "spending" ? "debit" : s.id === "income" ? "credit" : "";

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-zinc-500">
        <Link href={href({ group: "", cat: "" })} className="hover:text-white">All groups</Link><span aria-hidden>›</span>
        <span>{TITLES[s.id]}</span><span aria-hidden>›</span>
        {chosen ? <Link href={href({ cat: "" })} className="hover:text-white">{g.name}</Link> : <span className="text-zinc-200">{g.name}</span>}
        {chosen && <><span aria-hidden>›</span><span className="text-zinc-200">{chosen.name}</span></>}
      </nav>

      <header className={`${b.swatch} flex flex-wrap items-center gap-5 rounded-3xl p-6`} style={swatch(groupHue(g.key.split(".")[1]), 25)}>
        <CategoryIcon name={g.icon} glow className="h-14 w-14" />
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold">{g.name}</h2>
          <p className="text-sm text-zinc-300">{g.categories.length} categor{g.categories.length === 1 ? "y" : "ies"} · {g.count} payment{g.count === 1 ? "" : "s"} · {pct(g.share)} of {TITLES[s.id].toLowerCase().split(":")[0]}</p>
        </div>
        <Amounts out={g.out} received={g.in} className="text-right text-2xl font-semibold" />
      </header>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {g.categories.length > 1 && (
          <Link href={href({ cat: "" })} aria-current={!chosen ? "true" : undefined}
            className={`${b.tile} flex flex-col justify-between gap-3 rounded-2xl border p-4 ${!chosen ? "border-emerald-400 bg-zinc-800" : "border-zinc-800 bg-zinc-900/80 hover:bg-zinc-800"}`}>
            <span className="text-sm font-medium">Everything in {g.name}</span>
            <Amounts out={g.out} received={g.in} className="text-right text-lg font-semibold" />
          </Link>
        )}
        {g.categories.map((c) => <CategoryCard key={c.categoryId ?? "none"} c={c} active={c === chosen} href={href({ cat: String(c.categoryId ?? "none") })} />)}
      </div>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/80">
        <h3 className="flex items-baseline justify-between gap-4 border-b border-zinc-800 px-4 py-3 text-sm">
          <span className="font-semibold">{chosen ? chosen.name : `Everything in ${g.name}`}</span>
          <span className="text-zinc-500">{count > payments.length ? `latest ${payments.length} of ${count}` : `${count} payment${count === 1 ? "" : "s"}`}</span>
        </h3>
        <ul className="divide-y divide-zinc-800/50 px-4">
          {payments.map((t) => (
            <li key={t.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${t.excluded ? "opacity-50" : ""}`}>
              <CategoryIcon name={t.categoryId === null ? "" : t.category} glow />
              <span className="min-w-40 flex-1">
                <span className="block truncate text-sm font-medium" title={t.description}>{t.merchant}</span>
                <span className="block text-xs text-zinc-500">{t.date} · {t.account}{chosen ? "" : ` · ${t.category}`}{t.excluded ? " · excluded" : ""}</span>
              </span>
              <TxnActions id={t.id} merchant={t.merchant} categoryId={t.categoryId} excluded={t.excluded} categories={categories} />
              <span className={`ml-auto w-28 text-right text-sm font-semibold tabular-nums ${t.amount > 0 ? "text-emerald-400" : ""}`}>{t.amount > 0 ? "+" : ""}{formatMoney(Math.abs(t.amount))}</span>
            </li>
          ))}
        </ul>
        {count > payments.length && (
          <p className="border-t border-zinc-800 px-4 py-3 text-sm">
            {chosen
              ? <Link href={href({ view: "date", group: "", cat: "", category: String(chosen.categoryId ?? "none"), ...(direction ? { direction } : {}) })} className="text-emerald-400 hover:underline">Show all {count} payments by date</Link>
              : <span className="text-zinc-500">Pick a category above to see all of its payments.</span>}
          </p>
        )}
      </section>
    </div>
  );
}

const pct = (share: number) => (share > 0 && share < 0.01 ? "under 1%" : `${Math.round(share * 100)}%`);
const swatch = (hue: number, angle: number) => ({ "--hue": hue, "--angle": `${angle}deg` }) as React.CSSProperties;

function SectionHead({ title, out, received }: { title: string; out: number; received: number }) {
  return (
    <h2 className="mb-4 flex items-baseline justify-between gap-4 px-1 text-sm">
      <span className="font-semibold">{title}</span>
      <Amounts out={out} received={received} className="text-right text-zinc-400" />
    </h2>
  );
}

function Amounts({ out, received, className = "" }: { out: number; received: number; className?: string }) {
  return (
    <span className={`tabular-nums ${className}`}>
      {(out > 0 || received === 0) && formatRupees(out)}
      {out > 0 && received > 0 && " · "}
      {received > 0 && <span className="text-emerald-400">+{formatRupees(received)}</span>}
    </span>
  );
}

function GroupCard({ g, href }: { g: PaymentGroupCard; href: string }) {
  const id = g.key.split(".")[1];
  return (
    <Link href={href} className={`${b.tile} ${b.swatch} group relative flex min-h-48 flex-col rounded-3xl p-5 outline-none hover:shadow-xl hover:shadow-black/50 focus-visible:ring-2 focus-visible:ring-emerald-400`} style={swatch(groupHue(id), (id.length * 41) % 180)}>
      <span className="flex items-start justify-between gap-3">
        <CategoryIcon name={g.icon} glow className="h-12 w-12" />
        <span className="text-right">
          <Amounts out={g.out} received={g.in} className="block text-right text-xl font-semibold" />
          <span className="block text-xs text-zinc-300">{pct(g.share)}</span>
        </span>
      </span>
      <span className="mt-4 block text-base font-semibold">{g.name}</span>
      <span className="block text-xs text-zinc-300">{g.count} payment{g.count === 1 ? "" : "s"}{g.excluded ? ` · ${g.excluded} excluded` : ""}</span>
      <span aria-hidden className="mt-3 block h-1 overflow-hidden rounded-full bg-black/30">
        <span className="block h-full rounded-full bg-gradient-to-r from-emerald-300 to-sky-300" style={{ width: `${g.share * 100}%` }} />
      </span>
      <span className="mt-auto flex flex-wrap gap-1.5 pt-4">
        {g.categories.slice(0, 4).map((c) => (
          <span key={c.categoryId ?? "none"} className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] text-zinc-200">{c.name} · {formatRupees(c.out + c.in)}</span>
        ))}
        {g.categories.length > 4 && <span className="rounded-full bg-black/25 px-2.5 py-1 text-[11px] text-zinc-300">+{g.categories.length - 4} more</span>}
      </span>
    </Link>
  );
}

function CategoryCard({ c, active, href }: { c: PaymentGroup; active: boolean; href: string }) {
  return (
    <Link href={href} aria-current={active ? "true" : undefined}
      className={`${b.tile} ${b.swatch} flex flex-col gap-2 rounded-2xl p-4 outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${active ? "ring-2 ring-emerald-400" : ""}`}
      style={swatch(categoryHue(c.categoryId), 35)}>
      <CategoryIcon name={c.categoryId === null ? "" : c.name} glow className="h-8 w-8" />
      <span className="text-sm font-medium leading-tight">{c.name}</span>
      <Amounts out={c.out} received={c.in} className="mt-auto text-lg font-semibold" />
      <span className="text-xs text-zinc-300">{c.count} payment{c.count === 1 ? "" : "s"} · {pct(c.share)}{c.excluded ? ` · ${c.excluded} excluded` : ""}</span>
    </Link>
  );
}
