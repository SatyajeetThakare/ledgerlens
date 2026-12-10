/**
 * Is the LedgerLens web server reachable from other devices on the network? It should listen on 127.0.0.1 only
 * (`npm run dev` and `npm start` pass `-H 127.0.0.1`). `next dev` on its own listens on every interface, which
 * would let anyone on the same Wi-Fi open your transactions.
 *
 * The probe tries a TCP connection to the app's port on each of this machine's network (non-loopback) addresses.
 * It sends no data; a refused connection means the app is not exposed there.
 */
import net from "node:net";
import os from "node:os";

/** Returns `host:port` for every network address where the app port accepts connections. */
export type LanProbe = () => Promise<string[]>;

export function networkAddresses(ifaces = os.networkInterfaces()): string[] {
  return Object.values(ifaces)
    .flat()
    .filter((i): i is os.NetworkInterfaceInfo => !!i && !i.internal && i.family === "IPv4")
    .map((i) => i.address);
}

function canConnect(host: string, port: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port });
    const done = (ok: boolean) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

export function defaultLanProbe(env: Record<string, string | undefined> = process.env, timeoutMs = 300): LanProbe {
  const port = Number(env.PORT) || 3000;
  return async () => {
    const hosts = networkAddresses();
    const open = await Promise.all(hosts.map((h) => canConnect(h, port, timeoutMs)));
    return hosts.filter((_, i) => open[i]).map((h) => `${h}:${port}`);
  };
}
