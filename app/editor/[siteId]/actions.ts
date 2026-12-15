"use server";

import { auth } from "@clerk/nextjs/server";
import { activeScope, currentActor, newSiteOwner, siteAccess } from "@/lib/auth/site-access";
import { SITE_EDIT_KINDS, type SiteEditKind } from "@/lib/analytics/events";
import { capture } from "@/lib/analytics/server";
import { claimEditEvent, saveDraft } from "@/lib/db/sites";
import { compileClassesCss } from "@/lib/site/css";
import { DEMO_SITE_ID } from "@/lib/site/demo";
import { contentOf, parseSiteContent } from "@/lib/site/parse";
import type { SiteContent } from "@/lib/site/types";

/**
 * Server actions for the editor. Each one checks the session itself: a server
 * action is a public POST endpoint, whatever page calls it.
 */

const MAX_CLASSES = 4000;

/** Canvas CSS for the classes the page uses, after a hand edit added new ones. */
export async function compileCanvasCss(classes: unknown): Promise<{ ok: true; css: string } | { ok: false }> {
  const { userId } = await auth();
  if (!userId) return { ok: false };
  if (!Array.isArray(classes)) return { ok: false };
  const tokens = classes.filter((c): c is string => typeof c === "string").slice(0, MAX_CLASSES);
  try {
    return { ok: true, css: await compileClassesCss(tokens) };
  } catch (error) {
    console.error("Could not compile canvas CSS", error);
    return { ok: false };
  }
}

const SITE_ID = /^[\w-]{1,64}$/;
const MAX_KEEP = 200;

const isSiteEditKind = (kind: unknown): kind is SiteEditKind =>
  typeof kind === "string" && (SITE_EDIT_KINDS as readonly string[]).includes(kind);

export type SaveRequest = {
  siteId: string;
  /** The revision the editor has; 0 for a site that was never saved. */
  baseRevision: number;
  content: SiteContent;
  /** Version ids still on the editor's undo stack. */
  keep: number[];
  /** The draft being replaced is still an undo step: keep it as a version. */
  pushPrevious: boolean;
  /** The latest hand edit since the last save, for `site_edited`. */
  editKind: SiteEditKind | null;
  /**
   * The account the editor was opened in: a team's id, or null for the
   * person's own. A new site is only ever created in that account.
   */
  account: string | null;
};

export type SaveResponse =
  | { ok: true; revision: number; versionId: number | null }
  /** `account`: a new site, and another account is active now. Saving works again once they switch back. */
  | { ok: false; reason: "conflict" | "not_found" | "invalid" | "signed_out" | "account" | "error"; message: string };

/**
 * Autosave. The content is cleaned again through the site functions before
 * it's stored, whatever the browser sent. A save that includes a hand edit
 * sends `site_edited`, at most once a minute per site.
 *
 * Anyone who can open the site can save it: its owner, or anyone on its team.
 * The first save of a new site creates it in the account the editor was
 * opened in, and only while that account is still the active one.
 */
export async function saveSite(request: SaveRequest): Promise<SaveResponse> {
  const actor = await currentActor();
  if (!actor) return { ok: false, reason: "signed_out", message: "You’re signed out. Sign in again to keep saving." };

  const { siteId, baseRevision, keep, pushPrevious, editKind, account } = request ?? {};
  if (
    (account !== null && (typeof account !== "string" || !SITE_ID.test(account))) ||
    typeof siteId !== "string" ||
    !SITE_ID.test(siteId) ||
    siteId === DEMO_SITE_ID ||
    !Number.isInteger(baseRevision) ||
    baseRevision < 0 ||
    !Array.isArray(keep) ||
    keep.length > MAX_KEEP ||
    !keep.every((id) => Number.isInteger(id) && id > 0)
  ) {
    return { ok: false, reason: "invalid", message: "That save didn’t look right. Reload the page." };
  }
  const { userId } = actor;
  const site = parseSiteContent(request.content, { id: siteId, ownerId: userId });
  if (!site) return { ok: false, reason: "invalid", message: "Your page couldn’t be saved as it is. Undo the last change and try again." };

  try {
    const access = await siteAccess(siteId, actor);
    if (access.kind === "denied") return { ok: false, reason: "not_found", message: "This site no longer exists." };
    // A new site goes to the account the editor showed, never to one switched to in another tab since.
    if (access.kind === "missing" && account !== actor.orgId) {
      return {
        ok: false,
        reason: "account",
        message: `You started this site in ${account ? "a team" : "your personal account"}, but another account is active now. Switch back with the account menu to save it.`,
      };
    }
    const scope = access.kind === "allowed" ? access.scope : activeScope(actor);
    const saved = await saveDraft({
      siteId,
      scope,
      creator: newSiteOwner(actor),
      content: contentOf(site),
      baseRevision,
      keep,
      pushPrevious: pushPrevious === true,
    });
    if (!saved.ok) {
      return saved.reason === "conflict"
        ? { ok: false, reason: "conflict", message: "This site was changed in another tab or window. Reload to get the latest version." }
        : { ok: false, reason: "not_found", message: "This site no longer exists." };
    }

    // The draft is stored: nothing after this may turn the save into a failure the editor would retry.
    if (isSiteEditKind(editKind)) {
      try {
        if (await claimEditEvent(siteId, scope)) {
          await capture("site_edited", { distinctId: userId, properties: { site_id: siteId, kind: editKind } });
        }
      } catch (error) {
        console.error(`Could not record an edit of site ${siteId}`, error);
      }
    }
    return { ok: true, revision: saved.revision, versionId: saved.versionId };
  } catch (error) {
    console.error(`Could not save site ${siteId}`, error);
    return { ok: false, reason: "error", message: "Couldn’t save. Retrying…" };
  }
}
