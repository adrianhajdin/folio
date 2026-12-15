import "server-only";

import { cacheLife } from "next/cache";
import { getBaseProperties } from "@/lib/analytics/events";
import { utcDay } from "./visitor";

/**
 * Site view numbers for the dashboard, read from the sites PostHog project's
 * query API with our personal API key (server only, never sent to a browser).
 *
 * One query covers all of a user's sites, and its result is cached here for 5
 * minutes: PostHog's query API is limited per project (240 requests a minute,
 * 3 at once), and view counts don't need to be up to the second. This cache is
 * the only one: PostHog is asked not to serve its own cached results, which
 * could be up to ~30 minutes old.
 *
 * A view is one visitor (`distinct_id`, a daily hash) on one site on one UTC
 * day, so reloading the page doesn't add views, and is credited to one source.
 *
 * How far back the numbers go depends on the plan (the caller reads it from
 * Clerk): Free gets the last `FREE_STATS_DAYS` days, Pro the full history.
 * The query itself stops at that window, so Free's older views never leave
 * the server.
 */

/** Bars on a Pro card: the last 30 days. */
export const STATS_DAYS = 30;
const TOP_SOURCES = 3;
const TIMEOUT_MS = 8000;

export type SiteViews = {
  total: number;
  /** One entry per UTC day, oldest first, zeros included: the window's bars. */
  days: { date: string; views: number }[];
  /** The places most views came from, most first. */
  sources: { source: string; views: number }[];
};

/**
 * How far back to count. `days`: the last N UTC days, today included (Free).
 * `all`: everything since `since` (a UTC day, the oldest first publish), with
 * the last `STATS_DAYS` days as bars (Pro).
 */
export type StatsWindow = { kind: "days"; days: number } | { kind: "all"; since: string };

export type ViewStats =
  /** `bars`: how many days `SiteViews.days` covers. `window`: what `total` and `sources` cover. */
  | { status: "ok"; sites: Record<string, SiteViews>; window: StatsWindow["kind"]; bars: number }
  /** Our PostHog read access isn't set up (expected in local development). */
  | { status: "unconfigured" }
  | { status: "error" };

type Config = { host: string; projectId: string; key: string };

function config(): Config | null {
  const key = process.env.POSTHOG_PERSONAL_API_KEY?.trim();
  const projectId = process.env.POSTHOG_SITES_PROJECT_ID?.trim();
  // The private API lives on the app host (us.posthog.com), not the ingestion one (us.i.posthog.com).
  const host = (
    process.env.POSTHOG_API_HOST?.trim() ||
    process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(".i.posthog.com", ".posthog.com") ||
    ""
  ).replace(/\/+$/, "");
  if (!key || !projectId || !/^\d+$/.test(projectId) || !host) return null;
  return { host, projectId, key };
}

/** Site ids are UUIDs from our database; anything else never reaches the SQL. */
const SITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The last `count` UTC days, oldest first, ending with `today`. */
export function lastDays(today: string, count = STATS_DAYS): string[] {
  const end = Date.parse(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => utcDay(new Date(end - (count - 1 - i) * 86_400_000)));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Row = [siteId: string, day: string, source: string, views: number];

/**
 * Folds query rows into per-site numbers, with every site and every bar day
 * present. `total` and `sources` count every row; `days` only the bar days.
 */
export function summarize(rows: Row[], siteIds: string[], days: string[]): Record<string, SiteViews> {
  const daily = new Map<string, Map<string, number>>();
  const totals = new Map<string, number>();
  const bySource = new Map<string, Map<string, number>>();
  for (const [siteId, day, source, views] of rows) {
    const n = Number(views) || 0;
    totals.set(siteId, (totals.get(siteId) ?? 0) + n);
    const d = daily.get(siteId) ?? new Map<string, number>();
    d.set(day, (d.get(day) ?? 0) + n);
    daily.set(siteId, d);
    const s = bySource.get(siteId) ?? new Map<string, number>();
    s.set(source, (s.get(source) ?? 0) + n);
    bySource.set(siteId, s);
  }

  const out: Record<string, SiteViews> = {};
  for (const id of siteIds) {
    const d = daily.get(id);
    const series = days.map((date) => ({ date, views: d?.get(date) ?? 0 }));
    out[id] = {
      total: totals.get(id) ?? 0,
      days: series,
      sources: [...(bySource.get(id) ?? new Map<string, number>())]
        .map(([source, views]) => ({ source, views }))
        .sort((a, b) => b.views - a.views || a.source.localeCompare(b.source))
        .slice(0, TOP_SOURCES),
    };
  }
  return out;
}

/** Cached per set of sites, day and window. Throws on failure, so a failure is never cached. */
async function queryViews(
  siteIds: string[],
  today: string,
  environment: string,
  from: string,
  bars: number,
): Promise<Record<string, SiteViews>> {
  "use cache";
  cacheLife({ stale: 300, revalidate: 300, expire: 900 });

  const cfg = config();
  if (!cfg) throw new Error("PostHog query access isn't configured");
  if (!DAY.test(from)) throw new Error("Bad start day for the views query");

  const days = lastDays(today, bars);
  const ids = siteIds.map((id) => `'${id}'`).join(", ");
  // A view is a visitor on a site on a UTC day, whatever the source: the inner query keeps one row
  // per view, credited to the source of that visitor's first event that day, so a visitor who
  // comes back from somewhere else the same day isn't counted twice in the totals or the bars.
  const query = `
    SELECT
      site_id,
      -- Days before the bars fold into one bucket per source, so the full history stays small.
      if(day >= toDate('${days[0]}'), toString(day), 'older') AS bucket,
      source,
      count() AS views
    FROM (
      SELECT
        properties.site_id AS site_id,
        toDate(toTimeZone(timestamp, 'UTC')) AS day,
        distinct_id,
        argMin(coalesce(properties.source, 'direct'), timestamp) AS source
      FROM events
      WHERE event = 'site_viewed'
        AND timestamp >= toDateTime('${from} 00:00:00', 'UTC')
        AND properties.environment = '${environment}'
        AND coalesce(toString(properties.simulated), 'false') != 'true'
        AND properties.site_id IN (${ids})
      GROUP BY site_id, day, distinct_id
    )
    GROUP BY site_id, bucket, source
    LIMIT 50000`;

  const response = await fetch(`${cfg.host}/api/projects/${cfg.projectId}/query/`, {
    method: "POST",
    headers: { Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" },
    // PostHog caches query results on its side too (for longer than we want). Our own cache
    // above already decides how fresh the numbers are, so ask PostHog to always compute.
    body: JSON.stringify({
      query: { kind: "HogQLQuery", query },
      name: "folio-dashboard-site-views",
      refresh: "force_blocking",
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(`PostHog query failed (${response.status}): ${detail.slice(0, 300)}`);
  }
  const data = (await response.json()) as { results?: unknown };
  if (!Array.isArray(data.results)) throw new Error("PostHog query returned no results array");
  return summarize(data.results as Row[], siteIds, days);
}

/**
 * Views in `window` for these sites (the caller has already checked they're
 * the user's, and picked the window from their plan). Never throws.
 */
export async function getViewStats(siteIds: string[], now: Date, window: StatsWindow): Promise<ViewStats> {
  const today = utcDay(now);
  const bars = window.kind === "days" ? window.days : STATS_DAYS;
  // Pro's full history starts at the oldest first publish, but never later than the bars' first day.
  const barStart = lastDays(today, bars)[0];
  const from = window.kind === "all" && DAY.test(window.since) && window.since < barStart ? window.since : barStart;
  const ok = (sites: Record<string, SiteViews>): ViewStats => ({ status: "ok", sites, window: window.kind, bars });

  const ids = [...new Set(siteIds)].filter((id) => SITE_ID.test(id)).sort();
  if (ids.length === 0) return ok({});
  if (!config()) {
    if (process.env.NODE_ENV === "production") {
      console.error("POSTHOG_PERSONAL_API_KEY or POSTHOG_SITES_PROJECT_ID is missing: the dashboard can't show views.");
    }
    return { status: "unconfigured" };
  }
  try {
    return ok(await queryViews(ids, today, getBaseProperties().environment, from, bars));
  } catch (error) {
    console.error("Couldn't load site views from PostHog", error);
    return { status: "error" };
  }
}
