import { describe, expect, it } from "vitest";
import {
  createSite,
  deleteSection,
  duplicateSection,
  insertSection,
  moveSection,
  setPageInfo,
  setSectionHidden,
  setTheme,
  updateSection,
} from "./ops";
import { buildSampleSite, HOSTILE_SECTION_RAW } from "./sample";
import { DEFAULT_THEME } from "./theme";
import { findViolations, TEST_IMAGE_HOST } from "./test-utils/invariants";
import { LIMITS, type OpResult, type Site } from "./types";

const opts = { imageHost: TEST_IMAGE_HOST };

function ok(result: OpResult): Extract<OpResult, { ok: true }> {
  if (!result.ok) throw new Error(`Expected ok, got ${result.error.code}: ${result.error.message}`);
  return result;
}

function errorCode(result: OpResult): string {
  if (result.ok) throw new Error("Expected an error");
  return result.error.code;
}

/** A site with three plain sections: A, B, C. */
function abc(): Site {
  return ok(
    createSite({
      ownerId: "user_1",
      sections: ["A", "B", "C"].map((name) => ({ name, html: `<section><h2>${name}</h2></section>` })),
    }),
  ).site;
}

const names = (site: Site) => site.sections.map((s) => s.name);

describe("createSite", () => {
  it("creates a site with defaults", () => {
    const { site, change } = ok(createSite({ ownerId: "user_1" }));
    expect(site.ownerId).toBe("user_1");
    expect(site.slug).toBeNull();
    expect(site.published).toBeNull();
    expect(site.theme).toEqual(DEFAULT_THEME);
    expect(site.sections).toEqual([]);
    expect(change.kind).toBe("create");
  });

  it("cleans sections passed in", () => {
    const { site } = ok(createSite({ ownerId: "u", sections: [{ name: "X", html: HOSTILE_SECTION_RAW }] }, opts));
    expect(findViolations(site.sections[0].html)).toEqual([]);
    expect(site.sections[0].html).not.toMatch(/<script|onerror|javascript:/i);
  });

  it("requires an owner", () => {
    expect(errorCode(createSite({ ownerId: "  " }))).toBe("invalid_input");
  });

  it("rejects a bad theme", () => {
    const theme = { ...DEFAULT_THEME, accent: "red;}</style><script>alert(1)</script>" };
    expect(errorCode(createSite({ ownerId: "u", theme }))).toBe("invalid_theme");
  });

  it("rejects more sections than allowed", () => {
    const sections = Array.from({ length: LIMITS.sections + 1 }, (_, i) => ({ name: `S${i}`, html: "<p>x</p>" }));
    expect(errorCode(createSite({ ownerId: "u", sections }))).toBe("too_many_sections");
  });

  it("gives every section a unique id", () => {
    const site = abc();
    expect(new Set(site.sections.map((s) => s.id)).size).toBe(3);
  });
});

describe("insertSection", () => {
  it("adds at the end by default and returns a change", () => {
    const before = abc();
    const { site, change } = ok(insertSection(before, { name: "D", html: "<section>D</section>" }));
    expect(names(site)).toEqual(["A", "B", "C", "D"]);
    expect(change).toMatchObject({ kind: "section_insert", summary: 'Added "D"', sectionId: site.sections[3].id });
  });

  it("adds at an index, clamped to the list", () => {
    expect(names(ok(insertSection(abc(), { name: "D", html: "<p>D</p>", index: 1 })).site)).toEqual(["A", "D", "B", "C"]);
    expect(names(ok(insertSection(abc(), { name: "D", html: "<p>D</p>", index: -5 })).site)[0]).toBe("D");
    expect(names(ok(insertSection(abc(), { name: "D", html: "<p>D</p>", index: 99 })).site)[3]).toBe("D");
  });

  it("does not change the site it was given", () => {
    const before = abc();
    const snapshot = structuredClone(before);
    ok(insertSection(before, { name: "D", html: "<p>D</p>" }));
    expect(before).toEqual(snapshot);
  });

  it("cleans hostile HTML", () => {
    const { site } = ok(insertSection(abc(), { name: "Bad", html: HOSTILE_SECTION_RAW }, opts));
    const html = site.sections[3].html;
    expect(findViolations(html)).toEqual([]);
    expect(html).toContain("Kind words");
    expect(html).toContain(`href="https://www.linkedin.com/in/mayaokafor"`);
  });

  it("rejects a section that is empty after cleaning", () => {
    expect(errorCode(insertSection(abc(), { name: "Bad", html: "<script>alert(1)</script>" }))).toBe("section_empty");
  });

  it("rejects raw HTML over the size limit", () => {
    const html = `<p>${"a".repeat(LIMITS.sectionBytes)}</p>`;
    expect(errorCode(insertSection(abc(), { name: "Big", html }))).toBe("section_too_large");
  });

  it("rejects a section that only goes over the size limit after cleaning adds rel", () => {
    const link = `<a href="https://x.example">x</a>`;
    const html = link.repeat(Math.floor(LIMITS.sectionBytes / link.length));
    expect(new TextEncoder().encode(html).length).toBeLessThanOrEqual(LIMITS.sectionBytes);
    expect(errorCode(insertSection(abc(), { name: "Links", html }))).toBe("section_too_large");
  });

  it("rejects a site over the total size limit", () => {
    let site = abc();
    const chunk = `<p>${"a".repeat(45 * 1024)}</p>`;
    for (let i = 0; i < 4; i++) site = ok(insertSection(site, { name: `Big ${i}`, html: chunk })).site;
    expect(errorCode(insertSection(site, { name: "One more", html: chunk }))).toBe("site_too_large");
  });

  it("rejects the 21st section", () => {
    let site = ok(createSite({ ownerId: "u" })).site;
    for (let i = 0; i < LIMITS.sections; i++) site = ok(insertSection(site, { name: `S${i}`, html: "<p>x</p>" })).site;
    expect(errorCode(insertSection(site, { name: "S20", html: "<p>x</p>" }))).toBe("too_many_sections");
  });

  it("cleans and caps the name", () => {
    const { site } = ok(insertSection(abc(), { name: `  <b>Hi</b>\n\tthere ${"x".repeat(100)}`, html: "<p>x</p>" }));
    const name = site.sections[3].name;
    expect(name.startsWith("<b>Hi</b> there")).toBe(true);
    expect(name.length).toBe(LIMITS.sectionName);
  });

  it("requires a name", () => {
    expect(errorCode(insertSection(abc(), { name: " ", html: "<p>x</p>" }))).toBe("invalid_input");
  });
});

describe("updateSection", () => {
  it("replaces HTML and cleans it", () => {
    const site = abc();
    const id = site.sections[1].id;
    const { site: next, change } = ok(updateSection(site, id, { html: `<p onclick="x()">New</p>` }));
    expect(next.sections[1].html).toBe("<p>New</p>");
    expect(next.sections[1].id).toBe(id);
    expect(change).toMatchObject({ kind: "section_update", summary: 'Edited "B"' });
  });

  it("renames", () => {
    const site = abc();
    const { site: next, change } = ok(updateSection(site, site.sections[0].id, { name: "Intro" }));
    expect(names(next)).toEqual(["Intro", "B", "C"]);
    expect(change.summary).toBe('Renamed "Intro"');
  });

  it("errors on an unknown id", () => {
    expect(errorCode(updateSection(abc(), "nope", { html: "<p>x</p>" }))).toBe("section_not_found");
  });
});

describe("moveSection", () => {
  it("moves up and down", () => {
    const site = abc();
    const c = site.sections[2].id;
    expect(names(ok(moveSection(site, c, 0)).site)).toEqual(["C", "A", "B"]);
    expect(ok(moveSection(site, c, 0)).change.summary).toBe('Moved "C" up');
    expect(names(ok(moveSection(site, site.sections[0].id, 2)).site)).toEqual(["B", "C", "A"]);
  });

  it("rejects positions outside the list", () => {
    const site = abc();
    expect(errorCode(moveSection(site, site.sections[0].id, 3))).toBe("invalid_input");
    expect(errorCode(moveSection(site, site.sections[0].id, -1))).toBe("invalid_input");
    expect(errorCode(moveSection(site, site.sections[0].id, 1.5))).toBe("invalid_input");
  });
});

describe("duplicateSection", () => {
  it("puts a copy with a new id right after the original", () => {
    const site = abc();
    const { site: next, change } = ok(duplicateSection(site, site.sections[0].id));
    expect(names(next)).toEqual(["A", "A copy", "B", "C"]);
    expect(next.sections[1].id).not.toBe(next.sections[0].id);
    expect(next.sections[1].html).toBe(next.sections[0].html);
    expect(change.sectionId).toBe(next.sections[1].id);
  });

  it("respects the section limit", () => {
    let site = ok(createSite({ ownerId: "u" })).site;
    for (let i = 0; i < LIMITS.sections; i++) site = ok(insertSection(site, { name: `S${i}`, html: "<p>x</p>" })).site;
    expect(errorCode(duplicateSection(site, site.sections[0].id))).toBe("too_many_sections");
  });
});

describe("deleteSection and setSectionHidden", () => {
  it("deletes", () => {
    const site = abc();
    const { site: next, change } = ok(deleteSection(site, site.sections[1].id));
    expect(names(next)).toEqual(["A", "C"]);
    expect(change.summary).toBe('Deleted "B"');
  });

  it("hides and shows", () => {
    const site = abc();
    const id = site.sections[0].id;
    const hidden = ok(setSectionHidden(site, id, true));
    expect(hidden.site.sections[0].hidden).toBe(true);
    expect(hidden.change.summary).toBe('Hid "A"');
    expect(ok(setSectionHidden(hidden.site, id, false)).site.sections[0].hidden).toBe(false);
  });

  it("errors on unknown ids", () => {
    expect(errorCode(deleteSection(abc(), "nope"))).toBe("section_not_found");
    expect(errorCode(setSectionHidden(abc(), "nope", true))).toBe("section_not_found");
  });
});

describe("setTheme", () => {
  it("merges a partial change", () => {
    const { site, change } = ok(setTheme(abc(), { accent: "#3047F0", fonts: { display: "Syne" } }));
    expect(site.theme.accent).toBe("#3047f0");
    expect(site.theme.fonts).toEqual({ display: "Syne", body: DEFAULT_THEME.fonts.body });
    expect(change).toMatchObject({ kind: "theme", summary: "Changed accent color, fonts" });
  });

  it.each([
    ["CSS injection in the accent", { accent: "red;}</style><script>alert(1)</script>" }],
    ["a named color", { accent: "red" }],
    ["a short hex", { colors: { bg: "#fff" } }],
    ["url() in a color", { colors: { bg: "url(https://evil.example)" } }],
    ["a font not on the list", { fonts: { body: "Comic Sans MS" } }],
    ["a font with CSS in it", { fonts: { body: "Inter',x;}body{background:url(x)}" } }],
    ["an unknown corner style", { corners: "blobby" }],
    ["an unknown mode", { mode: "sepia" }],
    ["a font that is not a string", { fonts: { display: { toString: null } } }],
  ])("rejects %s", (_, patch) => {
    expect(errorCode(setTheme(abc(), patch as never))).toBe("invalid_theme");
  });
});

describe("setPageInfo", () => {
  it("updates and cleans text", () => {
    const { site } = ok(setPageInfo(abc(), { title: "  Maya\n Okafor ", description: "x".repeat(500) }));
    expect(site.page.title).toBe("Maya Okafor");
    expect(site.page.description.length).toBe(LIMITS.pageDescription);
  });

  it("leaves fields that were not passed", () => {
    const site = ok(setPageInfo(abc(), { title: "T", description: "D" })).site;
    expect(ok(setPageInfo(site, { title: "New" })).site.page).toEqual({ title: "New", description: "D" });
  });
});

describe("sample site", () => {
  it("builds through the site functions and comes out clean", () => {
    const site = buildSampleSite(opts);
    expect(site.sections.length).toBe(8);
    for (const section of site.sections) expect(findViolations(section.html)).toEqual([]);
  });
});

describe("keeping a given section id", () => {
  it("createSite and insertSection keep a well-formed, free id", () => {
    const site = ok(createSite({ ownerId: "u", sections: [{ id: "s_keep", name: "A", html: "<section>A</section>" }] })).site;
    expect(site.sections[0].id).toBe("s_keep");
    const added = ok(insertSection(site, { id: "s_new", name: "B", html: "<section>B</section>" }));
    expect(added.change.sectionId).toBe("s_new");
  });

  it("refuses an id that is taken or malformed", () => {
    const site = abc();
    const taken = site.sections[0].id;
    expect(errorCode(insertSection(site, { id: taken, name: "X", html: "<p>x</p>" }))).toBe("invalid_input");
    expect(errorCode(insertSection(site, { id: '"><img src=x>', name: "X", html: "<p>x</p>" }))).toBe("invalid_input");
    expect(errorCode(createSite({ ownerId: "u", sections: [{ id: "a", name: "A", html: "<p>a</p>" }, { id: "a", name: "B", html: "<p>b</p>" }] }))).toBe(
      "invalid_input",
    );
  });

  it("duplicateSection keeps a given id for the copy", () => {
    const site = abc();
    const done = ok(duplicateSection(site, site.sections[1].id, "s_copy"));
    expect(done.site.sections[2].id).toBe("s_copy");
    expect(errorCode(duplicateSection(site, site.sections[1].id, site.sections[0].id))).toBe("invalid_input");
  });
});
