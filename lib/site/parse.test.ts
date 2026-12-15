import { describe, expect, it } from "vitest";
import { contentOf, parseSiteContent } from "./parse";
import { buildSampleSite, HOSTILE_SECTION_RAW } from "./sample";
import { DEFAULT_THEME } from "./theme";
import { findViolations, TEST_IMAGE_HOST } from "./test-utils/invariants";
import { LIMITS } from "./types";

const who = { id: "site-1", ownerId: "user_1" };
const opts = { imageHost: TEST_IMAGE_HOST };

describe("parseSiteContent", () => {
  it("round-trips a saved site, keeping section ids and order", () => {
    const site = buildSampleSite({ id: who.id, includeHostile: false });
    const parsed = parseSiteContent(JSON.parse(JSON.stringify(contentOf(site))), who, opts);
    expect(parsed).not.toBeNull();
    expect(parsed!.sections.map((s) => s.id)).toEqual(site.sections.map((s) => s.id));
    expect(contentOf(parsed!)).toEqual(contentOf(site));
    expect(parsed!.id).toBe(who.id);
    expect(parsed!.ownerId).toBe(who.ownerId);
  });

  it("cleans hostile HTML from the browser before it can be stored", () => {
    const parsed = parseSiteContent(
      { page: { title: "x", description: "" }, theme: DEFAULT_THEME, sections: [{ id: "s_a", name: "Bad", html: HOSTILE_SECTION_RAW, hidden: false }] },
      who,
      opts,
    );
    expect(parsed).not.toBeNull();
    expect(findViolations(parsed!.sections[0].html)).toEqual([]);
  });

  it("refuses what isn't a site", () => {
    const base = { page: { title: "", description: "" }, theme: DEFAULT_THEME };
    expect(parseSiteContent(null, who)).toBeNull();
    expect(parseSiteContent({ ...base, sections: "nope" }, who)).toBeNull();
    expect(parseSiteContent({ ...base, sections: [1] }, who)).toBeNull();
    expect(parseSiteContent({ ...base, theme: { ...DEFAULT_THEME, accent: "red; x:url(y)" }, sections: [] }, who)).toBeNull();
    expect(parseSiteContent({ ...base, sections: [{ id: "bad id!", name: "A", html: "<p>a</p>" }] }, who)).toBeNull();
    const tooMany = Array.from({ length: LIMITS.sections + 1 }, (_, i) => ({ id: `s_${i}`, name: "A", html: "<p>a</p>" }));
    expect(parseSiteContent({ ...base, sections: tooMany }, who)).toBeNull();
  });

  it("drops anything beyond the content", () => {
    const parsed = parseSiteContent(
      { page: { title: "T", description: "D", extra: 1 }, theme: DEFAULT_THEME, sections: [], ownerId: "someone_else", slug: "x" },
      who,
    );
    expect(parsed!.ownerId).toBe(who.ownerId);
    expect(parsed!.slug).toBeNull();
    expect(parsed!.page).toEqual({ title: "T", description: "D" });
  });
});
