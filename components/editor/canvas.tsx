"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { googleFontsHref, type SiteFont } from "@/lib/site/fonts";
import { escapeHtml } from "@/lib/site/render";
import { themeToCss } from "@/lib/site/theme";
import type { Section, Theme } from "@/lib/site/types";
import {
  CANVAS_SHELL,
  elementInfo,
  isElement,
  liveElement,
  NEW_ATTR,
  rectOf,
  SECTION_ATTR,
  sameTarget,
  selectableTargets,
  SLOT_ATTR,
  targetAt,
  targetKey,
  type Box,
  type ElementInfo,
  type Target,
} from "./canvas-dom";
import { Toolbar, type ToolbarAction } from "./toolbar";

export type Device = "desktop" | "phone";

/**
 * Editor-only blocks between sections: the page being planned, a section being
 * written, or one that failed with "Try again". They are never part of the site.
 */
export type Placeholder = {
  key: string;
  /** The section it sits below, or null for the top of the page. */
  after: string | null;
  state: "empty" | "planning" | "writing" | "retrying" | "failed";
  /** The planned section's name. */
  label?: string;
};

export type PlaceholderAction = "retry" | "skip";

/** An image dropped onto the page: a file from the device, or one dragged in from another site. */
export type DroppedImage = { file: File } | { url: string };

/** The page's width in each preview, as in the prototype. Desktop is scaled down to fit. */
const PAGE_WIDTH: Record<Device, number> = { desktop: 1200, phone: 390 };
const PHONE_HEIGHT = 844;

type Props = {
  /** Every section; hidden ones stay off the canvas. */
  sections: readonly Section[];
  theme: Theme;
  css: string;
  device: Device;
  /** False in preview: no hover, no selection, and links to #anchors scroll. */
  interactive: boolean;
  selection: Target | null;
  /** Bump to scroll the selection into view. */
  reveal: number;
  onSelect: (target: Target | null) => void;
  /** Saves edited text. Returns false if it was rejected, so the canvas puts the old text back. */
  onCommitText: (target: Target, html: string) => boolean;
  onAction: (target: Target, action: ToolbarAction) => void;
  onUndo: () => void;
  onNotice: (message: string) => void;
  placeholders?: readonly Placeholder[];
  /** Scrolls a section (by id) or a placeholder (by key) into view whenever `n` changes. */
  follow?: { key: string; n: number } | null;
  onPlaceholderAction?: (key: string, action: PlaceholderAction) => void;
  /** The image or photo spot an upload is running for: its toolbar shows progress. */
  uploading?: Target | null;
  /** The agent is changing the page: text can't be edited in place until it's done. */
  locked?: boolean;
  onDropImage?: (target: Target, image: DroppedImage) => void;
};

type Live = Pick<
  Props,
  "interactive" | "selection" | "onSelect" | "onCommitText" | "onUndo" | "onNotice" | "onPlaceholderAction" | "onDropImage" | "locked"
> & {
  scale: number;
};
type Editing = { el: HTMLElement; finish: (save: boolean) => void };

/** What each wrapper was last filled with, so unchanged sections aren't re-parsed. */
const rendered = new WeakMap<Element, string>();
/** Canvas documents that have shown their first sections; later new sections fade in. */
const settled = new WeakSet<Document>();

function placeholderHtml(p: Placeholder): string {
  const name = `<b>${escapeHtml(p.label ?? "this section")}</b>`;
  switch (p.state) {
    case "empty":
      return "Your page will appear here.<small>Describe it in the chat and watch it build.</small>";
    case "planning":
      return "Planning your page…<small>Who it’s for, the look, and the sections it needs.</small>";
    case "writing":
      return `Writing ${name}…`;
    case "retrying":
      return `Trying ${name} again…`;
    case "failed":
      return `I couldn’t write ${name}.<br><button type="button" data-folio-action="retry">Try again</button><button type="button" data-folio-action="skip">Skip it</button>`;
  }
}

type Block = { key: string; attr: string; html: string; state?: string };

/**
 * Puts the visible sections and placeholders into the canvas in order, touching
 * only what changed. `beforeReplace` runs for each wrapper about to be refilled
 * or removed.
 */
function renderSections(
  doc: Document,
  sections: readonly Section[],
  placeholders: readonly Placeholder[],
  beforeReplace: (wrapper: Element) => void,
) {
  const main = doc.getElementById("folio-main");
  if (!main) return;

  const below = (after: string | null): Block[] =>
    placeholders
      .filter((p) => p.after === after)
      .map((p) => ({ key: p.key, attr: SLOT_ATTR, html: placeholderHtml(p), state: p.state }));
  const ids = new Set(sections.map((s) => s.id));
  const blocks: Block[] = [
    ...below(null),
    ...sections.flatMap((s) => [{ key: s.id, attr: SECTION_ATTR, html: s.html }, ...below(s.id)]),
    // Below a section that is gone or hidden: keep it on the page, at the end.
    ...placeholders
      .filter((p) => p.after !== null && !ids.has(p.after))
      .map((p) => ({ key: p.key, attr: SLOT_ATTR, html: placeholderHtml(p), state: p.state })),
  ];

  const keyOf = (w: Element) => (w.getAttribute(SECTION_ATTR) ?? w.getAttribute(SLOT_ATTR)) as string;
  const existing = new Map([...main.children].map((w) => [`${w.hasAttribute(SLOT_ATTR) ? "p" : "s"}:${keyOf(w)}`, w]));
  const animate = settled.has(doc);
  let prev: Element | null = null;
  for (const block of blocks) {
    const mapKey = `${block.attr === SLOT_ATTR ? "p" : "s"}:${block.key}`;
    let wrapper = existing.get(mapKey);
    existing.delete(mapKey);
    const isNew = !wrapper;
    if (!wrapper) {
      wrapper = doc.createElement("div");
      wrapper.setAttribute(block.attr, block.key);
    }
    if (block.state) wrapper.setAttribute("data-state", block.state);
    // Saved HTML is already clean, and the iframe can't run scripts either way.
    if (rendered.get(wrapper) !== block.html) {
      if (!isNew) beforeReplace(wrapper);
      wrapper.innerHTML = block.html;
      rendered.set(wrapper, block.html);
    }
    const slot: Element | null = prev ? prev.nextElementSibling : main.firstElementChild;
    if (slot !== wrapper) main.insertBefore(wrapper, slot);
    prev = wrapper;

    const first = wrapper.firstElementChild;
    if (isNew && animate && block.attr === SECTION_ATTR && first) {
      first.setAttribute(NEW_ATTR, "");
      setTimeout(() => first.removeAttribute(NEW_ATTR), 900);
    }
  }
  for (const stale of existing.values()) {
    beforeReplace(stale);
    stale.remove();
  }
  settled.add(doc);
}

const NONE: readonly Placeholder[] = [];

const boxStyle = (b: Box) => ({ left: b.left, top: b.top, width: b.width, height: b.height });

/**
 * The center canvas: the page in a sandboxed iframe (no scripts; same origin
 * so the editor can read and outline its elements), with hover and selection
 * outlines, the floating toolbar, and text editing in place.
 */
export function Canvas(props: Props) {
  const { sections, theme, css, device, interactive, selection, reveal, onAction, placeholders = NONE, follow } = props;
  const canvasRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const docRef = useRef<Document | null>(null);
  const hoverRef = useRef<Target | null>(null);
  const editingRef = useRef<Editing | null>(null);
  const live = useRef<Live | null>(null);
  const raf = useRef(0);

  const [doc, setDoc] = useState<Document | null>(null);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const [boxes, setBoxes] = useState<{ hover: Box | null; sel: Box | null }>({ hover: null, sel: null });
  const [info, setInfo] = useState<ElementInfo | null>(null);
  const [editing, setEditing] = useState(false);

  // Fit the page into the canvas: desktop scales down, phone keeps a phone's size.
  const narrow = area.width < 600;
  const padX = narrow ? 12 : 32;
  const padTop = narrow ? 14 : 28;
  const padBottom = narrow ? 20 : 48;
  const pageWidth = PAGE_WIDTH[device];
  const scale = Math.max(0.25, Math.min(1, (area.width - padX * 2) / pageWidth));
  const fitHeight = Math.max(240, (area.height - padTop - padBottom) / scale);
  const pageHeight = device === "phone" ? Math.min(fitHeight, PHONE_HEIGHT) : fitHeight;

  useLayoutEffect(() => {
    live.current = {
      interactive,
      selection,
      scale,
      onSelect: props.onSelect,
      onCommitText: props.onCommitText,
      onUndo: props.onUndo,
      onNotice: props.onNotice,
      onPlaceholderAction: props.onPlaceholderAction,
      onDropImage: props.onDropImage,
      locked: props.locked,
    };
  });

  /** Reads element boxes from the iframe and turns them into canvas pixels. */
  const measure = useCallback(() => {
    const d = docRef.current;
    const l = live.current;
    if (!d || !l) return;
    const toCanvas = (b: Box | null): Box | null =>
      b && { left: b.left * l.scale, top: b.top * l.scale, width: b.width * l.scale, height: b.height * l.scale };
    const editingEl = editingRef.current?.el ?? null;
    const selEl = editingEl ?? (l.selection ? liveElement(d, l.selection) : null);
    const hover = l.interactive && !editingEl && !sameTarget(hoverRef.current, l.selection) ? hoverRef.current : null;
    const hoverEl = hover ? liveElement(d, hover) : null;
    setBoxes({ hover: hoverEl ? toCanvas(rectOf(hoverEl)) : null, sel: selEl ? toCanvas(rectOf(selEl)) : null });
    setInfo(selEl && l.selection && l.selection.kind !== "section" ? elementInfo(selEl, l.selection.kind) : null);
    // The selection left the canvas (hidden, deleted, undone): let it go.
    if (l.selection && !selEl) l.onSelect(null);
  }, []);

  const measureSoon = useCallback(() => {
    cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(measure);
  }, [measure]);

  /** Makes a text element editable in place. Enter or clicking away saves; Escape puts it back. */
  const startEdit = useCallback(
    (el: Element, target: Target) => {
      const d = docRef.current;
      if (!d || editingRef.current) return;
      const node = el as HTMLElement;
      const original = node.innerHTML;
      try {
        node.contentEditable = "plaintext-only"; // typing and pasting stay plain text
      } catch {
        // Not supported in this browser: fall back below.
      }
      if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
          node.blur();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          finish(false);
          node.blur();
        }
      };
      const onBlur = () => finish(true);
      const onInput = () => measureSoon();
      const onPaste = (e: ClipboardEvent) => {
        e.preventDefault();
        const text = (e.clipboardData?.getData("text/plain") ?? "").replace(/\s+/g, " ");
        d.execCommand("insertText", false, text);
      };

      function finish(save: boolean) {
        if (editingRef.current?.el !== node) return;
        editingRef.current = null;
        node.removeEventListener("keydown", onKeyDown);
        node.removeEventListener("blur", onBlur);
        node.removeEventListener("input", onInput);
        node.removeEventListener("paste", onPaste);
        node.removeAttribute("contenteditable");
        setEditing(false);
        measureSoon();
        if (!save) {
          node.innerHTML = original;
          return;
        }
        if (!node.textContent?.trim()) {
          node.innerHTML = original;
          live.current?.onNotice("Text can’t be empty. To remove it, use Hide.");
          return;
        }
        const html = node.innerHTML.replace(/(<br\s*\/?>\s*)+$/i, "");
        if (html === original) return;
        if (!live.current?.onCommitText(target, html)) node.innerHTML = original;
      }

      node.addEventListener("keydown", onKeyDown);
      node.addEventListener("blur", onBlur);
      node.addEventListener("input", onInput);
      node.addEventListener("paste", onPaste);
      editingRef.current = { el: node, finish };
      hoverRef.current = null;
      setEditing(true);
      node.focus();
      const range = d.createRange();
      range.selectNodeContents(node);
      const sel = d.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);
      measureSoon();
    },
    [measureSoon],
  );

  // The canvas's size decides the page's scale.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(([entry]) => {
      setArea({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  // The iframe may finish loading before this runs (it's in the server HTML), so check both ways.
  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    const ready = () => {
      const d = iframe.contentDocument;
      if (!d?.getElementById("folio-main") || docRef.current === d) return;
      docRef.current = d;
      setDoc(d);
    };
    iframe.addEventListener("load", ready);
    queueMicrotask(ready);
    return () => iframe.removeEventListener("load", ready);
  }, []);

  useEffect(() => {
    if (!doc) return;
    renderSections(
      doc,
      sections.filter((s) => !s.hidden),
      placeholders,
      (wrapper) => {
        // Text being edited in a section that changed underneath it (the agent's change, say): its
        // path may now point at other text, so drop the edit rather than save it there.
        const editing = editingRef.current;
        if (!editing || !wrapper.contains(editing.el)) return;
        editing.finish(false);
        live.current?.onNotice("That section changed while you were typing, so your edit wasn’t saved. Make it again.");
      },
    );
    measureSoon();
  }, [doc, sections, placeholders, measureSoon]);

  // Follow the build: bring the newest section or placeholder into view.
  useEffect(() => {
    if (!doc || !follow) return;
    const el =
      doc.querySelector(`[${SECTION_ATTR}="${CSS.escape(follow.key)}"]`)?.firstElementChild ??
      doc.querySelector(`[${SLOT_ATTR}="${CSS.escape(follow.key)}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [doc, follow]);

  useEffect(() => {
    const style = doc?.getElementById("folio-css");
    if (!style) return;
    style.textContent = css;
    measureSoon();
  }, [doc, css, measureSoon]);

  useEffect(() => {
    if (!doc) return;
    const style = doc.getElementById("folio-theme");
    if (style) style.textContent = themeToCss(theme);
    const fonts = doc.getElementById("folio-fonts");
    const href = googleFontsHref([theme.fonts.display, theme.fonts.body] as SiteFont[]);
    if (fonts && fonts.getAttribute("href") !== href) fonts.setAttribute("href", href);
    measureSoon();
  }, [doc, theme, measureSoon]);

  useEffect(() => {
    if (!doc) return;
    doc.body.classList.toggle("folio-edit", interactive);
    if (!interactive) {
      hoverRef.current = null;
      editingRef.current?.finish(true);
    }
    measureSoon();
  }, [doc, interactive, measureSoon]);

  useEffect(() => {
    measureSoon();
  }, [selection, scale, pageWidth, pageHeight, measureSoon]);

  useEffect(() => {
    if (!reveal || !docRef.current || !live.current?.selection) return;
    const el = liveElement(docRef.current, live.current.selection);
    const target = el?.hasAttribute(SECTION_ATTR) ? el.firstElementChild : el;
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [reveal]);

  // Pointer and keyboard inside the page. The iframe has its own document, so
  // ⌘Z and Escape are handled here too when it has focus.
  useEffect(() => {
    const win = doc?.defaultView;
    if (!doc || !win) return;

    const onMove = (e: MouseEvent) => {
      const next = live.current?.interactive && !editingRef.current ? (targetAt(e.target)?.target ?? null) : null;
      if (sameTarget(next, hoverRef.current)) return;
      hoverRef.current = next;
      measureSoon();
    };
    const onLeave = () => {
      if (!hoverRef.current) return;
      hoverRef.current = null;
      measureSoon();
    };
    const onClick = (e: MouseEvent) => {
      const l = live.current;
      if (!l) return;
      const button = isElement(e.target) ? e.target.closest("[data-folio-action]") : null;
      const slotKey = button?.closest(`[${SLOT_ATTR}]`)?.getAttribute(SLOT_ATTR);
      const action = button?.getAttribute("data-folio-action");
      if (slotKey && (action === "retry" || action === "skip")) {
        l.onPlaceholderAction?.(slotKey, action);
        return;
      }
      const link = isElement(e.target) ? e.target.closest("a") : null;
      if (link) {
        e.preventDefault(); // never leave the editor
        const href = link.getAttribute("href") ?? "";
        if (!l.interactive && href.length > 1 && href.startsWith("#")) {
          doc.getElementById(href.slice(1))?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      }
      if (!l.interactive) return;
      if (editingRef.current && isElement(e.target) && editingRef.current.el.contains(e.target)) return;
      l.onSelect(targetAt(e.target)?.target ?? null);
    };
    /** Edits text in place, unless the agent is changing the page right now. */
    const edit = (el: Element, target: Target) => {
      if (live.current?.locked) {
        live.current.onNotice("Hold on, the agent is still making your change.");
        return;
      }
      live.current?.onSelect(target);
      startEdit(el, target);
    };
    const onDoubleClick = (e: MouseEvent) => {
      if (!live.current?.interactive || editingRef.current) return;
      const hit = targetAt(e.target);
      if (hit?.target.kind !== "text") return;
      edit(hit.el, hit.target);
    };
    // Drag and drop an image onto an image or photo spot. Any other drop is
    // caught too, so the browser never opens a dropped file in the canvas.
    const isImageDrag = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].some((t) => t === "Files" || t === "text/uri-list");
    const dropTarget = (e: DragEvent) => {
      const hit = live.current?.interactive && !editingRef.current ? targetAt(e.target) : null;
      return hit?.target.kind === "image" ? hit.target : null;
    };
    const onDragOver = (e: DragEvent) => {
      if (!isImageDrag(e)) return;
      e.preventDefault();
      const over = dropTarget(e);
      if (e.dataTransfer) e.dataTransfer.dropEffect = over ? "copy" : "none";
      if (sameTarget(over, hoverRef.current)) return;
      hoverRef.current = over;
      measureSoon();
    };
    const onDragLeave = (e: DragEvent) => {
      if (e.relatedTarget || !hoverRef.current) return; // still inside the page
      hoverRef.current = null;
      measureSoon();
    };
    const onDrop = (e: DragEvent) => {
      if (!isImageDrag(e)) return;
      e.preventDefault();
      const l = live.current;
      const target = dropTarget(e);
      hoverRef.current = null;
      measureSoon();
      if (!l?.interactive) return;
      if (!target) {
        l.onNotice("Drop it onto a photo or image on the page.");
        return;
      }
      const file = e.dataTransfer?.files[0];
      const url = (e.dataTransfer?.getData("text/uri-list") ?? "").split(/\r?\n/).find((u) => u && !u.startsWith("#"));
      if (file) l.onDropImage?.(target, { file });
      else if (url) l.onDropImage?.(target, { url });
    };

    /**
     * The keyboard way to do what the pointer does (the iframe's title says so):
     * Enter selects the first thing in view, the arrow keys move the selection
     * through text and images in page order, Enter on text edits it in place,
     * and Enter on an image or section moves to the toolbar for it.
     */
    const select = (hit: { target: Target; el: Element }) => {
      live.current?.onSelect(hit.target);
      hit.el.scrollIntoView({ block: "nearest", behavior: "smooth" });
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (editingRef.current) return;
      const l = live.current;
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        l?.onUndo();
        return;
      }
      if (e.key === "Escape") {
        l?.onSelect(null);
        return;
      }
      if (!l?.interactive || e.metaKey || e.ctrlKey || e.altKey) return;
      // Keys on a link or a placeholder's button keep doing what they do.
      if (isElement(e.target) && e.target.closest("a[href],button")) return;
      const selected = l.selection;

      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!selected) {
          const all = selectableTargets(doc);
          const first = all.find((t) => (rectOf(t.el)?.top ?? -1) >= 0) ?? all[0];
          if (first) select(first);
          return;
        }
        const el = liveElement(doc, selected);
        if (selected.kind === "text" && el) edit(el, selected);
        else toolbarRef.current?.querySelector<HTMLElement>("button:not([disabled])")?.focus();
        return;
      }

      const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
      if (!step || !selected) return;
      e.preventDefault();
      const all = selectableTargets(doc);
      if (!all.length) return;
      let at = all.findIndex((t) => sameTarget(t.target, selected));
      if (at === -1) {
        // A section is selected: start from its first element (or just before it, going up).
        const firstIn = all.findIndex((t) => t.target.sectionId === selected.sectionId);
        at = firstIn === -1 ? (step > 0 ? -1 : all.length) : step > 0 ? firstIn - 1 : firstIn;
      }
      const next = all[Math.min(all.length - 1, Math.max(0, at + step))];
      if (next) select(next);
    };

    doc.addEventListener("mousemove", onMove);
    doc.documentElement.addEventListener("mouseleave", onLeave);
    doc.addEventListener("click", onClick);
    doc.addEventListener("dblclick", onDoubleClick);
    doc.addEventListener("keydown", onKeyDown);
    doc.addEventListener("dragover", onDragOver);
    doc.addEventListener("dragleave", onDragLeave);
    doc.addEventListener("drop", onDrop);
    win.addEventListener("scroll", measureSoon, { passive: true });
    win.addEventListener("resize", measureSoon);
    doc.fonts?.addEventListener("loadingdone", measureSoon);
    const observer = new ResizeObserver(measureSoon);
    observer.observe(doc.body);
    return () => {
      doc.removeEventListener("mousemove", onMove);
      doc.documentElement.removeEventListener("mouseleave", onLeave);
      doc.removeEventListener("click", onClick);
      doc.removeEventListener("dblclick", onDoubleClick);
      doc.removeEventListener("keydown", onKeyDown);
      doc.removeEventListener("dragover", onDragOver);
      doc.removeEventListener("dragleave", onDragLeave);
      doc.removeEventListener("drop", onDrop);
      win.removeEventListener("scroll", measureSoon);
      win.removeEventListener("resize", measureSoon);
      doc.fonts?.removeEventListener("loadingdone", measureSoon);
      observer.disconnect();
      cancelAnimationFrame(raf.current);
    };
  }, [doc, measureSoon, startEdit]);

  const showToolbar = interactive && !editing && !!selection && !!boxes.sel;

  // Above the selection, or below it when there's no room, always inside the page frame.
  useLayoutEffect(() => {
    const bar = toolbarRef.current;
    const frame = frameRef.current;
    const canvas = canvasRef.current;
    const sel = boxes.sel;
    if (!bar || !frame || !canvas || !sel) return;
    const h = bar.offsetHeight;
    const frameTop = frame.offsetTop;
    const frameHeight = frame.offsetHeight;
    let top: number;
    if (sel.top >= h + 14) top = sel.top - h - 10;
    else if (sel.top + sel.height + 10 + h <= frameHeight) top = sel.top + sel.height + 10;
    else top = Math.max(8, sel.top + 8);
    top = frameTop + Math.min(Math.max(top, 8), frameHeight - h - 8);
    const left = Math.max(8, Math.min(frame.offsetLeft + sel.left, canvas.clientWidth - bar.offsetWidth - 8));
    bar.style.top = `${top}px`;
    bar.style.left = `${left}px`;
    bar.style.visibility = "visible";
  });

  const sectionIndex = selection ? sections.findIndex((s) => s.id === selection.sectionId) : -1;
  const isSection = selection?.kind === "section";

  return (
    <main
      ref={canvasRef}
      aria-label="Page canvas"
      className="relative h-full min-w-0 overflow-hidden bg-[radial-gradient(90%_55%_at_50%_118%,rgba(71,224,123,.36)_0%,rgba(30,120,60,.16)_35%,transparent_62%),linear-gradient(180deg,#030D07_0%,#061A0D_100%)]"
    >
      <div
        ref={frameRef}
        className="relative mx-auto overflow-hidden rounded-[10px] bg-white shadow-[0_0_0_1px_rgba(255,255,255,.08),0_30px_70px_-30px_rgba(0,0,0,.85),0_0_90px_-30px_rgba(71,224,123,.45)]"
        style={{
          width: pageWidth * scale,
          height: pageHeight * scale,
          marginTop: padTop,
          visibility: area.width ? "visible" : "hidden",
        }}
      >
        <iframe
          ref={iframeRef}
          title="Your page. Press Enter to select, the arrow keys to move between text and images, Enter to edit the text or reach the toolbar, and Escape to deselect."
          // Same origin so the editor can read the page; no allow-scripts, so nothing in it can run.
          sandbox="allow-same-origin"
          srcDoc={CANVAS_SHELL}
          className="absolute top-0 left-0 block origin-top-left border-0"
          style={{ width: pageWidth, height: pageHeight, transform: `scale(${scale})` }}
        />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {boxes.hover && (
            <div className="absolute shadow-[inset_0_0_0_1.5px_rgba(71,224,123,.7)]" style={boxStyle(boxes.hover)} />
          )}
          {boxes.sel && (
            <div
              className={`absolute ${
                editing
                  ? "outline-2 outline-offset-2 outline-glow outline-dashed"
                  : isSection
                    ? "shadow-[inset_0_0_0_2px_var(--color-glow)]"
                    : "outline-2 outline-offset-2 outline-glow"
              }`}
              style={boxStyle(boxes.sel)}
            />
          )}
        </div>
      </div>

      {showToolbar && selection && (
        <div
          ref={toolbarRef}
          key={targetKey(selection)}
          role="toolbar"
          aria-label="Edit the selection"
          className="absolute z-10 flex max-w-[calc(100%-16px)] flex-wrap items-center gap-0.5 rounded-xl border border-studio-line-2 bg-[#0E2617] p-1 whitespace-nowrap shadow-[0_16px_40px_-12px_rgba(0,0,0,.8)]"
          style={{ visibility: "hidden" }}
          onKeyDown={(e) => {
            if (e.key === "Escape") props.onSelect(null);
          }}
        >
          <Toolbar
            target={selection}
            info={info}
            section={{ name: sections[sectionIndex]?.name ?? "Section", index: sectionIndex, count: sections.length }}
            uploading={sameTarget(props.uploading ?? null, selection)}
            onAction={(action) => onAction(selection, action)}
            onEdit={() => {
              const el = docRef.current && liveElement(docRef.current, selection);
              if (el) startEdit(el, selection);
            }}
          />
        </div>
      )}
    </main>
  );
}
