import { sanitizeSectionHtml, type SanitizeOptions } from "./sanitize";
import { DEFAULT_THEME, validateTheme } from "./theme";
import {
  LIMITS,
  type Change,
  type OpResult,
  type PageInfo,
  type Section,
  type Site,
  type SiteError,
  type SiteErrorCode,
  type Theme,
  type ThemeColors,
} from "./types";

/**
 * The site functions: the only way anything changes a site (AGENTS.md → Sites).
 * The editor calls them, and the AI's tools map 1:1 onto them.
 *
 * Each one cleans and validates its input, never mutates the site it is given,
 * and returns the new site plus a change summary. Keep the previous site for
 * undo. Persisting the result is the caller's job.
 */

export type SectionInput = {
  name: string;
  html: string;
  hidden?: boolean;
  /**
   * Keep this id instead of making a new one. Used when the same change is
   * replayed on another copy of the site (the AI's edits run on the server,
   * then again in the editor) so both copies end up identical.
   */
  id?: string;
};

/** What a section id may look like. Ids end up in the editor's DOM, so keep them plain. */
const SECTION_ID = /^[A-Za-z][\w-]{0,63}$/;

export type ThemePatch = Partial<Pick<Theme, "mode" | "accent" | "corners">> & {
  colors?: Partial<ThemeColors>;
  fonts?: Partial<Theme["fonts"]>;
};

export type CreateSiteInput = {
  id?: string;
  ownerId: string;
  page?: Partial<PageInfo>;
  theme?: Theme;
  sections?: SectionInput[];
};

/** Options shared by every function that takes section HTML. */
export type OpOptions = SanitizeOptions;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const encoder = new TextEncoder();
const bytes = (s: string) => encoder.encode(s).length;
const kb = (n: number) => `${Math.round(n / 1024)} KB`;

const err = (code: SiteErrorCode, message: string): { ok: false; error: SiteError } => ({
  ok: false,
  error: { code, message },
});

const done = (site: Site, change: Change): OpResult => ({ ok: true, site, change });

/** Plain one-line text: no control characters, single spaces, capped. */
function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

function newSectionId(taken: readonly Section[]): string {
  let id: string;
  do id = `s_${crypto.randomUUID().replace(/-/g, "").slice(0, 10)}`;
  while (taken.some((s) => s.id === id));
  return id;
}

/** The id a new section gets: the one asked for, if it is well formed and free, or a fresh one. */
function sectionIdFor(wanted: unknown, taken: readonly Section[]): { ok: true; id: string } | { ok: false; error: SiteError } {
  if (wanted === undefined) return { ok: true, id: newSectionId(taken) };
  if (typeof wanted !== "string" || !SECTION_ID.test(wanted)) return err("invalid_input", "That section id isn’t valid.");
  if (taken.some((s) => s.id === wanted)) return err("invalid_input", `There is already a section with id "${wanted}".`);
  return { ok: true, id: wanted };
}

type CleanSection = { ok: true; name: string; html: string } | { ok: false; error: SiteError };

/** Size check on the raw HTML, sanitize, then check what's left. */
function cleanSection(name: unknown, html: unknown, options: OpOptions): CleanSection {
  const cleanName = cleanText(name, LIMITS.sectionName);
  if (!cleanName) return err("invalid_input", "A section needs a name.");
  if (typeof html !== "string") return err("invalid_input", "Section HTML must be a string.");
  if (bytes(html) > LIMITS.sectionBytes) {
    return err("section_too_large", `"${cleanName}" is ${kb(bytes(html))}; a section can be at most ${kb(LIMITS.sectionBytes)}.`);
  }
  const { html: clean } = sanitizeSectionHtml(html, options);
  if (!clean) return err("section_empty", `"${cleanName}" has nothing left to show after cleaning.`);
  // Cleaning can add bytes (rel on external links), so check again.
  if (bytes(clean) > LIMITS.sectionBytes) {
    return err("section_too_large", `"${cleanName}" is ${kb(bytes(clean))}; a section can be at most ${kb(LIMITS.sectionBytes)}.`);
  }
  return { ok: true, name: cleanName, html: clean };
}

function checkSiteSize(sections: readonly Section[]): SiteError | null {
  if (sections.length > LIMITS.sections) {
    return { code: "too_many_sections", message: `A site can have at most ${LIMITS.sections} sections.` };
  }
  const total = sections.reduce((sum, s) => sum + bytes(s.html), 0);
  if (total > LIMITS.siteBytes) {
    return { code: "site_too_large", message: `The page would be ${kb(total)}; the limit is ${kb(LIMITS.siteBytes)}.` };
  }
  return null;
}

function findSection(site: Site, id: string): { index: number; section: Section } | null {
  const index = site.sections.findIndex((s) => s.id === id);
  return index === -1 ? null : { index, section: site.sections[index] };
}

const notFound = (id: string) => err("section_not_found", `There is no section with id "${String(id)}".`);

function withSections(site: Site, sections: Section[]): Site | SiteError {
  const problem = checkSiteSize(sections);
  return problem ?? { ...site, sections };
}

const isSite = (v: Site | SiteError): v is Site => "sections" in v;

// ---------------------------------------------------------------------------
// The site functions
// ---------------------------------------------------------------------------

export function createSite(input: CreateSiteInput, options: OpOptions = {}): OpResult {
  const ownerId = cleanText(input.ownerId, 200);
  if (!ownerId) return err("invalid_input", "A site needs an owner.");

  const theme = validateTheme(input.theme ?? DEFAULT_THEME);
  if (!theme.ok) return theme;

  const sections: Section[] = [];
  for (const raw of input.sections ?? []) {
    const clean = cleanSection(raw.name, raw.html, options);
    if (!clean.ok) return clean;
    const id = sectionIdFor(raw.id, sections);
    if (!id.ok) return id;
    sections.push({ id: id.id, name: clean.name, html: clean.html, hidden: raw.hidden === true });
  }
  const problem = checkSiteSize(sections);
  if (problem) return { ok: false, error: problem };

  const site: Site = {
    id: input.id ?? crypto.randomUUID(),
    ownerId,
    slug: null,
    page: {
      title: cleanText(input.page?.title, LIMITS.pageTitle),
      description: cleanText(input.page?.description, LIMITS.pageDescription),
    },
    theme: theme.theme,
    sections,
    published: null,
  };
  return done(site, { kind: "create", summary: "Created the site" });
}

export function setTheme(site: Site, patch: ThemePatch): OpResult {
  const merged = {
    ...site.theme,
    ...patch,
    colors: { ...site.theme.colors, ...patch.colors },
    fonts: { ...site.theme.fonts, ...patch.fonts },
  };
  const theme = validateTheme(merged);
  if (!theme.ok) return theme;

  const parts = [
    patch.accent && "accent color",
    patch.colors && "colors",
    patch.fonts && "fonts",
    patch.corners && "corners",
    patch.mode && `${patch.mode} mode`,
  ].filter(Boolean);
  const summary = parts.length ? `Changed ${parts.join(", ")}` : "Changed the theme";
  return done({ ...site, theme: theme.theme }, { kind: "theme", summary });
}

export function setPageInfo(site: Site, info: Partial<PageInfo>): OpResult {
  const page: PageInfo = {
    title: info.title === undefined ? site.page.title : cleanText(info.title, LIMITS.pageTitle),
    description:
      info.description === undefined ? site.page.description : cleanText(info.description, LIMITS.pageDescription),
  };
  return done({ ...site, page }, { kind: "page_info", summary: "Updated page title and description" });
}

/** Adds a section at `index` (default: the end). */
export function insertSection(
  site: Site,
  input: SectionInput & { index?: number },
  options: OpOptions = {},
): OpResult {
  const clean = cleanSection(input.name, input.html, options);
  if (!clean.ok) return clean;
  const id = sectionIdFor(input.id, site.sections);
  if (!id.ok) return id;

  const section: Section = {
    id: id.id,
    name: clean.name,
    html: clean.html,
    hidden: input.hidden === true,
  };
  const at = clampIndex(input.index ?? site.sections.length, site.sections.length);
  const next = withSections(site, [...site.sections.slice(0, at), section, ...site.sections.slice(at)]);
  if (!isSite(next)) return { ok: false, error: next };
  return done(next, { kind: "section_insert", summary: `Added "${section.name}"`, sectionId: section.id });
}

/** Replaces a section's name and/or HTML. */
export function updateSection(
  site: Site,
  id: string,
  input: Partial<Pick<SectionInput, "name" | "html">>,
  options: OpOptions = {},
): OpResult {
  const found = findSection(site, id);
  if (!found) return notFound(id);
  const { section, index } = found;

  const clean = cleanSection(input.name ?? section.name, input.html ?? section.html, options);
  if (!clean.ok) return clean;

  const updated: Section = { ...section, name: clean.name, html: clean.html };
  const sections = site.sections.with(index, updated);
  const next = withSections(site, sections);
  if (!isSite(next)) return { ok: false, error: next };

  const what = input.html !== undefined ? "Edited" : "Renamed";
  return done(next, { kind: "section_update", summary: `${what} "${updated.name}"`, sectionId: id });
}

/** Moves a section to position `toIndex` (0 is the top). */
export function moveSection(site: Site, id: string, toIndex: number): OpResult {
  const found = findSection(site, id);
  if (!found) return notFound(id);
  if (!Number.isInteger(toIndex) || toIndex < 0 || toIndex >= site.sections.length) {
    return err("invalid_input", `Position must be between 0 and ${site.sections.length - 1}.`);
  }
  const sections = site.sections.toSpliced(found.index, 1).toSpliced(toIndex, 0, found.section);
  const direction = toIndex < found.index ? "up" : toIndex > found.index ? "down" : "nowhere";
  return done(
    { ...site, sections },
    { kind: "section_move", summary: `Moved "${found.section.name}" ${direction}`, sectionId: id },
  );
}

/** Copies a section and puts the copy right after it. `copyId` keeps a given id for the copy (see `SectionInput.id`). */
export function duplicateSection(site: Site, id: string, copyId?: string): OpResult {
  const found = findSection(site, id);
  if (!found) return notFound(id);
  const newId = sectionIdFor(copyId, site.sections);
  if (!newId.ok) return newId;
  const copy: Section = {
    ...found.section,
    id: newId.id,
    name: cleanText(`${found.section.name} copy`, LIMITS.sectionName),
  };
  const next = withSections(site, site.sections.toSpliced(found.index + 1, 0, copy));
  if (!isSite(next)) return { ok: false, error: next };
  return done(next, { kind: "section_duplicate", summary: `Duplicated "${found.section.name}"`, sectionId: copy.id });
}

export function deleteSection(site: Site, id: string): OpResult {
  const found = findSection(site, id);
  if (!found) return notFound(id);
  return done(
    { ...site, sections: site.sections.toSpliced(found.index, 1) },
    { kind: "section_delete", summary: `Deleted "${found.section.name}"`, sectionId: id },
  );
}

export function setSectionHidden(site: Site, id: string, hidden: boolean): OpResult {
  const found = findSection(site, id);
  if (!found) return notFound(id);
  const sections = site.sections.with(found.index, { ...found.section, hidden: hidden === true });
  return done(
    { ...site, sections },
    { kind: "section_hide", summary: `${hidden ? "Hid" : "Showed"} "${found.section.name}"`, sectionId: id },
  );
}

function clampIndex(index: number, length: number): number {
  if (!Number.isFinite(index)) return length;
  return Math.min(Math.max(Math.trunc(index), 0), length);
}
