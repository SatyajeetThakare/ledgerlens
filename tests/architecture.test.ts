import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FEATURES, PHASES } from "@/backend/features/registry";
import { FEATURE_STATUSES } from "@/shared/features";

const root = path.join(__dirname, "..");
const read = (rel: string) => fs.readFileSync(path.join(root, rel), "utf8");
const walk = (dir: string): string[] =>
  fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

describe("feature registry", () => {
  it("has unique kebab-case ids, known phases and statuses", () => {
    const ids = FEATURES.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const f of FEATURES) {
      expect(f.id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      expect(PHASES.map((p) => p.id)).toContain(f.phase);
      expect(FEATURE_STATUSES).toContain(f.status);
    }
  });

  it("gives every brewing feature a task list and every shipped feature a ship date", () => {
    for (const f of FEATURES) {
      if (f.status === "brewing") expect(f.tasks?.length, f.id).toBeGreaterThan(0);
      if (f.status === "shipped") expect(f.shippedOn, f.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("has a docs/FEATURE_LOG.md entry for every shipped or brewing feature", () => {
    const log = read("docs/FEATURE_LOG.md");
    const missing = FEATURES.filter((f) => f.status === "shipped" || f.status === "brewing")
      .filter((f) => !log.includes(`\`${f.id}\``))
      .map((f) => f.id);
    expect(missing, "add a `### <date> · `<id>` · <name>` entry to docs/FEATURE_LOG.md").toEqual([]);
  });
});

describe("layer boundaries", () => {
  it("keeps client components out of app/ (they belong in frontend/)", () => {
    const offenders = walk("app").filter((f) => /\.tsx?$/.test(f) && /^\s*["']use client["']/m.test(read(f)));
    expect(offenders).toEqual([]);
  });

  it("lets only backend/ai/client.ts import the ollama package", () => {
    const code = ["app", "backend", "frontend", "shared"].flatMap(walk).filter((f) => /\.tsx?$/.test(f));
    const importers = code.filter((f) => /from ["']ollama(\/[^"']*)?["']|require\(["']ollama/.test(read(f)));
    expect(importers).toEqual([path.join("backend", "ai", "client.ts")]);
  });

  it("keeps database and parsing code out of app/ pages (they call backend/ functions)", () => {
    const pages = walk("app").filter((f) => f.endsWith("page.tsx"));
    const offenders = pages.filter((f) => /from "(drizzle-orm|better-sqlite3)"|@\/backend\/db\/schema/.test(read(f)));
    expect(offenders).toEqual([]);
  });
});
