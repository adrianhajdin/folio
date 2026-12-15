/**
 * A site's address: the name in `/s/[slug]` (docs/spec.md → Publishing).
 * Shared by the editor (to say what's wrong while someone types) and the
 * server (which decides). Whether a name is free is only known on the server.
 */

export const SLUG_MIN = 3;
export const SLUG_MAX = 30;

/** a–z, 0–9 and hyphens, starting and ending with a letter or digit. */
const SLUG = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

/**
 * Names nobody can claim: our own routes and pages, and names people would
 * mistake for Folio itself.
 */
const RESERVED = new Set([
  "about", "account", "admin", "api", "app", "assets", "auth", "billing", "blog", "dashboard",
  "dev", "docs", "editor", "folio", "help", "home", "ingest", "legal", "login", "logout",
  "new", "official", "pricing", "privacy", "root", "s", "security", "settings", "sign-in",
  "sign-up", "signin", "signup", "site", "sites", "staff", "static", "status", "support",
  "system", "team", "terms", "test", "www",
]);

export type SlugCheck = { ok: true; slug: string } | { ok: false; message: string };

/** What someone typed, as it would be saved: lowercase, spaces to hyphens, nothing else that isn't allowed. */
export function slugFromInput(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-{2,}/g, "-")
    .slice(0, SLUG_MAX);
}

/** Whether a name may be used at all. Says what to fix if not. */
export function checkSlug(value: unknown): SlugCheck {
  if (typeof value !== "string") return { ok: false, message: "Pick a name for your link." };
  const slug = value.trim().toLowerCase();
  if (slug.length < SLUG_MIN) return { ok: false, message: `Use at least ${SLUG_MIN} letters or numbers.` };
  if (slug.length > SLUG_MAX) return { ok: false, message: `Use at most ${SLUG_MAX} characters.` };
  if (!SLUG.test(slug)) {
    return { ok: false, message: "Use only a–z, 0–9 and hyphens, and start and end with a letter or number." };
  }
  if (RESERVED.has(slug)) return { ok: false, message: `“${slug}” is reserved. Try another.` };
  return { ok: true, slug };
}

/** A first suggestion from the site's name: "Maya Okafor · Frontend" → "maya-okafor". */
export function suggestSlug(name: string): string {
  const base = slugFromInput(name.split(/ · | \| | — /)[0] ?? "").replace(/^-+|-+$/g, "");
  return checkSlug(base).ok ? base : "";
}
