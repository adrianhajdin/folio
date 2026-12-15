import "server-only";

import { readFlag } from "@/lib/analytics/flags";
import { DEFAULT_FREE_AI_ALLOWANCE, PRO_AI_ALLOWANCE, type PlanName } from "./plans";

/**
 * AI edits a month, by plan. Pro's is fixed; Free's comes from the payload of
 * the `free-ai-allowance` PostHog flag, `{ "edits": 10 }` (AGENTS.md: the one
 * limit that isn't from Clerk). Whenever the payload can't be had (PostHog not
 * configured, slow or down, the flag off or deleted, a payload that isn't a
 * whole number), Free gets the default of 10.
 */

/** The flag's key in PostHog (the app project). */
export const FREE_AI_ALLOWANCE_FLAG = "free-ai-allowance";

export async function aiAllowance(userId: string, plan: PlanName): Promise<number> {
  return plan === "pro" ? PRO_AI_ALLOWANCE : freeAiAllowance(userId);
}

/** Free's allowance for this person: the flag payload's `edits`, else 10. Never throws. */
export async function freeAiAllowance(userId: string): Promise<number> {
  const result = await readFlag(FREE_AI_ALLOWANCE_FLAG, userId);
  if (!result?.enabled) return DEFAULT_FREE_AI_ALLOWANCE;
  const edits = editsFromPayload(result.payload);
  if (edits === null) {
    console.error(`PostHog: "${FREE_AI_ALLOWANCE_FLAG}" payload has no whole-number "edits", using ${DEFAULT_FREE_AI_ALLOWANCE}`);
    return DEFAULT_FREE_AI_ALLOWANCE;
  }
  return edits;
}

/**
 * `edits` from a payload like `{ "edits": 10 }`, or null if it isn't a whole
 * number from 0 up. Also takes the payload still as a JSON string.
 */
export function editsFromPayload(payload: unknown): number | null {
  if (typeof payload === "string") {
    try {
      payload = JSON.parse(payload);
    } catch {
      return null;
    }
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) return null;
  const edits = (payload as { edits?: unknown }).edits;
  return typeof edits === "number" && Number.isSafeInteger(edits) && edits >= 0 ? edits : null;
}
