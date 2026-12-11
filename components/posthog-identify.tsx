"use client";

import { useAuth } from "@clerk/nextjs";
import posthog from "posthog-js";
import { useEffect } from "react";

/**
 * Ties PostHog to the Clerk account: identify by Clerk user ID once signed in,
 * so the anonymous `prompt_submitted` joins the same person as the server's
 * `signed_up`. Reset on sign-out so the next person on this browser starts fresh.
 * Renders nothing. Mount once, inside <ClerkProvider>.
 */
export function PostHogIdentify() {
  const { isLoaded, userId } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    if (userId) {
      if (posthog.get_distinct_id() !== userId) posthog.identify(userId);
    } else if (posthog.get_property("$user_state") === "identified") {
      posthog.reset();
    }
  }, [isLoaded, userId]);

  return null;
}
