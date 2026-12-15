import "server-only";

import { createClerkClient } from "@clerk/nextjs/server";
import { cacheLife, cacheTag, revalidateTag } from "next/cache";
import { DEFAULT_FREE_AI_ALLOWANCE, PRO_AI_ALLOWANCE, type PlanName } from "./plans";

/**
 * Plans come from Clerk Billing, never from our database (AGENTS.md). Inside a
 * request, `currentPlan(has)` reads the signed-in user's session. Without
 * one (a visitor on a published page), `ownerIsPro` asks Clerk's Backend API.
 */

/** The Pro plan's key in Clerk (Dashboard → Billing → Plans → User plans). */
export const PRO_PLAN = "pro";

/** AI edits a month, by plan. Free is hard-coded until the `free-ai-allowance` flag (build step 11). */
export const AI_ALLOWANCE: Record<PlanName, number> = { free: DEFAULT_FREE_AI_ALLOWANCE, pro: PRO_AI_ALLOWANCE };

type Has = (params: { plan: string }) => boolean;

/** The signed-in user's plan, from `auth()`'s `has`. */
export function currentPlan(has: Has): PlanName {
  return has({ plan: PRO_PLAN }) ? "pro" : "free";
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
  const item = subscription.subscriptionItems.find((i) => i.status === "active" && i.plan?.slug === PRO_PLAN);
  return item ? { id: item.id, since: new Date(item.periodStart || item.createdAt) } : null;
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
