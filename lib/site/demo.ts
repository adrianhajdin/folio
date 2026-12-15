import "server-only";

import { canvasCss } from "./canvas-css";
import { buildSampleSite } from "./sample";
import type { Site } from "./types";

/** The editor's demo site, at /editor/demo: the sample portfolio, kept in memory and never saved. */
export const DEMO_SITE_ID = "demo";

export type EditorStart = {
  site: Site;
  /** Canvas CSS for every class the site uses (hidden sections too) plus the toolbar's classes. */
  css: string;
  /** The classes `css` was compiled from. */
  classes: string[];
};

/** The sample portfolio, without the hostile test section, and its canvas CSS. Cached: it never changes. */
export async function loadDemoSite(): Promise<EditorStart> {
  "use cache";
  const site = buildSampleSite({ id: DEMO_SITE_ID, includeHostile: false });
  return { site, ...(await canvasCss(site.sections.map((s) => s.html))) };
}
