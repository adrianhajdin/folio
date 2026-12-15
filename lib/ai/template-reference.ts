import type { Template } from "@/lib/analytics/events";
import { SITE_TEMPLATES } from "@/lib/site/templates";

/**
 * A template the person picked is a visual reference for the build, never
 * content: the brief borrows its look, and each section can borrow the layout
 * of one template section. Everything the page says comes from what the person
 * wrote. These helpers write that reference into the prompts.
 */

/** The rule that keeps the template's made-up shop or person off the real page. */
const CONTENT_RULE =
  "Use it for the look only. Never take its text, names, places, prices, numbers, dates, quotes, links or photos: everything the page says comes from what the person wrote.";

/** The reference for the design brief: the template's look in words, its theme, and its section layouts by name. */
export function briefReference(template: Template): string {
  const t = SITE_TEMPLATES[template];
  const { mode, accent, colors, fonts, corners } = t.theme;
  return `Visual reference: they picked the ${t.name} template. ${CONTENT_RULE}

How the template looks:
${t.style}

Its theme: ${mode} mode, accent ${accent}, bg ${colors.bg}, surface ${colors.surface}, fg ${colors.fg}, muted ${colors.muted}, line ${colors.line}, display font ${fonts.display}, body font ${fonts.body}, ${corners} corners.
Its section layouts: ${t.sections.map((s) => `"${s.name}"`).join(", ")}.

How to use it:
- Theme: if they describe colors, fonts or a mood, follow what they wrote; it always wins over the template. Fill in anything they didn't specify from the template's theme. If they say nothing about the look, use the template's theme as it is.
- Direction and style guide: carry over the template's mood, layout ideas and signature details, written for their content.
- Sections: plan them from their content and the order they asked for, not from the template's list. For each one, set layout_from to the template section layout that fits it best, or leave it empty if none does.`;
}

/** The template section a planned section borrows its layout from, if the name is one of the template's. */
export function layoutSource(template: Template | null, layoutFrom: string): { name: string; html: string } | null {
  if (!template || !layoutFrom.trim()) return null;
  const wanted = layoutFrom.trim().toLowerCase();
  return SITE_TEMPLATES[template].sections.find((s) => s.name.toLowerCase() === wanted) ?? null;
}

const IMG = /<img\b[^>]*>/gi;
const attr = (tag: string, name: string) => tag.match(new RegExp(`\\b${name}="([^"]*)"`, "i"))?.[1] ?? "";

/**
 * A template section's HTML for a section prompt. Its photos become marked
 * blocks with the same classes, so the model sees where a photo sits and how
 * big it is but never gets a photo path to copy.
 */
export function referenceHtml(html: string): string {
  return html.replace(IMG, (tag) => `<div class="${attr(tag, "class")}">[photo: ${attr(tag, "alt")}]</div>`).trim();
}

/** The reference for one section prompt: the template's look, plus the layout it borrows, if any. */
export function sectionReference(template: Template, layoutFrom: string): string {
  const t = SITE_TEMPLATES[template];
  const source = layoutSource(template, layoutFrom);
  const layout = source
    ? `

Layout to follow: the template's "${source.name}" section, below. Borrow its structure, spacing, type sizes and component styling, adapted to this page's theme and content. Its text is placeholder for a different site: don't reuse any of it, and leave out parts that their content has nothing for. [photo: …] marks a photo in the template: make that a styled block instead, as the rules say.
<<<reference>>>
${referenceHtml(source.html)}
<<<end reference>>>`
    : "";
  return `Visual reference: the ${t.name} template the person picked. ${CONTENT_RULE}
How it looks:
${t.style}${layout}`;
}

/** Template photos are references only: a section that shows one was copied, not written. */
export const usesTemplatePhoto = (html: string) => /<img\b[^>]*\bsrc\s*=\s*["']?\s*\/templates\//i.test(html);
