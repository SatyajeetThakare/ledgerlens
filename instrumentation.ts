/** Runs once when the Next.js server starts: install the network guard before any request is served. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { installEgressGuard } = await import("./backend/privacy/egress");
    installEgressGuard();
  }
}
