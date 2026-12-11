/**
 * Every analytics event Folio sends, and its properties.
 *
 * This is the only place event names are written. Send events with `track()`
 * from `lib/analytics/client.ts` (browser) or `capture()` from
 * `lib/analytics/server.ts` (server); both only accept names defined here.
 * To add an event, add it to `ClientEvents` or `ServerEvents` below.
 *
 * Every event also carries `BaseProperties` (`environment`, `simulated`),
 * added by the helpers. Callers never pass them.
 */

// ---------------------------------------------------------------------------
// Property value types
// ---------------------------------------------------------------------------

/** The three starting points. `null` means none was picked (start from scratch). */
export const TEMPLATES = ["portfolio", "landing_page", "link_page"] as const;
export type Template = (typeof TEMPLATES)[number];

/** Variants of the `first-draft-model` experiment: control = fast model, test = strong model. */
export type ModelVariant = "control" | "test";

/** How the account was created, using Clerk's strategy names (e.g. `oauth_google`). */
export type SignUpMethod = "email" | `oauth_${string}` | "other";

/** Which site function a hand edit went through (`lib/site/ops.ts`). */
export type SiteEditKind =
  | "theme"
  | "page_info"
  | "section_insert"
  | "section_update"
  | "section_move"
  | "section_duplicate"
  | "section_delete"
  | "section_hide";

/** What an AI chat edit was about. */
export type AiEditScope = "element" | "section" | "page";

/** Where a published-site view came from: the `?ref=` tag, normalized. */
export const VIEW_SOURCES = ["direct", "linkedin", "github", "instagram", "resume", "other"] as const;
export type ViewSource = (typeof VIEW_SOURCES)[number];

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
    /** Template preselected by the last example chip clicked, or `null` if none was. */
    template: Template | null;
    /** Whether the visitor clicked one of the example chips (Portfolio / Landing page / Link page). */
    used_example: boolean;
    /** Whether the prompt contains a URL. */
    has_link: boolean;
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
  /** First AI build finished. */
  site_generated: {
    site_id: string;
    template: Template | null;
    model_variant: ModelVariant;
    /** Sections that made it onto the page. */
    sections: number;
    duration_ms: number;
  };
  /** Hand-edit saved. Sent at most once a minute per site. */
  site_edited: {
    site_id: string;
    kind: SiteEditKind;
  };
  site_published: {
    site_id: string;
    first_publish: boolean;
  };
  /** A chat request changed the page (and used one AI edit). */
  ai_edit_applied: {
    site_id: string;
    scope: AiEditScope;
    /** Site function calls the edit made. */
    ops: number;
    /** AI edits left this month after this one. */
    edits_left: number;
  };
  /** A published site was viewed. Goes to the separate sites project. */
  site_viewed: {
    slug: string;
    source: ViewSource;
  };
  /** Clerk billing webhook: a paid subscription began. */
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
  /** True for synthetic traffic (seed scripts, load tests), so it can be filtered out. */
  simulated: boolean;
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
 */
export function getBaseProperties(overrides?: { simulated?: boolean }): BaseProperties {
  return {
    environment: getEnvironment(),
    simulated: overrides?.simulated ?? process.env.NEXT_PUBLIC_ANALYTICS_SIMULATED === "true",
  };
}
