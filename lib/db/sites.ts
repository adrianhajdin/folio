import "server-only";

import type { SiteScope } from "@/lib/auth/site-access";
import { Prisma } from "@/lib/generated/prisma/client";
import { contentOf, parseSiteContent } from "@/lib/site/parse";
import type { Site, SiteContent } from "@/lib/site/types";
import { db } from "./client";
import { publishStateOf, type PublishState } from "./publish";

/**
 * Saved sites. Every read and write is scoped to an account (`SiteScope`, from
 * lib/auth/site-access.ts): the person's own sites, or their team's. A site id
 * on its own never reaches anyone else's site. Content is run back through the
 * site functions on the way in and on the way out (`parseSiteContent`).
 */

/** Earlier drafts kept per site, for undo after a reload. */
export const MAX_VERSIONS = 20;

const json = (content: SiteContent) => contentOf(content) as unknown as Prisma.InputJsonValue;

export type SiteVersionEntry = { id: number; site: Site };

export type EditorSite = {
  site: Site;
  revision: number;
  /** Earlier drafts, oldest first: the undo stack after a reload. */
  versions: SiteVersionEntry[];
  /** The site's name and its live version, if any. */
  publish: PublishState;
};

/** The site with its undo stack, or `null` if it doesn't exist or isn't in `scope`. */
export async function loadSiteForEditor(siteId: string, scope: SiteScope): Promise<EditorSite | null> {
  const row = await db.site.findFirst({
    where: { id: siteId, ...scope },
    select: {
      id: true,
      ownerId: true,
      slug: true,
      draft: true,
      revision: true,
      published: true,
      publishedAt: true,
      versions: { orderBy: { id: "asc" }, select: { id: true, content: true } },
    },
  });
  if (!row) return null;
  const { ownerId } = row;

  const parsed = parseSiteContent(row.draft, { id: row.id, ownerId });
  if (!parsed) {
    console.error(`Site ${row.id} has a draft the site functions refuse`);
    return null;
  }
  const site: Site = { ...parsed, slug: row.slug };
  const versions = row.versions.flatMap((v) => {
    // A version that no longer passes (stricter rules since) is skipped, not fatal.
    const old = parseSiteContent(v.content, { id: row.id, ownerId });
    return old ? [{ id: v.id, site: { ...old, slug: row.slug } }] : [];
  });
  const publish = publishStateOf(row);
  return { site, revision: row.revision, versions, publish };
}

export type SiteSummary = {
  id: string;
  title: string;
  content: SiteContent;
  slug: string | null;
  publishedAt: Date | null;
  /** The first publish ever (kept through unpublishing): where Pro's view history starts. */
  firstPublishedAt: Date | null;
  updatedAt: Date;
};

/** Every site in the account (the person's own, or the team's), most recently edited first. */
export async function listSites(scope: SiteScope): Promise<SiteSummary[]> {
  const rows = await db.site.findMany({
    where: scope,
    orderBy: { updatedAt: "desc" },
    select: { id: true, ownerId: true, slug: true, draft: true, publishedAt: true, firstPublishedAt: true, updatedAt: true },
  });
  return rows.flatMap((row) => {
    const site = parseSiteContent(row.draft, { id: row.id, ownerId: row.ownerId });
    if (!site) return [];
    return [
      {
        id: row.id,
        title: site.page.title,
        content: contentOf(site),
        slug: row.slug,
        publishedAt: row.publishedAt,
        firstPublishedAt: row.firstPublishedAt,
        updatedAt: row.updatedAt,
      },
    ];
  });
}

export type SaveInput = {
  siteId: string;
  /**
   * Where the site may be: the scope `siteAccess` allowed, or for a site that
   * isn't saved yet, the active account (`activeScope`).
   */
  scope: SiteScope;
  /** Who creates it, and the team it belongs to (null: personal), if this save creates it. */
  creator: { ownerId: string; orgId: string | null };
  /** Already cleaned by `parseSiteContent`. */
  content: SiteContent;
  /** The revision the editor last loaded or saved; 0 for a site that isn't saved yet. */
  baseRevision: number;
  /** Version ids still on the editor's undo stack. Every other version of this site is dropped. */
  keep: number[];
  /** Keep the draft being replaced as a version (it is still an undo step in the editor). */
  pushPrevious: boolean;
};

export type SaveResult =
  | { ok: true; revision: number; created: boolean; versionId: number | null }
  | { ok: false; reason: "conflict" | "not_found" };

class Refused extends Error {
  constructor(readonly reason: "conflict" | "not_found") {
    super(reason);
  }
}

/**
 * Saves a draft. The first save of a new site creates it. Later saves only
 * apply on top of the revision the editor has, so an older tab can't
 * overwrite a newer one.
 */
export async function saveDraft(input: SaveInput): Promise<SaveResult> {
  const { siteId, scope, creator, content, baseRevision, keep, pushPrevious } = input;
  try {
    return await db.$transaction(async (tx) => {
      const current = await tx.site.findUnique({
        where: { id: siteId },
        select: { ownerId: true, orgId: true, revision: true, draft: true },
      });

      if (!current) {
        if (baseRevision !== 0) throw new Refused("not_found"); // deleted elsewhere
        await tx.site.create({
          data: {
            id: siteId,
            draft: json(content),
            revision: 1,
            orgId: creator.orgId,
            owner: { connectOrCreate: { where: { id: creator.ownerId }, create: { id: creator.ownerId } } },
          },
        });
        return { ok: true as const, revision: 1, created: true, versionId: null };
      }
      if (!inScope(current, scope)) throw new Refused("not_found");
      if (current.revision !== baseRevision) throw new Refused("conflict");

      // Versions the editor has undone past are gone for good, as in any undo stack.
      await tx.siteVersion.deleteMany({ where: { siteId, id: { notIn: keep } } });

      let versionId: number | null = null;
      if (pushPrevious) {
        const version = await tx.siteVersion.create({
          data: { siteId, content: current.draft as Prisma.InputJsonValue },
          select: { id: true },
        });
        versionId = version.id;
      }

      const old = await tx.siteVersion.findMany({
        where: { siteId },
        orderBy: { id: "desc" },
        skip: MAX_VERSIONS,
        select: { id: true },
      });
      if (old.length) await tx.siteVersion.deleteMany({ where: { id: { in: old.map((v) => v.id) } } });

      // Conditional on the revision, so two saves racing can't both win.
      const updated = await tx.site.updateMany({
        where: { id: siteId, revision: baseRevision },
        data: { draft: json(content), revision: { increment: 1 } },
      });
      if (updated.count !== 1) throw new Refused("conflict");
      return { ok: true as const, revision: baseRevision + 1, created: false, versionId };
    });
  } catch (error) {
    if (error instanceof Refused) return { ok: false, reason: error.reason };
    // Two first saves of the same new site at once: the loser is out of date.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, reason: "conflict" };
    }
    throw error;
  }
}

/** Whether a site row is in `scope`, for checks done in code rather than in the query. */
function inScope(row: { ownerId: string; orgId: string | null }, scope: SiteScope): boolean {
  return "ownerId" in scope ? row.orgId === null && row.ownerId === scope.ownerId : row.orgId === scope.orgId;
}

const EDIT_EVENT_INTERVAL_MS = 60_000;

/**
 * Claims this minute's `site_edited` event for a site: true for at most one
 * caller per minute per site, however many servers ask at once.
 */
export async function claimEditEvent(siteId: string, scope: SiteScope, now = new Date()): Promise<boolean> {
  const { count } = await db.site.updateMany({
    where: {
      id: siteId,
      ...scope,
      OR: [{ editEventAt: null }, { editEventAt: { lt: new Date(now.getTime() - EDIT_EVENT_INTERVAL_MS) } }],
    },
    data: { editEventAt: now },
  });
  return count === 1;
}
