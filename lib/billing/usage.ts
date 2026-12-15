import "server-only";

import { aiEditsLeft } from "@/lib/ai/usage";
import { AI_ALLOWANCE, proPlanId } from "./plan";
import type { AiUsage, PlanName } from "./plans";

/** What the editor needs for its counter and paywall. `plan` comes from `requireAccount()` (Clerk). */
export async function editorUsage(userId: string, plan: PlanName): Promise<AiUsage & { planId: string | null }> {
  const allowance = AI_ALLOWANCE[plan];
  const [left, planId] = await Promise.all([aiEditsLeft(userId, allowance), plan === "pro" ? null : proPlanId()]);
  return { plan, allowance, left, planId };
}
