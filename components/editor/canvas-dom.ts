import type { ImageKind } from "@/lib/images/rules";
import type { TextAlign } from "@/lib/site/edits";
import { elementAt, elementLabel, pathOf } from "@/lib/site/element-edit";
import { hasImage, imageKindOf, SPOT_SELECTOR } from "@/lib/site/images";

/**
 * The canvas iframe's document, as the editor sees it: which element a pointer
 * is on, where it is, and what the toolbar should show for it.
 *
 * The iframe is sandboxed without scripts, so all of this runs in the editor's
 * window. Its elements belong to another window, so nothing here uses
 * `instanceof`.
 */

export type TargetKind = "text" | "image" | "section";

/** Something selectable on the canvas: a section, or an element in one (by path). */
export type Target = { sectionId: string; path: number[] | null; kind: TargetKind };

export const SECTION_ATTR = "data-folio-section";
/** Editor-only placeholders on the canvas (a section being written, or one to try again). Never saved. */
export const SLOT_ATTR = "data-folio-slot";
/** Set briefly on a new section's first element so it fades in. */
export const NEW_ATTR = "data-folio-new";

/** Styles for the placeholders, drawn with the site's own theme variables so they sit naturally on the page. */
const SLOT_CSS = `[${SLOT_ATTR}]{display:block;margin:28px;padding:56px 24px;border:1.5px dashed color-mix(in srgb,var(--site-fg) 20%,transparent);border-radius:18px;text-align:center;font:500 15px/1.5 system-ui,-apple-system,sans-serif;color:var(--site-muted);background:color-mix(in srgb,var(--site-surface) 70%,transparent)}
[${SLOT_ATTR}] b{color:var(--site-fg);font-weight:600}
[${SLOT_ATTR}] small{display:block;margin-top:4px;font-size:13px;font-weight:400}
[${SLOT_ATTR}][data-state=writing],[${SLOT_ATTR}][data-state=planning]{animation:folio-pulse 1.1s ease-in-out infinite alternate}
[${SLOT_ATTR}] button{margin:16px 4px 0;padding:8px 16px;border-radius:999px;border:1px solid var(--site-fg);font:600 13.5px/1 system-ui,-apple-system,sans-serif;cursor:pointer;background:var(--site-fg);color:var(--site-bg)}
[${SLOT_ATTR}] button+button{background:transparent;color:var(--site-fg);border-color:color-mix(in srgb,var(--site-fg) 25%,transparent)}
@keyframes folio-pulse{to{opacity:.55}}
@media (prefers-reduced-motion:no-preference){[${NEW_ATTR}]{animation:folio-in .7s ease-out both}}
@keyframes folio-in{from{opacity:0;transform:translateY(14px)}}`;

export const sameTarget = (a: Target | null, b: Target | null) =>
  a === b ||
  (!!a && !!b && a.sectionId === b.sectionId && a.kind === b.kind && (a.path ?? []).join() === (b.path ?? []).join());

export const targetKey = (t: Target) => `${t.sectionId}:${t.kind}:${(t.path ?? []).join(".")}`;

/**
 * The editor-only document the canvas starts from. Sections, CSS, theme and
 * fonts are filled in by the editor. `display: contents` keeps the section
 * wrappers out of the layout, so the page looks exactly as published.
 */
export const CANVAS_SHELL = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link id="folio-fonts" rel="stylesheet">
<style id="folio-css"></style><style id="folio-theme"></style>
<style>[${SECTION_ATTR}]{display:contents}body.folio-edit [${SECTION_ATTR}] *{cursor:pointer}body.folio-edit [contenteditable]{cursor:text;outline:none}
${SLOT_CSS}</style>
</head><body><main id="folio-main"></main></body></html>`;

const TEXT_SELECTOR = "h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,a,span,strong,em";
const INLINE = new Set(["SPAN", "STRONG", "EM"]);
const BLOCK = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "LI", "BLOCKQUOTE", "FIGCAPTION"]);
/** Blocks a link is part of the running text of. A link in a list item is its own thing. */
const PROSE = new Set(["H1", "H2", "H3", "H4", "H5", "H6", "P", "BLOCKQUOTE", "FIGCAPTION"]);

export const isElement = (node: unknown): node is Element =>
  !!node && typeof node === "object" && (node as Node).nodeType === 1;

const hasText = (el: Element) => !!el.textContent?.trim();

/**
 * The text element a click on `start` means: the whole heading or paragraph
 * rather than an `<em>` inside it, a link on its own, or a plain `<div>` that
 * holds only text.
 */
function textElementFor(start: Element, wrapper: Element): Element | null {
  if (start.tagName === "DIV" && start.childElementCount === 0 && hasText(start)) return start;
  let cur = start.closest(TEXT_SELECTOR);
  if (!cur || cur === wrapper || !wrapper.contains(cur)) return null;
  for (;;) {
    const parent: Element | null = cur.parentElement;
    if (!parent || parent === wrapper) break;
    const climb =
      (INLINE.has(cur.tagName) && (INLINE.has(parent.tagName) || parent.tagName === "A" || BLOCK.has(parent.tagName))) ||
      (cur.tagName === "A" && PROSE.has(parent.tagName));
    if (!climb) break;
    cur = parent;
  }
  return hasText(cur) ? cur : null;
}

/** What a pointer on `node` selects: an image or a spot for one, a text element, or else its section. */
export function targetAt(node: EventTarget | null): { target: Target; el: Element } | null {
  if (!isElement(node)) return null;
  const wrapper = node.closest(`[${SECTION_ATTR}]`);
  const sectionId = wrapper?.getAttribute(SECTION_ATTR);
  if (!wrapper || !sectionId) return null;

  if (node.tagName === "IMG") {
    const path = pathOf(wrapper, node);
    if (path) return { target: { sectionId, path, kind: "image" }, el: node };
  }
  // A spot for a photo is an image to upload into, even where it shows initials.
  const spot = node.closest(SPOT_SELECTOR);
  if (spot && spot !== wrapper && wrapper.contains(spot)) {
    const path = pathOf(wrapper, spot);
    if (path) return { target: { sectionId, path, kind: "image" }, el: spot };
  }
  const text = textElementFor(node, wrapper);
  const path = text && pathOf(wrapper, text);
  if (text && path) return { target: { sectionId, path, kind: "text" }, el: text };
  return { target: { sectionId, path: null, kind: "section" }, el: wrapper };
}

/**
 * Every text element and image on the canvas that a click would select, in
 * page order, for moving the selection with the keyboard. Only what is shown.
 */
export function selectableTargets(doc: Document): { target: Target; el: Element }[] {
  const out: { target: Target; el: Element }[] = [];
  const seen = new Set<string>();
  for (const el of doc.querySelectorAll(`[${SECTION_ATTR}] *`)) {
    const hit = targetAt(el);
    if (!hit || hit.el !== el || hit.target.kind === "section") continue;
    const key = targetKey(hit.target);
    if (seen.has(key) || !rectOf(el)) continue;
    seen.add(key);
    out.push(hit);
  }
  return out;
}

export function liveElement(doc: Document, target: Target): Element | null {
  const wrapper = doc.querySelector(`[${SECTION_ATTR}="${CSS.escape(target.sectionId)}"]`);
  if (!wrapper) return null;
  return target.path ? elementAt(wrapper, target.path) : wrapper;
}

export type Box = { left: number; top: number; width: number; height: number };

/** An element's box in the iframe's viewport. A section wrapper has no box, so it's the union of its children's. */
export function rectOf(el: Element): Box | null {
  const rects = el.hasAttribute(SECTION_ATTR)
    ? [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width || r.height)
    : [el.getBoundingClientRect()].filter((r) => r.width || r.height);
  if (!rects.length) return null;
  const left = Math.min(...rects.map((r) => r.left));
  const top = Math.min(...rects.map((r) => r.top));
  const right = Math.max(...rects.map((r) => r.right));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  return { left, top, width: right - left, height: bottom - top };
}

/** What the floating toolbar shows for a text or image element. */
export type ElementInfo = {
  label: string;
  bold: boolean;
  italic: boolean;
  align: TextAlign;
  /** Alignment only shows on block elements, where it does something. */
  canAlign: boolean;
  /** The element's link, or its only link inside. Null when there's none to edit. */
  href: string | null;
  /** For an image or a spot for one: which kind, and whether it shows an image yet. */
  image: { kind: ImageKind; filled: boolean } | null;
};

export function elementInfo(el: Element, kind: TargetKind): ElementInfo {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  const align = style?.textAlign === "center" ? "center" : style?.textAlign === "right" || style?.textAlign === "end" ? "right" : "left";
  const links = el.tagName === "A" ? [el] : [...el.querySelectorAll("a")];
  return {
    label: elementLabel(el),
    bold: Number(style?.fontWeight ?? 400) >= 600,
    italic: style?.fontStyle === "italic",
    align,
    canAlign: style?.display === "block" || style?.display === "list-item",
    href: links.length === 1 ? (links[0].getAttribute("href") ?? "") : null,
    image: kind === "image" ? { kind: imageKindOf(el), filled: hasImage(el) } : null,
  };
}
