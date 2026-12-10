import type { AiCallRecord } from "@/backend/ai/audit";
import type { HealthCheck, HealthReport, Severity } from "@/shared/health";

const BADGE: Record<Severity, string> = {
  error: "bg-red-500/15 text-red-700 dark:text-red-300",
  warning: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  ok: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
};
const LABEL: Record<Severity, string> = { error: "Action needed", warning: "Check", ok: "OK" };
const AREAS: { id: HealthCheck["area"]; name: string }[] = [
  { id: "privacy", name: "Privacy" },
  { id: "ai", name: "Local AI" },
  { id: "data", name: "Your data" },
];
const ORDER: Record<Severity, number> = { error: 0, warning: 1, ok: 2 };

export function HealthView({ report, calls }: { report: HealthReport; calls: AiCallRecord[] }) {
  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-semibold">Privacy and health</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
          {report.counts.error} need action · {report.counts.warning} to check · {report.counts.ok} OK · checked {report.checkedAt.slice(11, 19)} UTC.
          Anything off here also shows as a bar at the top of every page.
        </p>
      </header>

      {AREAS.map((area) => {
        const checks = report.checks.filter((c) => c.area === area.id).sort((a, b) => ORDER[a.severity] - ORDER[b.severity]);
        if (checks.length === 0) return null;
        return (
          <section key={area.id} aria-labelledby={`area-${area.id}`}>
            <h2 id={`area-${area.id}`} className="mb-3 font-semibold">{area.name}</h2>
            <ul className="space-y-2">
              {checks.map((c) => (
                <li key={c.id} className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BADGE[c.severity]}`}>{LABEL[c.severity]}</span>
                    <h3 className="font-medium">{c.title}</h3>
                  </div>
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">{c.detail}</p>
                  {c.fix && c.severity !== "ok" && <p className="mt-1 text-sm"><span className="font-medium">Fix:</span> <code className="text-xs">{c.fix}</code></p>}
                </li>
              ))}
            </ul>
          </section>
        );
      })}

      <section aria-labelledby="ai-calls">
        <h2 id="ai-calls" className="mb-3 font-semibold">AI calls since the app started</h2>
        {calls.length === 0 ? (
          <p className="text-sm text-zinc-500">None yet. AI features arrive with Phase 2; every call will be listed here.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-zinc-500">
              <tr><th className="py-2">Time</th><th>Task</th><th>Model</th><th>Host</th><th className="text-right">ms</th><th>Result</th></tr>
            </thead>
            <tbody>
              {calls.slice(0, 50).map((c, i) => (
                <tr key={i} className="border-t border-zinc-200 dark:border-zinc-800">
                  <td className="py-1.5">{c.at.slice(11, 19)}</td><td>{c.task}</td><td>{c.model}</td><td>{c.host}</td>
                  <td className="text-right tabular-nums">{c.ms}</td><td>{c.ok ? "ok" : `failed: ${c.error ?? ""}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
