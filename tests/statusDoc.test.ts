import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURES, getRoadmap, PHASES } from "@/backend/features/registry";
import { getProjectStatus, parseStatusDoc, phaseProgressFromDoc } from "@/backend/status/projectStatus";

const root = path.join(__dirname, "..");

describe("parseStatusDoc", () => {
  it("reads title, lead, as-of date, paragraphs, wrapped lists and tables", () => {
    const doc = parseStatusDoc(
      [
        "# Status",
        "",
        "As of 2026-01-02: things **work**.",
        "",
        "## Goals",
        "",
        "1. First goal",
        "   continues here.",
        "2. Second",
        "",
        "## Table",
        "",
        "| Phase | Shipped |",
        "| --- | --- |",
        "| 1. Import | 2 of 3 |",
      ].join("\n"),
    );
    expect(doc.title).toBe("Status");
    expect(doc.asOf).toBe("2026-01-02");
    expect(doc.lead).toEqual([{ kind: "paragraph", text: "As of 2026-01-02: things **work**." }]);
    expect(doc.sections[0]).toEqual({
      heading: "Goals",
      blocks: [{ kind: "list", ordered: true, items: ["First goal continues here.", "Second"] }],
    });
    expect(phaseProgressFromDoc(doc)).toEqual([{ phase: "1. Import", shipped: 2, total: 3 }]);
  });
});

describe("docs/PROJECT_STATUS.md stays in sync with the registry", () => {
  const doc = getProjectStatus();

  it("has a phase table whose shipped counts match backend/features/registry.ts", () => {
    const rows = phaseProgressFromDoc(doc);
    expect(rows).toHaveLength(PHASES.length);
    PHASES.forEach((p, i) => {
      const plan = FEATURES.filter((f) => f.phase === p.id && f.status !== "idea");
      expect(rows[i], `phase ${p.id} row`).toMatchObject({
        shipped: plan.filter((f) => f.status === "shipped").length,
        total: plan.length,
      });
    });
  });

  it("states the overall shipped count and percentage from the registry in its lead", () => {
    const { counts, total, percentShipped } = getRoadmap();
    const lead = doc.lead.map((b) => (b.kind === "paragraph" ? b.text : "")).join(" ");
    expect(lead).toContain(`${counts.shipped} of ${total}`);
    expect(lead).toContain(`(${percentShipped}%)`);
  });
});

describe("tracker pages are kept", () => {
  it.each(["app/features/page.tsx", "app/status/page.tsx", "app/health/page.tsx", "docs/PROJECT_STATUS.md", "docs/FEATURE_LOG.md", "docs/ARCHITECTURE.md"])(
    "%s exists",
    (rel) => expect(fs.existsSync(path.join(root, rel))).toBe(true),
  );
});
