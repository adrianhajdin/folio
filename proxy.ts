import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextProxy } from "next/server";
import { enterSwarm } from "@/lib/analytics/swarm-server";

/**
 * Pages anyone can open. Every other page needs an account.
 *
 * The real check is `requireAccount()` at the top of each page
 * (lib/auth/account.ts). This early redirect is a backup and saves a render:
 * a new page that forgets its check still won't render for a signed-out visitor.
 * API routes are left alone: each one checks for itself, and some are public
 * on purpose (the published-site view counter, webhooks).
 *
 * Published sites (/s/*) and the public PostHog proxy (/ingest) skip Clerk.
 * Clerk can't add cookies, redirects or scripts to published pages (AGENTS.md).
 */
function isPublic(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/pricing" ||
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/api/")
  );
}

const clerk = clerkMiddleware(async (auth, req) => {
  if (!isPublic(req.nextUrl.pathname)) await auth.protect();
});

/**
 * AI test users come first: a link with the right `SWARM_KEY` sets their
 * cookie and redirects to the clean address (lib/analytics/swarm-server.ts).
 * Every other request goes on as usual.
 */
const proxy: NextProxy = (req, event) => {
  const entered = enterSwarm(req);
  if (entered) return entered;
  // Published sites only get here with `?swarm=`, and still skip Clerk.
  if (req.nextUrl.pathname.startsWith("/s/")) return NextResponse.next();
  return clerk(req, event);
};

export default proxy;

export const config = {
  matcher: [
    { source: "/s/:path*", has: [{ type: "query", key: "swarm" }] },
    "/((?!_next|s/|ingest(?:/|$)|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
