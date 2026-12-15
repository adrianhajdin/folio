"use client";

import { useClerk } from "@clerk/nextjs";
import { CheckoutButton } from "@clerk/nextjs/experimental";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog, dlg } from "@/components/editor/dialog";
import { track } from "@/lib/analytics/client";
import type { PaywallReason } from "@/lib/analytics/events";
import { DEFAULT_FREE_AI_ALLOWANCE, FREE_STATS_DAYS, PRO_AI_ALLOWANCE } from "@/lib/billing/plans";

/**
 * The upgrade dialog from the prototype (`FZ.upgrade` in
 * docs/prototype/editor.html): why it opened, Free next to Pro, and Clerk's
 * checkout. Sends `paywall_shown` each time it opens and `checkout_started`
 * when checkout opens.
 *
 * Clerk's checkout drawer can't sit above a modal <dialog> (that's in the top
 * layer), so the dialog steps aside while checkout is open and comes back
 * with the success step once the subscription goes through.
 */

type Step = "plans" | "checkout" | "done";

const WHY: Record<PaywallReason, (allowance: number) => string> = {
  ai_limit: (n) => `You’ve used all ${n} AI edits this month. Pro gives you ${PRO_AI_ALLOWANCE}.`,
  badge: () => "Remove the “Made with Folio” badge from your page.",
  stats: () => "See every view since you published, and exactly where each one came from.",
};

export function Paywall({
  open,
  onClose,
  reason,
  planId,
  allowance = DEFAULT_FREE_AI_ALLOWANCE,
}: {
  open: boolean;
  onClose: () => void;
  reason: PaywallReason;
  /** The Pro plan's Clerk id (`proPlanId()`). Null when Billing isn't set up: the button goes to /pricing. */
  planId: string | null;
  /** The Free allowance, for the `ai_limit` line. */
  allowance?: number;
}) {
  const clerk = useClerk();
  const router = useRouter();
  const [step, setStep] = useState<Step>("plans");
  const stepRef = useRef<Step>("plans");
  const subscribed = useRef(false);

  const go = (next: Step) => {
    stepRef.current = next;
    setStep(next);
  };

  // Each opening starts on the plans and counts once (a ref, so Strict Mode's second effect run doesn't count).
  const shownFor = useRef(false);
  useEffect(() => {
    if (!open) {
      shownFor.current = false;
      return;
    }
    if (shownFor.current) return;
    shownFor.current = true;
    subscribed.current = false;
    stepRef.current = "plans";
    setStep("plans");
    track("paywall_shown", { reason });
  }, [open, reason]);

  const close = () => {
    // Closing for checkout is the dialog stepping aside, not the user leaving.
    if (stepRef.current === "checkout") return;
    if (stepRef.current === "done") router.refresh();
    onClose();
  };

  // Clerk shows its own confirmation in the drawer; ours comes back when the drawer closes.
  const onSubscribed = async () => {
    subscribed.current = true;
    // The session token carries the plan: refresh it so `has({ plan })` sees Pro right away,
    // then re-render the page underneath (edits left, stats) and send `subscription_started`.
    await clerk.session?.reload().catch(() => {});
    router.refresh();
  };

  const onCheckoutClosed = () => {
    if (subscribed.current) {
      go("done");
      return;
    }
    // They left checkout without paying.
    go("plans");
    onClose();
  };

  return (
    <Dialog open={open && step !== "checkout"} onClose={close} label={step === "done" ? "You’re on Pro" : "Upgrade to Pro"}>
      {step === "done" ? (
        <div className="py-2.5 text-center">
          <div className="mx-auto mb-4 grid size-16 place-items-center rounded-full bg-lime/15 text-[28px] text-lime shadow-[0_0_40px_-6px_rgba(214,247,107,.5)]">
            ✓
          </div>
          <h2 className={`${dlg.h2} pr-0`}>
            You’re on <em>Pro.</em>
          </h2>
          <p className={dlg.sub}>
            {PRO_AI_ALLOWANCE} AI edits a month, your full visitor history and no badge are unlocked.
          </p>
          <button type="button" className={dlg.lime} onClick={close} autoFocus>
            Done
          </button>
        </div>
      ) : (
        <>
          <h2 className={dlg.h2}>
            Upgrade to <em>Pro</em>
          </h2>
          <p className={dlg.sub}>{WHY[reason](allowance)}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Plan
              name="Free"
              tag="Current"
              price="$0"
              items={["Unlimited one-page sites", `${allowance} AI edits a month`, `${FREE_STATS_DAYS} days of visitor stats`, "Folio badge"]}
            />
            <Plan
              pro
              name="Pro"
              tag="Most popular"
              price="$9"
              per="a month"
              items={[`${PRO_AI_ALLOWANCE} AI edits a month`, "Full visitor history, by source", "No badge"]}
            />
          </div>
          <div className="mt-5">
            {planId ? (
              <CheckoutButton
                planId={planId}
                planPeriod="month"
                for="user"
                onSubscriptionComplete={onSubscribed}
                checkoutProps={{ onClose: onCheckoutClosed }}
              >
                <button
                  type="button"
                  className={`${dlg.lime} w-full`}
                  onClick={() => {
                    track("checkout_started", { from: "paywall" });
                    go("checkout");
                  }}
                >
                  Continue to checkout
                </button>
              </CheckoutButton>
            ) : (
              <Link href="/pricing?from=paywall" className={`${dlg.lime} w-full`}>
                See plans
              </Link>
            )}
          </div>
          <p className="m-0 mt-3 text-center text-[12px] text-studio-muted">Cancel anytime. Payments by Clerk and Stripe.</p>
        </>
      )}
    </Dialog>
  );
}

function Plan({
  name,
  tag,
  price,
  per,
  items,
  pro = false,
}: {
  name: string;
  tag: string;
  price: string;
  per?: string;
  items: string[];
  pro?: boolean;
}) {
  return (
    <div
      className={`rounded-[18px] border p-4.5 ${
        pro
          ? "border-lime/45 bg-[radial-gradient(80%_60%_at_90%_0%,rgba(47,162,90,.45),transparent_60%),rgba(20,83,44,.4)]"
          : "border-white/10 bg-white/2"
      }`}
    >
      <b className="text-[15px]">{name}</b>
      <span
        className={`ml-1.5 inline-block rounded-full px-2.25 py-0.5 text-[11.5px] ${
          pro ? "bg-lime text-ink" : "bg-white/8 text-[#BFD3C5]"
        }`}
      >
        {tag}
      </span>
      <div className="mt-1.5 mb-2.5 font-serif text-[36px] leading-[1.1]">
        {price}
        {per && <small className="ml-1 font-sans text-[13px] text-studio-muted">{per}</small>}
      </div>
      <ul className="m-0 grid list-none gap-1.75 p-0 text-[13.5px] text-[#BFD3C5]">
        {items.map((item) => (
          <li key={item}>
            <span aria-hidden="true" className={`mr-2 ${pro ? "text-lime" : "text-glow"}`}>
              ✓
            </span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
