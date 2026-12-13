import type { NextConfig } from "next";
import { contentSecurityPolicy } from "./backend/privacy/csp";

const nextConfig: NextConfig = {
  // A second build folder lets a test build run beside your own `npm run dev` without touching its .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Native module: load it from node_modules at runtime instead of bundling it.
  serverExternalPackages: ["better-sqlite3"],
  // The browser may only talk to this app (see backend/privacy/csp.ts).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy(process.env.NODE_ENV !== "production") },
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
    ];
  },
};

export default nextConfig;
