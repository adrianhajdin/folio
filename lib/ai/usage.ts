import "server-only";

import { db } from "@/lib/db/client";
import type { AiLimit, PlanName } from "@/lib/billing/plans";

/**
 * AI edits used per calendar month (UTC), in `Usage(userId, month, count)`.
 *
 * Every AI request costs one edit: the first build (with or without a
 * template) and every chat request. The edit is reserved before OpenAI is
 * called, so the limit can't be passed, and given back only when the request
 * fails (an error, a stopped request, a build with no sections). A chat reply
 * that changes nothing still costs it. The allowance comes from the caller
 * (`aiAllowance`, lib/billing/allowance.ts), never from this table.
 */

/** Calendar month in UTC, e.g. `2026-12`. */
export const usageMonth = (now = new Date()) => now.toISOString().slice(0, 7);

/** The first day of the next UTC month, e.g. `2027-01-01`: when the allowance resets. */
export function resetsOn(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
}

/** Edits left out of `allowance` after `used`, never below 0. */
export const editsLeftOf = (allowance: number, used: number) => Math.max(allowance - used, 0);

export type Reservation =
  /** `month` is where the edit was counted, for `refundAiEdit`. */
  | { ok: true; month: string; left: number }
  | { ok: false; limit: AiLimit };

/**
 * Takes one AI edit if the user has one left this month. A single statement,
 * so two requests at the same moment can't both take the last edit.
 */
export async function reserveAiEdit(
  userId: string,
  plan: PlanName,
  allowance: number,
  now = new Date(),
): Promise<Reservation> {
  const month = usageMonth(now);
  const out = { ok: false as const, limit: { plan, allowance, resetsOn: resetsOn(now) } };
  if (allowance <= 0) return out;

  // The user row normally exists already (lib/auth/account.ts); make sure, for the foreign key.
  await db.user.upsert({ where: { id: userId }, create: { id: userId }, update: {}, select: { id: true } });
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "Usage" ("userId", "month", "count")
    VALUES (${userId}, ${month}, 1)
    ON CONFLICT ("userId", "month")
    DO UPDATE SET "count" = "Usage"."count" + 1
    WHERE "Usage"."count" < ${allowance}
    RETURNING "count"`;
  const count = rows[0]?.count;
  if (count === undefined) return out;
  return { ok: true, month, left: editsLeftOf(allowance, Number(count)) };
}

/** Gives back an edit `reserveAiEdit` took, in the month it was taken. Never throws. */
export async function refundAiEdit(userId: string, month: string): Promise<void> {
  try {
    await db.usage.updateMany({
      where: { userId, month, count: { gt: 0 } },
      data: { count: { decrement: 1 } },
    });
  } catch (error) {
    console.error("Couldn't give back an AI edit", error);
  }
}

/** AI edits left this month out of `allowance`. */
export async function aiEditsLeft(userId: string, allowance: number, now = new Date()): Promise<number> {
  const row = await db.usage.findUnique({
    where: { userId_month: { userId, month: usageMonth(now) } },
    select: { count: true },
  });
  return editsLeftOf(allowance, row?.count ?? 0);
}
