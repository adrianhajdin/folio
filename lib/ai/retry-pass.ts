import "server-only";

import { createHash, createHmac, hkdfSync, timingSafeEqual } from "node:crypto";
import { MODEL_VARIANTS, type ModelVariant, type Template } from "@/lib/analytics/events";
import type { Brief } from "./brief";

/**
 * A section retry ("Try again" on a placeholder) is free because the build
 * already took its AI edit. The retry pass is the proof: `/api/build` signs
 * one when it sends the brief, binding the person, the site, the build's trace,
 * the brief, the prompt and the template, and `/api/build/section` only writes
 * a section for a request that carries a matching pass. Anything else the
 * browser sends is just data.
 *
 * The pass also carries the build's `first-draft-model` variant, signed, so a
 * retry writes with the build's model and joins its trace with the same
 * variant, without asking PostHog again.
 *
 * The signing key is derived from `CLERK_SECRET_KEY`, so there is nothing new
 * to configure, and a pass is useless anywhere but here.
 */

/** How long after the build its sections can still be retried. */
export const RETRY_PASS_TTL_MS = 24 * 60 * 60 * 1000;

export type RetryPassFields = {
  userId: string;
  siteId: string;
  traceId: string;
  brief: Brief;
  prompt: string;
  template: Template | null;
};

/** The variant as written in the pass; `none` outside the experiment. */
type PassVariant = ModelVariant | "none";

let key: Buffer | null = null;

function signingKey(): Buffer {
  if (key) return key;
  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) throw new Error("CLERK_SECRET_KEY is missing: section retries can't be signed.");
  key = Buffer.from(hkdfSync("sha256", secret, "", "folio section retry pass v1", 32));
  return key;
}

/** JSON with object keys sorted, so the same brief always hashes the same after a round trip. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

const sha256 = (text: string) => createHash("sha256").update(text).digest("base64url");

function mac(fields: RetryPassFields, variant: PassVariant, expiresAt: number): Buffer {
  const message = [
    variant,
    fields.userId,
    fields.siteId,
    fields.traceId,
    sha256(canonical(fields.brief)),
    sha256(fields.prompt),
    fields.template ?? "",
    String(expiresAt),
  ].join("\n");
  return createHmac("sha256", signingKey()).update(message).digest();
}

/** Signs a pass for this build, which used `variant` of the `first-draft-model` experiment (or none). */
export function signRetryPass(fields: RetryPassFields, variant: ModelVariant | null, now = Date.now()): string {
  const expiresAt = now + RETRY_PASS_TTL_MS;
  const v: PassVariant = variant ?? "none";
  return `${expiresAt}.${v}.${mac(fields, v, expiresAt).toString("base64url")}`;
}

const PASS = new RegExp(`^(\\d{1,15})\\.(${[...MODEL_VARIANTS, "none"].join("|")})\\.([\\w-]{43})$`);

/**
 * The build's variant if `pass` was signed for exactly these fields and hasn't
 * expired, else `false`.
 */
export function checkRetryPass(
  pass: unknown,
  fields: RetryPassFields,
  now = Date.now(),
): { variant: ModelVariant | null } | false {
  if (typeof pass !== "string") return false;
  const match = PASS.exec(pass);
  if (!match) return false;
  const expiresAt = Number(match[1]);
  if (expiresAt <= now || expiresAt > now + RETRY_PASS_TTL_MS) return false;
  const variant = match[2] as PassVariant;
  const given = Buffer.from(match[3], "base64url");
  const expected = mac(fields, variant, expiresAt);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  return { variant: variant === "none" ? null : variant };
}
