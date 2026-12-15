import type { NextRequest } from "next/server";
import { notHereDocument } from "@/lib/site/not-here";
import { publicPageHtml } from "@/lib/site/public-page";
import { normalizeImageHost } from "@/lib/site/sanitize";
import { checkSlug } from "@/lib/site/slug";
import { VIEW_COUNTER_CSP_SOURCE, withViewCounter } from "@/lib/views/counter";

/**
 * GET /s/[slug]: a published site, server-rendered from its published version
 * only. A route handler rather than a page, so the response is exactly our
 * HTML: no React, no Next.js runtime, no Clerk or PostHog (proxy.ts skips
 * /s/ too). The one script is the inline view counter on live pages
 * (lib/views/counter.ts); the CSP below allows exactly that script by its
 * hash and nothing else, as a second guard behind the sanitizer.
 */

const imageHost = normalizeImageHost(process.env.NEXT_PUBLIC_BLOB_HOST);

const CSP = [
  "default-src 'none'",
  // Sections are styled by the inline <style> the renderer writes; fonts come from Google Fonts.
  "style-src 'unsafe-inline' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  // Our Blob store, plus the template photos we serve ourselves (/templates/*).
  `img-src 'self'${imageHost ? ` https://${imageHost}` : ""}`,
  // Only the view counter, matched by its hash; it may only call back to us.
  `script-src ${VIEW_COUNTER_CSP_SOURCE}`,
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

export async function GET(request: NextRequest, ctx: RouteContext<"/s/[slug]">) {
  const { slug: raw } = await ctx.params;
  const origin = request.nextUrl.origin;

  // Names are lowercase; /s/Maya still finds maya.
  const lower = raw.toLowerCase();
  if (lower !== raw && checkSlug(lower).ok) {
    const url = new URL(`/s/${lower}`, origin);
    url.search = request.nextUrl.search;
    return Response.redirect(url, 308);
  }

  const checked = checkSlug(lower);
  // A name nobody could ever claim (bad characters, reserved) is never in the database.
  const slug = checked.ok ? checked.slug : null;
  const page = slug ? await publicPageHtml(slug, origin) : null;

  // Not a valid name: a plain "not here" page, without a database read.
  // Only live pages count views; "not here" pages load no script at all.
  const html = page?.status === 200 ? withViewCounter(page.html) : (page?.html ?? notHereDocument(lower, "invalid", origin));

  return new Response(html, {
    status: page?.status ?? 404,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Security-Policy": CSP,
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      // Browsers always check back, so a new publish shows on the next load.
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
