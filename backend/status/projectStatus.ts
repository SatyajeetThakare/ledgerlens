import fs from "node:fs";
import path from "node:path";
import type { StatusBlock, StatusDoc, StatusSection } from "@/shared/statusDoc";

export const STATUS_DOC_PATH = path.join(process.cwd(), "docs", "PROJECT_STATUS.md");

/** Reads docs/PROJECT_STATUS.md fresh on every call, so edits show up without a rebuild. */
export function getProjectStatus(file = STATUS_DOC_PATH): StatusDoc {
  return parseStatusDoc(fs.readFileSync(file, "utf8"));
}

/**
 * Small markdown reader for the status doc: `#` title, `##` sections, paragraphs, `-`/`1.` lists (wrapped
 * continuation lines are joined) and pipe tables. Anything else is kept as paragraph text.
 */
export function parseStatusDoc(md: string): StatusDoc {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  let title = "";
  const lead: StatusBlock[] = [];
  const sections: StatusSection[] = [];
  let target = lead;

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (/^#\s/.test(line)) {
      title = line.slice(2).trim();
      i++;
    } else if (/^##\s/.test(line)) {
      const section: StatusSection = { heading: line.replace(/^##\s+/, "").trim(), blocks: [] };
      sections.push(section);
      target = section.blocks;
      i++;
    } else if (line.trim() === "" || /^#{3,}\s/.test(line)) {
      i++;
    } else if (line.trim().startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) {
        const cells = lines[i].trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
        if (!cells.every((c) => /^:?-{3,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [header = [], ...body] = rows;
      target.push({ kind: "table", header, rows: body });
    } else if (/^\s*([-*]|\d+\.)\s/.test(line)) {
      const ordered = /^\s*\d+\./.test(line);
      const items: string[] = [];
      while (i < lines.length && lines[i].trim() !== "") {
        const l = lines[i];
        if (/^\s*([-*]|\d+\.)\s/.test(l)) items.push(l.replace(/^\s*([-*]|\d+\.)\s+/, ""));
        else items[items.length - 1] += ` ${l.trim()}`;
        i++;
      }
      target.push({ kind: "list", ordered, items });
    } else {
      const text: string[] = [];
      while (i < lines.length && lines[i].trim() !== "" && !/^(#|\||\s*([-*]|\d+\.)\s)/.test(lines[i])) {
        text.push(lines[i].trim());
        i++;
      }
      target.push({ kind: "paragraph", text: text.join(" ") });
    }
  }

  const leadText = lead.map((b) => (b.kind === "paragraph" ? b.text : "")).join(" ");
  const asOf = leadText.match(/As of (\d{4}-\d{2}-\d{2})/i)?.[1] ?? null;
  return { title, lead, sections, asOf };
}

/** Rows of the "Where we are" phase table as { phase, shipped, total }, for consistency checks. */
export function phaseProgressFromDoc(doc: StatusDoc): { phase: string; shipped: number; total: number }[] {
  for (const s of doc.sections) {
    for (const b of s.blocks) {
      if (b.kind !== "table") continue;
      const p = b.header.findIndex((h) => /^phase$/i.test(h));
      const sh = b.header.findIndex((h) => /^shipped$/i.test(h));
      if (p < 0 || sh < 0) continue;
      return b.rows.map((r) => {
        const m = r[sh].match(/(\d+)\s+of\s+(\d+)/);
        return { phase: r[p], shipped: m ? Number(m[1]) : NaN, total: m ? Number(m[2]) : NaN };
      });
    }
  }
  return [];
}
