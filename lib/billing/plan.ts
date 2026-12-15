import "server-only";

import { createClerkClient } from "@clerk/nextjs/server";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { DEFAULT_FREE_AI_ALLOWANCE, PRO_AI_ALLOWANCE, type PlanName } from "./plans";

/**
 * Plans come from Clerk Billing, never from our database (AGENTS.md). Inside a
 * request, `currentPlan` reads the signed-in person's plan. Without a session
 * (a visitor on a published page), `ownerIsPro` asks Clerk's Backend API.
 */

/** The Pro plan's key in Clerk (Dashboard → Billing → Plans → User plans). */
export const PRO_PLAN = "pro";

/** AI edits a month, by plan. Free is hard-coded until the `free-ai-allowance` flag (build step 11). */
export const AI_ALLOWANCE: Record<PlanName, number> = { free: DEFAULT_FREE_AI_ALLOWANCE, pro: PRO_AI_ALLOWANCE };

type Has = (params: { plan: string }) => boolean;

/**
 * The signed-in person's own plan, whichever account is active: AI edits
 * always count against the person, never the team.
 *
 * The session token only carries the active account's plan, so while a team
 * is active `has` can't see the person's subscription: then it comes from the
 * Backend API. If Clerk can't be reached, Free.
 */
export async function currentPlan({ userId, orgId, has }: { userId: string; orgId?: string | null; has: Has }): Promise<PlanName> {
  // `u:` asks for the person's plan only, so a team plan never counts.
  if (has({ plan: `u:${PRO_PLAN}` })) return "pro";
  if (!orgId) return "free";
  try {
    return (await personalIsPro(userId)) ? "pro" : "free";
  } catch (error) {
    console.error("Couldn't check the plan with Clerk", error);
    return "free";
  }
}

/** Until when this server instance knows each person is on Pro. */
const proUntil = new Map<string, number>();

/**
 * Whether the person is on Pro, for when a team is active. Only "Pro" is
 * remembered, for a minute: someone who upgrades from the paywall with a team
 * active is on Pro on the very next request, not hours later.
 */
async function personalIsPro(userId: string): Promise<boolean> {
  if ((proUntil.get(userId) ?? 0) > Date.now()) return true;
  const pro = (await activeProItem(userId)) !== null;
  if (pro) {
    if (proUntil.size > 10_000) proUntil.clear();
    proUntil.set(userId, Date.now() + 60_000);
  } else {
    proUntil.delete(userId);
  }
  return pro;
}

const planTag = (userId: string) => `plan:${userId}`;

type ClerkClient = ReturnType<typeof createClerkClient>;
let backend: ClerkClient | null = null;

/**
 * Clerk's Backend API, from the secret key alone. Not `clerkClient()`: that one
 * reads the request's headers, which Next.js refuses inside `"use cache"`, and
 * the lookups below are cached (and the published page has no Clerk request).
 */
function clerk(): ClerkClient {
  backend ??= createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
  return backend;
}

/** The user's active Pro subscription item, or null. Throws if Clerk can't be reached. */
export async function activeProItem(userId: string): Promise<{ id: string; since: Date } | null> {
  let subscription;
  try {
    subscription = await clerk().billing.getUserBillingSubscription(userId);
  } catch (error) {
    // A user who never subscribed may have no subscription at all.
    if ((error as { status?: number }).status === 404) return null;
    throw error;
  }
  const now = Date.now();
  const item = subscription.subscriptionItems.find((i) => i.plan?.slug === PRO_PLAN && paidFor(i, now));
  return item ? { id: item.id, since: new Date(item.periodStart || item.createdAt) } : null;
}

/**
 * Whether a subscription item gives its plan right now. A canceled item keeps
 * it until the end of the period already paid for (Clerk: "the payer retains
 * Plan features until the end of the current billing period"), as the session's
 * `has` does; one that has ended, or whose period is over, doesn't.
 */
export function paidFor(
  item: { status: string; periodEnd: number | null; endedAt: number | null },
  now: number,
): boolean {
  if (item.status === "active") return true;
  return item.status === "canceled" && item.endedAt === null && item.periodEnd !== null && item.periodEnd > now;
}

/**
 * Whether a site's owner is on Pro, for the published page (no session there).
 * Cached for hours and expired the moment the app sees their plan change
 * (`expireOwnerPlan`). Throws on failure, so a failure is never cached.
 */
export async function ownerIsPro(userId: string): Promise<boolean> {
  "use cache";
  cacheTag(planTag(userId));
  cacheLife("hours");
  return (await activeProItem(userId)) !== null;
}

/** Call when a user's plan changed, so `ownerIsPro` asks Clerk again. */
export function expireOwnerPlan(userId: string): void {
  revalidateTag(planTag(userId), { expire: 0 });
}

/**
 * The Pro plan's Clerk id, which `<CheckoutButton>` needs. Null when Billing
 * isn't set up or has no `pro` user plan; the paywall then links to /pricing.
 */
export async function proPlanId(): Promise<string | null> {
  try {
    return await findProPlanId();
  } catch (error) {
    console.error("Couldn't load the Pro plan from Clerk Billing", error);
    return null;
  }
}

/** Throws when there's no Pro plan, so "not set up yet" isn't cached for hours. */
async function findProPlanId(): Promise<string> {
  "use cache";
  cacheLife("hours");
  const { data } = await clerk().billing.getPlanList({ payerType: "user" });
  const id = data.find((p) => p.slug === PRO_PLAN)?.id;
  if (!id) throw new Error(`Clerk Billing has no user plan with the key "${PRO_PLAN}"`);
  return id;
}
