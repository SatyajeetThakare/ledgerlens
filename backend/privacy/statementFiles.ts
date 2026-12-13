/**
 * Finds bank or card statement files in the project folder that git would commit: tracked ones, or new ones that
 * .gitignore does not cover. Statements belong only in your head and the local database, never in the repository.
 * Runs local `git` only; nothing leaves the machine.
 */
import { execFileSync } from "node:child_process";

export const STATEMENT_FILE = /\.(pdf|csv|xls|xlsx|ofx|qif)$/i;
/** Made-up samples used by tests. */
const FIXTURES = /^fixtures\//;

export interface StatementScan { tracked: string[]; unignored: string[] }
export type GitLister = (args: string[]) => string[];

const git: GitLister = (args) =>
  execFileSync("git", args, { cwd: process.cwd(), encoding: "utf8", timeout: 3000, stdio: ["ignore", "pipe", "ignore"] })
    .split("\n").filter(Boolean);

export function scanStatementFiles(list: GitLister = git): StatementScan {
  const pick = (files: string[]) => files.filter((f) => STATEMENT_FILE.test(f) && !FIXTURES.test(f));
  return { tracked: pick(list(["ls-files"])), unignored: pick(list(["ls-files", "--others", "--exclude-standard"])) };
}
