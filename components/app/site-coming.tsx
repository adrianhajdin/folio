"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { pill } from "@/components/pill";
import type { Template } from "@/lib/analytics/events";
import { claimPendingPrompt, PENDING_PROMPT_KEY, readPendingPrompt } from "@/lib/pending-prompt";

const TEMPLATE_LABELS: Record<Template, string> = {
  portfolio: "Portfolio",
  landing_page: "Landing page",
  link_page: "Link page",
};

// The prompt lives in localStorage, which the server can't see. Re-read it
// when another tab changes it (a prompt submitted or cleared elsewhere).
function subscribe(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === PENDING_PROMPT_KEY || event.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
const getServerSnapshot = () => undefined;

/** "Your site is coming": the prompt from the landing page, kept through sign-up. */
export function SiteComing() {
  const { isLoaded, userId } = useAuth();
  // Until Clerk knows who is signed in, show nothing rather than someone else's prompt.
  const getSnapshot = useCallback(
    () => (isLoaded && userId ? JSON.stringify(readPendingPrompt(userId)) : undefined),
    [isLoaded, userId],
  );
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pending = useMemo(() => (raw === undefined ? undefined : (JSON.parse(raw) as ReturnType<typeof readPendingPrompt>)), [raw]);

  // The first account to open a prompt written before sign-up owns it from then on.
  useEffect(() => {
    if (userId && pending && pending.ownerId === null) claimPendingPrompt(userId);
  }, [userId, pending]);

  if (pending === undefined) return null; // First paint on the server; the client fills it in at once.

  if (!pending) {
    return (
      <section className="mx-auto w-full max-w-[680px] py-14 text-center md:py-20">
        <span className="text-[13px] font-semibold tracking-[.02em] text-green">Your site</span>
        <h1 className="mt-3 mb-4 font-serif text-[clamp(36px,5vw,52px)] leading-[1.05] font-normal tracking-[-.018em]">
          Tell us what to <em className="text-green italic">build.</em>
        </h1>
        <p className="mx-auto mb-7 max-w-[30em] text-muted">
          Describe your site in a sentence or two, or paste your resume. Folio designs and writes it from there.
        </p>
        <Link href="/#prompt" className={pill("green")}>
          Describe your site <span aria-hidden="true">→</span>
        </Link>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-[680px] py-14 md:py-20">
      <span className="text-[13px] font-semibold tracking-[.02em] text-green">You’re in</span>
      <h1 className="mt-3 mb-4 font-serif text-[clamp(36px,5vw,52px)] leading-[1.05] font-normal tracking-[-.018em]">
        Your site is <em className="text-green italic">coming.</em>
      </h1>
      <p className="mb-8 max-w-[34em] text-muted">
        We kept what you wrote. Folio will design your page from it and write it section by section.
      </p>

      {/* .cx card from the prototype */}
      <figure className="m-0 rounded-[22px] border border-line bg-[linear-gradient(180deg,#ffffff_0%,#f7faf6_100%)] p-[22px] shadow-[inset_0_1px_0_#fff,0_24px_50px_-38px_rgba(16,70,34,.45)]">
        <figcaption className="mb-3 flex items-center gap-2 text-[13px] font-medium text-muted">
          What you asked for
          {pending.template && (
            <span className="rounded-full bg-green-soft px-[9px] py-[3px] text-[11.5px] font-medium text-green">
              {TEMPLATE_LABELS[pending.template]}
            </span>
          )}
        </figcaption>
        <blockquote className="m-0 max-h-[320px] overflow-auto text-[15.5px] leading-[1.6] whitespace-pre-wrap text-ink-2">
          {pending.prompt}
        </blockquote>
      </figure>

      <p className="mt-6 flex items-center gap-2 text-[13.5px] text-muted">
        <span className="size-[7px] shrink-0 rounded-full bg-lime shadow-[0_0_6px_var(--color-lime)]" aria-hidden="true" />
        Building from your description is coming soon. It’s saved in this browser until then.
      </p>
    </section>
  );
}
