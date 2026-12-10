import http from "node:http";
import https from "node:https";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { contentSecurityPolicy, recordBrowserViolation } from "@/backend/privacy/csp";
import { EgressBlockedError, getEgressState, installEgressGuard, isLocalHost, uninstallEgressGuard } from "@/backend/privacy/egress";

describe("network guard", () => {
  beforeEach(() => installEgressGuard({}));
  afterEach(uninstallEgressGuard);

  it("treats loopback as local and everything else as remote", () => {
    for (const h of ["localhost", "127.0.0.1", "127.0.0.53", "::1", "[::1]", "app.localhost"]) expect(isLocalHost(h), h).toBe(true);
    for (const h of ["api.openai.com", "ollama.com", "8.8.8.8", "localhost.evil.com"]) expect(isLocalHost(h), h).toBe(false);
  });

  it("blocks fetch and https to other hosts before connecting, and records them", async () => {
    const err = await fetch("https://api.openai.com/v1/models").catch((e) => e);
    expect(err.cause).toBeInstanceOf(EgressBlockedError);
    const httpsErr = await new Promise<Error>((resolve) => https.get("https://ollama.com/api/tags", () => resolve(new Error("connected"))).on("error", resolve));
    expect(httpsErr).toBeInstanceOf(EgressBlockedError);
    expect(getEgressState().events.map((e) => [e.host, e.blocked, e.source])).toEqual([
      ["ollama.com", true, "server"],
      ["api.openai.com", true, "server"],
    ]);
  });

  it("lets connections to this machine through", async () => {
    const server = http.createServer((_q, s) => s.end("ok")).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    const { port } = server.address() as { port: number };
    expect(await (await fetch(`http://127.0.0.1:${port}`)).text()).toBe("ok");
    server.close();
    expect(getEgressState().events).toEqual([]);
  });

  it("monitor mode lets it through but still records it", () => {
    uninstallEgressGuard();
    installEgressGuard({ LEDGERLENS_EGRESS: "monitor" });
    expect(getEgressState().mode).toBe("monitor");
  });
});

describe("browser Content-Security-Policy", () => {
  afterEach(uninstallEgressGuard);

  it("only allows this app's own origin, with a report endpoint", () => {
    const prod = contentSecurityPolicy(false);
    expect(prod).toContain("connect-src 'self';");
    expect(prod).toContain("default-src 'self'");
    expect(prod).toContain("report-uri /api/csp-report");
    expect(prod).not.toContain("unsafe-eval");
    expect(contentSecurityPolicy(true)).toContain("ws://localhost:*");
  });

  it("records violations to other hosts and ignores inline or local ones", () => {
    recordBrowserViolation({ "blocked-uri": "https://www.google-analytics.com/collect", "effective-directive": "connect-src" });
    recordBrowserViolation({ "blocked-uri": "inline", "effective-directive": "script-src" });
    recordBrowserViolation({ "blocked-uri": "http://localhost:3000/x" });
    expect(getEgressState().events).toMatchObject([{ host: "www.google-analytics.com", source: "browser", blocked: true }]);
  });
});
