import { describe, expect, it } from "vitest";
import { classCandidates, compileClassesCss, compileSiteCss } from "./css";
import { renderSiteDocument } from "./render";
import { sanitizeSectionHtml } from "./sanitize";
import { buildSampleSite } from "./sample";
import { contrastRatio, DEFAULT_THEME, onAccent, themeToCss } from "./theme";
import { TEST_IMAGE_HOST } from "./test-utils/invariants";
import type { Section, SiteContent, Theme } from "./types";

const opts = { imageHost: TEST_IMAGE_HOST };

const section = (html: string, hidden = false, name = "S"): Section => ({ id: name, name, html, hidden });

function content(sections: Section[], page = { title: "Maya", description: "Hi" }): SiteContent {
  return { page, theme: DEFAULT_THEME, sections };
}

describe("renderSiteDocument", () => {
  it("renders a full document with the theme and fonts", () => {
    const doc = renderSiteDocument(content([section("<p>Hello</p>")]), { css: ".x{}", ...opts });
    expect(doc.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(doc).toContain("<title>Maya</title>");
    expect(doc).toContain("--site-accent:#f2542d;");
    expect(doc).toContain("https://fonts.googleapis.com/css2?family=Fraunces");
    expect(doc).toContain("family=Inter:wght@");
    expect(doc).toContain("<p>Hello</p>");
  });

  it("adds share tags and a canonical link only for a published address", () => {
    const page = content([section("<p>Hello</p>")], { title: `Maya "M"`, description: "Frontend engineer" });
    const published = renderSiteDocument(page, { css: "", url: "https://folio.test/s/maya" });
    expect(published).toContain(`<link rel="canonical" href="https://folio.test/s/maya">`);
    expect(published).toContain(`<meta property="og:title" content="Maya &quot;M&quot;">`);
    expect(published).toContain(`<meta property="og:description" content="Frontend engineer">`);
    expect(published).toContain(`<meta property="og:url" content="https://folio.test/s/maya">`);
    expect(published).toContain(`<meta name="twitter:card" content="summary">`);
    expect(published).not.toContain("<script");
    const preview = renderSiteDocument(page, { css: "" });
    expect(preview).not.toContain("og:title");
    expect(preview).not.toContain("canonical");
  });

  it("escapes the title and description", () => {
    const doc = renderSiteDocument(
      content([], { title: `</title><script>alert(1)</script>`, description: `"><script>alert(2)</script>` }),
      { css: "" },
    );
    expect(doc).not.toContain("<script");
    expect(doc).toContain("&lt;/title&gt;&lt;script&gt;");
    expect(doc).toContain(`content="&quot;&gt;&lt;script&gt;`);
  });

  it("cleans section HTML again, even if a bad row got saved", () => {
    const doc = renderSiteDocument(content([section(`<p onclick="x()">a</p><script>alert(1)</script>`)]), { css: "" });
    expect(doc).not.toMatch(/<script|onclick/);
  });

  it("falls back to the default theme if the saved one is invalid", () => {
    const bad = { ...DEFAULT_THEME, accent: "red;}</style><script>alert(1)</script>" } as Theme;
    const doc = renderSiteDocument({ ...content([]), theme: bad }, { css: "" });
    expect(doc).not.toContain("<script");
    expect(doc).toContain("--site-accent:#f2542d;");
  });

  it("stops CSS from closing the style element", () => {
    const doc = renderSiteDocument(content([]), { css: "a{}</style><script>alert(1)</script>" });
    expect(doc).not.toContain("</style><script>");
  });

  it("skips hidden sections unless asked", () => {
    const sections = [section("<p>shown</p>", false, "a"), section("<p>secret</p>", true, "b")];
    expect(renderSiteDocument(content(sections), { css: "" })).not.toContain("secret");
    expect(renderSiteDocument(content(sections), { css: "", includeHidden: true })).toContain("secret");
  });

  it("adds the Made with Folio badge only when asked, with its link escaped", () => {
    const page = content([section("<p>Hello</p>")]);
    const plain = renderSiteDocument(page, { css: "" });
    expect(plain).not.toContain("Made with Folio");
    expect(plain).not.toContain("folio-badge");

    const badged = renderSiteDocument(page, { css: "", badge: { href: `https://folio.test/?a=1&b="x"` } });
    expect(badged).toContain("Made with Folio");
    expect(badged).toContain(`href="https://folio.test/?a=1&amp;b=&quot;x&quot;"`);
    expect(badged).toContain(".folio-badge{");
    // After the page content, outside <main>.
    expect(badged.indexOf("folio-badge\"")).toBeGreaterThan(badged.indexOf("</main>"));
    expect(badged).not.toMatch(/<script/i);
  });

  it("renders the sample without any script", () => {
    const site = buildSampleSite(opts);
    const doc = renderSiteDocument(site, { css: "", ...opts });
    expect(doc).not.toMatch(/<script|javascript:|\son[a-z]+=|<iframe|<object|<embed|<form/i);
    expect(doc).toContain("Kind words");
  });
});

describe("themeToCss", () => {
  it("picks dark text on a light accent and white on a dark one", () => {
    expect(themeToCss({ ...DEFAULT_THEME, accent: "#d6f76b" })).toContain("--site-on-accent:#111111;");
    expect(themeToCss({ ...DEFAULT_THEME, accent: "#3047f0" })).toContain("--site-on-accent:#ffffff;");
  });

  it("picks whichever text color has the higher contrast ratio", () => {
    for (const accent of ["#f2542d", "#3047f0", "#0e9f6e", "#7b61ff", "#e8a317", "#e5487d", "#777777", "#000000", "#ffffff"]) {
      const chosen = onAccent(accent);
      const other = chosen === "#111111" ? "#ffffff" : "#111111";
      expect(contrastRatio(accent, chosen)).toBeGreaterThanOrEqual(contrastRatio(accent, other));
    }
  });

  it("maps corners to a radius", () => {
    expect(themeToCss({ ...DEFAULT_THEME, corners: "sharp" })).toContain("--site-radius:0px;");
  });
});

describe("compileSiteCss", () => {
  it("compiles the theme tokens the sections use", async () => {
    const css = await compileSiteCss([
      section(
        `<div class="bg-accent text-on-accent bg-surface/50 font-display font-body rounded-theme border-line md:grid-cols-2 hover:text-fg">x</div>`,
      ),
    ]);
    expect(css).toContain(".bg-accent{background-color:var(--site-accent)}");
    expect(css).toContain(".text-on-accent{color:var(--site-on-accent)}");
    expect(css).toContain(".font-display{font-family:var(--site-font-display)}");
    expect(css).toContain(".rounded-theme{border-radius:var(--site-radius)}");
    expect(css).toMatch(/\.md\\:grid-cols-2\{/);
    expect(css).toMatch(/\.bg-surface\\\/50\{/);
    expect(css).toMatch(/\.hover\\:text-fg:hover\{/);
  });

  it("includes preflight", async () => {
    expect(await compileSiteCss([section("<p>x</p>")])).toContain("box-sizing:border-box");
  });

  it("produces nothing for colors outside the theme", async () => {
    const css = await compileSiteCss([section(`<div class="bg-red-500 text-blue-600">x</div>`)]);
    expect(css).not.toContain("bg-red-500");
    expect(css).not.toContain("text-blue-600");
  });

  it("never compiles a class that loads something, even from a bad row", async () => {
    const css = await compileSiteCss([section(`<div class="bg-[url(https://evil.example/x.png)] p-4">x</div>`)]);
    expect(css).not.toContain("evil");
    expect(css).not.toContain("url(");
  });

  it("drops variants outside the selector expansion budget on both CSS paths", async () => {
    const rejected = [
      "[&>p]:[&>p]:[&>p]:[&>p]:underline",
      "group-[&.a,&.b]:[&>p,&>a]:underline",
      "marker:marker:underline",
      `${"hover:".repeat(9)}underline`,
    ];
    const allowed = ["sm:[&>p]:underline", "group-[.is-active]:block", "[scrollbar-width:none]", "min-[400px]:grid"];
    const html = `<p class="${[...rejected, ...allowed].join(" ")}">x</p>`;
    const clean = sanitizeSectionHtml(html, opts);
    expect(classCandidates(html)).toEqual(allowed);
    expect(clean.html).toBe(`<p class="${allowed.join(" ").replace("&>", "&amp;&gt;")}">x</p>`);

    const css = await compileClassesCss([...rejected, ...allowed]);
    expect(css).toBe(await compileClassesCss(allowed));
    expect(css).toContain("text-decoration-line:underline");
    expect(css).toContain("scrollbar-width:none");
    expect(css).toContain(".is-active");
  });

  it("only includes classes from visible sections, and none from earlier calls", async () => {
    await compileSiteCss([section(`<div class="tracking-widest">x</div>`)]);
    const css = await compileSiteCss([section(`<div class="p-4">x</div>`), section(`<div class="m-8">x</div>`, true)]);
    expect(css).toContain(".p-4{");
    expect(css).not.toContain(".m-8{");
    expect(css).not.toContain("tracking-widest");
  });

  it("reads class names with an HTML parser", () => {
    expect(classCandidates(`<p class="a  b">x</p><span class='c'>class="fake"</span>`).sort()).toEqual(["a", "b", "c"]);
  });
});
