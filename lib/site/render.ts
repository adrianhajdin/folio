import { googleFontsHref, type SiteFont } from "./fonts";
import { sanitizeSectionHtml, type SanitizeOptions } from "./sanitize";
import { DEFAULT_THEME, themeToCss, validateTheme } from "./theme";
import type { SiteContent } from "./types";

/**
 * Turns a site into a complete HTML document: what `/s/[slug]` serves and what
 * the editor shows in its sandboxed iframe. It contains no JavaScript.
 *
 * The CSS comes from `compileSiteCss()` (server only), so this module stays
 * usable in the browser too.
 */

export type RenderOptions = SanitizeOptions & {
  /** Output of `compileSiteCss()` for these sections. */
  css: string;
  /** Include hidden sections (the editor shows them; visitors never do). */
  includeHidden?: boolean;
};

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** Escapes text for HTML text and attribute values. */
export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Keeps CSS from closing its `<style>` element early. */
const safeStyleText = (css: string) => css.replace(/<\/style/gi, "<\\/style");

export function renderSiteDocument(content: SiteContent, options: RenderOptions): string {
  const checked = validateTheme(content.theme);
  const theme = checked.ok ? checked.theme : DEFAULT_THEME;
  const fontsHref = googleFontsHref([theme.fonts.display, theme.fonts.body] as SiteFont[]);

  // Saved sections are already clean. Cleaning again here is the second line
  // of defense: a bad database row still can't put a script on the page.
  const body = content.sections
    .filter((s) => options.includeHidden || !s.hidden)
    .map((s) => sanitizeSectionHtml(s.html, options).html)
    .join("\n");

  const title = escapeHtml(content.page.title || "Untitled");
  const description = content.page.description
    ? `<meta name="description" content="${escapeHtml(content.page.description)}">`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${description}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${escapeHtml(fontsHref)}">
<style>${safeStyleText(options.css)}${themeToCss(theme)}</style>
</head>
<body>
<main>
${body}
</main>
</body>
</html>
`;
}
