/**
 * Accounts: the one check every signed-in page runs, and the `signed_up` event.
 *
 * Server only (reads the request and calls Clerk's Backend API).
 *
 * `signed_up` is sent once per account, detected here in the app rather than
 * by a webhook: the first time a new account opens a signed-in page, wherever
 * sign-up sent it. Until the database arrives (build step 8), Clerk's private
 * metadata remembers that it was sent. In step 8 this becomes "create the user
 * row if it's missing".
 */
import { createHash } from "node:crypto";
import { auth, clerkClient, type User } from "@clerk/nextjs/server";
import { after } from "next/server";
import { captureConfirmed } from "@/lib/analytics/server";
import type { SignUpMethod } from "@/lib/analytics/events";

declare global {
  interface UserPrivateMetadata {
    /** When `signed_up` was sent for this account (ISO 8601). */
    signedUpTrackedAt?: string;
  }
}

/**
 * Call at the top of every page that needs an account (everything except the
 * landing page and /s/*). Signed-out visitors go to sign-in and come back here.
 * Under Cache Components the page needs a `loading.tsx` next to it.
 */
export async function requireAccount(): Promise<{ userId: string }> {
  const { userId } = await auth.protect();
  // After the response, so the check never slows the page down.
  after(() => trackSignUpOnce(userId));
  return { userId };
}

/** Accounts this server instance already knows are tracked, to skip the Clerk API call. */
const known = new Set<string>();

async function trackSignUpOnce(userId: string): Promise<void> {
  if (known.has(userId)) return;
  known.add(userId);
  try {
    const clerk = await clerkClient();
    const user = await clerk.users.getUser(userId);
    if (user.privateMetadata.signedUpTrackedAt) return;

    // Send first, and only remember it once PostHog has accepted it, so a
    // failed send is retried on the next page. Retries and two first requests
    // racing on different servers send the same uuid and timestamp, so
    // PostHog keeps a single event.
    const sent = await captureConfirmed("signed_up", {
      distinctId: userId,
      properties: { method: signUpMethod(user) },
      uuid: stableUuid(`signed_up:${userId}`),
      timestamp: new Date(user.createdAt),
    });
    if (!sent) {
      known.delete(userId); // Try again on the next page.
      return;
    }

    await clerk.users.updateUserMetadata(userId, {
      privateMetadata: { signedUpTrackedAt: new Date().toISOString() },
    });
  } catch (error) {
    known.delete(userId); // Try again on the next page.
    console.error("Could not record sign-up", error);
  }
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
