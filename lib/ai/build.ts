import "server-only";

import { z } from "zod";
import type { ModelVariant, Template } from "@/lib/analytics/events";
import { SITE_FONTS } from "@/lib/site/fonts";
import { IMAGE_SPOT, PHOTO_SPOT } from "@/lib/site/images";
import { createSite, insertSection } from "@/lib/site/ops";
import { ALLOWED_TAGS } from "@/lib/site/sanitize";
import { DEFAULT_THEME } from "@/lib/site/theme";
import type { Site } from "@/lib/site/types";
import { BriefSchema, checkBrief, MAX_PLANNED_SECTIONS, MIN_PLANNED_SECTIONS, type Brief } from "./brief";
import { CLASS_RULES } from "./html-rules";
import { parseStructured, type Trace } from "./openai";
import { briefReference, sectionReference, usesTemplatePhoto } from "./template-reference";

/**
 * The AI build: a design brief, then one call per section. Every section goes
 * through the site functions here before it is sent anywhere, so bad output is
 * caught on the server and retried once (docs/spec.md → Safety).
 */

export type BuildContext = {
  userId: string;
  siteId: string;
  traceId: string;
  model: string;
  /** The `first-draft-model` variant, or null outside the experiment. Recorded on every generation of the trace. */
  variant: ModelVariant | null;
  template: Template | null;
  signal?: AbortSignal;
};

const TEMPLATE_LABELS: Record<Template, string> = {
  portfolio: "a portfolio",
  landing_page: "a landing page for a product",
  link_page: "a link page (one column of links, like a link-in-bio page)",
};

function trace(ctx: BuildContext, step: "brief" | "section", spanName: string, extra: Record<string, string | number> = {}): Trace {
  return {
    traceId: ctx.traceId,
    distinctId: ctx.userId,
    spanName,
    properties: {
      site_id: ctx.siteId,
      step,
      model: ctx.model,
      model_variant: ctx.variant,
      template: ctx.template,
      ...extra,
    },
  };
}

// ---------------------------------------------------------------------------
// The brief
// ---------------------------------------------------------------------------

const FONT_LIST = Object.entries(SITE_FONTS)
  .map(([name, meta]) => `${name} (${meta.category})`)
  .join(", ");

const BRIEF_INSTRUCTIONS = `You are the designer at Folio, an AI site builder for one-page sites: portfolios, landing pages and link pages.
Someone described the site they need, or pasted their resume. Write the design brief for their page.

- Work out who the page is for and what a visitor should do there (hire them, sign up, follow a link).
- Pick one clear visual direction that fits the person. Be specific about mood, layout and type. If they picked a template, it is a visual reference only: what they wrote decides the content, and wins wherever it describes the look.
- Theme: pick colors that work together and read well. Light or dark mode. The accent should feel chosen for this person.
- Fonts: choose a display and a body font from this list only: ${FONT_LIST}. Pair them with intent; the same font for both is fine.
- Plan ${MIN_PLANNED_SECTIONS} to ${MAX_PLANNED_SECTIONS} sections, top to bottom. A page usually starts with a short navigation bar or goes straight into a hero, and ends with a contact section or footer. Only plan sections you have real content for; a link page needs few.
- In each section's purpose, name the real details it will use from what they wrote (projects, roles, numbers, links).
- Never invent facts about the person: no made-up employers, clients, metrics, awards or testimonials.
- The style guide is what keeps separately written sections looking like one page. Make it concrete, in Tailwind classes (see the allowed classes below).

Allowed Tailwind colors: bg, surface, fg, muted, line, accent, on-accent (text on accent), white, black, transparent, with opacity like bg-accent/10. Fonts: font-display, font-body, font-mono. Corners: rounded-theme (follows the theme's corners), rounded-full, rounded-none. Everything else in Tailwind works as usual.`;

/** Writes the brief. Retries once if the output is unusable; returns `null` if it still is. */
export async function writeBrief(ctx: BuildContext, prompt: string): Promise<Brief | null> {
  const hint = ctx.template
    ? `\n\nThey chose to make ${TEMPLATE_LABELS[ctx.template]}.\n\n${briefReference(ctx.template)}`
    : "\n\nNo template was picked: leave layout_from empty for every section.";
  let input = `What they wrote:\n"""\n${prompt}\n"""${hint}`;

  for (let attempt = 1; attempt <= 2; attempt++) {
    const raw = await parseStructured({
      model: ctx.model,
      instructions: BRIEF_INSTRUCTIONS,
      input,
      schema: BriefSchema,
      schemaName: "design_brief",
      maxOutputTokens: 8000,
      trace: trace(ctx, "brief", attempt === 1 ? "brief" : "brief (retry)", { attempt }),
      signal: ctx.signal,
    });
    if (!raw) {
      input += "\n\nYour last answer was cut off or empty. Answer with the complete brief.";
      continue;
    }
    const checked = checkBrief(raw);
    if (checked.ok) return checked.brief;

    // A second bad palette isn't worth failing the build over: keep the plan and fonts, use the default colors.
    if (attempt === 2 && raw.sections.length >= MIN_PLANNED_SECTIONS) {
      const { mode, accent, colors } = DEFAULT_THEME;
      const fallback = checkBrief({ ...raw, theme: { ...raw.theme, mode, accent, colors } });
      if (fallback.ok) return fallback.brief;
    }
    input += `\n\nYour last brief had a problem: ${checked.problem} Fix it and answer with the complete brief.`;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

const SectionSchema = z.object({
  html: z.string().describe("The section's HTML: one root element, Tailwind classes only."),
});

const SECTION_INSTRUCTIONS = `You write one section of a one-page website for Folio, as HTML with Tailwind CSS classes.
Other sections are written separately at the same time, so follow the brief's style guide exactly: that is what makes the page look like one design.

The HTML:
- One root element: <section>, or <header>/<nav> for a navigation bar, or <footer>. Give the root the id you are told, so links like #projects work.
- Only these tags: ${ALLOWED_TAGS.join(", ")}. Anything else is removed. There are no buttons, forms or inputs: make calls to action <a> links styled as buttons.
- Attributes: class, id, href, alt, title, target, rel, aria-*. No style attribute, no scripts, no event handlers, no SVG.
- No <img> tags: the person uploads photos later. Where a photo or project image belongs, use a styled block (initials, a color field with a label, or a large number or word) that looks intentional, and make it a spot they can upload into: add the class ${PHOTO_SPOT} (their own photo or avatar) or ${IMAGE_SPOT} (a project, product or place image), and an aria-label saying what belongs there, e.g. aria-label="Photo of Maya Okafor". Give the spot a fixed size or aspect ratio (size-24, aspect-[4/3] w-full) so a photo can fill it.
- Links: use the real URLs, emails and handles they gave (mailto: for email). Link other sections with #id. If they gave no link for something, use href="#". Open external links with target="_blank".
- Write real copy from what they wrote, in their voice. Never invent employers, clients, metrics, awards, quotes or testimonials. Short, specific, no filler or lorem ipsum.

${CLASS_RULES}`;

const anchorId = (name: string, index: number) => {
  const slug = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return /^[a-z]/.test(slug) ? slug : `section-${index + 1}`;
};

/** The `id` each planned section's root element gets, unique on the page. */
export function sectionAnchors(brief: Brief): string[] {
  const seen = new Set<string>();
  return brief.sections.map((s, i) => {
    const base = anchorId(s.name, i);
    let id = base;
    for (let n = i + 1; seen.has(id); n++) id = `${base}-${n}`;
    seen.add(id);
    return id;
  });
}

function sectionInput(ctx: BuildContext, brief: Brief, index: number, prompt: string): string {
  const anchors = sectionAnchors(brief);
  const plan = brief.sections
    .map((s, i) => `${i + 1}. ${s.name} (id="${anchors[i]}")${i === index ? "  ← you are writing this one" : ""}: ${s.purpose}`)
    .join("\n");
  const section = brief.sections[index];
  return `What the person wrote:
"""
${prompt}
"""

The brief
- Site: ${brief.site_type.replace("_", " ")}, for ${brief.audience}
- Direction: ${brief.direction}
- Theme: ${brief.theme.mode} mode, ${brief.theme.corners} corners, display font ${brief.theme.fonts.display}, body font ${brief.theme.fonts.body}
- Style guide: ${brief.style_guide}

The page, top to bottom:
${plan}

${ctx.template ? `\n${sectionReference(ctx.template, section.layout_from)}\n` : ""}
Write section ${index + 1}, "${section.name}", with id="${anchors[index]}" on its root element.`;
}

/** An empty site with the brief's theme: each section is checked against it on its own. */
function scratchSite(ctx: BuildContext, brief: Brief): Site | null {
  const made = createSite({ id: ctx.siteId, ownerId: ctx.userId, theme: brief.theme });
  return made.ok ? made.site : null;
}

export type WrittenSection = { ok: true; name: string; html: string } | { ok: false };

/**
 * Writes one planned section and cleans it through `insertSection`. Retries
 * once with the reason if the model's output is unusable.
 */
export async function writeSection(ctx: BuildContext, brief: Brief, index: number, prompt: string): Promise<WrittenSection> {
  const planned = brief.sections[index];
  const scratch = scratchSite(ctx, brief);
  if (!planned || !scratch) return { ok: false };

  let input = sectionInput(ctx, brief, index, prompt);
  for (let attempt = 1; attempt <= 2; attempt++) {
    const out = await parseStructured({
      model: ctx.model,
      instructions: SECTION_INSTRUCTIONS,
      input,
      schema: SectionSchema,
      schemaName: "section",
      maxOutputTokens: 16000,
      trace: trace(ctx, "section", `section: ${planned.name}${attempt === 2 ? " (retry)" : ""}`, {
        section_index: index,
        section_name: planned.name,
        attempt,
      }),
      signal: ctx.signal,
    });
    if (!out) {
      input += "\n\nYour last answer was cut off or empty. Answer with the complete section.";
      continue;
    }
    const inserted = insertSection(scratch, { name: planned.name, html: out.html });
    if (!inserted.ok) {
      input += `\n\nYour last answer was rejected: ${inserted.error.message} Write the section again.`;
      continue;
    }
    const section = inserted.site.sections[0];
    // Checked after cleaning, which decodes the HTML, so an encoded path can't slip through.
    if (usesTemplatePhoto(section.html)) {
      input += "\n\nYour last answer used a photo from the template. The template is only a visual reference: write the section again with no images.";
      continue;
    }
    return { ok: true, name: section.name, html: section.html };
  }
  return { ok: false };
}

/** Runs `tasks` with at most `limit` running at once, returning promises in the original order. */
export function limited<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T>[] {
  let next = 0;
  const results: Promise<T>[] = [];
  const starters: (() => void)[] = [];
  let running = 0;

  const pump = () => {
    while (running < limit && next < starters.length) starters[next++]();
  };
  for (const task of tasks) {
    results.push(
      new Promise<T>((resolve, reject) => {
        starters.push(() => {
          running++;
          task()
            .then(resolve, reject)
            .finally(() => {
              running--;
              pump();
            });
        });
      }),
    );
  }
  pump();
  // Awaited in order later; mark them handled now so an early failure isn't reported as unhandled.
  for (const r of results) r.catch(() => {});
  return results;
}
