import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Parser } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { TEMPLATES } from "@/lib/analytics/events";
import { compileSiteCss } from "../css";
import { renderSiteDocument } from "../render";
import { sanitizeSectionHtml } from "../sanitize";
import { findViolations } from "../test-utils/invariants";
import { contrastRatio, validateTheme } from "../theme";
import { LIMITS, type Site } from "../types";
import { buildTemplateSite, isTemplateId, SITE_TEMPLATES, TEMPLATE_LIST } from "./index";

/** No storage host: a template must render in full on a fresh install, before Blob is set up. */
const opts = { imageHost: "" };

const PUBLIC_DIR = fileURLToPath(new URL("../../../public", import.meta.url));

function build(id: (typeof TEMPLATES)[number]): Site {
  const made = buildTemplateSite(id, { ownerId: "user_1", id: "site_1" }, opts);
  if (!made.ok) throw new Error(made.error.message);
  return made.site;
}

/** Every tag's attributes in this HTML, in order. */
function elements(html: string): { tag: string; attribs: Record<string, string> }[] {
  const found: { tag: string; attribs: Record<string, string> }[] = [];
  const parser = new Parser({ onopentag: (tag, attribs) => found.push({ tag, attribs }) }, { decodeEntities: true });
  parser.write(html);
  parser.end();
  return found;
}

describe("templates", () => {
  it("has one template for each kind of site, in the order they are offered", () => {
    expect(TEMPLATE_LIST.map((t) => t.id)).toEqual(["portfolio", "landing_page", "link_page"]);
    for (const id of TEMPLATES) expect(SITE_TEMPLATES[id].id).toBe(id);
    expect(isTemplateId("link_page")).toBe(true);
    expect(isTemplateId("blog")).toBe(false);
  });

  describe.each(TEMPLATE_LIST)("$name", (template) => {
    const site = build(template.id);
    const html = site.sections.map((s) => s.html).join("\n");
    const all = elements(html);

    it("becomes a site through the site functions", () => {
      expect(site.sections.map((s) => s.name)).toEqual(template.sections.map((s) => s.name));
      expect(site.sections.every((s) => !s.hidden)).toBe(true);
      expect(new Set(site.sections.map((s) => s.id)).size).toBe(site.sections.length);
      expect(site.theme).toEqual(template.theme);
      expect(site.page).toEqual(template.page);
      expect(site.ownerId).toBe("user_1");
      expect(site.slug).toBeNull();
    });

    it("is written in the site format: the sanitizer has nothing to remove", () => {
      for (const section of template.sections) {
        expect(sanitizeSectionHtml(section.html, opts).removed, section.name).toEqual([]);
      }
      expect(findViolations(html)).toEqual([]);
    });

    it("stays within the page info and size limits", () => {
      expect(template.page.title.length).toBeLessThanOrEqual(LIMITS.pageTitle);
      expect(template.page.description.length).toBeLessThanOrEqual(LIMITS.pageDescription);
      expect(template.name).toBeTruthy();
      expect(template.description).toBeTruthy();
      expect(site.sections.length).toBeLessThanOrEqual(LIMITS.sections);
    });

    it("has a valid theme with readable text", () => {
      const checked = validateTheme(template.theme);
      expect(checked.ok).toBe(true);
      const { bg, surface, fg, muted } = template.theme.colors;
      expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(fg, surface)).toBeGreaterThanOrEqual(7);
      expect(contrastRatio(muted, bg)).toBeGreaterThanOrEqual(4.5);
    });

    it("gives every section one root element with an id", () => {
      for (const section of site.sections) {
        const [root] = elements(section.html);
        expect(root.tag, section.name).toBe("section");
        expect(root.attribs.id, section.name).toMatch(/^[a-z][a-z-]*$/);
        expect(section.html.endsWith("</section>"), section.name).toBe(true);
        expect(section.html.match(/<section\b/g), section.name).toHaveLength(1);
      }
    });

    it("has unique ids, and every #link points at one of them", () => {
      const ids = all.flatMap((e) => (e.attribs.id ? [e.attribs.id] : []));
      expect(new Set(ids).size).toBe(ids.length);
      const anchors = all.flatMap((e) => (e.tag === "a" && e.attribs.href?.startsWith("#") ? [e.attribs.href.slice(1)] : []));
      expect(anchors.length).toBeGreaterThan(0);
      for (const anchor of anchors) expect(ids, `#${anchor}`).toContain(anchor);
      for (const e of all) {
        const labelledBy = e.attribs["aria-labelledby"];
        if (labelledBy) expect(ids, labelledBy).toContain(labelledBy);
      }
    });

    it("shows only photos that are in public/templates, each with alt text", () => {
      const images = all.filter((e) => e.tag === "img");
      expect(images.length).toBeGreaterThan(0);
      for (const { attribs } of images) {
        expect(attribs.src).toMatch(/^\/templates\/[a-z0-9-]+\.webp$/);
        expect(existsSync(`${PUBLIC_DIR}${attribs.src}`), attribs.src).toBe(true);
        expect(attribs.alt?.length, attribs.src).toBeGreaterThan(10);
      }
    });

    it("has exactly one h1", () => {
      expect(all.filter((e) => e.tag === "h1")).toHaveLength(1);
    });

    it("opens links to other sites in a new tab", () => {
      for (const { tag, attribs } of all) {
        if (tag === "a" && /^https?:/.test(attribs.href ?? "")) expect(attribs.target, attribs.href).toBe("_blank");
      }
    });

    it("uses only classes the site's Tailwind knows", async () => {
      const css = await compileSiteCss(site.sections);
      // What Tailwind wrote for a class, with its escapes taken out, e.g. `.md\:py-10` → `md:py-10`.
      const compiled = new Set([...css.matchAll(/\.((?:\\.|[\w-])+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1")));
      const used = new Set(all.flatMap((e) => (e.attribs.class ?? "").split(/\s+/).filter(Boolean)));
      const unknown = [...used].filter((c) => !compiled.has(c));
      expect(unknown).toEqual([]);
    });

    it("renders as a complete page with its fonts and colors", async () => {
      const css = await compileSiteCss(site.sections);
      const doc = renderSiteDocument(site, { css, ...opts });
      expect(doc).toContain(`<title>${template.page.title.replace(/&/g, "&amp;")}</title>`);
      expect(doc).toContain(`--site-accent:${template.theme.accent};`);
      expect(doc).toContain(`family=${template.theme.fonts.display.replace(/ /g, "+")}`);
      expect(doc).toContain(`family=${template.theme.fonts.body.replace(/ /g, "+")}`);
      expect(doc).not.toMatch(/<script|\son[a-z]+=|unsplash/i);
      for (const section of site.sections) expect(doc).toContain(section.html);
    });
  });
});
