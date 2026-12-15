import type { NextRequest } from "next/server";
import { currentActor, siteAccess } from "@/lib/auth/site-access";
import { allow } from "@/lib/ai/rate-limit";
import { changeSlug, isSlugFree, loadPublishState } from "@/lib/db/publish";
import { DEMO_SITE_ID } from "@/lib/site/demo";
import { ADMINS_ONLY, type Failure, SlugChangeResponse, SlugCheckResponse } from "@/lib/site/publish-api";
import { expirePublicPages } from "@/lib/site/public-page";
import { checkSlug } from "@/lib/site/slug";

/**
 * GET /api/sites/[siteId]/slug?slug=: whether a name is free for this site,
 * checked live as someone types. PUT `{ slug }`: gives the site that name. The
 * old name stops working at once (it shows the "This name is free" page).
 *
 * Anyone who can open the site may check a name (the publish dialog does);
 * on a team site only admins may change it, since that moves the live link.
 */

const SITE_ID = /^[\w-]{1,64}$/;

const fail = (reason: Failure["reason"], message: string, status: number) =>
  Response.json({ ok: false, reason, message } satisfies Failure, { status });

async function owner(siteId: string) {
  const actor = await currentActor();
  if (!actor) return { error: fail("signed_out", "You’re signed out. Sign in again.", 401) };
  if (!SITE_ID.test(siteId) || siteId === DEMO_SITE_ID) {
    return { error: fail("not_found", "The demo can’t have a link. Start your own site to claim one.", 404) };
  }
  if (!allow("slug", actor.userId)) {
    return { error: fail("busy", "That’s a lot of checks in a short time. Try again in a while.", 429) };
  }
  // A new site has no row yet: checking a name for it is fine, claiming one isn't (PUT finds no site).
  const access = await siteAccess(siteId, actor);
  if (access.kind === "denied") return { error: fail("not_found", "This site no longer exists.", 404) };
  return { access };
}

export async function GET(request: NextRequest, ctx: RouteContext<"/api/sites/[siteId]/slug">) {
  const { siteId } = await ctx.params;
  const who = await owner(siteId);
  if (who.error) return who.error;

  const checked = checkSlug(request.nextUrl.searchParams.get("slug"));
  if (!checked.ok) return fail("invalid", checked.message, 400);
  try {
    const free = await isSlugFree(checked.slug, siteId);
    return Response.json({ ok: true, slug: checked.slug, free } satisfies SlugCheckResponse);
  } catch (error) {
    console.error("Could not check a name", error);
    return fail("error", "Couldn’t check that name. Try again.", 500);
  }
}

export async function PUT(request: Request, ctx: RouteContext<"/api/sites/[siteId]/slug">) {
  const { siteId } = await ctx.params;
  const who = await owner(siteId);
  if (who.error) return who.error;
  const { access } = who;
  if (access.kind !== "allowed") return fail("not_found", "This site no longer exists, or hasn’t been saved yet.", 404);
  if (!access.canManage) return fail("forbidden", ADMINS_ONLY, 403);

  const body = (await request.json().catch(() => null)) as { slug?: unknown } | null;
  const checked = checkSlug(body?.slug);
  if (!checked.ok) return fail("invalid", checked.message, 400);

  try {
    const result = await changeSlug(siteId, access.scope, checked.slug);
    if (!result.ok) {
      return result.reason === "taken"
        ? fail("taken", `${checked.slug} is taken. Try another.`, 409)
        : fail("not_found", "This site no longer exists, or hasn’t been saved yet.", 404);
    }
    // Both names change what they show: the old one is free now, the new one is this site.
    expirePublicPages(result.previous, result.slug);
    const state = await loadPublishState(siteId, access.scope);
    if (!state) return fail("not_found", "This site no longer exists.", 404);
    return Response.json({ ok: true, state } satisfies SlugChangeResponse);
  } catch (error) {
    console.error(`Could not rename site ${siteId}`, error);
    return fail("error", "Couldn’t change the name. Try again.", 500);
  }
}
