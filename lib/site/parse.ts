import { createSite, type OpOptions } from "./ops";
import { LIMITS, type Site, type SiteContent } from "./types";

/**
 * Reads site content that came from outside the site functions (a request
 * body, a database row) and runs it back through `createSite`, which cleans
 * and validates every part. Section ids are kept. Returns `null` for anything
 * that isn't a valid site.
 */

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export function parseSiteContent(
  raw: unknown,
  { id, ownerId }: { id: string; ownerId: string },
  options: OpOptions = {},
): Site | null {
  if (!isRecord(raw) || !Array.isArray(raw.sections) || raw.sections.length > LIMITS.sections) return null;
  const sections = raw.sections.filter(isRecord).map((s) => ({
    id: typeof s.id === "string" ? s.id : "",
    name: typeof s.name === "string" ? s.name : "",
    html: typeof s.html === "string" ? s.html : "",
    hidden: s.hidden === true,
  }));
  if (sections.length !== raw.sections.length) return null;
  const page = isRecord(raw.page) ? raw.page : {};
  const made = createSite(
    {
      id,
      ownerId,
      page: {
        title: typeof page.title === "string" ? page.title : "",
        description: typeof page.description === "string" ? page.description : "",
      },
      theme: raw.theme as Site["theme"],
      sections,
    },
    options,
  );
  return made.ok ? made.site : null;
}

/** Just what gets stored and rendered: no id, owner or publish state. */
export const contentOf = (site: SiteContent): SiteContent => ({
  page: site.page,
  theme: site.theme,
  sections: site.sections,
});
