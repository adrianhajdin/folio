import "server-only";
import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import { ImageError } from "./store";
import { MAX_IMAGE_BYTES, TOO_BIG_MESSAGE } from "./rules";

/**
 * Downloads an image from a link someone pasted, so we can store our own copy.
 *
 * The URL comes from a user and the request runs on our server, so it must
 * never reach our own network (SSRF): only http(s) on the default ports, no
 * credentials, at most a few redirects (each one checked again), and every
 * address is checked when the connection is made, not just before, so a
 * hostname can't resolve to a public address for the check and a private one
 * for the request.
 */

const MAX_REDIRECTS = 3;
const TIMEOUT_MS = 10_000;

// Two lists: Node matches IPv4 addresses against IPv4-mapped IPv6 rules too,
// so the ::ffff:0:0/96 rule below would otherwise block every IPv4 address.
const BLOCKED_V4 = new net.BlockList();
const BLOCKED_V6 = new net.BlockList();
for (const [net4, bits] of [
  ["0.0.0.0", 8], // "this network"
  ["10.0.0.0", 8], // private
  ["100.64.0.0", 10], // carrier-grade NAT
  ["127.0.0.0", 8], // loopback
  ["169.254.0.0", 16], // link-local, cloud metadata
  ["172.16.0.0", 12], // private
  ["192.0.0.0", 24], // IETF protocol assignments
  ["192.0.2.0", 24], // documentation
  ["192.88.99.0", 24], // 6to4 relay
  ["192.168.0.0", 16], // private
  ["198.18.0.0", 15], // benchmarking
  ["198.51.100.0", 24], // documentation
  ["203.0.113.0", 24], // documentation
  ["224.0.0.0", 4], // multicast
  ["240.0.0.0", 4], // reserved, broadcast
] as const) {
  BLOCKED_V4.addSubnet(net4, bits, "ipv4");
}
for (const [net6, bits] of [
  ["::", 128], // unspecified
  ["::1", 128], // loopback
  ["::ffff:0:0", 96], // IPv4-mapped: could hide any address above
  ["64:ff9b::", 96], // NAT64: same
  ["64:ff9b:1::", 48], // local-use NAT64
  ["100::", 64], // discard
  ["2001::", 32], // Teredo
  ["2001:db8::", 32], // documentation
  ["2002::", 16], // 6to4
  ["fc00::", 7], // unique local
  ["fe80::", 10], // link-local
  ["ff00::", 8], // multicast
] as const) {
  BLOCKED_V6.addSubnet(net6, bits, "ipv6");
}

/** True for any address that isn't a plain public one. */
export function isBlockedAddress(address: string): boolean {
  const family = net.isIP(address);
  if (family === 4) return BLOCKED_V4.check(address, "ipv4");
  if (family === 6) return BLOCKED_V6.check(address, "ipv6");
  return true;
}

const BLOCKED_MESSAGE = "That link points somewhere we can’t download from. Use a public image link.";
const NOT_IMAGE_PAGE_MESSAGE =
  "That link opens a page, not an image. Open the image itself (right-click it and copy the image address) and paste that.";

/** Checks a URL before any request is made. Returns the parsed URL or throws an ImageError. */
export function checkImageUrl(raw: string, base?: URL): URL {
  let url: URL;
  try {
    url = new URL(raw.trim(), base);
  } catch {
    throw new ImageError("That doesn’t look like a link. Paste an address that starts with https://");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ImageError("Paste a web link to the image, starting with https://");
  }
  if (url.username || url.password || url.port !== "") throw new ImageError(BLOCKED_MESSAGE);
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host) && isBlockedAddress(host)) throw new ImageError(BLOCKED_MESSAGE);
  if (!net.isIP(host) && !host.includes(".")) throw new ImageError(BLOCKED_MESSAGE); // localhost, intranet names
  return url;
}

/** DNS lookup that refuses private addresses, used by the socket itself as it connects. Exported for tests. */
export const safeLookup: net.LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses: LookupAddress[]) => {
    if (error) return callback(error, "", 0);
    if (!addresses.length || addresses.some((a) => isBlockedAddress(a.address))) {
      return callback(Object.assign(new Error("blocked address"), { code: "EBLOCKED" }), "", 0);
    }
    if (options.all) return (callback as unknown as (e: null, a: LookupAddress[]) => void)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

type Hop = { status: number; location: string | null; contentType: string; body: Uint8Array | null };

/** One request, no redirects followed. Reads at most MAX_IMAGE_BYTES of a 200 response. */
function request(url: URL, signal: AbortSignal): Promise<Hop> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.get(
      url,
      {
        lookup: safeLookup,
        agent: false,
        signal,
        headers: { accept: "image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.9,*/*;q=0.1", "user-agent": "FolioImageImport/1.0" },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "").toLowerCase();
        const location = typeof res.headers.location === "string" ? res.headers.location : null;
        if (status !== 200) {
          // Only the status and headers are needed: drop the body rather than download it.
          res.destroy();
          return resolve({ status, location, contentType, body: null });
        }
        if (Number(res.headers["content-length"] ?? 0) > MAX_IMAGE_BYTES) {
          res.destroy();
          return reject(new ImageError(TOO_BIG_MESSAGE, 413));
        }
        const chunks: Buffer[] = [];
        let size = 0;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_IMAGE_BYTES) {
            res.destroy();
            reject(new ImageError(TOO_BIG_MESSAGE, 413));
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => resolve({ status, location, contentType, body: new Uint8Array(Buffer.concat(chunks)) }));
        res.on("error", reject);
      },
    );
    req.on("error", reject);
  });
}

/** Downloads the image a link points to, following up to three redirects. Throws an ImageError with a message for people. */
export async function downloadImage(raw: string): Promise<Uint8Array> {
  const signal = AbortSignal.timeout(TIMEOUT_MS);
  let url = checkImageUrl(raw);
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const res = await request(url, signal);
      if (res.status >= 300 && res.status < 400 && res.location) {
        url = checkImageUrl(res.location, url);
        continue;
      }
      if (res.status === 404 || res.status === 410) throw new ImageError("Nothing’s at that link any more. Check it and try again.");
      if (res.status === 401 || res.status === 403) {
        throw new ImageError("That site won’t let us download the image. Save it to your device and upload it instead.");
      }
      if (res.status !== 200 || !res.body) throw new ImageError("We couldn’t download that image. Check the link, or upload the file instead.");
      if (res.contentType.startsWith("text/html")) throw new ImageError(NOT_IMAGE_PAGE_MESSAGE);
      return res.body;
    }
    throw new ImageError("That link redirects too many times. Paste the image’s own address.");
  } catch (error) {
    if (error instanceof ImageError) throw error;
    const code = (error as { code?: string; name?: string }).code ?? (error as { name?: string }).name;
    if (code === "EBLOCKED") throw new ImageError(BLOCKED_MESSAGE);
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") throw new ImageError("We couldn’t find that website. Check the link.");
    if (code === "TimeoutError" || code === "AbortError" || code === "ABORT_ERR") {
      throw new ImageError("That site took too long to send the image. Try again, or upload the file instead.");
    }
    console.error("Image download failed", error);
    throw new ImageError("We couldn’t download that image. Check the link, or upload the file instead.");
  }
}
