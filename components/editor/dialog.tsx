"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * The prototype's dialog (`.fz-modal` / `.fz-dlg` in docs/prototype/editor.html),
 * on a native <dialog>: it keeps focus inside, closes on Escape, and returns
 * focus to what opened it. Clicking the dimmed backdrop closes it too.
 * Its content only mounts while open, so each opening starts fresh.
 */
export function Dialog({
  open,
  onClose,
  label,
  children,
}: {
  open: boolean;
  onClose: () => void;
  /** Read out when it opens. Usually the heading's text. */
  label: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto max-h-[92vh] w-[min(640px,calc(100%-32px))] overflow-auto rounded-[22px] border border-white/[.12] bg-[linear-gradient(180deg,#0E2617,#0A1D11)] p-0 text-[14px] leading-[1.5] text-studio-ink shadow-[0_40px_90px_-30px_rgba(0,0,0,.9),0_0_80px_-40px_rgba(71,224,123,.5)] [color-scheme:dark] backdrop:bg-[rgba(2,8,4,.62)] backdrop:backdrop-blur-[6px]"
    >
      {open && (
        <div className="relative p-[22px] sm:p-7">
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute top-4 right-4 grid size-8 place-items-center rounded-full bg-white/[.08] text-[14px] text-studio-ink hover:bg-white/[.14]"
          >
            ✕
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}

/** Pieces of the prototype's dialog styles, shared by every dialog. */
export const dlg = {
  h2: "m-0 mb-1.5 pr-10 font-serif text-[34px] leading-[1.1] font-normal tracking-[-.015em] [&_em]:text-night-highlight [&_em]:italic",
  sub: "m-0 mb-5 text-studio-muted",
  h4: "m-0 mt-[22px] mb-2.5 text-[14px] font-semibold",
  input:
    "min-w-0 flex-1 rounded-xl border border-white/[.14] bg-black/30 px-[13px] py-[11px] text-[14px] text-studio-ink outline-0 placeholder:text-[#6E8576] focus:border-lime/60",
  affix: "flex min-w-0 flex-1 overflow-hidden rounded-xl border border-white/[.14] bg-black/30 focus-within:border-lime/60",
  affixLabel: "flex shrink-0 items-center border-r border-white/[.08] px-[13px] text-studio-muted",
  help: "m-0 mt-2 text-[12.5px] text-studio-muted",
  btn: "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-white/[.14] bg-white/[.04] px-[18px] py-2.5 text-[14px] font-medium text-studio-ink no-underline hover:border-lime/50 disabled:cursor-default disabled:opacity-50 disabled:hover:border-white/[.14]",
  lime: "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-lime bg-lime px-[18px] py-2.5 text-[14px] font-semibold text-ink no-underline shadow-[0_10px_30px_-12px_rgba(214,247,107,.7)] disabled:cursor-default disabled:opacity-50 disabled:shadow-none",
  danger:
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-danger/50 bg-danger/[.08] px-[18px] py-2.5 text-[14px] font-medium text-danger hover:border-danger disabled:cursor-default disabled:opacity-50",
  ok: "text-glow",
  bad: "text-danger",
} as const;
