import posthog from "posthog-js";
import { getBaseProperties, type ClientEventName, type ClientEvents } from "./events";

/**
 * Send a browser event defined in `events.ts`. Base properties are added here.
 * Safe to call when PostHog isn't configured: the uninitialized client drops it.
 */
export function track<E extends ClientEventName>(
  event: E,
  properties: ClientEvents[E],
  options?: { simulated?: boolean },
): void {
  posthog.capture(event, { ...properties, ...getBaseProperties(options) });
}
