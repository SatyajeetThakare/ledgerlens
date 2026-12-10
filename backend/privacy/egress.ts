/**
 * Network guard: LedgerLens may only open connections to this machine.
 *
 * Installed once at server start (instrumentation.ts). It wraps net.Socket.prototype.connect, which every outgoing
 * TCP connection in Node goes through: fetch (undici), http, https, tls, database drivers and the ollama client.
 * A connection to any other host is refused before DNS lookup or connect, so no byte leaves the machine, and the
 * attempt is recorded so the app can raise an alert.
 *
 *   LEDGERLENS_EGRESS=block (default) | monitor   monitor lets it through but still alerts
 *   LEDGERLENS_EGRESS_ALLOW=host1,host2           explicit exceptions (none by default)
 */
import net from "node:net";
import os from "node:os";

export interface EgressEvent {
  at: string;
  source: "server" | "browser";
  host: string;
  port: number | null;
  blocked: boolean;
  /** Where it came from: the first app or library frames of the call stack, or the browser directive. */
  origin: string;
}

export interface EgressState {
  installed: boolean;
  mode: "block" | "monitor";
  allow: string[];
  events: EgressEvent[];
}

export class EgressBlockedError extends Error {
  readonly name = "EgressBlockedError";
  readonly code = "LEDGERLENS_EGRESS_BLOCKED";
}

const LOCAL = new Set(["localhost", "127.0.0.1", "::1", "[::1]", "0.0.0.0", "::"]);
const MAX_EVENTS = 200;

type Store = { state: EgressState; original?: typeof net.Socket.prototype.connect };
const g = globalThis as unknown as { __ledgerlensEgress?: Store };
const store = (g.__ledgerlensEgress ??= { state: { installed: false, mode: "block", allow: [], events: [] } });

/** This machine's own interface addresses (e.g. its Wi-Fi IP). A connection to them never leaves the machine. */
function ownAddresses(): Set<string> {
  return new Set(Object.values(os.networkInterfaces()).flat().filter((i) => !!i).map((i) => i!.address.toLowerCase()));
}

export function isLocalHost(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  return (
    LOCAL.has(h) || h.endsWith(".localhost") || /^127\.\d+\.\d+\.\d+$/.test(h) || h === "::ffff:127.0.0.1" || ownAddresses().has(h)
  );
}

export function getEgressState(): EgressState {
  return { ...store.state, events: [...store.state.events].reverse() };
}

export function recordEgress(e: Omit<EgressEvent, "at">) {
  store.state.events.push({ at: new Date().toISOString(), ...e });
  if (store.state.events.length > MAX_EVENTS) store.state.events.splice(0, store.state.events.length - MAX_EVENTS);
}

/** Target of a socket.connect(...) call, or null for a Unix socket / named pipe (always local). */
function connectTarget(args: unknown[]): { host: string; port: number | null } | null {
  // net.connect() passes its normalized arguments as one array: [options, callback].
  const first = Array.isArray(args[0]) ? args[0][0] : args[0];
  if (first && typeof first === "object") {
    const o = first as { host?: string; port?: number | string; path?: string };
    if (o.path) return null;
    return { host: o.host ?? "localhost", port: o.port === undefined ? null : Number(o.port) };
  }
  if (typeof first === "string" && Number.isNaN(Number(first))) return null; // a path
  return { host: typeof args[1] === "string" ? args[1] : "localhost", port: first === undefined ? null : Number(first) };
}

function callerFrames(): string {
  const frames = (new Error().stack ?? "").split("\n").slice(1).map((l) => l.trim().replace(/^at /, ""));
  const useful = frames.filter((f) => !f.includes("node:") && !f.includes("privacy/egress") && !f.includes("instrumentation"));
  return useful.slice(0, 3).join(" ← ") || "unknown";
}

export function installEgressGuard(env: Record<string, string | undefined> = process.env) {
  if (store.state.installed) return;
  const mode = env.LEDGERLENS_EGRESS === "monitor" ? "monitor" : "block";
  const allow = (env.LEDGERLENS_EGRESS_ALLOW ?? "").split(",").map((h) => h.trim().toLowerCase()).filter(Boolean);
  const original = net.Socket.prototype.connect;
  store.original = original;
  store.state = { installed: true, mode, allow, events: store.state.events };

  net.Socket.prototype.connect = function guardedConnect(this: net.Socket, ...args: unknown[]) {
    const target = connectTarget(args);
    if (target && !isLocalHost(target.host) && !allow.includes(target.host.toLowerCase())) {
      const blocked = mode === "block";
      recordEgress({ source: "server", host: target.host, port: target.port, blocked, origin: callerFrames() });
      if (blocked) {
        const err = new EgressBlockedError(`LedgerLens network guard blocked a connection to ${target.host}${target.port ? `:${target.port}` : ""}. Only this machine is allowed.`);
        process.nextTick(() => this.destroy(err));
        return this;
      }
    }
    return (original as (...a: unknown[]) => net.Socket).apply(this, args);
  } as typeof net.Socket.prototype.connect;
}

/** Tests only. */
export function uninstallEgressGuard() {
  if (store.original) net.Socket.prototype.connect = store.original;
  store.state = { installed: false, mode: "block", allow: [], events: [] };
}
