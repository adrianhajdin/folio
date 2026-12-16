/**
 * Every analytics event Folio sends, and its properties.
 *
 * This is the only place event names are written. Send events with `track()`
 * from `lib/analytics/client.ts` (browser) or `capture()` from
 * `lib/analytics/server.ts` (server); both only accept names defined here.
 * To add an event, add it to `ClientEvents` or `ServerEvents` below.
 *
 * Every event also carries `BaseProperties` (`environment`, `simulated`, and
 * which AI test user sent it), added by the helpers. Callers never pass them.
 */
import type { Swarm } from "./swarm";

// ---------------------------------------------------------------------------
// Property value types
// ---------------------------------------------------------------------------

/** The three starting points. `null` means none was picked (start from scratch). */
export const TEMPLATES = ["portfolio", "landing_page", "link_page"] as const;
export type Template = (typeof TEMPLATES)[number];

/**
 * Variants of the `first-draft-model` experiment: `strong` (the baseline) builds
 * the first draft on `OPENAI_MODEL_STRONG`, `fast` on `OPENAI_MODEL_FAST`, the
 * chat edit model. Only first builds from a prompt are in it (lib/ai/first-draft-model.ts).
 */
export const MODEL_VARIANTS = ["strong", "fast"] as const;
export type ModelVariant = (typeof MODEL_VARIANTS)[number];

/** How the account was created, using Clerk's strategy names (e.g. `oauth_google`). */
export type SignUpMethod = "email" | `oauth_${string}` | "other";

/** Which site function a hand edit went through (`lib/site/ops.ts`). */
export const SITE_EDIT_KINDS = [
  "theme",
  "page_info",
  "section_insert",
  "section_update",
  "section_move",
  "section_duplicate",
  "section_delete",
  "section_hide",
] as const;
export type SiteEditKind = (typeof SITE_EDIT_KINDS)[number];

/** What an AI chat edit was about. */
export type AiEditScope = "element" | "section" | "page";

/**
 * Where a published-site view came from (lib/views/source.ts): the link's
 * `utm_source` tag, else the referring site (`linkedin`, or a host like
 * `dev.to`), else `direct`.
 */
export type ViewSource = string;

/** Why the paywall opened. */
export type PaywallReason = "ai_limit" | "badge" | "stats";

/** Where the user clicked to start checkout. */
export type CheckoutFrom = "paywall" | "pricing" | "dashboard" | "settings";

/** Paid plans, by Clerk plan key. */
export type Plan = "pro";

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

/** Events sent from the browser with `track()`. */
export type ClientEvents = {
  /** Landing page prompt box submitted. Anonymous; joins the funnel after sign-up identify. */
  prompt_submitted: {
    /** Characters in the prompt. Never the prompt itself. */
    length: number;
    /** Template picked with a chip as the build's visual reference, or `null` if none was. */
    template: Template | null;
    /** Whether the prompt is a chip's example text, sent as it was (Portfolio / Landing page / Link page). */
    used_example: boolean;
    /** Whether the prompt contains a URL. */
    has_link: boolean;
  };
  /**
   * A first AI build finished in the editor (the draft is on the canvas). Sent
   * from the browser because it triggers the first-draft survey, and PostHog's
   * survey rules only see browser events. For analysis, use the server's
   * `site_generated`, which can't be blocked and carries the model variant.
   */
  build_finished: {
    site_id: string;
    template: Template | null;
    /** Sections on the page. */
    sections: number;
    /** Planned sections the build couldn't write (they wait for "Try again"). */
    failed: number;
  };
  paywall_shown: {
    reason: PaywallReason;
  };
  checkout_started: {
    from: CheckoutFrom;
  };
};

/** Events sent from the server with `capture()`. */
export type ServerEvents = {
  /** Once per account: the first signed-in page it opens (lib/auth/account.ts). */
  signed_up: {
    method: SignUpMethod;
  };
  /**
   * The person reached an experiment and was served this variant. PostHog's own
   * exposure event (copied into `$experiment_exposure`), sent by us rather than
   * the SDK so that only a variant actually used counts (lib/analytics/flags.ts).
   */
  $feature_flag_called: {
    /** The experiment's flag key. */
    $feature_flag: "first-draft-model";
    $feature_flag_response: ModelVariant;
  };
  /** First AI build finished. */
  site_generated: {
    site_id: string;
    template: Template | null;
    /** The `first-draft-model` variant, or `null` outside the experiment (a template, or PostHog unavailable). */
    model_variant: ModelVariant | null;
    /** Sections that made it onto the page. */
    sections: number;
    duration_ms: number;
    /** The site belongs to a team (a Clerk organization), not to the person who built it. */
    team_site: boolean;
  };
  /** Hand-edit saved. Sent at most once a minute per site. */
  site_edited: {
    site_id: string;
    kind: SiteEditKind;
  };
  site_published: {
    site_id: string;
    first_publish: boolean;
    /** The site belongs to a team (a Clerk organization), not to the person who published it. */
    team_site: boolean;
  };
  /** A chat request changed the page. (Every chat request costs one AI edit, changed or not.) */
  ai_edit_applied: {
    site_id: string;
    scope: AiEditScope;
    /** Site function calls the edit made. */
    ops: number;
    /** AI edits left this month after this one. */
    edits_left: number;
  };
  /**
   * A published site was viewed (once per visitor, site and UTC day counts;
   * the dashboard counts distinct visitor ids). Goes to the separate sites
   * project, without a person profile.
   */
  site_viewed: {
    /** Stays the same through renames, so the dashboard reads by it. */
    site_id: string;
    slug: string;
    source: ViewSource;
    /** The referring site's host only, never the full URL. */
    referrer_host: string | null;
    utm_source: string | null;
  };
  /**
   * A paid subscription began. Detected in the app, not by a webhook: the first
   * signed-in page that sees the session on Pro (lib/auth/account.ts). Once per
   * subscription.
   */
  subscription_started: {
    plan: Plan;
  };
};

export type ClientEventName = keyof ClientEvents;
export type ServerEventName = keyof ServerEvents;

/** Server events that go to the sites PostHog project instead of the app project. */
export const SITES_PROJECT_EVENTS = ["site_viewed"] as const satisfies readonly ServerEventName[];

// ---------------------------------------------------------------------------
// Properties on every event
// ---------------------------------------------------------------------------

export type BaseProperties = {
  /** `prod` only for the production deployment; local, preview and test runs are `dev`. */
  environment: "dev" | "prod";
  /** True for synthetic traffic (AI test users, seed scripts, load tests), so it can be filtered out. */
  simulated: boolean;
  /** The AI test user's persona type (lib/analytics/swarm.ts), or `null` when it isn't one. */
  swarm_persona: string | null;
  /** The test run that AI user belongs to. */
  swarm_run: string | null;
};

function getEnvironment(): BaseProperties["environment"] {
  // On Vercel, preview deployments also run with NODE_ENV=production, so trust VERCEL_ENV first.
  const vercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV;
  if (vercelEnv) return vercelEnv === "production" ? "prod" : "dev";
  return process.env.NODE_ENV === "production" ? "prod" : "dev";
}

/**
 * The properties every event carries. `simulated` defaults to the
 * `NEXT_PUBLIC_ANALYTICS_SIMULATED` env var; pass it to override for one event.
 * With a `swarm` (an AI test user), it is always true.
 *
 * Use `browserBaseProperties()` (client.ts) or `requestBaseProperties()`
 * (server.ts) for an event: they look the AI user up. The swarm properties are
 * `null` rather than left out, so a value PostHog kept in the browser is cleared.
 */
export function getBaseProperties(options?: { simulated?: boolean; swarm?: Swarm | null }): BaseProperties {
  const swarm = options?.swarm ?? null;
  return {
    environment: getEnvironment(),
    simulated: swarm !== null || (options?.simulated ?? process.env.NEXT_PUBLIC_ANALYTICS_SIMULATED === "true"),
    swarm_persona: swarm?.persona ?? null,
    swarm_run: swarm?.run ?? null,
  };
}
