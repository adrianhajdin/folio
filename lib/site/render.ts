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
  /**
   * The page's public address. Adds what link previews read (Open Graph and
   * Twitter tags) and a canonical link. Only published pages have one.
   */
  url?: string;
  /**
   * Adds the "Made with Folio" footer that Free sites show, linking to `href`
   * (our landing page). Only published pages get it, never the editor canvas.
   */
  badge?: { href: string };
};

/** The badge's own CSS: it lives outside the sections, so the site's Tailwind CSS doesn't cover it. */
const BADGE_CSS =
  ".folio-badge{padding:28px 16px 32px;text-align:center;font:500 12px/1.4 system-ui,-apple-system,sans-serif;background:var(--site-bg)}" +
  ".folio-badge a{display:inline-flex;align-items:center;gap:6px;color:var(--site-muted);text-decoration:none;border:1px solid var(--site-line);border-radius:999px;padding:5px 11px}" +
  ".folio-badge a:hover{color:var(--site-fg)}" +
  ".folio-badge i{width:7px;height:7px;border-radius:50%;background:var(--site-accent)}";

function badgeHtml(href: string): string {
  return `<footer class="folio-badge"><a href="${escapeHtml(href)}" target="_blank" rel="noopener"><i aria-hidden="true"></i>Made with Folio</a></footer>`;
}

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
  const desc = escapeHtml(content.page.description);
  const description = desc ? `<meta name="description" content="${desc}">` : "";
  const share = options.url
    ? [
        `<link rel="canonical" href="${escapeHtml(options.url)}">`,
        `<meta property="og:type" content="website">`,
        `<meta property="og:url" content="${escapeHtml(options.url)}">`,
        `<meta property="og:title" content="${title}">`,
        desc && `<meta property="og:description" content="${desc}">`,
        `<meta name="twitter:card" content="summary">`,
        `<meta name="twitter:title" content="${title}">`,
        desc && `<meta name="twitter:description" content="${desc}">`,
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${description}
${share}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="${escapeHtml(fontsHref)}">
<style>${safeStyleText(options.css)}${themeToCss(theme)}${options.badge ? BADGE_CSS : ""}</style>
</head>
<body>
<main>
${body}
</main>
${options.badge ? badgeHtml(options.badge.href) : ""}
</body>
</html>
`;
}
