/**
 * Plan names and allowances that the browser may know too (the paywall's copy).
 * Which plan someone is on is only ever read from Clerk: see `lib/billing/plan.ts`.
 */

export type PlanName = "free" | "pro";

/** Free's AI edits a month when the `free-ai-allowance` flag can't be read (lib/billing/allowance.ts). */
export const DEFAULT_FREE_AI_ALLOWANCE = 10;

export const PRO_AI_ALLOWANCE = 200;

/** Days of view history Free sees on the dashboard. Pro sees everything. */
export const FREE_STATS_DAYS = 7;

/** What the editor knows about the user's AI edits. */
export type AiUsage = { plan: PlanName; allowance: number; left: number };

/**
 * Sent with HTTP 402 when the month's AI edits are used up. Free opens the
 * paywall; Pro has nothing to upgrade to and just waits for `resetsOn`.
 */
export type AiLimit = { plan: PlanName; allowance: number; resetsOn: string };

/** What the agent says when the month's AI edits are used up. */
export function limitMessage({ plan, allowance, resetsOn }: AiLimit): string {
  const date = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" }).format(
    new Date(`${resetsOn}T00:00:00Z`),
  );
  return plan === "pro"
    ? `You’ve used all ${allowance} AI edits this month. They reset on ${date}. Editing by hand is always free.`
    : `You’ve used all ${allowance} AI edits this month. Editing by hand is always free, or upgrade to Pro for ${PRO_AI_ALLOWANCE} a month.`;
}
