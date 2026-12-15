import type { SiteEditKind } from "@/lib/analytics/events";

/**
 * The site format (docs/spec.md → Site format).
 *
 * A site is a list of sections (a name plus cleaned HTML that uses Tailwind
 * classes), a theme, and page info. Change a site only through the functions
 * in `lib/site/ops.ts`; they clean and validate every change.
 */

export type ThemeMode = "light" | "dark";
export type Corners = "sharp" | "soft" | "round";

/** The five neutral colors a theme sets. Each becomes a CSS variable and a Tailwind color. */
export type ThemeColors = {
  bg: string;
  surface: string;
  fg: string;
  muted: string;
  line: string;
};

export type Theme = {
  mode: ThemeMode;
  /** `#rrggbb`. Text on it uses `on-accent`, picked automatically for contrast. */
  accent: string;
  colors: ThemeColors;
  /** Family names from the allowlist in `lib/site/fonts.ts`. */
  fonts: { display: string; body: string };
  corners: Corners;
};

export type PageInfo = { title: string; description: string };

export type Section = {
  id: string;
  /** Shown in the Sections tab and used by the AI to refer to it, e.g. "Projects". */
  name: string;
  /** Cleaned HTML. Never assign it directly: go through `insertSection` / `updateSection`. */
  html: string;
  hidden: boolean;
};

/** What gets rendered: everything a visitor sees, nothing about ownership. */
export type SiteContent = {
  page: PageInfo;
  theme: Theme;
  sections: Section[];
};

/** Frozen copy made on publish, plus the CSS compiled for it on the server. */
export type PublishedSnapshot = SiteContent & { css: string; at: Date };

export type Site = SiteContent & {
  id: string;
  ownerId: string;
  slug: string | null;
  published: PublishedSnapshot | null;
};

/** What a change did, for change cards, undo and the `site_edited` event. */
export type Change = {
  kind: SiteEditKind | "create";
  /** One short sentence for people, e.g. `Added "Projects"`. */
  summary: string;
  sectionId?: string;
};

export type SiteErrorCode =
  | "invalid_input"
  | "invalid_theme"
  | "section_not_found"
  | "section_too_large"
  | "section_empty"
  | "too_many_sections"
  | "site_too_large";

export type SiteError = { code: SiteErrorCode; message: string };

/**
 * Every site function returns this. Errors are returned, not thrown, so the
 * editor can show them and the AI can be told what to fix.
 */
export type OpResult = { ok: true; site: Site; change: Change } | { ok: false; error: SiteError };

export const LIMITS = {
  /** Bytes of section HTML, checked on the raw input and again after cleaning. */
  sectionBytes: 50 * 1024,
  sections: 20,
  /** Bytes of all section HTML together. */
  siteBytes: 200 * 1024,
  sectionName: 60,
  pageTitle: 70,
  pageDescription: 200,
} as const;
