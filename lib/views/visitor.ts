import "server-only";

import { createHmac } from "node:crypto";

/**
 * Who a visitor is, for counting only: a hash of their IP and user agent with
 * a salt that changes every day (UTC). The same person on the same day gets
 * the same id, so they count once per site per day; tomorrow they get a new
 * one, and the IP and user agent are never stored anywhere.
 *
 * The salt is an HMAC of the date with `VIEW_HASH_SECRET`, so nobody without
 * the secret can rebuild an id from a guessed IP.
 */

const DEV_SECRET = "folio-dev-only-view-secret";

let warned = false;

/** The secret, or null in production when it's missing (views are then dropped, loudly). */
function secret(): string | null {
  const value = process.env.VIEW_HASH_SECRET?.trim();
  if (value) return value;
  if (process.env.NODE_ENV !== "production") return DEV_SECRET;
  if (!warned) {
    warned = true;
    console.error("VIEW_HASH_SECRET is not set: published-site views are not being counted. See .env.example.");
  }
  return null;
}

/** `YYYY-MM-DD` in UTC. */
export function utcDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** A 32-character hex id for this visitor today, or null if views can't be counted. */
export function visitorId(ip: string, userAgent: string, now: Date): string | null {
  const key = secret();
  if (!key) return null;
  const salt = createHmac("sha256", key).update(`folio-views:${utcDay(now)}`).digest();
  return createHmac("sha256", salt).update(`${ip}\n${userAgent}`).digest("hex").slice(0, 32);
}

/** The caller's IP as Vercel (or a local dev server) reports it. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}
