import "server-only";

/**
 * Sliding request limits, on top of the monthly AI edit allowance
 * (lib/ai/usage.ts). In memory, so they are per server instance: a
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
  /** Shared by all view submissions from an IP, before any site lookup. */
  viewIp: { limit: 120, ms: 10 * 60 * 1000 },
} satisfies Record<string, Window>;

const MAX_KEYS_PER_KIND = 10_000;
type Bucket = { hits: Map<string, number[]>; sweep?: IterableIterator<[string, number[]]> };
const buckets = new Map<keyof typeof LIMITS, Bucket>();

/** Records one use if the key has quota and the bucket has room. */
export function allow(kind: keyof typeof LIMITS, userId: string): boolean {
  const { limit, ms } = LIMITS[kind];
  let bucket = buckets.get(kind);
  if (!bucket) {
    bucket = { hits: new Map() };
    buckets.set(kind, bucket);
  }
  const { hits } = bucket;
  const now = Date.now();

  // Inspect one entry per call, using this kind's window. Keep the cursor so
  // bursts of new keys never trigger a full scan.
  bucket.sweep ??= hits.entries();
  const candidate = bucket.sweep.next();
  if (candidate.done) {
    bucket.sweep = undefined;
  } else {
    const [key, times] = candidate.value;
    if (times.every((at) => now - at >= ms)) hits.delete(key);
  }

  // Preserve active quotas under pressure; evicting them would reset limits.
  const previous = hits.get(userId);
  if (!previous && hits.size >= MAX_KEYS_PER_KIND) return false;
  const recent = (previous ?? []).filter((at) => now - at < ms);
  if (recent.length >= limit) {
    return false;
  }
  recent.push(now);
  hits.set(userId, recent);
  return true;
}
