import { TEMPLATES, type Template } from "@/lib/analytics/events";
import { createSite, type OpOptions } from "../ops";
import type { OpResult } from "../types";
import { LANDING_PAGE } from "./landing-page";
import { LINK_PAGE } from "./link-page";
import { PORTFOLIO } from "./portfolio";
import type { SiteTemplate } from "./template";

export type { SiteTemplate } from "./template";

/**
 * The three starting templates (docs/spec.md → Templates). They live in the
 * code, not the database, so every account has the same ones and they change
 * with a deploy. Their photos are files in `public/templates/`.
 */
export const SITE_TEMPLATES: Record<Template, SiteTemplate> = {
  portfolio: PORTFOLIO,
  landing_page: LANDING_PAGE,
  link_page: LINK_PAGE,
};

/** In the order they are offered: Portfolio, Landing page, Link page. */
export const TEMPLATE_LIST: readonly SiteTemplate[] = TEMPLATES.map((id) => SITE_TEMPLATES[id]);

export const isTemplateId = (value: unknown): value is Template => TEMPLATES.includes(value as Template);

/**
 * A new site that starts as this template: its theme, page info and sections,
 * made through `createSite` like any other site, so the sections are cleaned
 * and get fresh ids.
 */
export function buildTemplateSite(
  template: Template,
  input: { ownerId: string; id?: string },
  options: OpOptions = {},
): OpResult {
  const { page, theme, sections } = SITE_TEMPLATES[template];
  return createSite({ ...input, page, theme, sections: sections.map((s) => ({ ...s })) }, options);
}
