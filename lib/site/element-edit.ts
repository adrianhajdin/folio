import { HIDE_CLASS } from "./edits";
import { imageLabel, isSpot } from "./images";
import { updateSection } from "./ops";
import type { OpResult, Section, Site } from "./types";

/**
 * Browser-only: edits one element inside a section's HTML, then saves the
 * result through `updateSection`, so it is cleaned like every other change.
 *
 * Elements are addressed by a path of child-element indexes from the section's
 * top level. The editor canvas renders each section's HTML as is, so a path
 * read from the canvas points at the same element in a fresh parse.
 */

export type ElementPath = readonly number[];

/** Parses HTML into a detached document: nothing loads and nothing runs. */
function parse(html: string): HTMLElement {
  const doc = document.implementation.createHTMLDocument("");
  doc.body.innerHTML = html;
  return doc.body;
}

export function elementAt(root: Element, path: ElementPath): Element | null {
  let el: Element | null = root;
  for (const i of path) {
    el = el?.children[i] ?? null;
    if (!el) return null;
  }
  return el;
}

export function pathOf(root: Element, el: Element): number[] | null {
  const path: number[] = [];
  let cur: Element | null = el;
  while (cur && cur !== root) {
    const parent: Element | null = cur.parentElement;
    if (!parent) return null;
    path.unshift(Array.prototype.indexOf.call(parent.children, cur));
    cur = parent;
  }
  return cur === root ? path : null;
}

/**
 * Changes the element at `path` in section `sectionId` and saves the section.
 * `change` returns false when it had nothing to do.
 */
export function editElement(
  site: Site,
  sectionId: string,
  path: ElementPath,
  change: (el: Element) => boolean | void,
): OpResult {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return updateSection(site, sectionId, {}); // returns section_not_found
  const root = parse(section.html);
  const el = elementAt(root, path);
  if (!el) {
    return { ok: false, error: { code: "invalid_input", message: "That part of the page changed. Select it again." } };
  }
  if (change(el) === false) {
    return { ok: false, error: { code: "invalid_input", message: "Nothing to change there." } };
  }
  return updateSection(site, sectionId, { html: root.innerHTML });
}

/** Reads the element at `path` without changing anything, or null if the path no longer leads anywhere. */
export function inspectElement<T>(site: Site, sectionId: string, path: ElementPath, read: (el: Element) => T): T | null {
  const section = site.sections.find((s) => s.id === sectionId);
  const el = section ? elementAt(parse(section.html), path) : null;
  return el ? read(el) : null;
}

/** The HTML of one element, as the canvas shows it, or null if the path no longer leads anywhere. */
export function elementHtml(site: Site, sectionId: string, path: ElementPath): string | null {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  return elementAt(parse(section.html), path)?.outerHTML ?? null;
}

/** Swaps the element at `path` for `html` (one element) and saves the section. */
export function replaceElement(site: Site, sectionId: string, path: ElementPath, html: string): OpResult {
  const result = editElement(site, sectionId, path, (el) => {
    el.outerHTML = html;
  });
  if (!result.ok) return result;
  const section = site.sections.find((s) => s.id === sectionId);
  const label = elementAt(parse(result.site.sections.find((s) => s.id === sectionId)?.html ?? ""), path);
  const what = label ? elementLabel(label).toLowerCase() : "element";
  const article = /^[aeiou]/.test(what) ? "an" : "a";
  return { ...result, change: { ...result.change, summary: `Edited ${article} ${what} in "${section?.name ?? "the page"}"` } };
}

/** Sets an element's class list from tokens. */
export function setClasses(el: Element, tokens: readonly string[]): void {
  if (tokens.length) el.setAttribute("class", tokens.join(" "));
  else el.removeAttribute("class");
}

export const classTokens = (el: Element) => (el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);

/** An element the user hid with the toolbar, for the Sections tab. */
export type HiddenElement = { sectionId: string; sectionName: string; path: number[]; label: string };

export function findHiddenElements(sections: readonly Section[]): HiddenElement[] {
  const found: HiddenElement[] = [];
  for (const section of sections) {
    if (!section.html.includes(HIDE_CLASS)) continue;
    const root = parse(section.html);
    for (const el of root.querySelectorAll("[class]")) {
      if (!classTokens(el).includes(HIDE_CLASS)) continue;
      const path = pathOf(root, el);
      if (!path) continue;
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      const label = el.tagName === "IMG" || isSpot(el) ? imageLabel(el) : text.length > 34 ? `${text.slice(0, 33)}…` : text || "Element";
      found.push({ sectionId: section.id, sectionName: section.name, path, label });
    }
  }
  return found;
}

/** Every class token the sections use, for compiling the canvas CSS. */
export function sectionClasses(sections: readonly Section[]): Set<string> {
  const classes = new Set<string>();
  for (const section of sections) {
    const root = parse(section.html);
    for (const el of root.querySelectorAll("[class]")) for (const t of classTokens(el)) classes.add(t);
  }
  return classes;
}

/** What the editor calls an element, for the toolbar and "Talking about @…". */
export function elementLabel(el: Element): string {
  const tag = el.tagName;
  if (tag === "IMG" || isSpot(el)) return imageLabel(el);
  if (/^H[1-6]$/.test(tag)) return "Heading";
  if (tag === "A") {
    const cls = el.getAttribute("class") ?? "";
    return /\brounded/.test(cls) && /\b(bg-|border)/.test(cls) ? "Button" : "Link";
  }
  if (tag === "LI") return "List item";
  if (tag === "BLOCKQUOTE") return "Quote";
  if (tag === "FIGCAPTION") return "Caption";
  return "Text";
}

/** The label for an element addressed by section and path, or the section's name. */
export function targetLabel(site: Site, sectionId: string, path: ElementPath | null): string | null {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  if (!path) return section.name;
  const el = elementAt(parse(section.html), path);
  return el ? elementLabel(el) : null;
}
