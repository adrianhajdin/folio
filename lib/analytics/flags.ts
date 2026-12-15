import "server-only";

import type { PostHog } from "posthog-node";
import { getAppPostHog } from "./server";

/**
 * Reading PostHog feature flags on the server (the app project). Every flag
 * read goes through `readFlag`, so a request never waits long on PostHog and a
 * PostHog problem never breaks a request: callers get `undefined` and use their
 * default.
 *
 * `readFlag` never sends `$feature_flag_called`. For an experiment, the caller
 * sends that exposure itself (`capture`), and only for a result it used: if the
 * SDK sent it and the read timed out here, the person would be counted in a
 * variant they never saw (PostHog docs → Experiments → Exposures).
 */

export type FlagResult = NonNullable<Awaited<ReturnType<PostHog["getFeatureFlagResult"]>>>;

/** How long a request waits for PostHog before going on without the flag. */
export const FLAG_TIMEOUT_MS = 1500;

/**
 * The flag's value and payload for this person, or `undefined` when PostHog
 * isn't configured, can't be reached, takes too long, or has no such flag.
 * Never throws.
 */
export async function readFlag(key: string, distinctId: string): Promise<FlagResult | undefined> {
  const posthog = getAppPostHog();
  if (!posthog) return undefined;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const result = await Promise.race([
      posthog.getFeatureFlagResult(key, distinctId, { sendFeatureFlagEvents: false }),
      new Promise<"timeout">((resolve) => {
        timer = setTimeout(() => resolve("timeout"), FLAG_TIMEOUT_MS);
      }),
    ]);
    if (result === "timeout") {
      console.error(`PostHog: the "${key}" flag took over ${FLAG_TIMEOUT_MS}ms, going on without it`);
      return undefined;
    }
    // Undefined when PostHog couldn't be reached (the SDK logs that itself) or the flag is gone.
    return result;
  } catch (error) {
    console.error(`PostHog: couldn't read the "${key}" flag, going on without it`, error);
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}
