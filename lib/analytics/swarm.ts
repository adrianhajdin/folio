/**
 * AI test users ("the swarm"): agents that use the live site in real browsers.
 *
 * One starts by opening any page with `?swarm=<persona type>&run=<run name>&key=<SWARM_KEY>`.
 * `proxy.ts` checks the key and remembers the persona and run in a cookie
 * (lib/analytics/swarm-server.ts). From then on every event from that browser,
 * sent by the page or by our server, carries `simulated: true`, `swarm_persona`
 * and `swarm_run` (`getBaseProperties` in events.ts).
 *
 * This file is the part the browser and the server share: the cookie's format.
 * It doesn't check the signature. The server always does (`readSwarm`); the
 * browser can't, so someone who forges the cookie mislabels only the events
 * their own browser sends, which they could already do by hand.
 */

export type Swarm = {
  /** The kind of person it plays, e.g. `busy-freelancer`. */
  persona: string;
  /** The test run it belongs to; `null` if the link didn't name one. */
  run: string | null;
};

/** Readable by the page's JavaScript, so `posthog-js` can label its first event. Holds no secret. */
export const SWARM_COOKIE = "folio_swarm";

/** The cookie's value before cookie encoding: the persona, the run and the server's signature. */
export function encodeSwarm(swarm: Swarm, signature: string): string {
  const fields = new URLSearchParams({ persona: swarm.persona, sig: signature });
  if (swarm.run !== null) fields.set("run", swarm.run);
  return fields.toString();
}

/** Reads a cookie value back, without checking the signature. Null if it isn't one of ours. */
export function decodeSwarm(value: string | undefined): (Swarm & { signature: string }) | null {
  if (!value) return null;
  const fields = new URLSearchParams(value);
  const persona = fields.get("persona");
  const signature = fields.get("sig");
  if (!persona || !signature) return null;
  return { persona, run: fields.get("run"), signature };
}

/** Browser only: the AI user this browser belongs to, or null for everyone else. */
export function browserSwarm(): Swarm | null {
  if (typeof document === "undefined") return null;
  const prefix = `${SWARM_COOKIE}=`;
  const pair = document.cookie.split("; ").find((c) => c.startsWith(prefix));
  if (!pair) return null;
  try {
    const decoded = decodeSwarm(decodeURIComponent(pair.slice(prefix.length)));
    return decoded && { persona: decoded.persona, run: decoded.run };
  } catch {
    return null; // Not valid cookie encoding, so not ours.
  }
}
