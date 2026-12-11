import { clerkMiddleware } from "@clerk/nextjs/server";

/**
 * Pages anyone can open. Every other page needs an account.
 *
 * The real check is `requireAccount()` at the top of each page
 * (lib/auth/account.ts). This early redirect is a backup and saves a render:
 * a new page that forgets its check still won't render for a signed-out visitor.
 * API routes are left alone: each one checks for itself, and some are public
 * on purpose (the published-site view counter, webhooks).
 */
function isPublic(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname.startsWith("/s/") || // published sites
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/sign-up") ||
    pathname.startsWith("/ingest") || // PostHog reverse proxy (next.config.ts)
    pathname.startsWith("/api/")
  );
}

export default clerkMiddleware(async (auth, req) => {
  if (!isPublic(req.nextUrl.pathname)) await auth.protect();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
