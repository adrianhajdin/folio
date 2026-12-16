import posthog from "posthog-js";
import { getBaseProperties, type BaseProperties, type ClientEventName, type ClientEvents } from "./events";
import { browserSwarm } from "./swarm";

/** The base properties for events this browser sends, marked if it belongs to an AI test user. */
export function browserBaseProperties(options?: { simulated?: boolean }): BaseProperties {
  return getBaseProperties({ ...options, swarm: browserSwarm() });
}

/**
 * Send a browser event defined in `events.ts`. Base properties are added here.
 * Safe to call when PostHog isn't configured: the uninitialized client drops it.
 */
export function track<E extends ClientEventName>(
  event: E,
  properties: ClientEvents[E],
  options?: { simulated?: boolean },
): void {
  posthog.capture(event, { ...properties, ...browserBaseProperties(options) });
}
