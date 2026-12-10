// The test builds a raw client on purpose, to prove localOnlyFetch blocks remote hosts.
// eslint-disable-next-line @typescript-eslint/no-restricted-imports
import { Ollama } from "ollama";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { clearAiCalls, recentAiCalls } from "@/backend/ai/audit";
import { chatJson, embedTexts, writeProse, AiReplyError } from "@/backend/ai/calls";
import { localOnlyFetch, type AiPort, type ChatParams } from "@/backend/ai/client";
import { AiPolicyError, aiConfigProblems, isCloudModel, isLocalUrl, loadAiConfig } from "@/backend/ai/config";
import { runHealthChecks } from "@/backend/health/checks";
import { openDb } from "@/backend/db/client";
import type { EgressState } from "@/backend/privacy/egress";

function fakePort(replies: string[], models = ["qwen3:8b", "nomic-embed-text:latest"]) {
  const seen: ChatParams[] = [];
  const port: AiPort = {
    config: { host: "http://127.0.0.1:11434", chatModel: "qwen3:8b", embedModel: "nomic-embed-text" },
    async chat(p) {
      seen.push(p);
      return replies.shift() ?? "{}";
    },
    async embed(_m, input) {
      return input.map(() => [0.1, 0.2]);
    },
    async listModels() {
      return models;
    },
  };
  return { port, seen };
}

describe("local-only AI policy", () => {
  it("accepts loopback hosts only", () => {
    for (const ok of ["http://127.0.0.1:11434", "http://localhost:11434", "http://[::1]:11434"]) expect(isLocalUrl(ok), ok).toBe(true);
    for (const bad of ["https://ollama.com", "http://192.168.1.5:11434", "http://0.0.0.0:11434", "http://localhost.evil.com", "not a url"])
      expect(isLocalUrl(bad), bad).toBe(false);
  });

  it("recognizes Ollama cloud models", () => {
    expect(isCloudModel("gpt-oss:120b-cloud")).toBe(true);
    expect(isCloudModel("qwen3-coder:480b-cloud")).toBe(true);
    expect(isCloudModel("qwen3:8b")).toBe(false);
    expect(isCloudModel("nomic-embed-text")).toBe(false);
  });

  it("refuses remote hosts and cloud models in config", () => {
    expect(loadAiConfig({}).host).toBe("http://127.0.0.1:11434");
    expect(() => loadAiConfig({ LEDGERLENS_OLLAMA_URL: "https://ollama.com" })).toThrow(AiPolicyError);
    expect(aiConfigProblems({ LEDGERLENS_CHAT_MODEL: "gpt-oss:120b-cloud" })).toHaveLength(1);
  });

  it("blocks every request the ollama client makes to another host", async () => {
    await expect(localOnlyFetch("https://ollama.com/api/web_search")).rejects.toThrow(AiPolicyError);
    const remote = new Ollama({ host: "https://ollama.com", fetch: localOnlyFetch });
    await expect(remote.list()).rejects.toThrow(/Blocked AI request/);
  });
});

describe("chatJson", () => {
  const Schema = z.object({ category: z.string(), confidence: z.number().min(0).max(1) });

  it("sends a JSON schema at temperature 0 and returns the validated reply", async () => {
    const { port, seen } = fakePort(['{"category":"Groceries","confidence":0.9}']);
    const out = await chatJson({ task: "t", schema: Schema, system: "s", user: "u", port });
    expect(out).toEqual({ category: "Groceries", confidence: 0.9 });
    expect(seen[0].temperature).toBe(0);
    expect(seen[0].format).toMatchObject({ type: "object", required: ["category", "confidence"] });
  });

  it("retries once with the validation error, then gives up", async () => {
    const ok = fakePort(['{"category":"X","confidence":7}', '{"category":"X","confidence":0.5}']);
    expect(await chatJson({ task: "t", schema: Schema, system: "s", user: "u", port: ok.port })).toEqual({ category: "X", confidence: 0.5 });
    expect(ok.seen[1].user).toMatch(/previous reply was invalid/);

    const bad = fakePort(["not json", "still not json"]);
    await expect(chatJson({ task: "t", schema: Schema, system: "s", user: "u", port: bad.port })).rejects.toThrow(AiReplyError);
    expect(bad.seen).toHaveLength(2);
  });

  it("writes prose at temperature 0.4 and refuses cloud models", async () => {
    const { port, seen } = fakePort(['{"text":"March was high."}']);
    expect(await writeProse({ task: "insight", system: "s", user: "u", port })).toBe("March was high.");
    expect(seen[0].temperature).toBe(0.4);
    await expect(chatJson({ task: "t", schema: Schema, system: "s", user: "u", port, model: "gpt-oss:120b-cloud" })).rejects.toThrow(AiPolicyError);
  });

  it("records calls in the audit log without their content", async () => {
    const { port } = fakePort([]);
    await embedTexts("merchant-match", ["SWIGGY"], port);
    const last = recentAiCalls()[0];
    expect(last).toMatchObject({ task: "merchant-match", kind: "embed", host: "http://127.0.0.1:11434", ok: true });
    expect(JSON.stringify(last)).not.toContain("SWIGGY");
  });
});

describe("health checks", () => {
  const safeEnv = { NEXT_TELEMETRY_DISABLED: "1" };
  const guardOn: EgressState = { installed: true, mode: "block", allow: [], events: [] };
  beforeEach(clearAiCalls);

  it("is all clear for a local setup with models installed", async () => {
    const r = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], egress: guardOn, port: fakePort([]).port, db: openDb(":memory:") });
    expect(r.checks.filter((c) => c.severity !== "ok")).toEqual([]);
  });

  it("raises a privacy error when the network guard blocked or let through a cloud connection", async () => {
    const event = { at: "2026-12-10T00:00:00Z", source: "server" as const, host: "api.openai.com", port: 443, origin: "test" };
    const blocked = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], port: null, egress: { ...guardOn, events: [{ ...event, blocked: true }] } });
    expect(blocked.checks.find((c) => c.id === "network-guard")).toMatchObject({ severity: "error", title: "Blocked an attempt to reach a cloud server" });
    const leaked = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], port: null, egress: { ...guardOn, mode: "monitor", events: [{ ...event, blocked: false }] } });
    expect(leaked.checks.find((c) => c.id === "network-guard")).toMatchObject({ severity: "error", title: "Something connected to a server off this machine" });
    const off = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], port: null, egress: { ...guardOn, installed: false } });
    expect(off.checks.find((c) => c.id === "network-guard")?.severity).toBe("warning");
  });

  it("raises an error for a remote AI host and warnings for keys, telemetry, exposure and cloud models", async () => {
    const r = await runHealthChecks({
      env: { LEDGERLENS_OLLAMA_URL: "https://ollama.com", OPENAI_API_KEY: "x", OLLAMA_HOST: "0.0.0.0:11434" },
      lanProbe: async () => ["192.168.1.20:3000"],
      port: fakePort([], ["qwen3:8b", "nomic-embed-text", "gpt-oss:120b-cloud"]).port,
    });
    const sev = Object.fromEntries(r.checks.map((c) => [c.id, c.severity]));
    expect(sev).toMatchObject({
      "ai-local-only": "error",
      "cloud-ai-keys": "warning",
      telemetry: "warning",
      "ollama-exposed": "warning",
      "ollama-cloud-models": "warning",
      "app-exposed": "error",
    });
  });

  it("warns when Ollama is down or a model is missing", async () => {
    const down: AiPort = { ...fakePort([]).port, listModels: () => Promise.reject(new Error("ECONNREFUSED")) };
    const r1 = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], port: down });
    expect(r1.checks.find((c) => c.id === "ollama-up")?.severity).toBe("warning");
    const r2 = await runHealthChecks({ env: safeEnv, lanProbe: async () => [], port: fakePort([], ["qwen3:8b"]).port });
    expect(r2.checks.find((c) => c.id === "ollama-models")).toMatchObject({ severity: "warning", fix: "ollama pull nomic-embed-text" });
  });
});
