import "server-only";

import { cacheLife } from "next/cache";
import { compileSiteCss } from "./css";
import { renderSiteDocument } from "./render";
import type { SiteContent } from "./types";

/** Sections a dashboard thumbnail shows: the top of the page is all that fits. */
const THUMBNAIL_SECTIONS = 2;

/**
 * A small standalone document of the top of a site, for the dashboard card's
 * sandboxed iframe. No JavaScript, like every rendered site. Cached by
 * content, so the Tailwind compile only runs again after the site changes.
 */
export async function thumbnailDocument(content: SiteContent): Promise<string> {
  "use cache";
  cacheLife("max");
  const sections = content.sections.filter((s) => !s.hidden).slice(0, THUMBNAIL_SECTIONS);
  const css = await compileSiteCss(sections);
  return renderSiteDocument({ ...content, sections }, { css });
}
