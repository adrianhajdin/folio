"use client";

import { useEffect, useSyncExternalStore } from "react";
import { checkSlugFree } from "@/lib/site/publish-api";
import { checkSlug, slugFromInput } from "@/lib/site/slug";
import { dlg } from "./dialog";

/** Where Folio is running, e.g. https://folio.site. Null while rendering on the server. */
export function useOrigin(): string | null {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => null,
  );
}

/** `folio.site/s/maya`, for showing a link without its https://. */
export const displayUrl = (origin: string | null, slug: string) =>
  `${origin ? new URL(origin).host : ""}/s/${slug}`;

export type SlugStatus =
  | { kind: "idle" }
  | { kind: "checking" }
  /** Free for this site. */
  | { kind: "free"; slug: string }
  /** What the site already has. */
  | { kind: "current"; slug: string }
  | { kind: "bad"; message: string };

/** How long typing must pause before asking the server. */
const CHECK_DELAY_MS = 300;

/**
 * The prototype's "Claim your link" field: `host/s/` and the name, checked
 * live. Only a–z, 0–9 and hyphens can be typed; whether the name is free is
 * asked of the server once typing pauses.
 */
export function SlugField({
  siteId,
  value,
  onChange,
  current,
  status,
  onStatus,
  id = "slug",
  autoFocus,
}: {
  siteId: string;
  value: string;
  onChange: (value: string) => void;
  /** The site's name now, if it has one. */
  current: string | null;
  status: SlugStatus;
  onStatus: (status: SlugStatus) => void;
  id?: string;
  autoFocus?: boolean;
}) {
  const origin = useOrigin();

  useEffect(() => {
    const local = checkSlug(value);
    if (!local.ok) {
      onStatus(value ? { kind: "bad", message: local.message } : { kind: "idle" });
      return;
    }
    if (local.slug === current) {
      onStatus({ kind: "current", slug: local.slug });
      return;
    }
    onStatus({ kind: "checking" });
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const result = await checkSlugFree(siteId, local.slug, abort.signal);
        if (abort.signal.aborted) return;
        if (!result.ok) onStatus({ kind: "bad", message: result.message });
        else onStatus(result.free ? { kind: "free", slug: result.slug } : { kind: "bad", message: `${displayUrl(origin, result.slug)} is taken. Try another.` });
      } catch {
        // Aborted: a newer value is being checked.
      }
    }, CHECK_DELAY_MS);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [value, current, siteId, onStatus, origin]);

  const host = origin ? new URL(origin).host : "";
  const helpId = `${id}-help`;
  return (
    <div>
      <div className={dlg.affix}>
        <span className={dlg.affixLabel}>{host}/s/</span>
        <input
          id={id}
          value={value}
          onChange={(e) => onChange(slugFromInput(e.target.value))}
          autoFocus={autoFocus}
          aria-label="Your link name"
          aria-invalid={status.kind === "bad"}
          aria-describedby={helpId}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={30}
          className={`${dlg.input} rounded-none border-0 bg-transparent`}
        />
      </div>
      <p id={helpId} className={dlg.help} aria-live="polite">
        {status.kind === "checking" && "Checking…"}
        {status.kind === "free" && <span className={dlg.ok}>{displayUrl(origin, status.slug)} is available.</span>}
        {status.kind === "current" && <span>This is your link now.</span>}
        {status.kind === "bad" && <span className={dlg.bad}>{status.message}</span>}
        {status.kind === "idle" && "3–30 characters: a–z, 0–9 and hyphens."}
      </p>
    </div>
  );
}
