import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";

vi.mock("@vercel/blob", () => ({ put: vi.fn() }));

const { checkImageUrl, downloadImage, isBlockedAddress, safeLookup } = await import("./download");

describe("isBlockedAddress", () => {
  it.each([
    "127.0.0.1",
    "127.8.9.10",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "64:ff9b::7f00:1",
    "fc00::1",
    "fd12:3456::1",
    "fe80::1",
    "ff02::1",
    "not an address",
  ])("blocks %s", (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each(["8.8.8.8", "1.1.1.1", "76.76.21.21", "172.32.0.1", "2606:4700:4700::1111"])("allows %s", (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });
});

describe("checkImageUrl", () => {
  it.each([
    "http://127.0.0.1/a.png",
    "http://2130706433/a.png", // 127.0.0.1 as a number
    "http://0x7f.1/a.png",
    "http://[::1]/a.png",
    "http://[::ffff:127.0.0.1]/a.png",
    "http://169.254.169.254/latest/meta-data/",
    "http://localhost/a.png",
    "http://intranet/a.png",
    "https://example.com:8443/a.png",
    "https://user:pass@example.com/a.png",
    "ftp://example.com/a.png",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:image/png;base64,iVBORw0KGgo=",
    "not a link",
  ])("refuses %s", (url) => {
    expect(() => checkImageUrl(url)).toThrow();
  });

  it("accepts a public link, and resolves a relative redirect against it", () => {
    expect(checkImageUrl("https://example.com/a.png").href).toBe("https://example.com/a.png");
    expect(checkImageUrl("/b.png", new URL("https://example.com/x/a.png")).href).toBe("https://example.com/b.png");
  });
});

describe("safeLookup", () => {
  it("refuses a hostname that resolves to this machine, as the socket connects", async () => {
    const error = await new Promise<NodeJS.ErrnoException | null>((resolve) =>
      safeLookup("localhost", {}, (err) => resolve(err)),
    );
    expect(error?.code).toBe("EBLOCKED");
  });
});

describe("downloadImage", () => {
  it("never reaches a server on this machine", async () => {
    let hits = 0;
    const server = createServer((_req, res) => {
      hits++;
      res.end("secret");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const { port } = server.address() as AddressInfo;
    try {
      await expect(downloadImage(`http://127.0.0.1:${port}/`)).rejects.toThrow();
      await expect(downloadImage("http://localhost/")).rejects.toThrow();
      expect(hits).toBe(0);
    } finally {
      server.close();
    }
  });
});
