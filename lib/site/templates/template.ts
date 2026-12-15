import type { Template } from "@/lib/analytics/events";
import type { PageInfo, Theme } from "../types";

/**
 * A starting point for a new site (docs/spec.md → Templates): a theme plus a
 * section list with placeholder content, in the site format. The designs are
 * in `docs/templates/`; these are the same pages rewritten to what the
 * sanitizer keeps (lib/site/sanitize.ts) and the theme's classes.
 */
export type SiteTemplate = {
  id: Template;
  /** Shown where people pick a template. */
  name: string;
  /** One line about what the template is good for. */
  description: string;
  /**
   * The look in words, for the AI build: mood, layout ideas and the Tailwind
   * conventions every section shares. The build uses a template as a visual
   * reference only (lib/ai/template-reference.ts); its content is never copied.
   */
  style: string;
  page: PageInfo;
  theme: Theme;
  /** Top to bottom. Raw HTML: it is cleaned when a site is made from it, like any other section. */
  sections: readonly { name: string; html: string }[];
};

/** Hides the scrollbar of a row that scrolls sideways on a phone. */
export const NO_SCROLLBAR = "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** A template photo: a file in `public/templates/`, the only images a site may show besides uploads. */
export const photo = (file: string, alt: string, classes: string) =>
  `<img src="/templates/${file}" alt="${alt}" class="${classes}">`;
