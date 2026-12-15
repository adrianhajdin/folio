"use client";

import { useAuth } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Template } from "@/lib/analytics/events";
import { pill } from "@/components/pill";
import { claimPendingPrompt, clearPendingPrompt, markPendingPromptTried, PENDING_PROMPT_KEY, readPendingPrompt } from "@/lib/pending-prompt";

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

/**
 * On the dashboard: a prompt waiting from the landing page goes straight to
 * the editor, which builds the site from it. Without one, shows `children`
 * (the list of sites). If the editor already tried that prompt and the build
 * didn't finish, shows the sites with the prompt offered above them instead,
 * so a failed build never keeps anyone from their sites.
 */
export function SiteComing({ children }: { children: ReactNode }) {
  const { isLoaded, userId } = useAuth();
  const router = useRouter();
  // Until Clerk knows who is signed in, show nothing rather than someone else's prompt.
  const getSnapshot = useCallback(
    () => (isLoaded && userId ? JSON.stringify(readPendingPrompt(userId)) : undefined),
    [isLoaded, userId],
  );
  const raw = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const pending = useMemo(() => (raw === undefined ? undefined : (JSON.parse(raw) as ReturnType<typeof readPendingPrompt>)), [raw]);

  // The first account to open a prompt written before sign-up owns it from then on.
  useEffect(() => {
    if (!userId || !pending || pending.tried) return;
    if (pending.ownerId === null) claimPendingPrompt(userId);
    router.replace("/editor/new");
  }, [userId, pending, router]);

  // On the server, and until Clerk loads, there's no prompt to know of: show the sites.
  if (!pending) return children;

  if (pending.tried) {
    return (
      <>
        <aside
          aria-label="Your site from the landing page"
          className="mx-auto mt-8 flex w-full flex-wrap items-center gap-x-6 gap-y-3 rounded-[18px] border border-line bg-white p-[18px] shadow-[0_18px_40px_-34px_rgba(16,70,34,.5)]"
        >
          <div className="min-w-0 flex-1 basis-[280px]">
            <p className="m-0 font-semibold">Your site from the landing page isn’t built yet.</p>
            <p className="m-0 mt-1 line-clamp-1 text-[13.5px] text-muted">“{pending.prompt}”</p>
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" className={pill("light", { size: "sm" })} onClick={() => clearPendingPrompt()}>
              Dismiss
            </button>
            <button
              type="button"
              className={pill("green", { size: "sm" })}
              onClick={() => {
                markPendingPromptTried(false);
                router.push("/editor/new");
              }}
            >
              Build it now
            </button>
          </div>
        </aside>
        {children}
      </>
    );
  }

  // A prompt is waiting: on the way to the editor.
  return (
    <section className="mx-auto w-full max-w-[680px] py-14 md:py-20" aria-busy="true">
      <span className="text-[13px] font-semibold tracking-[.02em] text-green">You’re in</span>
      <h1 className="mt-3 mb-4 font-serif text-[clamp(36px,5vw,52px)] leading-[1.05] font-normal tracking-[-.018em]">
        Your site is <em className="text-green italic">coming.</em>
      </h1>
      <p className="mb-8 max-w-[34em] text-muted">Opening the editor. Folio will design your page from what you wrote.</p>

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
    </section>
  );
}
