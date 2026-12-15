import { currentActor, siteAccess } from "@/lib/auth/site-access";
import { allow } from "@/lib/ai/rate-limit";
import { capture } from "@/lib/analytics/server";
import { loadPublishState, publishDraft, unpublishSite, type PublishFailure } from "@/lib/db/publish";
import { DEMO_SITE_ID } from "@/lib/site/demo";
import { ADMINS_ONLY, type Failure, PublishResponse, UnpublishResponse } from "@/lib/site/publish-api";
import { expirePublicPages } from "@/lib/site/public-page";
import { checkSlug } from "@/lib/site/slug";

/**
 * POST /api/sites/[siteId]/publish `{ revision, slug? }`: copies the saved
 * draft into the published version and sends `site_published`.
 * DELETE: takes the site offline; the draft and the name stay.
 * On a team site, both are for the team's admins only.
 *
 * Route handlers rather than server actions: expiring the public page's cache
 * from a server action would also re-render the whole editor for the response.
 */

const SITE_ID = /^[\w-]{1,64}$/;

const fail = (reason: Failure["reason"], message: string, status: number) =>
  Response.json({ ok: false, reason, message } satisfies Failure, { status });

const MESSAGES: Record<PublishFailure, [string, number]> = {
  not_found: ["This site no longer exists, or hasn’t been saved yet.", 404],
  conflict: ["This site was changed in another tab or window. Reload to get the latest version, then publish.", 409],
  needs_slug: ["Pick a name for your link first.", 400],
  taken: ["That name was just taken. Try another.", 409],
  empty: ["There’s nothing to show yet. Add or show a section, then publish.", 400],
  invalid: ["Your page couldn’t be published as it is. Undo the last change and try again.", 422],
};

/** The signed-in person and the site's scope, if they may publish and unpublish it. */
async function manager(siteId: string) {
  const actor = await currentActor();
  if (!actor) return { error: fail("signed_out", "You’re signed out. Sign in again to publish.", 401) };
  if (!SITE_ID.test(siteId) || siteId === DEMO_SITE_ID) {
    return { error: fail("not_found", "The demo can’t be published. Start your own site to publish it.", 404) };
  }
  const access = await siteAccess(siteId, actor);
  if (access.kind !== "allowed") return { error: fail("not_found", MESSAGES.not_found[0], 404) };
  if (!access.canManage) return { error: fail("forbidden", ADMINS_ONLY, 403) };
  return { userId: actor.userId, scope: access.scope, teamSite: access.orgId !== null };
}

export async function POST(request: Request, ctx: RouteContext<"/api/sites/[siteId]/publish">) {
  const { siteId } = await ctx.params;
  const who = await manager(siteId);
  if (who.error) return who.error;
  const { userId, scope, teamSite } = who;

  if (!allow("publish", userId)) return fail("busy", "That’s a lot of publishing in a short time. Try again in a while.", 429);

  const body = (await request.json().catch(() => null)) as { revision?: unknown; slug?: unknown } | null;
  const revision = body?.revision;
  if (typeof revision !== "number" || !Number.isInteger(revision) || revision < 1) {
    return fail("not_found", MESSAGES.not_found[0], 400);
  }
  let slug: string | null = null;
  if (body?.slug !== undefined && body.slug !== null) {
    const checked = checkSlug(body.slug);
    if (!checked.ok) return fail("invalid", checked.message, 400);
    slug = checked.slug;
  }

  try {
    const result = await publishDraft({ siteId, scope, revision, slug });
    if (!result.ok) {
      const [message, status] = MESSAGES[result.reason];
      return fail(result.reason, message, status);
    }
    expirePublicPages(result.slug);
    await capture("site_published", {
      distinctId: userId,
      properties: { site_id: siteId, first_publish: result.firstPublish, team_site: teamSite },
    });
    return Response.json({ ok: true, state: result.state } satisfies PublishResponse);
  } catch (error) {
    console.error(`Could not publish site ${siteId}`, error);
    return fail("error", "Couldn’t publish. Try again in a moment.", 500);
  }
}

export async function DELETE(_request: Request, ctx: RouteContext<"/api/sites/[siteId]/publish">) {
  const { siteId } = await ctx.params;
  const who = await manager(siteId);
  if (who.error) return who.error;
  const { scope } = who;

  try {
    const result = await unpublishSite(siteId, scope);
    if (!result.ok) return fail("not_found", "This site no longer exists.", 404);
    expirePublicPages(result.slug);
    const state = await loadPublishState(siteId, scope);
    if (!state) return fail("not_found", "This site no longer exists.", 404);
    return Response.json({ ok: true, state } satisfies UnpublishResponse);
  } catch (error) {
    console.error(`Could not unpublish site ${siteId}`, error);
    return fail("error", "Couldn’t unpublish. Try again in a moment.", 500);
  }
}
