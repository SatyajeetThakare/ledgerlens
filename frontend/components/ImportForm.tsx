"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { Account } from "@/backend/db/schema";
import { CategorizeRunner } from "./spending/CategorizeRunner";
import m from "./spending/motion.module.css";
import { button, card, input } from "../ui";

type Result =
  | { fileName: string; ok: true; rowsImported: number; rowsDuplicate: number; rowsSkipped: number; profile: string;
      periodStart: string; periodEnd: string; balanceCheck: string; balanceNote: string | null;
      account: { id: number; label: string; created: boolean } }
  | { fileName: string; ok: false; error: string; code?: "password" | "account" };

const ACCEPT = ".pdf,.csv,.txt";

/**
 * Drop PDF or CSV statements of any length. The bank and account are read from the statement; pick one only if it
 * cannot be. Files are read in memory on this Mac and never saved; a PDF password is used once and not stored.
 * After import, merchants no rule knows go to the local AI with a progress bar.
 */
export function ImportForm() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState({ bank: "", accountType: "savings", last4: "" });
  const [sorted, setSorted] = useState(false);

  const loadAccounts = async () => setAccounts(await fetch("/api/accounts").then((r) => r.json()));
  useEffect(() => { void loadAccounts(); }, []);

  const needsPassword = results.some((r) => !r.ok && r.code === "password");
  const needsAccount = results.some((r) => !r.ok && r.code === "account");
  const hasPdf = files.some((f) => f.name.toLowerCase().endsWith(".pdf"));
  const imported = results.reduce((n, r) => n + (r.ok ? r.rowsImported : 0), 0);

  function choose(list: FileList | null) {
    const next = Array.from(list ?? []).filter((f) => /\.(pdf|csv|txt)$/i.test(f.name));
    if (next.length) setFiles((prev) => [...prev.filter((p) => !next.some((n) => n.name === p.name)), ...next]);
  }

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/accounts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(draft) });
    const body = await res.json();
    if (!res.ok) return setError(body.error);
    setDraft({ bank: "", accountType: "savings", last4: "" });
    await loadAccounts();
    setAccountId(String(body.id));
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSorted(false);
    const form = new FormData();
    if (accountId) form.set("accountId", accountId);
    if (password) form.set("password", password);
    files.forEach((f) => form.append("files", f));
    const res = await fetch("/api/import", { method: "POST", body: form });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) return setError(body.error);
    const list: Result[] = body.results;
    setResults(list);
    // Keep only the files that still need something (a password or an account) so a retry is one click.
    setFiles((prev) => prev.filter((f) => list.some((r) => r.fileName === f.name && !r.ok && r.code)));
    setPassword("");
    void loadAccounts();
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Import statements</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Bank or card statements as PDF or CSV, covering a few days or a whole year. Several at once is fine, and importing
          the same file twice never doubles anything.
        </p>
      </header>

      <form onSubmit={upload} className="space-y-4">
        <label
          className={`flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-10 text-center text-sm transition-colors ${
            dragging ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-zinc-300 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900"}`}
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); choose(e.dataTransfer.files); }}>
          <input type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => { choose(e.target.files); e.target.value = ""; }} />
          <span className="text-2xl" aria-hidden>⇣</span>
          <span className="font-medium">Drop statements here or click to choose</span>
          <span className="text-xs text-zinc-500">PDF or CSV · read on this Mac, never saved as a file, never uploaded anywhere</span>
        </label>

        {files.length > 0 && (
          <ul className="space-y-1.5">
            {files.map((f) => (
              <li key={f.name} className={`${m.rise} flex items-center justify-between rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-800 dark:bg-zinc-900`}>
                <span className="truncate"><span className="mr-2 rounded bg-zinc-100 px-1.5 py-0.5 text-[11px] uppercase text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{f.name.split(".").pop()}</span>{f.name}</span>
                <button type="button" className="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white" onClick={() => setFiles(files.filter((x) => x !== f))}>Remove</button>
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-1 text-sm">
            <span className="block font-medium">Account</span>
            <select className={`${input} w-full ${needsAccount ? "ring-2 ring-amber-400" : ""}`} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">Detect from the statement</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>{a.nickname || a.bank} · {a.accountType.replace("_", " ")}{a.last4 ? ` · ${a.last4}` : ""}</option>
              ))}
            </select>
          </label>
          {(hasPdf || needsPassword) && (
            <label className="space-y-1 text-sm">
              <span className="block font-medium">PDF password <span className="font-normal text-zinc-500">(if it has one)</span></span>
              <input type="password" autoComplete="off" className={`${input} w-full ${needsPassword ? "ring-2 ring-amber-400" : ""}`} value={password}
                onChange={(e) => setPassword(e.target.value)} placeholder="Often your DOB or customer ID" />
              <span className="block text-xs text-zinc-500">Used once to open the file, never stored.</span>
            </label>
          )}
        </div>

        <button className={button} disabled={busy || files.length === 0}>{busy ? "Reading statements…" : `Import ${files.length || ""} file${files.length === 1 ? "" : "s"}`}</button>
      </form>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {results.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Results</h2>
          <ul className="space-y-2 text-sm">
            {results.map((r, i) => (
              <li key={r.fileName} className={`${m.rise} rounded-lg border p-3 ${r.ok ? "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" : "border-amber-300 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"}`}
                style={{ animationDelay: `${i * 60}ms` }}>
                <p className="font-medium">{r.ok ? "✓" : "▲"} {r.fileName}</p>
                {r.ok ? (
                  <p className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                    {r.account.label}{r.account.created ? " (new account)" : ""} · {r.periodStart} to {r.periodEnd} · {r.rowsImported} new
                    {r.rowsDuplicate ? `, ${r.rowsDuplicate} already here` : ""}{r.rowsSkipped ? `, ${r.rowsSkipped} lines skipped` : ""} ·{" "}
                    <span className={r.balanceCheck === "mismatch" ? "text-red-600" : ""}>balance {r.balanceCheck}{r.balanceNote ? ` (${r.balanceNote})` : ""}</span>
                  </p>
                ) : (
                  <p className="mt-0.5 text-amber-900 dark:text-amber-200">{r.error}</p>
                )}
              </li>
            ))}
          </ul>
          {imported > 0 && (
            <div className={`${card} space-y-3`}>
              <CategorizeRunner autoStart onDone={() => setSorted(true)} />
              {sorted && <Link href="/" className="inline-block text-sm font-medium text-emerald-700 hover:underline dark:text-emerald-400">See your spending →</Link>}
            </div>
          )}
        </section>
      )}

      {needsAccount && (
        <details open className={card}>
          <summary className="cursor-pointer text-sm font-medium">Add an account by hand</summary>
          <p className="mt-2 text-xs text-zinc-500">Only needed when a statement does not show its bank or account number.</p>
          <form onSubmit={addAccount} className="mt-3 flex flex-wrap items-center gap-2">
            <input className={input} placeholder="Bank (e.g. HDFC)" value={draft.bank} required onChange={(e) => setDraft({ ...draft, bank: e.target.value })} />
            <select className={input} value={draft.accountType} onChange={(e) => setDraft({ ...draft, accountType: e.target.value })}>
              <option value="savings">Savings</option>
              <option value="current">Current</option>
              <option value="credit_card">Credit card</option>
            </select>
            <input className={`${input} w-28`} placeholder="Last 4" value={draft.last4} maxLength={4} onChange={(e) => setDraft({ ...draft, last4: e.target.value })} />
            <button className={button} type="submit">Add</button>
          </form>
        </details>
      )}
    </div>
  );
}
