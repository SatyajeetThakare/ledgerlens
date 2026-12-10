import { isLocalHost, recordEgress } from "./egress";

/**
 * Content-Security-Policy for every page: the browser may load and send data only to this app's own origin.
 * Violations are reported to /api/csp-report and appear in the network guard alerts.
 * Dev mode adds what React Refresh needs (eval and the hot-reload websocket on localhost).
 */
export function contentSecurityPolicy(dev: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws://localhost:* ws://127.0.0.1:*" : ""}`,
    "form-action 'self'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "report-uri /api/csp-report",
  ].join("; ");
}

/** Records a blocked browser request. Same-origin and inline violations are not data leaving the machine. */
export function recordBrowserViolation(r: { "blocked-uri"?: string; "effective-directive"?: string; "violated-directive"?: string }) {
  const uri = r["blocked-uri"] ?? "";
  let host: string;
  let port: number | null = null;
  try {
    const u = new URL(uri);
    host = u.hostname;
    port = u.port ? Number(u.port) : null;
  } catch {
    return; // "inline", "eval", "self": not a request to another server
  }
  if (isLocalHost(host)) return;
  recordEgress({ source: "browser", host, port, blocked: true, origin: `browser ${r["effective-directive"] ?? r["violated-directive"] ?? "request"}` });
}
