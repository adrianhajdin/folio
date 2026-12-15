"use client";

import { useState } from "react";
import { ADMINS_ONLY, changeSiteSlug, type PublishState } from "@/lib/site/publish-api";
import { LIMITS, type PageInfo } from "@/lib/site/types";
import { Dialog, dlg } from "./dialog";
import { displayUrl, SlugField, useOrigin, type SlugStatus } from "./slug-field";

type Props = {
  open: boolean;
  onClose: () => void;
  siteId: string;
  /** The demo has no address and can't be published; only the link preview can be edited. */
  demo: boolean;
  state: PublishState;
  page: PageInfo;
  /** Saves title and description through the site functions. False if refused (the reason is shown as a toast). */
  onSavePage: (info: PageInfo) => boolean;
  onState: (state: PublishState) => void;
  /** Resolves with a message when it failed. */
  onUnpublish: () => Promise<string | null>;
  /** May rename and unpublish: false for a teammate on a team site who isn't an admin. */
  canManage: boolean;
};

/**
 * Site settings: the link's name, the title and description people see when
 * the link is shared, and unpublishing. The name and unpublishing take effect
 * at once; the title and description are part of the draft, so they go live
 * with the next publish, like every other change. On a team site, only admins
 * change the link or unpublish; everyone else sees the link and why.
 */
export function SettingsDialog(props: Props) {
  return (
    <Dialog open={props.open} onClose={props.onClose} label="Site settings">
      <h2 className={dlg.h2}>Site settings</h2>
      <p className={dlg.sub}>Your link, and how it looks when you share it.</p>
      {!props.demo && (props.canManage ? <AddressSection {...props} /> : <AddressReadOnly {...props} />)}
      <PreviewSection {...props} />
      {!props.demo && props.state.publishedAt && props.canManage && <UnpublishSection {...props} />}
    </Dialog>
  );
}

// Confirmations show inside the dialog: a toast would sit behind it (a modal dialog is drawn above everything).

function AddressSection({ siteId, state, onState }: Props) {
  const origin = useOrigin();
  const [value, setValue] = useState(state.slug ?? "");
  const [status, setStatus] = useState<SlugStatus>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const live = !!state.publishedAt;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (status.kind !== "free" || busy) return;
        setBusy(true);
        setError(null);
        const result = await changeSiteSlug(siteId, status.slug);
        setBusy(false);
        if (!result.ok) {
          setError(result.message);
          return;
        }
        onState(result.state);
        setDone(state.slug ? "Link changed. It works right away." : "Link claimed. It goes live when you publish.");
      }}
    >
      <h4 className={dlg.h4}>
        <label htmlFor="settings-slug">Your link</label>
      </h4>
      <div className="flex items-start gap-2 max-sm:flex-col max-sm:items-stretch">
        <div className="min-w-0 flex-1">
          <SlugField
            id="settings-slug"
            siteId={siteId}
            value={value}
            onChange={(v) => {
              setValue(v);
              setError(null);
              setDone(null);
            }}
            current={state.slug}
            status={status}
            onStatus={setStatus}
          />
        </div>
        <button type="submit" className={dlg.btn} disabled={status.kind !== "free" || busy}>
          {busy ? "Saving…" : state.slug ? "Change link" : "Claim"}
        </button>
      </div>
      {error && (
        <p role="alert" className={`${dlg.help} ${dlg.bad}`}>
          {error}
        </p>
      )}
      {done && status.kind === "current" && (
        <p role="status" className={`${dlg.help} ${dlg.ok}`}>
          {done}
        </p>
      )}
      {state.slug && status.kind === "free" && live && (
        <p className={dlg.help}>
          Your old link, {displayUrl(origin, state.slug)}, stops working as soon as you change it. Update it anywhere you’ve shared it.
        </p>
      )}
      {!state.slug && <p className={dlg.help}>Claim it now, or when you first publish. Nothing goes live until you publish.</p>}
    </form>
  );
}

/** The link for a teammate who isn't an admin: shown, not changeable. */
function AddressReadOnly({ state }: Props) {
  const origin = useOrigin();
  return (
    <div>
      <h4 className={dlg.h4}>Your link</h4>
      <p className="m-0 break-all">
        {state.slug ? <b className="font-semibold">{displayUrl(origin, state.slug)}</b> : <span className="text-studio-muted">No link yet.</span>}
      </p>
      <p className={dlg.help}>{ADMINS_ONLY}</p>
    </div>
  );
}

function PreviewSection({ state, page, onSavePage }: Props) {
  const origin = useOrigin();
  const [title, setTitle] = useState(page.title);
  const [description, setDescription] = useState(page.description);
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null);
  const unchanged = title.trim() === page.title && description.trim() === page.description;
  const host = state.slug ? displayUrl(origin, state.slug) : `${origin ? new URL(origin).host : ""}/s/your-name`;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (unchanged) return;
        setNote(
          onSavePage({ title, description })
            ? { ok: true, text: state.publishedAt ? "Saved. It goes live when you publish." : "Saved" }
            : { ok: false, text: "Couldn’t save right now. Wait for the agent to finish, then try again." },
        );
      }}
    >
      <h4 className={dlg.h4}>When your link is shared</h4>
      <div className="grid gap-3">
        <label className="grid gap-[5px] text-[12.5px] text-[#BFD3C5]">
          <span className="flex justify-between">
            Title <span className="text-studio-muted">{title.length}/{LIMITS.pageTitle}</span>
          </span>
          <input
            className={dlg.input}
            value={title}
            maxLength={LIMITS.pageTitle}
            onChange={(e) => {
              setTitle(e.target.value);
              setNote(null);
            }}
            placeholder="Maya Okafor, frontend engineer"
          />
        </label>
        <label className="grid gap-[5px] text-[12.5px] text-[#BFD3C5]">
          <span className="flex justify-between">
            Description <span className="text-studio-muted">{description.length}/{LIMITS.pageDescription}</span>
          </span>
          <textarea
            className={`${dlg.input} min-h-[76px] resize-y`}
            value={description}
            maxLength={LIMITS.pageDescription}
            onChange={(e) => {
              setDescription(e.target.value);
              setNote(null);
            }}
            placeholder="One or two sentences about you or what this page is for."
          />
        </label>
      </div>

      {/* The prototype's link preview card (.fz-og .meta). */}
      <div className="mt-3 max-w-[420px] overflow-hidden rounded-[14px] border border-[#E5E7E4] bg-[#F5F6F4] px-3.5 py-2.5 text-[13.5px] text-[#111]" aria-label="Link preview">
        <b className="block truncate">{title.trim() || "Untitled"}</b>
        {description.trim() && <span className="line-clamp-2 block text-[#333]">{description.trim()}</span>}
        <small className="block truncate text-[#666]">{host}</small>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="submit" className={dlg.btn} disabled={unchanged}>
          Save
        </button>
        {note ? (
          <span role="status" className={`text-[12.5px] ${note.ok ? dlg.ok : dlg.bad}`}>
            {note.text}
          </span>
        ) : (
          state.publishedAt && <span className="text-[12.5px] text-studio-muted">Goes live the next time you publish.</span>
        )}
      </div>
    </form>
  );
}

function UnpublishSection({ state, onUnpublish, onClose }: Props) {
  const origin = useOrigin();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const link = state.slug ? displayUrl(origin, state.slug) : "your link";

  return (
    <div className="mt-[22px] border-t border-white/[.08] pt-1">
      <h4 className={dlg.h4}>Unpublish</h4>
      {!confirming ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="m-0 max-w-[34em] text-studio-muted">Take your site offline. Your draft and your link stay, and you can publish again anytime.</p>
          <button type="button" className={dlg.danger} onClick={() => setConfirming(true)}>
            Unpublish
          </button>
        </div>
      ) : (
        <div role="alertdialog" aria-label="Unpublish your site?" className="rounded-xl border border-danger/40 bg-danger/[.06] p-3.5">
          <p className="m-0 mb-3">
            Take <b className="font-semibold break-all">{link}</b> offline? Visitors will see that the site isn’t live until you publish again.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={dlg.danger}
              disabled={busy}
              autoFocus
              onClick={async () => {
                setBusy(true);
                setError(null);
                const failed = await onUnpublish();
                setBusy(false);
                if (failed) setError(failed);
                else onClose();
              }}
            >
              {busy ? "Unpublishing…" : "Yes, unpublish"}
            </button>
            <button type="button" className={dlg.btn} disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </button>
          </div>
          {error && (
            <p role="alert" className={`${dlg.help} ${dlg.bad}`}>
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
