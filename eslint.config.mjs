import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

/** Layer boundaries: see docs/ARCHITECTURE.md. Type-only imports across layers are allowed. */
const restrict = (patterns) => ({
  "@typescript-eslint/no-restricted-imports": ["error", { patterns: patterns.map((p) => ({ ...p, allowTypeImports: true })) }],
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["frontend/**/*.{ts,tsx}"],
    rules: restrict([
      { group: ["@/backend/*", "**/backend/*"], message: "Frontend must not import backend code. Pass data as props from app/ or call /api." },
      { group: ["drizzle-orm", "drizzle-orm/*", "better-sqlite3", "ollama", "node:*"], message: "Server-only module: keep it in backend/." },
    ]),
  },
  {
    files: ["backend/**/*.ts"],
    rules: restrict([
      { group: ["@/frontend/*", "@/app/*", "react", "react-dom", "next", "next/*"], message: "Backend is plain TypeScript: no UI, React or Next.js imports." },
    ]),
  },
  {
    files: ["shared/**/*.ts"],
    rules: restrict([
      { group: ["@/backend/*", "@/frontend/*", "@/app/*", "drizzle-orm", "better-sqlite3", "ollama", "node:*", "react", "next", "next/*"], message: "shared/ holds pure types and helpers usable on both sides." },
    ]),
  },
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
    ],
  },
];

export default eslintConfig;
