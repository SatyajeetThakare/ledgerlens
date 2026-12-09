/** Parsed docs/PROJECT_STATUS.md, as served to the status café page. Inline markdown is left in the strings. */
export type StatusBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "list"; ordered: boolean; items: string[] }
  | { kind: "table"; header: string[]; rows: string[][] };

export interface StatusSection {
  heading: string;
  blocks: StatusBlock[];
}

export interface StatusDoc {
  title: string;
  /** Blocks before the first `##` heading. */
  lead: StatusBlock[];
  sections: StatusSection[];
  /** `As of YYYY-MM-DD` from the lead, if present. */
  asOf: string | null;
}
