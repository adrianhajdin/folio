"use client";

import { useAuth } from "@clerk/nextjs";
import posthog from "posthog-js";
import { useEffect } from "react";
import { browserBaseProperties } from "@/lib/analytics/client";
import { clearOwnedPendingPrompt } from "@/lib/pending-prompt";

/**
 * Ties PostHog to the Clerk account: identify by Clerk user ID once signed in,
 * so the anonymous `prompt_submitted` joins the same person as the server's
 * `signed_up`. Reset on sign-out so the next person on this browser starts fresh,
 * and drop the landing-page prompt the signed-out account left behind.
 * Renders nothing. Mount once, inside <ClerkProvider>.
 */
export function PostHogIdentify() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    if (userId) {
      if (posthog.get_distinct_id() !== userId) posthog.identify(userId);
      return;
    }

    // A sign-out redirect can remount this component with no prior Clerk state.
    clearOwnedPendingPrompt();

    if (posthog.get_property("$user_state") === "identified") {
      posthog.reset();
      // reset() also clears the base properties registered at init (instrumentation-client.ts).
      posthog.register(browserBaseProperties());
    }
  }, [isLoaded, userId]);

  return null;
}
