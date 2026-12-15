import "server-only";

/**
 * A small per-user limit on requests per hour, on top of the monthly AI edit
 * allowance (lib/ai/usage.ts). In memory, so it is per server instance: a
 * guard against runaway loops and abuse (section retries cost no AI edit),
 * not billing.
 */

type Window = { limit: number; ms: number };

export const LIMITS = {
  build: { limit: 10, ms: 60 * 60 * 1000 },
  sectionRetry: { limit: 30, ms: 60 * 60 * 1000 },
  chat: { limit: 60, ms: 60 * 60 * 1000 },
  /** Image uploads and link imports together: each one stores a file we pay for. */
  image: { limit: 60, ms: 60 * 60 * 1000 },
  /** Publishing compiles CSS on the server each time. */
  publish: { limit: 60, ms: 60 * 60 * 1000 },
  /** The live "is this name free?" check while someone types, and renames. */
  slug: { limit: 600, ms: 60 * 60 * 1000 },
  /** Published-site views, per visitor id. Repeat views count once a day anyway; this keeps the event volume down. */
  view: { limit: 30, ms: 60 * 60 * 1000 },
} satisfies Record<string, Window>;

const hits = new Map<string, number[]>();

/** Records one use and returns true, or returns false if the user is over the limit. */
export function allow(kind: keyof typeof LIMITS, userId: string): boolean {
  const { limit, ms } = LIMITS[kind];
  const key = `${kind}:${userId}`;
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((at) => now - at < ms);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 10_000) {
    for (const [k, times] of hits) if (times.every((at) => now - at >= ms)) hits.delete(k);
  }
  return true;
}
