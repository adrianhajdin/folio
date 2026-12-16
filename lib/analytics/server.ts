import { after } from "next/server";
import { PostHog } from "posthog-node";
import {
  getBaseProperties,
  type BaseProperties,
  SITES_PROJECT_EVENTS,
  type ServerEventName,
  type ServerEvents,
} from "./events";
import type { Swarm } from "./swarm";
import { currentSwarm } from "./swarm-server";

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

/**
 * The app project's PostHog client, for SDKs that send their own events: the
 * LLM tracing wrapper in `lib/ai/openai.ts` sends `$ai_generation` through it.
 * `null` when PostHog isn't configured (already logged in development).
 */
export function getAppPostHog(): PostHog | null {
  return getClient("app");
}

function isSitesProjectEvent(event: ServerEventName): boolean {
  return (SITES_PROJECT_EVENTS as readonly ServerEventName[]).includes(event);
}

/**
 * The base properties for anything sent to PostHog while handling a request,
 * marked if an AI test user made it. For SDKs that send their own events
 * (lib/ai/openai.ts); `capture` adds them itself.
 */
export async function requestBaseProperties(): Promise<BaseProperties> {
  return getBaseProperties({ swarm: await currentSwarm() });
}

type CaptureOptions<E extends ServerEventName> = {
  distinctId: string;
  properties: ServerEvents[E];
  simulated?: boolean;
  /**
   * The AI test user behind the event. Looked up from the request when left
   * out. A page that sends events inside `after()` can't do that there, so it
   * must read `currentSwarm()` first and pass it.
   */
  swarm?: Swarm | null;
  uuid?: string;
  timestamp?: Date;
};

/** Sends now. Resolves `true` once PostHog accepted the event, `false` if it was skipped or failed. */
async function send<E extends ServerEventName>(
  event: E,
  { distinctId, properties, simulated, swarm, uuid, timestamp }: CaptureOptions<E>,
): Promise<boolean> {
  const toSites = isSitesProjectEvent(event);
  const client = getClient(toSites ? "sites" : "app");
  if (!client) return false;
  const from = swarm === undefined ? await currentSwarm() : swarm;

  return client
    .captureImmediate({
      distinctId,
      event,
      uuid,
      timestamp,
      properties: {
        ...properties,
        ...getBaseProperties({ simulated, swarm: from }),
        ...(toSites && { $process_person_profile: false }),
      },
    })
    .then(() => true)
    .catch((error: unknown) => {
      console.error(`PostHog: failed to send "${event}"`, error);
      return false;
    });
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
export function capture<E extends ServerEventName>(event: E, options: CaptureOptions<E>): Promise<void> {
  // Read now, while the request is certainly still there, not after the response.
  const swarm = options.swarm === undefined ? currentSwarm() : Promise.resolve(options.swarm);
  const run = async () => {
    await send(event, { ...options, swarm: await swarm });
  };
  try {
    after(run);
    return Promise.resolve();
  } catch {
    // Not inside a request (e.g. a script): send now.
    return run();
  }
}

/**
 * Like `capture`, but sends right away and tells you whether PostHog accepted
 * the event. Use it when something else depends on the event having arrived,
 * e.g. remembering that `signed_up` was sent. Call it from `after()` so the
 * request isn't held up. Never throws.
 */
export function captureConfirmed<E extends ServerEventName>(event: E, options: CaptureOptions<E>): Promise<boolean> {
  return send(event, options);
}
