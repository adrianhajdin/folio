import type { SiteContent } from "./types";

/**
 * A short fingerprint of what visitors would see: page info, theme and the
 * visible sections' HTML, in order. Section names and hidden sections don't
 * count, since nobody sees them. The editor compares the draft's key with the
 * published one to show "Unpublished changes".
 *
 * Keys are sorted before hashing: Postgres JSONB stores object keys in its own
 * order, so a snapshot read back from the database must give the same key.
 */
export function publishKey(content: SiteContent): string {
  const visible = content.sections.filter((s) => !s.hidden).map((s) => s.html);
  return hash(stableStringify({ page: content.page, theme: content.theme, sections: visible }));
}

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableStringify(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/** cyrb53: a fast 53-bit string hash. Not for security, only to tell two versions apart. */
function hash(text: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
