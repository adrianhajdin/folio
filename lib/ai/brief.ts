import { z } from "zod";
import { TEMPLATES } from "@/lib/analytics/events";
import { SITE_FONTS, type SiteFont } from "@/lib/site/fonts";
import { contrastRatio, validateTheme } from "@/lib/site/theme";
import { LIMITS, type PageInfo, type Theme } from "@/lib/site/types";

/**
 * The design brief: the first call of every build. It decides who the site is
 * for, how it looks, and which sections it has; then one call per section
 * writes the HTML (`lib/ai/build.ts`).
 *
 * The schema is sent to OpenAI as a strict structured output, so it keeps to
 * what strict mode supports: every field required, no length limits. Limits
 * are applied after parsing, in `checkBrief`.
 */

/** A page plan has 3 to 8 sections, well under the site limit. */
export const MIN_PLANNED_SECTIONS = 3;
export const MAX_PLANNED_SECTIONS = 8;

const HEX = z.string().describe("A color like #1a1a1a");

export const BriefSchema = z.object({
  site_type: z.enum(TEMPLATES).describe("What kind of one-page site this is."),
  audience: z.string().describe("Who will visit the page and what they should do there. One sentence."),
  direction: z
    .string()
    .describe("The visual direction in one or two sentences: mood, layout idea, type, and why it fits."),
  message: z
    .string()
    .describe(
      "What you tell the person in chat before building: the direction you picked and why, in one to three short, friendly sentences. Address them as you.",
    ),
  style_guide: z
    .string()
    .describe(
      "Concrete Tailwind conventions every section must share so the page looks like one design: section padding, content width, heading sizes and tracking, body size, how buttons, cards, labels and dividers look. Use only the allowed classes.",
    ),
  page: z.object({
    title: z.string().describe(`Browser tab title, at most ${LIMITS.pageTitle} characters, e.g. "Maya Okafor · Product designer".`),
    description: z.string().describe(`Search and share description, at most ${LIMITS.pageDescription} characters.`),
  }),
  theme: z.object({
    mode: z.enum(["light", "dark"]),
    accent: HEX.describe("The accent color, used for buttons, links and highlights."),
    colors: z.object({
      bg: HEX.describe("Page background."),
      surface: HEX.describe("Cards and alternate section background, a small step from bg."),
      fg: HEX.describe("Main text. Must contrast strongly with bg (at least 7:1)."),
      muted: HEX.describe("Secondary text. Must stay readable on bg (at least 4.5:1)."),
      line: HEX.describe("Borders and dividers, subtle on bg."),
    }),
    fonts: z.object({
      display: z.enum(Object.keys(SITE_FONTS) as [SiteFont, ...SiteFont[]]).describe("Headings."),
      body: z.enum(Object.keys(SITE_FONTS) as [SiteFont, ...SiteFont[]]).describe("Body text."),
    }),
    corners: z.enum(["sharp", "soft", "round"]),
  }),
  sections: z
    .array(
      z.object({
        name: z.string().describe('Short name shown in the editor, e.g. "Projects".'),
        purpose: z
          .string()
          .describe("What this section says and shows, using the person's real details, in one to three sentences."),
        layout_from: z
          .string()
          .describe(
            "Only when a template was picked: the name of the template section whose layout this one borrows, exactly as listed. Otherwise an empty string.",
          ),
      }),
    )
    .describe(`The page from top to bottom: ${MIN_PLANNED_SECTIONS} to ${MAX_PLANNED_SECTIONS} sections.`),
});

export type RawBrief = z.infer<typeof BriefSchema>;

export type PlannedSection = {
  name: string;
  purpose: string;
  /** The picked template's section whose layout this one borrows, or "" (lib/ai/template-reference.ts). */
  layout_from: string;
};

/** A brief after `checkBrief`: limits applied and a theme the site functions accept. */
export type Brief = Omit<RawBrief, "theme" | "page" | "sections"> & {
  page: PageInfo;
  theme: Theme;
  sections: PlannedSection[];
};

export type CheckedBrief = { ok: true; brief: Brief } | { ok: false; problem: string };

/** Minimum contrast for the theme the AI picks, so the first draft is readable. */
const MIN_TEXT_CONTRAST = 7;
const MIN_MUTED_CONTRAST = 4.5;

const clip = (value: string, max: number) => value.replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Applies the limits strict mode can't express and checks the theme. `problem`
 * is written for the model, so a retry can fix it.
 */
export function checkBrief(raw: RawBrief): CheckedBrief {
  const sections = raw.sections
    .map((s) => ({
      name: clip(s.name, LIMITS.sectionName),
      purpose: clip(s.purpose, 600),
      layout_from: clip(s.layout_from ?? "", LIMITS.sectionName),
    }))
    .filter((s) => s.name && s.purpose);
  if (sections.length < MIN_PLANNED_SECTIONS) {
    return { ok: false, problem: `Plan at least ${MIN_PLANNED_SECTIONS} sections, each with a name and a purpose.` };
  }
  if (sections.length > MAX_PLANNED_SECTIONS) {
    return { ok: false, problem: `Plan at most ${MAX_PLANNED_SECTIONS} sections; you planned ${sections.length}.` };
  }

  const theme = validateTheme(raw.theme);
  if (!theme.ok) return { ok: false, problem: theme.error.message };
  const { bg, fg, muted } = theme.theme.colors;
  if (contrastRatio(fg, bg) < MIN_TEXT_CONTRAST) {
    return { ok: false, problem: `Text color ${fg} on ${bg} is too faint. Text needs at least ${MIN_TEXT_CONTRAST}:1 contrast.` };
  }
  if (contrastRatio(muted, bg) < MIN_MUTED_CONTRAST) {
    return { ok: false, problem: `Muted color ${muted} on ${bg} is too faint. It needs at least ${MIN_MUTED_CONTRAST}:1 contrast.` };
  }

  return {
    ok: true,
    brief: {
      site_type: raw.site_type,
      audience: clip(raw.audience, 300),
      direction: clip(raw.direction, 400),
      message: clip(raw.message, 500),
      style_guide: raw.style_guide.trim().slice(0, 2000),
      page: { title: clip(raw.page.title, LIMITS.pageTitle), description: clip(raw.page.description, LIMITS.pageDescription) },
      theme: theme.theme,
      sections,
    },
  };
}

/**
 * Checks a brief the browser sent back (to retry one section). It must be one
 * this server could have produced, so it goes through the same checks.
 */
export function parseBrief(value: unknown): Brief | null {
  const raw = BriefSchema.safeParse(value);
  if (!raw.success) return null;
  const checked = checkBrief(raw.data);
  return checked.ok ? checked.brief : null;
}
