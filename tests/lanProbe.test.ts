import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { defaultLanProbe, networkAddresses } from "@/backend/health/lanProbe";

describe("networkAddresses", () => {
  it("keeps external IPv4 addresses and drops loopback and IPv6", () => {
    const addrs = networkAddresses({
      lo0: [{ address: "127.0.0.1", family: "IPv4", internal: true, netmask: "", mac: "", cidr: null }],
      en0: [
        { address: "192.168.1.20", family: "IPv4", internal: false, netmask: "", mac: "", cidr: null },
        { address: "fe80::1", family: "IPv6", internal: false, netmask: "", mac: "", cidr: null, scopeid: 0 },
      ],
    });
    expect(addrs).toEqual(["192.168.1.20"]);
  });
});

describe("defaultLanProbe", () => {
  let server: net.Server | null = null;
  afterEach(() => new Promise<void>((r) => (server ? server.close(() => r()) : r())));

  const listen = (host: string) =>
    new Promise<number>((resolve) => {
      server = net.createServer((s) => s.end());
      server.listen(0, host, () => resolve((server!.address() as net.AddressInfo).port));
    });

  const hasNetwork = networkAddresses().length > 0;

  it.skipIf(!hasNetwork)("finds a server listening on every interface", async () => {
    const port = await listen("0.0.0.0");
    expect((await defaultLanProbe({ PORT: String(port) })()).length).toBeGreaterThan(0);
  });

  it("finds nothing when the server listens on 127.0.0.1 only", async () => {
    const port = await listen("127.0.0.1");
    expect(await defaultLanProbe({ PORT: String(port) })()).toEqual([]);
  });
});
