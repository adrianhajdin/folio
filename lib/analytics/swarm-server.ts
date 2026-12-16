import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { type NextRequest, NextResponse } from "next/server";
import { decodeSwarm, encodeSwarm, SWARM_COOKIE, type Swarm } from "./swarm";

/**
 * The server's half of AI test users (lib/analytics/swarm.ts): letting them in
 * with `SWARM_KEY`, and recognising them on later requests. The cookie is
 * signed with the key, so only a browser that opened a link with the right key
 * counts as one, and changing the key ends every earlier run. Without
 * `SWARM_KEY` there are no AI users.
 */

/** Long enough for a run that comes back over several weeks. */
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const MAX_LENGTH = 100;

type CookieReader = { get(name: string): { value: string } | undefined };

function swarmKey(): string | null {
  return process.env.SWARM_KEY?.trim() || null;
}

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/** Compares without giving away, through timing, how much of a guess was right. */
const sameText = (a: string, b: string) => timingSafeEqual(sha256(a), sha256(b));

const sign = ({ persona, run }: Swarm, key: string) =>
  createHmac("sha256", key).update(`folio swarm v1\n${JSON.stringify([persona, run])}`).digest("base64url");

/** By code point, so cutting never leaves half a character. */
const clean = (raw: string | null) => [...(raw ?? "").trim()].slice(0, MAX_LENGTH).join("").trim();

/**
 * For `proxy.ts`. A page opened with the right key: sets the cookie and
 * redirects to the same address without the three parameters, so the key never
 * reaches PostHog (`$current_url`, session replay), a `Referer` header or the
 * page itself. Anything else: null, and the request goes on as if the
 * parameters weren't there.
 */
export function enterSwarm(request: NextRequest): NextResponse | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const params = request.nextUrl.searchParams;
  const persona = clean(params.get("swarm"));
  const given = params.get("key");
  const key = swarmKey();
  if (!persona || !given || !key || !sameText(given, key)) return null;

  const swarm: Swarm = { persona, run: clean(params.get("run")) || null };
  const url = request.nextUrl.clone();
  for (const name of ["swarm", "run", "key"]) url.searchParams.delete(name);

  const response = NextResponse.redirect(url, 307);
  response.headers.set("Cache-Control", "private, no-store");
  response.cookies.set(SWARM_COOKIE, encodeSwarm(swarm, sign(swarm, key)), {
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    sameSite: "lax", // Still sent when sign-up comes back from another site (Google, say).
    secure: request.nextUrl.protocol === "https:",
    httpOnly: false, // posthog-js reads it.
  });
  return response;
}

/** The AI user these cookies belong to, or null. Only a cookie signed with our key counts. */
export function readSwarm(store: CookieReader): Swarm | null {
  const key = swarmKey();
  if (!key) return null;
  const decoded = decodeSwarm(store.get(SWARM_COOKIE)?.value);
  if (!decoded) return null;
  const swarm: Swarm = { persona: decoded.persona, run: decoded.run };
  return sameText(decoded.signature, sign(swarm, key)) ? swarm : null;
}

/**
 * The AI user making the current request, or null (also outside a request,
 * e.g. in a script). In a page or layout, call it before `after()`, never
 * inside: Next.js doesn't allow reading cookies there.
 */
export async function currentSwarm(): Promise<Swarm | null> {
  if (!swarmKey()) return null;
  let store: CookieReader;
  try {
    store = await cookies();
  } catch (error) {
    if (error instanceof Error && error.message.includes("outside a request scope")) return null;
    // An event must still go out, but an unlabelled AI user is worth knowing about.
    console.error("Couldn't tell whether this request is from an AI test user", error);
    return null;
  }
  return readSwarm(store);
}
