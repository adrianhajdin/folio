"use client";

import { useMemo } from "react";
import { findHiddenElements, type HiddenElement } from "@/lib/site/element-edit";
import type { Section } from "@/lib/site/types";
import { DownIcon, UpIcon } from "./icons";

export type SectionCommand =
  | { type: "toggle-hidden"; id: string }
  | { type: "move"; id: string; by: -1 | 1 }
  | { type: "duplicate"; id: string }
  | { type: "delete"; id: string }
  | { type: "select"; id: string }
  | { type: "show-element"; element: HiddenElement };

const rowBtn =
  "grid h-7 min-w-[26px] shrink-0 place-items-center rounded-[7px] border border-studio-line-2 bg-white/[.03] px-1.5 text-[12px] text-studio-ink hover:border-lime/45 disabled:cursor-default disabled:opacity-30 disabled:hover:border-studio-line-2";

/** The Sections tab: show/hide, reorder, duplicate and delete, plus anything hidden with the toolbar. */
export function SectionsPanel({ sections, onCommand }: { sections: readonly Section[]; onCommand: (c: SectionCommand) => void }) {
  const hiddenElements = useMemo(() => findHiddenElements(sections), [sections]);

  if (!sections.length) {
    return (
      <p className="m-0 px-4 py-6 text-[12px] text-studio-muted">
        This page has no sections yet. Once the agent can write them, describe one below and it appears here.
      </p>
    );
  }

  return (
    <>
      <p className="m-0 px-4 py-3 text-[12px] text-studio-muted">Show, hide and reorder the parts of your page.</p>
      <ul className="m-0 list-none p-0">
        {sections.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1 border-b border-studio-line py-[9px] pr-3 pl-4">
            <button
              type="button"
              onClick={() => onCommand({ type: "select", id: s.id })}
              disabled={s.hidden}
              title={s.name}
              className={`mr-1 min-w-0 flex-1 truncate text-left font-medium enabled:hover:text-lime ${s.hidden ? "line-through opacity-45" : ""}`}
            >
              {s.name}
            </button>
            <button type="button" className={rowBtn} onClick={() => onCommand({ type: "toggle-hidden", id: s.id })}>
              {s.hidden ? "Show" : "Hide"}
            </button>
            <button type="button" className={rowBtn} disabled={i === 0} aria-label={`Move ${s.name} up`} onClick={() => onCommand({ type: "move", id: s.id, by: -1 })}>
              <UpIcon className="size-3.5" />
            </button>
            <button
              type="button"
              className={rowBtn}
              disabled={i === sections.length - 1}
              aria-label={`Move ${s.name} down`}
              onClick={() => onCommand({ type: "move", id: s.id, by: 1 })}
            >
              <DownIcon className="size-3.5" />
            </button>
            <button type="button" className={rowBtn} aria-label={`Duplicate ${s.name}`} title="Duplicate" onClick={() => onCommand({ type: "duplicate", id: s.id })}>
              ⧉
            </button>
            <button type="button" className={rowBtn} aria-label={`Delete ${s.name}`} title="Delete" onClick={() => onCommand({ type: "delete", id: s.id })}>
              ✕
            </button>
          </li>
        ))}
      </ul>

      <div className="p-4">
        <p className="m-0 pb-2 text-[12px] text-studio-muted">Add a section: describe it and the AI writes it.</p>
        <div className="flex gap-1.5">
          <input
            disabled
            placeholder="e.g. testimonials from two clients"
            aria-label="Describe a new section"
            className="min-w-0 flex-1 rounded-[9px] border border-studio-line-2 bg-black/25 px-2.5 py-[7px] text-studio-ink placeholder:text-[#6E8576] disabled:opacity-60"
          />
          <button type="button" disabled className="rounded-full bg-lime px-3 py-1.5 font-semibold text-ink disabled:opacity-40">
            Add
          </button>
        </div>
        <p className="m-0 pt-2 text-[11.5px] text-studio-muted">Coming soon, with the agent.</p>
      </div>

      {hiddenElements.length > 0 && (
        <>
          <p className="m-0 px-4 pt-4 pb-2 text-[12px] text-studio-muted">Hidden items</p>
          <ul className="m-0 list-none p-0">
            {hiddenElements.map((h) => (
              <li key={`${h.sectionId}:${h.path.join(".")}`} className="flex items-center gap-2 border-b border-studio-line px-4 py-[9px]">
                <span className="min-w-0 flex-1 truncate">
                  <b className="font-medium line-through opacity-45">{h.label}</b>
                  <span className="text-[11.5px] text-studio-muted"> · {h.sectionName}</span>
                </span>
                <button type="button" className={rowBtn} onClick={() => onCommand({ type: "show-element", element: h })}>
                  Show
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
