import { beforeEach, describe, expect, it, vi } from "vitest";
import { zodTextFormat } from "openai/helpers/zod";
import { BriefSchema, checkBrief, parseBrief, type RawBrief } from "./brief";

/**
 * The build without OpenAI: `parseStructured` is replaced, so these check what
 * the build does with good, bad and missing model output.
 */
const parseStructured = vi.fn();
vi.mock("./openai", () => ({ parseStructured: (...args: unknown[]) => parseStructured(...args) }));

const { limited, sectionAnchors, writeBrief, writeSection } = await import("./build");

const rawBrief = (over: Partial<RawBrief> = {}): RawBrief => ({
  site_type: "portfolio",
  audience: "Hiring managers at product companies.",
  direction: "Editorial and calm, with big serif headings.",
  message: "I went with an editorial look.",
  style_guide: "Sections py-24 px-6, max-w-5xl mx-auto.",
  page: { title: "Maya Okafor · Product designer", description: "Product designer in Berlin." },
  theme: {
    mode: "light",
    accent: "#F2542D",
    colors: { bg: "#fbfaf7", surface: "#f1efe9", fg: "#141412", muted: "#5f5d57", line: "#e6e3dc" },
    fonts: { display: "Fraunces", body: "Inter" },
    corners: "soft",
  },
  sections: [
    { name: "Intro", purpose: "Name and role.", layout_from: "" },
    { name: "Projects", purpose: "Kestrel app redesign.", layout_from: "" },
    { name: "Contact", purpose: "Email.", layout_from: "" },
  ],
  ...over,
});

const ctx = { userId: "user_1", siteId: "site_1", traceId: "trace_1", model: "strong", variant: "strong" as const, template: null };

beforeEach(() => parseStructured.mockReset());

describe("BriefSchema", () => {
  it("is a valid strict structured-output schema", () => {
    const format = zodTextFormat(BriefSchema, "design_brief");
    expect(format.strict).toBe(true);
    const json = JSON.stringify(format.schema);
    expect(json).toContain('"additionalProperties":false');
    expect(json).toContain("Fraunces");
  });
});

describe("checkBrief", () => {
  it("accepts a good brief and normalizes the theme", () => {
    const checked = checkBrief(rawBrief());
    expect(checked.ok).toBe(true);
    if (checked.ok) expect(checked.brief.theme.accent).toBe("#f2542d");
  });

  it("rejects faint text, with a reason the model can act on", () => {
    const raw = rawBrief();
    const checked = checkBrief({ ...raw, theme: { ...raw.theme, colors: { ...raw.theme.colors, fg: "#cccccc" } } });
    expect(checked).toMatchObject({ ok: false, problem: expect.stringContaining("contrast") });
  });

  it("rejects too few or too many sections", () => {
    expect(checkBrief(rawBrief({ sections: [{ name: "Intro", purpose: "x", layout_from: "" }] })).ok).toBe(false);
    const many = Array.from({ length: 9 }, (_, i) => ({ name: `S${i}`, purpose: "x", layout_from: "" }));
    expect(checkBrief(rawBrief({ sections: many })).ok).toBe(false);
  });

  it("round-trips through parseBrief, and refuses a tampered one", () => {
    const checked = checkBrief(rawBrief());
    if (!checked.ok) throw new Error("expected ok");
    expect(parseBrief(JSON.parse(JSON.stringify(checked.brief)))).toEqual(checked.brief);
    expect(parseBrief({ ...checked.brief, theme: { ...checked.brief.theme, accent: "red;}body{x" } })).toBeNull();
    expect(parseBrief("nope")).toBeNull();
  });
});

describe("writeBrief", () => {
  it("retries once with the problem, then succeeds", async () => {
    const raw = rawBrief();
    parseStructured
      .mockResolvedValueOnce({ ...raw, theme: { ...raw.theme, fonts: { display: "Comic Sans", body: "Inter" } } })
      .mockResolvedValueOnce(raw);
    const brief = await writeBrief(ctx, "I'm a designer");
    expect(brief?.page.title).toBe(raw.page.title);
    expect(parseStructured).toHaveBeenCalledTimes(2);
    expect(parseStructured.mock.calls[1][0].input).toContain("Comic Sans");
  });

  it("keeps the plan with default colors when the palette is bad twice", async () => {
    const raw = rawBrief();
    const faint = { ...raw, theme: { ...raw.theme, mode: "dark" as const, colors: { ...raw.theme.colors, fg: "#eeeeee" } } };
    parseStructured.mockResolvedValue(faint);
    const brief = await writeBrief(ctx, "I'm a designer");
    expect(brief?.sections).toHaveLength(3);
    expect(brief?.theme.colors.fg).toBe("#141412");
    expect(brief?.theme.fonts.display).toBe("Fraunces");
  });

  it("gives up after two empty answers", async () => {
    parseStructured.mockResolvedValue(null);
    expect(await writeBrief(ctx, "x")).toBeNull();
    expect(parseStructured).toHaveBeenCalledTimes(2);
  });

  it("traces every call with site_id, step and model", async () => {
    parseStructured.mockResolvedValue(rawBrief());
    await writeBrief(ctx, "x");
    expect(parseStructured.mock.calls[0][0].trace).toMatchObject({
      traceId: "trace_1",
      distinctId: "user_1",
      properties: { site_id: "site_1", step: "brief", model: "strong" },
    });
  });
});

describe("writeSection", () => {
  const brief = (() => {
    const checked = checkBrief(rawBrief());
    if (!checked.ok) throw new Error("expected ok");
    return checked.brief;
  })();

  it("returns cleaned HTML", async () => {
    parseStructured.mockResolvedValue({
      html: '<section id="intro" class="py-24" onclick="x()"><h1 class="font-display">Maya</h1><script>alert(1)</script></section>',
    });
    const written = await writeSection(ctx, brief, 0, "x");
    expect(written).toMatchObject({ ok: true, name: "Intro" });
    if (written.ok) {
      expect(written.html).not.toMatch(/script|onclick/);
      expect(written.html).toContain("Maya");
    }
  });

  it("retries once when the HTML is unusable, then gives up", async () => {
    parseStructured.mockResolvedValue({ html: "<script>alert(1)</script>" });
    expect(await writeSection(ctx, brief, 1, "x")).toEqual({ ok: false });
    expect(parseStructured).toHaveBeenCalledTimes(2);
    expect(parseStructured.mock.calls[1][0].input).toContain("rejected");
    expect(parseStructured.mock.calls[1][0].trace.properties).toMatchObject({ step: "section", section_name: "Projects", attempt: 2 });
  });

  it("tells the model the section's id and the whole plan", async () => {
    parseStructured.mockResolvedValue({ html: "<section><p>Hi</p></section>" });
    await writeSection(ctx, brief, 2, "x");
    const input: string = parseStructured.mock.calls[0][0].input;
    expect(input).toContain('id="contact"');
    expect(input).toContain('Projects (id="projects")');
  });
});

describe("a picked template", () => {
  const linkCtx = { ...ctx, template: "link_page" as const };
  const prompt = "Link page for Taller Marea, a ceramics studio in Valencia. Colors: bg #F3ECE2, accent #2F6E73.";
  const brief = (() => {
    const checked = checkBrief(
      rawBrief({
        site_type: "link_page",
        sections: [
          { name: "Header", purpose: "Inés and the studio.", layout_from: "Header" },
          { name: "Links", purpose: "Kiln drop, shop, class.", layout_from: "links" },
          { name: "Care", purpose: "Three care notes.", layout_from: "Something made up" },
        ],
      }),
    );
    if (!checked.ok) throw new Error("expected ok");
    return checked.brief;
  })();

  it("keeps their description and adds the template as a visual reference to the brief", async () => {
    parseStructured.mockResolvedValue(rawBrief());
    await writeBrief(linkCtx, prompt);
    const input: string = parseStructured.mock.calls[0][0].input;
    expect(input).toContain(prompt);
    expect(input).toContain("Visual reference: they picked the Link page template");
    expect(input).toContain("Use it for the look only");
    expect(input).toContain("follow what they wrote; it always wins");
    expect(input).toContain("Young Serif");
    // The template's own copy is never in the brief.
    expect(input).not.toContain("Bara Bakehouse");
    expect(input).not.toContain("/templates/");
  });

  it("tells the brief to leave layouts empty when no template was picked", async () => {
    parseStructured.mockResolvedValue(rawBrief());
    await writeBrief(ctx, prompt);
    const input: string = parseStructured.mock.calls[0][0].input;
    expect(input).not.toContain("Visual reference");
    expect(input).toContain("leave layout_from empty");
  });

  it("gives a section the template section it borrows its layout from, without its photos", async () => {
    parseStructured.mockResolvedValue({ html: '<section id="header"><h1>Taller Marea</h1></section>' });
    await writeSection(linkCtx, brief, 0, prompt);
    const input: string = parseStructured.mock.calls[0][0].input;
    expect(input).toContain(prompt);
    expect(input).toContain('Layout to follow: the template\'s "Header" section');
    expect(input).toContain("ring-offset-bg");
    expect(input).toContain("[photo: ");
    expect(input).not.toContain("/templates/");
    expect(input).not.toContain("<img");
  });

  it("matches layout names case-insensitively, and skips names the template doesn't have", async () => {
    parseStructured.mockResolvedValue({ html: '<section id="links"><p>Hi</p></section>' });
    await writeSection(linkCtx, brief, 1, prompt);
    expect(parseStructured.mock.calls[0][0].input).toContain('the template\'s "Links" section');

    parseStructured.mockClear();
    await writeSection(linkCtx, brief, 2, prompt);
    const input: string = parseStructured.mock.calls[0][0].input;
    expect(input).toContain("Visual reference: the Link page template");
    expect(input).not.toContain("Layout to follow");
  });

  it("refuses a section that copies a template photo, and asks again", async () => {
    parseStructured.mockResolvedValue({
      html: '<section id="header"><img src="/templates/link-page-avatar.webp" alt="bread"><h1>Taller Marea</h1></section>',
    });
    expect(await writeSection(linkCtx, brief, 0, prompt)).toEqual({ ok: false });
    expect(parseStructured).toHaveBeenCalledTimes(2);
    expect(parseStructured.mock.calls[1][0].input).toContain("used a photo from the template");
  });

  it("refuses a template photo hidden behind HTML entities too", async () => {
    parseStructured.mockResolvedValue({
      html: '<section id="header"><img src="&#47;templates&#47;link-page-avatar.webp" alt="bread"><h1>Taller Marea</h1></section>',
    });
    expect(await writeSection(linkCtx, brief, 0, prompt)).toEqual({ ok: false });
    expect(parseStructured.mock.calls[1][0].input).toContain("used a photo from the template");
  });

  it("adds nothing about templates to sections when none was picked", async () => {
    parseStructured.mockResolvedValue({ html: '<section id="header"><p>Hi</p></section>' });
    await writeSection(ctx, brief, 0, prompt);
    expect(parseStructured.mock.calls[0][0].input).not.toContain("Visual reference");
  });
});

describe("sectionAnchors", () => {
  it("makes unique ids that pass the sanitizer", () => {
    const checked = checkBrief(
      rawBrief({
        sections: [
          { name: "Projects", purpose: "a", layout_from: "" },
          { name: "Projects", purpose: "b", layout_from: "" },
          { name: "2024 work", purpose: "c", layout_from: "" },
        ],
      }),
    );
    if (!checked.ok) throw new Error("expected ok");
    expect(sectionAnchors(checked.brief)).toEqual(["projects", "projects-2", "section-3"]);
  });

  it("keeps adding to a suffix until the id is free", () => {
    const checked = checkBrief(
      rawBrief({
        sections: [
          { name: "About", purpose: "a", layout_from: "" },
          { name: "About 2", purpose: "b", layout_from: "" },
          { name: "About", purpose: "c", layout_from: "" },
        ],
      }),
    );
    if (!checked.ok) throw new Error("expected ok");
    expect(sectionAnchors(checked.brief)).toEqual(["about", "about-2", "about-3"]);
  });
});

describe("limited", () => {
  it("runs at most `limit` at once and keeps the order", async () => {
    let running = 0;
    let peak = 0;
    const tasks = [30, 5, 20, 1, 10].map((ms, i) => async () => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return i;
    });
    expect(await Promise.all(limited(tasks, 2))).toEqual([0, 1, 2, 3, 4]);
    expect(peak).toBe(2);
  });
});
