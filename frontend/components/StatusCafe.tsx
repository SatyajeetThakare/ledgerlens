import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { featureProgress, type Feature, type Roadmap } from "@/shared/features";
import type { StatusBlock, StatusDoc } from "@/shared/statusDoc";
import { InlineMd } from "./InlineMd";
import styles from "./StatusCafe.module.css";

type Props = { doc: StatusDoc; roadmap: Roadmap };

/**
 * Project status as a coffee house. The café floor comes from the feature registry (what is served, brewing,
 * ordered, in the pantry, on the specials board); the chalkboards below are docs/PROJECT_STATUS.md, section by
 * section. Pure CSS animation; reduced-motion settings switch it off.
 */
export function StatusCafe({ doc, roadmap }: Props) {
  const by = (s: Feature["status"]) => roadmap.features.filter((f) => f.status === s);
  const served = by("shipped");
  const brewing = by("brewing");
  const orders = by("next");
  const pantry = by("planned");
  const specials = by("idea");

  return (
    <div className={`${styles.cafe} space-y-10`}>
      {/* Sign + pot */}
      <header className="grid items-center gap-6 md:grid-cols-[1fr_auto]">
        <div>
          <p className={`${styles.neon} text-xs font-bold uppercase tracking-[0.3em] text-amber-600 dark:text-amber-400`}>
            LedgerLens café · open
          </p>
          <h1 className="mt-2 text-3xl font-semibold">{doc.title || "Project status"}</h1>
          <div className="mt-3 max-w-3xl space-y-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">
            {doc.lead.map((b, i) => <Block key={i} block={b} />)}
          </div>
          <p className="mt-3 text-xs text-zinc-500">
            Read live from <code>docs/PROJECT_STATUS.md</code>
            {doc.asOf && <> · as of {doc.asOf}</>} · cups from <code>backend/features/registry.ts</code>
          </p>
        </div>
        <Pot percent={roadmap.percentShipped} shipped={roadmap.counts.shipped} total={roadmap.total} />
      </header>

      {/* The café floor */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Station title="Espresso machine" note={`${brewing.length} brewing`} className="lg:col-span-2">
          {brewing.length === 0 ? (
            <div className="flex items-center gap-4 py-4">
              <Cup id="idle" fill={0} steam={false} size={72} />
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                The machine is idle. Nothing is brewing{orders[0] ? `; ${orders[0].name} is the next order.` : "."}
              </p>
            </div>
          ) : (
            <ul className="grid gap-5 sm:grid-cols-2">
              {brewing.map((f) => <BrewingCup key={f.id} feature={f} />)}
            </ul>
          )}
        </Station>

        <Station title="Order rail" note={`${orders.length} up next`}>
          {orders.length === 0 ? (
            <Empty>No orders waiting.</Empty>
          ) : (
            <ul className={`${styles.rail} flex flex-wrap gap-3 pt-3`}>
              {orders.map((f, i) => (
                <li key={f.id} className={`${styles.ticket} w-44 rounded-sm border border-zinc-300 bg-amber-50 p-3 text-xs shadow-sm dark:border-zinc-700 dark:bg-zinc-800`} style={{ "--i": i } as CSSProperties}>
                  <p className="font-mono text-[0.6rem] uppercase tracking-wider text-zinc-500">Order · phase {f.phase}</p>
                  <p className="mt-1 font-semibold">{f.name}</p>
                  <p className="mt-1 text-zinc-600 dark:text-zinc-400">{f.summary}</p>
                </li>
              ))}
            </ul>
          )}
        </Station>

        <Station title="Pickup counter" note={`${served.length} served`} className="lg:col-span-3">
          <ul className={`${styles.counter} flex flex-wrap items-end gap-x-6 gap-y-4 pb-3`}>
            {served.map((f, i) => (
              <li key={f.id} className={`${styles.served} w-28 text-center`} style={{ "--i": i } as CSSProperties}>
                <Cup id={f.id} fill={100} steam size={56} art />
                <p className="mt-1 text-xs font-medium leading-4">
                  {f.href ? <Link href={f.href} className="hover:underline">{f.name}</Link> : f.name}
                </p>
                {f.shippedOn && <p className="text-[0.6rem] text-zinc-500">{f.shippedOn}</p>}
              </li>
            ))}
          </ul>
        </Station>

        <Station title="Pantry" note={`${pantry.length} planned`} className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            {roadmap.phases.map((p) => {
              const beans = pantry.filter((f) => f.phase === p.id);
              if (beans.length === 0) return null;
              return (
                <div key={p.id}>
                  <p className="text-xs font-semibold text-zinc-500">Phase {p.id} · {p.name}</p>
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {beans.map((f, i) => (
                      <li key={f.id} title={f.summary} className={`${styles.bean} rounded-full border border-amber-900/20 bg-amber-900/5 px-2.5 py-1 text-xs text-zinc-700 dark:border-amber-200/20 dark:bg-amber-200/5 dark:text-zinc-300`} style={{ "--i": i } as CSSProperties}>
                        {f.name}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Station>

        <Station title="Specials board" note={`${specials.length} ideas`} dark>
          {specials.length === 0 ? (
            <p className="font-mono text-sm text-zinc-300">No specials yet. Brainstormed ideas land here so they are never lost.</p>
          ) : (
            <ul className="space-y-2 font-mono text-sm">
              {specials.map((f) => (
                <li key={f.id}>
                  <span className="text-violet-300">✦ {f.name}</span>
                  <span className="block text-xs text-zinc-400">{f.summary}</span>
                </li>
              ))}
            </ul>
          )}
        </Station>
      </div>

      {/* The status doc, as chalkboards */}
      <section aria-labelledby="boards-title" className="space-y-4">
        <h2 id="boards-title" className="text-lg font-semibold">From the status doc</h2>
        <div className="grid gap-5 md:grid-cols-2">
          {doc.sections.map((s, i) => (
            <article key={s.heading} className={`${styles.board} rounded-xl border-4 border-amber-900/70 bg-zinc-900 p-5 text-zinc-100 shadow-lg`} style={{ "--i": i } as CSSProperties}>
              <h3 className="mb-3 font-mono text-base font-semibold text-amber-200">{s.heading}</h3>
              <div className="space-y-3 text-sm leading-6 text-zinc-200">
                {s.blocks.map((b, j) => <Block key={j} block={b} chalk />)}
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

function Station({ title, note, children, className = "", dark = false }: { title: string; note: string; children: ReactNode; className?: string; dark?: boolean }) {
  return (
    <section
      aria-label={title}
      className={`${className} rounded-xl border p-5 ${dark ? "border-amber-900/70 bg-zinc-900 text-zinc-100" : "border-amber-900/15 bg-white dark:border-amber-200/10 dark:bg-zinc-900"}`}
    >
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className={`font-semibold ${dark ? "font-mono text-amber-200" : ""}`}>{title}</h2>
        <span className="text-xs text-zinc-500">{note}</span>
      </div>
      {children}
    </section>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="py-4 text-sm text-zinc-500">{children}</p>;
}

function BrewingCup({ feature: f }: { feature: Feature }) {
  const progress = featureProgress(f);
  return (
    <li className="flex gap-4">
      <div className="relative shrink-0">
        <div className={styles.spout} aria-hidden="true">
          <span className={styles.drop} />
          <span className={styles.drop} style={{ "--d": 1 } as CSSProperties} />
        </div>
        <Cup id={f.id} fill={progress} steam size={72} brewing />
      </div>
      <div className="min-w-0">
        <p className="font-medium">{f.href ? <Link href={f.href} className="hover:underline">{f.name}</Link> : f.name}</p>
        <p className="text-xs text-amber-700 dark:text-amber-400">{progress}% brewed</p>
        {f.tasks && (
          <ul className="mt-2 space-y-0.5 text-xs text-zinc-600 dark:text-zinc-400">
            {f.tasks.map((t) => (
              <li key={t.label} className={t.done ? "line-through opacity-60" : ""}>{t.done ? "☕" : "○"} {t.label}</li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

/** A cup whose coffee level is `fill` percent. */
function Cup({ id, fill, steam, size, brewing = false, art = false }: { id: string; fill: number; steam: boolean; size: number; brewing?: boolean; art?: boolean }) {
  const top = 22;
  const bottom = 54;
  const level = bottom - ((bottom - top) * fill) / 100;
  const clip = `cup-${id}`;
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} role="img" aria-label={`${fill}% full`} className="mx-auto overflow-visible">
      <defs>
        <clipPath id={clip}>
          <path d="M12 22 H50 L46 52 Q45 56 41 56 H21 Q17 56 16 52 Z" />
        </clipPath>
      </defs>
      {steam && (
        <g className={styles.steam} aria-hidden="true">
          <path d="M24 16 q-3 -4 0 -8 q3 -4 0 -8" />
          <path d="M31 16 q-3 -4 0 -8 q3 -4 0 -8" style={{ "--s": 1 } as CSSProperties} />
          <path d="M38 16 q-3 -4 0 -8 q3 -4 0 -8" style={{ "--s": 2 } as CSSProperties} />
        </g>
      )}
      <ellipse cx="31" cy="58" rx="22" ry="3" className="fill-amber-900/10 dark:fill-amber-100/10" />
      <g clipPath={`url(#${clip})`}>
        <rect x="0" y="0" width="64" height="64" className="fill-amber-50 dark:fill-zinc-800" />
        <g className={brewing ? styles.liquidBrewing : styles.liquid} style={{ "--rise": `${bottom - level + 4}px` } as CSSProperties}>
          <rect x="0" y={level} width="64" height="64" fill="#6f4e37" />
          <path d={`M0 ${level} q8 -2 16 0 t16 0 t16 0 t16 0 t16 0 t16 0 v3 H0 Z`} fill="#c8a27a" className={brewing ? styles.wave : undefined} />
        </g>
        {art && fill === 100 && <path d="M27 25 q4 -3 8 0 q-4 4 -4 6 q0 -2 -4 -6Z" fill="#f3e3cc" opacity="0.9" />}
      </g>
      <path d="M12 22 H50 L46 52 Q45 56 41 56 H21 Q17 56 16 52 Z" fill="none" strokeWidth="2.5" className="stroke-amber-900 dark:stroke-amber-200" />
      <path d="M49 28 q9 0 8 8 q-1 7 -10 7" fill="none" strokeWidth="2.5" className="stroke-amber-900 dark:stroke-amber-200" />
    </svg>
  );
}

/** The big pot: how much of the build plan is served. */
function Pot({ percent, shipped, total }: { percent: number; shipped: number; total: number }) {
  const top = 30;
  const bottom = 112;
  const level = bottom - ((bottom - top) * percent) / 100;
  return (
    <figure className="mx-auto text-center">
      <svg viewBox="0 0 120 130" width="150" height="162" role="img" aria-label={`${percent}% of the build plan shipped`}>
        <defs>
          <clipPath id="pot-body">
            <path d="M28 30 H92 L100 104 Q100 114 90 114 H30 Q20 114 20 104 Z" />
          </clipPath>
        </defs>
        <rect x="40" y="18" width="40" height="12" rx="3" className="fill-zinc-700 dark:fill-zinc-300" />
        <g clipPath="url(#pot-body)">
          <rect x="0" y="0" width="120" height="130" className="fill-amber-50 dark:fill-zinc-800" />
          <g className={styles.liquid} style={{ "--rise": `${bottom - level + 4}px` } as CSSProperties}>
            <rect x="0" y={level} width="120" height="130" fill="#6f4e37" />
            <path d={`M0 ${level} q10 -3 20 0 t20 0 t20 0 t20 0 t20 0 t20 0 t20 0 v4 H0 Z`} fill="#c8a27a" className={styles.wave} />
          </g>
          {[0, 1, 2, 3].map((b) => (
            <circle key={b} cx={36 + b * 15} cy="110" r="2" fill="#e6d3b3" className={styles.bubble} style={{ "--b": b } as CSSProperties} />
          ))}
        </g>
        <path d="M28 30 H92 L100 104 Q100 114 90 114 H30 Q20 114 20 104 Z" fill="none" strokeWidth="3" className="stroke-amber-900 dark:stroke-amber-200" />
        <path d="M99 44 q16 2 14 24 q-2 18 -12 22" fill="none" strokeWidth="4" className="stroke-amber-900 dark:stroke-amber-200" />
        <text x="60" y="78" textAnchor="middle" className="fill-white text-[18px] font-bold" style={{ paintOrder: "stroke" }} stroke="#3b2a1e" strokeWidth="3">
          {percent}%
        </text>
      </svg>
      <figcaption className="text-xs text-zinc-500">{shipped} of {total} features served</figcaption>
    </figure>
  );
}

/** One block of the status doc. Phase tables with an "N of M" Shipped column become rows of cups. */
function Block({ block, chalk = false }: { block: StatusBlock; chalk?: boolean }) {
  if (block.kind === "paragraph") return <p><InlineMd text={block.text} /></p>;
  if (block.kind === "list") {
    const List = block.ordered ? "ol" : "ul";
    return (
      <List className={`space-y-1 pl-5 ${block.ordered ? "list-decimal" : "list-disc"} ${chalk ? "marker:text-amber-300" : ""}`}>
        {block.items.map((it, i) => <li key={i}><InlineMd text={it} /></li>)}
      </List>
    );
  }
  const shippedCol = block.header.findIndex((h) => /^shipped$/i.test(h));
  if (shippedCol >= 0) {
    return (
      <ul className="space-y-3">
        {block.rows.map((r, i) => {
          const m = r[shippedCol].match(/(\d+)\s+of\s+(\d+)/);
          const fill = m && Number(m[2]) > 0 ? Math.round((Number(m[1]) / Number(m[2])) * 100) : 0;
          return (
            <li key={i} className="flex items-center gap-3">
              <Cup id={`doc-${i}`} fill={fill} steam={fill > 0 && fill < 100} size={44} brewing={fill > 0 && fill < 100} art={fill === 100} />
              <div className="min-w-0 text-xs">
                <p className="text-sm font-semibold text-zinc-50"><InlineMd text={r[0]} /></p>
                <p className="text-zinc-400">
                  {block.header.slice(1).map((h, j) => (
                    <span key={h} className="mr-3 inline-block"><span className="text-amber-300/80">{h}:</span> <InlineMd text={r[j + 1] ?? ""} /></span>
                  ))}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-xs">
        <thead className="text-amber-300/80">
          <tr>{block.header.map((h) => <th key={h} className="py-1 pr-3 font-medium">{h}</th>)}</tr>
        </thead>
        <tbody>
          {block.rows.map((r, i) => (
            <tr key={i} className="border-t border-white/10 align-top">
              {r.map((c, j) => <td key={j} className="py-1.5 pr-3"><InlineMd text={c} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
