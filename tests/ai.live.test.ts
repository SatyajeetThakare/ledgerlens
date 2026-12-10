/**
 * Live check against the real local Ollama. Skipped unless LEDGERLENS_LIVE_AI=1 (npm run test:ai), so the normal
 * test run never needs Ollama. Sends only made-up text, never finance data, and runs with the network guard on.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { chatJson, embedTexts } from "@/backend/ai/calls";
import { getEgressState, installEgressGuard, uninstallEgressGuard } from "@/backend/privacy/egress";

describe.skipIf(process.env.LEDGERLENS_LIVE_AI !== "1")("local Ollama, live", () => {
  beforeAll(() => installEgressGuard({}));
  afterAll(uninstallEgressGuard);

  it("answers a schema-constrained question with the local chat model", async () => {
    const out = await chatJson({
      task: "smoke-test",
      schema: z.object({ category: z.enum(["Groceries", "Fuel & Transport", "Entertainment & Subscriptions"]) }),
      system: "Classify the merchant into one category.",
      user: "Merchant: NETFLIX.COM monthly plan",
    });
    expect(out.category).toBe("Entertainment & Subscriptions");
  }, 120_000);

  it("embeds text with the local embedding model", async () => {
    const [v] = await embedTexts("smoke-test", ["SWIGGY BANGALORE"]);
    expect(v.length).toBeGreaterThan(100);
  }, 60_000);

  it("made no connection off this machine", () => {
    expect(getEgressState().events).toEqual([]);
  });
});
