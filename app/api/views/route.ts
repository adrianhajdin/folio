import type { NextRequest } from "next/server";
import { z } from "zod";
import { allow } from "@/lib/ai/rate-limit";
import { capture } from "@/lib/analytics/server";
import { readSwarm } from "@/lib/analytics/swarm-server";
import { liveSiteId } from "@/lib/site/public-page";
import { checkSlug } from "@/lib/site/slug";
import { isBot, viewOrigin } from "@/lib/views/source";
import { clientIp, visitorId } from "@/lib/views/visitor";

/**
 * POST /api/views: the published-site counter (lib/views/counter.ts) reports
 * one view. Public, no auth. Bots, posts from other sites and names that
 * aren't live are dropped quietly. Everything else goes to the sites PostHog
 * project as `site_viewed`, with a daily visitor hash as its distinct id and
 * no person profile.
 *
 * AI test users (lib/analytics/swarm.ts) run in automated browsers but aren't
 * bots here: their views are sent, marked `simulated`, and the dashboard
 * leaves those out (lib/views/stats.ts).
 *
 * Always answers 204: the beacon never reads the response, and a visitor's
 * page must never see an error because of us.
 */

const MAX_BODY = 4096;

const Body = z.object({
  slug: z.string().max(64),
  referrer: z.string().max(2048).nullish(),
  utm_source: z.string().max(200).nullish(),
});

const done = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const userAgent = request.headers.get("user-agent");
  const swarm = readSwarm(request.cookies);
  if (!swarm && isBot(userAgent)) return done();

  // The counter runs on our own /s/ pages. A post from anywhere else is someone inflating numbers.
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return done();

  let body: z.infer<typeof Body>;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return done();
    const parsed = Body.safeParse(JSON.parse(text));
    if (!parsed.success) return done();
    body = parsed.data;
  } catch {
    return done();
  }

  const checked = checkSlug(body.slug);
  if (!checked.ok) return done();

  const now = new Date();
  const ip = clientIp(request.headers);
  // The daily IP-only hash is stable across slugs and user agents and keeps
  // raw IP addresses out of limiter storage.
  const caller = visitorId(ip, "", now);
  if (!caller || !allow("viewIp", caller)) return done();

  try {
    const siteId = await liveSiteId(checked.slug);
    if (!siteId) return done();
    const visitor = visitorId(ip, userAgent ?? "", now);
    if (!visitor || !allow("view", `${checked.slug}:${visitor}`)) return done();

    const { source, referrerHost, utmSource } = viewOrigin({
      referrer: body.referrer,
      utmSource: body.utm_source,
      ownHost: request.nextUrl.hostname,
    });
    await capture("site_viewed", {
      distinctId: visitor,
      timestamp: now,
      swarm,
      properties: {
        site_id: siteId,
        slug: checked.slug,
        source,
        referrer_host: referrerHost,
        utm_source: utmSource,
      },
    });
  } catch (error) {
    console.error("Couldn't record a site view", error);
  }
  return done();
}
