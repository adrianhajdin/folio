import "server-only";

import { aiEditsLeft } from "@/lib/ai/usage";
import { aiAllowance } from "./allowance";
import { proPlanId } from "./plan";
import type { AiUsage, PlanName } from "./plans";

/** What the editor needs for its counter and paywall. `plan` comes from `requireAccount()` (Clerk). */
export async function editorUsage(userId: string, plan: PlanName): Promise<AiUsage & { planId: string | null }> {
  const [allowance, planId] = await Promise.all([aiAllowance(userId, plan), plan === "pro" ? null : proPlanId()]);
  const left = await aiEditsLeft(userId, allowance);
  return { plan, allowance, left, planId };
}
