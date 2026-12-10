"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { EgressEvent } from "@/backend/privacy/egress";

type Egress = { installed: boolean; mode: "block" | "monitor"; count: number; events: EgressEvent[] };

/**
 * Live privacy alert. Polls /api/egress every 5 seconds and pops up a red notice as soon as anything (server or
 * browser) tries to reach a server that is not this machine, without waiting for a page reload.
 */
export function EgressWatcher() {
  const [alert, setAlert] = useState<EgressEvent[] | null>(null);
  const seen = useRef<number | null>(null);

  useEffect(() => {
    let stop = false;
    async function poll() {
      try {
        const res = await fetch("/api/egress", { cache: "no-store" });
        const data: Egress = await res.json();
        if (seen.current !== null && data.count > seen.current) setAlert(data.events.slice(0, data.count - seen.current));
        seen.current = data.count;
      } catch {
        // Server restarting; try again next tick.
      }
      if (!stop) setTimeout(poll, 5000);
    }
    void poll();
    return () => {
      stop = true;
    };
  }, []);

  if (!alert) return null;
  const leaked = alert.some((e) => !e.blocked);
  return (
    <div role="alert" aria-live="assertive" className="fixed bottom-4 right-4 z-50 max-w-md rounded-lg border border-red-500/60 bg-red-50 p-4 text-sm text-red-900 shadow-xl dark:bg-red-950 dark:text-red-100">
      <p className="font-semibold">{leaked ? "Data went to a server off this machine" : "Blocked a connection to a cloud server"}</p>
      <ul className="mt-1 space-y-0.5">
        {alert.slice(0, 4).map((e, i) => (
          <li key={i}>
            {e.blocked ? "Blocked" : "Allowed"}: <span className="font-mono">{e.host}{e.port ? `:${e.port}` : ""}</span> from the {e.source}
          </li>
        ))}
      </ul>
      <p className="mt-2">{leaked ? "Monitor mode let it through." : "Nothing was sent."} <Link href="/health" className="font-medium underline">See details</Link></p>
      <button onClick={() => setAlert(null)} className="absolute right-2 top-1 text-lg leading-none opacity-60 hover:opacity-100" aria-label="Dismiss">×</button>
    </div>
  );
}
