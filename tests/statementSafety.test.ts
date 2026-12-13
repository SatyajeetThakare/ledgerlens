import { describe, expect, it } from "vitest";
import { runHealthChecks } from "@/backend/health/checks";
import { scanStatementFiles } from "@/backend/privacy/statementFiles";

const safe = { env: { NEXT_TELEMETRY_DISABLED: "1" }, lanProbe: async () => [], port: null };

describe("statement files never reach git", () => {
  it("this repository tracks no statement files outside the made-up fixtures", () => {
    expect(scanStatementFiles()).toEqual({ tracked: [], unignored: [] });
  });

  it("raises an alert for a tracked or unignored statement", async () => {
    const lister = (tracked: string[], others: string[]) => () => scanStatementFiles((args) => (args.includes("--others") ? others : tracked));
    const check = async (scan: () => ReturnType<typeof scanStatementFiles>) =>
      (await runHealthChecks({ ...safe, statementScan: scan })).checks.find((c) => c.id === "statement-files")!;
    expect((await check(lister(["data/hdfc-may.pdf", "fixtures/hdfc-sample.csv"], []))).severity).toBe("error");
    expect((await check(lister([], ["Statement_Apr.xlsx"]))).severity).toBe("warning");
    expect((await check(lister(["fixtures/hdfc-sample.csv"], []))).severity).toBe("ok");
  });
});
