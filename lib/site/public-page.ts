import "server-only";

import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { ownerIsPro } from "@/lib/billing/plan";
import { findLiveSiteId, findPublicPage } from "@/lib/db/publish";
import { notHereDocument } from "./not-here";
import { renderSiteDocument } from "./render";

/**
 * The HTML `/s/[slug]` serves: a published site, or a styled "not here" page.
 * Both are plain documents with no JavaScript. Results are cached per name and
 * dropped the moment the owner publishes, unpublishes or renames
 * (`expirePublicPages`), so visitors never wait on the database twice and
 * never see an old version after a publish.
 *
 * Free sites carry the "Made with Folio" badge; Pro sites don't. The owner's
 * plan comes from Clerk, and the app expires these pages when it sees the
 * plan change (lib/auth/account.ts), so an upgrade drops the badge at once.
 */

export type PublicPageResult = { status: 200 | 404; html: string };

const pageTag = (slug: string) => `public-page:${slug}`;

/** `origin` is our own, e.g. https://folio.site; it goes into the page's share tags and links. */
export async function publicPageHtml(slug: string, origin: string): Promise<PublicPageResult> {
  "use cache";
  cacheTag(pageTag(slug));

  const page = await findPublicPage(slug);
  if (page.state !== "live") {
    // Publishing expires the tag; the lifetime is only a backstop.
    cacheLife("hours");
    return { status: 404, html: notHereDocument(slug, page.state, origin) };
  }

  let pro: boolean;
  try {
    pro = await ownerIsPro(page.ownerId);
    cacheLife("hours");
  } catch (error) {
    // Never show a paying user's visitors the badge by mistake, and ask Clerk again soon.
    console.error(`Couldn't read the plan for the site at ${slug}; leaving the badge off`, error);
    pro = true;
    cacheLife("minutes");
  }
  const badge = pro ? undefined : { href: `${origin}/?utm_source=folio_badge` };
  return { status: 200, html: renderSiteDocument(page.content, { css: page.css, url: `${origin}/s/${slug}`, badge }) };
}

/**
 * The id of the site live at `slug`, or null. `/api/views` asks on every view,
 * so it's cached like the page and expires with it.
 */
export async function liveSiteId(slug: string): Promise<string | null> {
  "use cache";
  cacheTag(pageTag(slug));
  cacheLife("hours");
  return findLiveSiteId(slug);
}

/**
 * Call after anything changes what these names show: publish, unpublish, a
 * rename, and deleting a site. The next visit reads the database again. A
 * change made without it shows only after the `cacheLife` above runs out.
 */
export function expirePublicPages(...slugs: (string | null)[]): void {
  for (const slug of new Set(slugs)) if (slug) revalidateTag(pageTag(slug), { expire: 0 });
}
