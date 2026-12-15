"use client";

import { PricingTable, useAuth } from "@clerk/nextjs";
import { useSearchParams } from "next/navigation";
import type { MouseEvent } from "react";
import { track } from "@/lib/analytics/client";
import type { CheckoutFrom } from "@/lib/analytics/events";

/**
 * Clerk's pricing table, plus `checkout_started` when a Free user opens
 * checkout from it. The table has no checkout callback, so this listens for
 * clicks on its plan buttons (Clerk's `pricingTableCardFooterButton` element,
 * from its appearance API). If Clerk renames that element, the event stops,
 * not the checkout.
 *
 * `?from=` says what sent them here (the dashboard's Upgrade button, the
 * paywall without Billing set up); otherwise it's the pricing page itself.
 */

const FROM: readonly CheckoutFrom[] = ["paywall", "pricing", "dashboard", "settings"];
const PLAN_BUTTON = ".cl-pricingTableCardFooterButton";

export function FolioPricingTable() {
  const { isSignedIn, has } = useAuth();
  const params = useSearchParams();
  const raw = params.get("from") as CheckoutFrom | null;
  const from: CheckoutFrom = raw && FROM.includes(raw) ? raw : "pricing";

  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>(PLAN_BUTTON);
    if (!button || button.disabled) return;
    // Signed out, the button goes to sign-in first. On Pro, it manages the plan they have.
    if (!isSignedIn || has?.({ plan: "pro" })) return;
    track("checkout_started", { from });
  };

  return (
    // Only listens: the table's own buttons are what people click and tab to (Enter and Space click them too).
    <div onClickCapture={onClickCapture}>
      <PricingTable
        highlightedPlan="pro"
        newSubscriptionRedirectUrl="/dashboard"
        fallback={<PricingSkeleton />}
      />
    </div>
  );
}

/** Two plan cards' worth of space while Clerk loads the plans. */
export function PricingSkeleton() {
  return (
    <div className="grid gap-[18px] md:grid-cols-2" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="h-[420px] animate-pulse rounded-3xl border border-line bg-white/70" />
      ))}
    </div>
  );
}
