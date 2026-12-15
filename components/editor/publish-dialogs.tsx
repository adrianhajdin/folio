"use client";

import { useState } from "react";
import { Dialog, dlg } from "./dialog";
import { displayUrl, SlugField, useOrigin, type SlugStatus } from "./slug-field";

/**
 * The first publish: claim the link's name, then publish (the prototype's
 * "Claim your link"). `onPublish` resolves with a message when it failed.
 */
export function ClaimDialog({
  open,
  onClose,
  siteId,
  suggestion,
  onPublish,
}: {
  open: boolean;
  onClose: () => void;
  siteId: string;
  suggestion: string;
  onPublish: (slug: string) => Promise<string | null>;
}) {
  return (
    <Dialog open={open} onClose={onClose} label="Claim your link">
      <ClaimForm siteId={siteId} suggestion={suggestion} onPublish={onPublish} />
    </Dialog>
  );
}

function ClaimForm({ siteId, suggestion, onPublish }: { siteId: string; suggestion: string; onPublish: (slug: string) => Promise<string | null> }) {
  const [value, setValue] = useState(suggestion);
  const [status, setStatus] = useState<SlugStatus>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = status.kind === "free" && !busy;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (status.kind !== "free" || busy) return;
        setBusy(true);
        setError(null);
        const failed = await onPublish(status.slug);
        setBusy(false);
        if (failed) setError(failed);
      }}
    >
      <h2 className={dlg.h2}>Claim your link</h2>
      <p className={dlg.sub}>This is where people will find you. You can change it later in settings.</p>
      <SlugField
        siteId={siteId}
        value={value}
        onChange={(v) => {
          setValue(v);
          setError(null);
        }}
        current={null}
        status={status}
        onStatus={setStatus}
        autoFocus
      />
      {error && (
        <p role="alert" className={`${dlg.help} ${dlg.bad}`}>
          {error}
        </p>
      )}
      <div className="mt-[22px]">
        <button type="submit" className={`${dlg.lime} w-full`} disabled={!ready} aria-busy={busy}>
          {busy ? "Publishing…" : "Publish my site"}
        </button>
      </div>
    </form>
  );
}

/** After going live: the link, ready to copy or open. */
export function LiveDialog({
  open,
  onClose,
  slug,
  onRemoveBadge,
}: {
  open: boolean;
  onClose: () => void;
  slug: string | null;
  /** Free only: opens the paywall to remove the "Made with Folio" badge. */
  onRemoveBadge?: () => void;
}) {
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const url = origin && slug ? `${origin}/s/${slug}` : "";

  return (
    <Dialog open={open} onClose={onClose} label="Your site is live">
      <h2 className={dlg.h2}>
        Your site is <em>live.</em>
      </h2>
      <p className={dlg.sub}>Anyone with the link can see it. Changes go live when you publish again.</p>
      <div className="flex gap-2 max-sm:flex-col">
        <input className={dlg.input} readOnly value={url} aria-label="Your link" onFocus={(e) => e.currentTarget.select()} />
        <button
          type="button"
          className={dlg.lime}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(url);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            } catch {
              // Clipboard blocked: the link is selected in the box instead.
            }
          }}
        >
          {copied ? "Copied ✓" : "Copy link"}
        </button>
      </div>
      <div className="mt-[22px] flex flex-wrap items-center justify-between gap-3 border-t border-white/[.08] pt-4 text-studio-muted">
        <span className="min-w-0 truncate">{slug ? displayUrl(origin, slug) : ""}</span>
        <a href={url} target="_blank" rel="noopener noreferrer" className={dlg.btn}>
          View site ↗
        </a>
      </div>
      {onRemoveBadge && (
        <p className="m-0 mt-3 text-[12.5px] text-studio-muted">
          Your page shows a small “Made with Folio” badge.{" "}
          <button type="button" onClick={onRemoveBadge} className="font-medium text-lime underline-offset-2 hover:underline">
            Remove it with Pro
          </button>
        </p>
      )}
    </Dialog>
  );
}
