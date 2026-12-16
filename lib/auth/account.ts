/**
 * Accounts: the one check every signed-in page runs, and the `signed_up` event.
 *
 * Server only (reads the request and calls Clerk's Backend API).
 *
 * The user row is created the first time an account opens a signed-in page,
 * wherever sign-up sent it, and that is when `signed_up` is sent: detected
 * here in the app rather than by a webhook. The row remembers once PostHog
 * has the event.
 *
 * `subscription_started` works the same way: the first signed-in page that
 * sees the session on Pro sends it (checkout ends on one: the paywall
 * refreshes the page, the pricing table goes to the dashboard). The plan
 * itself is only ever read from Clerk; the row just remembers the event went
 * out, and forgets once the session is Free again, so a later new
 * subscription counts too.
 */
import { createHash } from "node:crypto";
import { auth, clerkClient, type User } from "@clerk/nextjs/server";
import { after } from "next/server";
import { captureConfirmed } from "@/lib/analytics/server";
import type { SignUpMethod } from "@/lib/analytics/events";
import type { Swarm } from "@/lib/analytics/swarm";
import { currentSwarm } from "@/lib/analytics/swarm-server";
import { activeProItem, currentPlan, expireOwnerPlan } from "@/lib/billing/plan";
import type { PlanName } from "@/lib/billing/plans";
import { db } from "@/lib/db/client";
import { expirePublicPages } from "@/lib/site/public-page";
import type { Actor } from "./site-access";

declare global {
  interface UserPrivateMetadata {
    /**
     * When `signed_up` was sent (ISO 8601). Written before the database
     * existed; read once when such an account gets its user row, so it isn't
     * counted twice.
     */
    signedUpTrackedAt?: string;
  }
}

/**
 * Call at the top of every page that needs an account (everything except the
 * landing page and /s/*). Signed-out visitors go to sign-in and come back here.
 * Under Cache Components the page needs a `loading.tsx` next to it.
 *
 * `plan` is the person's own (AI edits always count against them); `actor`
 * also says which account is active, theirs or a team's (lib/auth/site-access.ts).
 */
export async function requireAccount(): Promise<{ userId: string; plan: PlanName; actor: Actor }> {
  const { userId, orgId, orgRole, has } = await auth.protect();
  const plan = await currentPlan({ userId, orgId, has });
  const actor: Actor = { userId, orgId: orgId ?? null, orgRole: orgRole ?? null };
  // A page can't read cookies inside after(), so find out here if this is an AI test user.
  const swarm = await currentSwarm();
  // After the response, so the checks never slow the page down.
  after(async () => {
    await ensureUser(userId, swarm);
    await syncPlan(userId, plan, swarm);
  });
  return { userId, plan, actor };
}

/** Accounts this server instance already knows are set up, to skip the database. */
const known = new Set<string>();

/** Creates the user row if it's missing, and sends `signed_up` once per account. */
async function ensureUser(userId: string, swarm: Swarm | null): Promise<void> {
  if (known.has(userId)) return;
  known.add(userId);
  try {
    const row = await db.user.upsert({ where: { id: userId }, create: { id: userId }, update: {} });
    if (row.signedUpTrackedAt) return;

    const clerk = await clerkClient();
    const user = await clerk.users.getUser(userId);
    const trackedBefore = user.privateMetadata.signedUpTrackedAt;
    if (trackedBefore) {
      await db.user.update({ where: { id: userId }, data: { signedUpTrackedAt: new Date(trackedBefore) } });
      return;
    }

    // Send first, and only remember it once PostHog has accepted it, so a
    // failed send is retried on the next page. Retries and two first requests
    // racing on different servers send the same uuid and timestamp, so
    // PostHog keeps a single event.
    const sent = await captureConfirmed("signed_up", {
      distinctId: userId,
      properties: { method: signUpMethod(user) },
      swarm,
      uuid: stableUuid(`signed_up:${userId}`),
      timestamp: new Date(user.createdAt),
    });
    if (!sent) {
      known.delete(userId); // Try again on the next page.
      return;
    }

    await db.user.update({ where: { id: userId }, data: { signedUpTrackedAt: new Date() } });
  } catch (error) {
    known.delete(userId); // Try again on the next page.
    console.error("Could not set up the account", error);
  }
}

/**
 * Sends `subscription_started` once when an account turns Pro, and expires
 * what shows the plan to visitors (the "Made with Folio" badge) both ways.
 *
 * The user row decides, read on every page (after the response): a memory of
 * the last plan seen would be per server instance, and an instance that last
 * saw the account on Pro would miss a cancel and resubscribe handled elsewhere.
 */
async function syncPlan(userId: string, plan: PlanName, swarm: Swarm | null): Promise<void> {
  try {
    const row = await db.user.findUnique({ where: { id: userId }, select: { proTrackedAt: true } });
    if (!row) return; // ensureUser failed; both run again on the next page.

    if (plan === "pro" && !row.proTrackedAt) {
      const item = await activeProItem(userId);
      if (!item) return; // The session is ahead of the Backend API; try again on the next page.
      // The badge follows the plan whether or not PostHog takes the event.
      await expirePlanViews(userId);
      // The uuid is per subscription item, so retries and racing first pages collapse into one event.
      const sent = await captureConfirmed("subscription_started", {
        distinctId: userId,
        properties: { plan: "pro" },
        swarm,
        uuid: stableUuid(`subscription_started:${item.id}`),
        timestamp: item.since,
      });
      if (!sent) return; // Left unmarked, so the next page sends it again.
      await db.user.update({ where: { id: userId }, data: { proTrackedAt: new Date() } });
    } else if (plan === "free" && row.proTrackedAt) {
      await db.user.update({ where: { id: userId }, data: { proTrackedAt: null } });
      await expirePlanViews(userId);
    }
  } catch (error) {
    console.error("Could not check the account's plan", error);
  }
}

/** The plan decides the badge on the user's published pages: drop the cached copies. */
async function expirePlanViews(userId: string): Promise<void> {
  expireOwnerPlan(userId);
  const sites = await db.site.findMany({ where: { ownerId: userId, slug: { not: null } }, select: { slug: true } });
  expirePublicPages(...sites.map((s) => s.slug));
}

/** Clerk strategy name for how the account was made, e.g. `oauth_google`. */
function signUpMethod(user: User): SignUpMethod {
  const provider = user.externalAccounts[0]?.provider;
  if (provider) return provider.startsWith("oauth_") ? (provider as SignUpMethod) : `oauth_${provider}`;
  if (user.emailAddresses.length > 0) return "email";
  return "other";
}

/** A UUID derived from `key`, the same every time. */
function stableUuid(key: string): string {
  const hex = createHash("sha256").update(key).digest("hex");
  const variant = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-${variant}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}
