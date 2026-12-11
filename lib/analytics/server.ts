import { after } from "next/server";
import { PostHog } from "posthog-node";
import {
  getBaseProperties,
  SITES_PROJECT_EVENTS,
  type ServerEventName,
  type ServerEvents,
} from "./events";

// Server-only: imports posthog-node. Never import this from a client component.

const host = process.env.NEXT_PUBLIC_POSTHOG_HOST;

const projects = {
  app: { tokenVar: "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN", token: process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN },
  sites: { tokenVar: "POSTHOG_SITES_PROJECT_TOKEN", token: process.env.POSTHOG_SITES_PROJECT_TOKEN },
} as const;

type Project = keyof typeof projects;

const clients = new Map<Project, PostHog | null>();

function getClient(project: Project): PostHog | null {
  if (clients.has(project)) return clients.get(project) ?? null;

  const token = projects[project].token?.trim();
  if (!token || !host) {
    if (process.env.NODE_ENV !== "production") {
      const missing = !token ? projects[project].tokenVar : "NEXT_PUBLIC_POSTHOG_HOST";
      console.error(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    clients.set(project, null);
    return null;
  }

  const client = new PostHog(token, { host });
  clients.set(project, client);
  return client;
}

function isSitesProjectEvent(event: ServerEventName): boolean {
  return (SITES_PROJECT_EVENTS as readonly ServerEventName[]).includes(event);
}

/**
 * Send a server event defined in `events.ts`. Base properties are added here.
 *
 * - `distinctId`: the Clerk user ID for app events. For `site_viewed`, the
 *   daily visitor hash; those events never create person profiles.
 * - Inside a request, the event is sent after the response finishes, so it
 *   never slows the request down. Outside one (scripts), await the result.
 * - `uuid`: pass a fixed id for events that must count once. PostHog keeps one
 *   event per uuid (with the same event name, person and day), so a duplicate
 *   send collapses. Pair it with a fixed `timestamp`.
 * - Never throws: a failed send is logged, not surfaced to the user.
 */
export function capture<E extends ServerEventName>(
  event: E,
  {
    distinctId,
    properties,
    simulated,
    uuid,
    timestamp,
  }: { distinctId: string; properties: ServerEvents[E]; simulated?: boolean; uuid?: string; timestamp?: Date },
): Promise<void> {
  const toSites = isSitesProjectEvent(event);
  const client = getClient(toSites ? "sites" : "app");
  if (!client) return Promise.resolve();

  const send = () =>
    client
      .captureImmediate({
        distinctId,
        event,
        uuid,
        timestamp,
        properties: {
          ...properties,
          ...getBaseProperties({ simulated }),
          ...(toSites && { $process_person_profile: false }),
        },
      })
      .catch((error: unknown) => {
        console.error(`PostHog: failed to send "${event}"`, error);
      });

  try {
    after(send);
    return Promise.resolve();
  } catch {
    // Not inside a request (e.g. a script): send now.
    return send();
  }
}
