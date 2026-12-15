import "server-only";

import type { SiteScope } from "@/lib/auth/site-access";
import { Prisma } from "@/lib/generated/prisma/client";
import { compileSiteCss } from "@/lib/site/css";
import { contentOf, parseSiteContent } from "@/lib/site/parse";
import { publishKey } from "@/lib/site/publish-key";
import type { SiteContent } from "@/lib/site/types";
import { db } from "./client";

/**
 * Publishing (docs/spec.md → Publishing). A site has a draft, which the editor
 * saves as it goes, and at most one published copy, which is all `/s/[slug]`
 * ever reads. Publishing copies the saved draft into it; nothing else changes
 * what visitors see.
 *
 * Every function here is scoped to an account, like `lib/db/sites.ts`. Callers
 * check first that the person may manage the site (`siteAccess().canManage`):
 * on a team, only admins publish, unpublish and rename.
 */

/** What the editor needs to know about the live version. */
export type PublishState = {
  slug: string | null;
  /** ISO time of the live version, or null while the site isn't live. */
  publishedAt: string | null;
  /** `publishKey()` of the live version, to tell whether the draft has changed since. */
  key: string | null;
};

/** The stored snapshot: `PublishedSnapshot` without `at` (the row's `publishedAt`). */
type StoredSnapshot = SiteContent & { css: string };

/** Reads a stored snapshot back through the site functions. Null if it doesn't pass. */
export function parseSnapshot(raw: unknown, siteId: string, ownerId: string): StoredSnapshot | null {
  if (!raw || typeof raw !== "object") return null;
  const site = parseSiteContent(raw, { id: siteId, ownerId });
  const css = (raw as { css?: unknown }).css;
  if (!site || typeof css !== "string") return null;
  return { ...contentOf(site), css };
}

export function publishStateOf(row: {
  id: string;
  ownerId: string;
  slug: string | null;
  published: unknown;
  publishedAt: Date | null;
}): PublishState {
  const snapshot = row.published && row.publishedAt ? parseSnapshot(row.published, row.id, row.ownerId) : null;
  return {
    slug: row.slug,
    publishedAt: snapshot && row.publishedAt ? row.publishedAt.toISOString() : null,
    key: snapshot ? publishKey(snapshot) : null,
  };
}

const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

export type PublishInput = {
  siteId: string;
  scope: SiteScope;
  /** The draft revision the editor has saved. Publishing anything else is refused. */
  revision: number;
  /** Claims this name if the site has none yet. Already checked with `checkSlug`. */
  slug: string | null;
};

export type PublishFailure = "not_found" | "conflict" | "needs_slug" | "taken" | "empty" | "invalid";

export type PublishResult =
  | { ok: true; slug: string; state: PublishState; firstPublish: boolean }
  | { ok: false; reason: PublishFailure };

/**
 * Copies the saved draft into the published version, with CSS compiled for
 * just the sections visitors see. The first publish also claims the name.
 */
export async function publishDraft({ siteId, scope, revision, slug: wanted }: PublishInput): Promise<PublishResult> {
  const row = await db.site.findFirst({
    where: { id: siteId, ...scope },
    select: { ownerId: true, slug: true, draft: true, revision: true, firstPublishedAt: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  const { ownerId } = row;
  // The editor saves before it publishes; a different revision means another tab saved since.
  if (row.revision !== revision) return { ok: false, reason: "conflict" };

  const slug = row.slug ?? wanted;
  if (!slug) return { ok: false, reason: "needs_slug" };

  const draft = parseSiteContent(row.draft, { id: siteId, ownerId });
  if (!draft) return { ok: false, reason: "invalid" };
  // Hidden sections never reach visitors, so they aren't copied at all.
  const content: SiteContent = { ...contentOf(draft), sections: draft.sections.filter((s) => !s.hidden) };
  if (content.sections.length === 0) return { ok: false, reason: "empty" };

  const css = await compileSiteCss(content.sections);
  const snapshot: StoredSnapshot = { ...content, css };
  const now = new Date();

  try {
    // Conditional on the revision, the name and the first publish, so a save, a
    // rename or another publish that landed during the CSS compile isn't
    // published over, and only one publish can count as the first.
    const { count } = await db.site.updateMany({
      where: { id: siteId, ...scope, revision, slug: row.slug, firstPublishedAt: row.firstPublishedAt },
      data: {
        slug,
        published: snapshot as unknown as Prisma.InputJsonValue,
        publishedAt: now,
        firstPublishedAt: row.firstPublishedAt ?? now,
      },
    });
    if (count !== 1) return { ok: false, reason: "conflict" };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "taken" };
    throw error;
  }

  return {
    ok: true,
    slug,
    firstPublish: !row.firstPublishedAt,
    state: { slug, publishedAt: now.toISOString(), key: publishKey(snapshot) },
  };
}

/** Reads and writes that race a rename try again this many times. */
const ATTEMPTS = 3;

/**
 * Takes the site offline. The draft and the name stay. Returns the name it
 * had when it went offline, for the cache.
 */
export async function unpublishSite(siteId: string, scope: SiteScope): Promise<{ ok: true; slug: string | null } | { ok: false }> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const row = await db.site.findFirst({ where: { id: siteId, ...scope }, select: { slug: true } });
    if (!row) return { ok: false };
    // Only if the name is still the one read, so the name returned is the one taken offline.
    const { count } = await db.site.updateMany({
      where: { id: siteId, ...scope, slug: row.slug },
      data: { published: Prisma.DbNull, publishedAt: null },
    });
    if (count === 1) return { ok: true, slug: row.slug };
  }
  return { ok: false };
}

export type SlugChangeResult =
  | { ok: true; previous: string | null; slug: string }
  | { ok: false; reason: "not_found" | "taken" };

/** Gives the site a new name. The old one stops working at once and is free for anyone. */
export async function changeSlug(siteId: string, scope: SiteScope, slug: string): Promise<SlugChangeResult> {
  for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
    const row = await db.site.findFirst({ where: { id: siteId, ...scope }, select: { slug: true } });
    if (!row) return { ok: false, reason: "not_found" };
    if (row.slug === slug) return { ok: true, previous: slug, slug };
    try {
      // Only if the name is still the one read, so `previous` is the name actually given up.
      const { count } = await db.site.updateMany({ where: { id: siteId, ...scope, slug: row.slug }, data: { slug } });
      if (count === 1) return { ok: true, previous: row.slug, slug };
    } catch (error) {
      if (isUniqueViolation(error)) return { ok: false, reason: "taken" };
      throw error;
    }
  }
  return { ok: false, reason: "not_found" };
}

/** Free for this site: nobody has it, or this site already does. */
export async function isSlugFree(slug: string, siteId: string): Promise<boolean> {
  const row = await db.site.findUnique({ where: { slug }, select: { id: true } });
  return !row || row.id === siteId;
}

export type PublicPage =
  /**
   * `ownerId` decides the "Made with Folio" badge: the plan (from Clerk) of the
   * person who created the site, on a team site too.
   */
  | { state: "live"; content: SiteContent; css: string; ownerId: string }
  /** Someone has the name, but the site isn't live. */
  | { state: "offline" }
  /** Nobody has the name. */
  | { state: "free" };

/** What `/s/[slug]` shows. Reads the published version only, never the draft. */
export async function findPublicPage(slug: string): Promise<PublicPage> {
  const row = await db.site.findUnique({
    where: { slug },
    select: { id: true, ownerId: true, published: true, publishedAt: true },
  });
  if (!row) return { state: "free" };
  if (!row.published || !row.publishedAt) return { state: "offline" };
  const snapshot = parseSnapshot(row.published, row.id, row.ownerId);
  if (!snapshot) {
    console.error(`Site ${row.id} has a published version the site functions refuse`);
    return { state: "offline" };
  }
  const { css, ...content } = snapshot;
  return { state: "live", content, css, ownerId: row.ownerId };
}

/** The id of the site live at this name, or null if none is. For the view counter. */
export async function findLiveSiteId(slug: string): Promise<string | null> {
  const row = await db.site.findUnique({ where: { slug }, select: { id: true, publishedAt: true } });
  return row?.publishedAt ? row.id : null;
}

/** The site's name and live version as they are now, or null if it isn't in `scope`. */
export async function loadPublishState(siteId: string, scope: SiteScope): Promise<PublishState | null> {
  const row = await db.site.findFirst({
    where: { id: siteId, ...scope },
    select: { id: true, ownerId: true, slug: true, published: true, publishedAt: true },
  });
  return row ? publishStateOf(row) : null;
}
