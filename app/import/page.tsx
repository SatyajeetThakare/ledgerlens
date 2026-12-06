"use client";

import { useEffect, useState } from "react";

type Account = { id: number; bank: string; accountType: string; last4: string | null; nickname: string | null };
type Result =
  | { fileName: string; ok: true; rowsImported: number; rowsDuplicate: number; rowsSkipped: number; profile: string;
      periodStart: string; periodEnd: string; balanceCheck: string; balanceNote: string | null }
  | { fileName: string; ok: false; error: string };

const input = "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const button = "rounded-md bg-zinc-900 px-4 py-2 text-sm text-white disabled:opacity-50 dark:bg-white dark:text-zinc-900";

export default function ImportPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [accountId, setAccountId] = useState<string>("");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState({ bank: "", accountType: "savings", last4: "" });

  async function loadAccounts(select?: number) {
    const list: Account[] = await fetch("/api/accounts").then((r) => r.json());
    setAccounts(list);
    if (select) setAccountId(String(select));
    else if (!accountId && list[0]) setAccountId(String(list[0].id));
  }
  useEffect(() => {
    void loadAccounts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const res = await fetch("/api/accounts", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(draft),
    });
    const body = await res.json();
    if (!res.ok) return setError(body.error);
    setDraft({ bank: "", accountType: "savings", last4: "" });
    await loadAccounts(body.id);
  }

  async function upload(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData();
    form.set("accountId", accountId);
    files.forEach((f) => form.append("files", f));
    const res = await fetch("/api/import", { method: "POST", body: form });
    const body = await res.json();
    setBusy(false);
    if (!res.ok) return setError(body.error);
    setResults(body.results);
    setFiles([]);
  }

  return (
    <div className="space-y-10">
      <h1 className="text-2xl font-semibold">Import statements</h1>

      <section className="space-y-3">
        <h2 className="font-semibold">1. Account</h2>
        {accounts.length > 0 && (
          <select className={input} value={accountId} onChange={(e) => setAccountId(e.target.value)}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>
                {a.nickname || a.bank} · {a.accountType.replace("_", " ")}{a.last4 ? ` · ${a.last4}` : ""}
              </option>
            ))}
          </select>
        )}
        <form onSubmit={addAccount} className="flex flex-wrap items-center gap-2">
          <input className={input} placeholder="Bank (e.g. HDFC)" value={draft.bank} required
            onChange={(e) => setDraft({ ...draft, bank: e.target.value })} />
          <select className={input} value={draft.accountType} onChange={(e) => setDraft({ ...draft, accountType: e.target.value })}>
            <option value="savings">Savings</option>
            <option value="current">Current</option>
            <option value="credit_card">Credit card</option>
          </select>
          <input className={`${input} w-28`} placeholder="Last 4" value={draft.last4} maxLength={4}
            onChange={(e) => setDraft({ ...draft, last4: e.target.value })} />
          <button className={button} type="submit">Add account</button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">2. Statement files (CSV)</h2>
        <form onSubmit={upload} className="space-y-3">
          <label className="block cursor-pointer rounded-lg border-2 border-dashed border-zinc-300 p-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); setFiles(Array.from(e.dataTransfer.files)); }}>
            <input type="file" accept=".csv,.txt" multiple className="hidden" onChange={(e) => setFiles(Array.from(e.target.files ?? []))} />
            {files.length ? files.map((f) => f.name).join(", ") : "Drop CSV files here or click to choose"}
          </label>
          <button className={button} disabled={busy || !accountId || files.length === 0}>{busy ? "Importing…" : "Import"}</button>
        </form>
      </section>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {results.length > 0 && (
        <section>
          <h2 className="mb-3 font-semibold">Results</h2>
          <ul className="space-y-2 text-sm">
            {results.map((r) => (
              <li key={r.fileName} className="rounded-md border border-zinc-200 p-3 dark:border-zinc-800">
                <span className="font-medium">{r.fileName}</span>:{" "}
                {r.ok ? (
                  <>
                    {r.rowsImported} imported, {r.rowsDuplicate} duplicates, {r.rowsSkipped} lines skipped ·{" "}
                    {r.periodStart} to {r.periodEnd} · detected {r.profile} ·{" "}
                    <span className={r.balanceCheck === "mismatch" ? "text-red-600" : ""}>
                      balance {r.balanceCheck}{r.balanceNote ? ` (${r.balanceNote})` : ""}
                    </span>
                  </>
                ) : (
                  <span className="text-red-600">{r.error}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
