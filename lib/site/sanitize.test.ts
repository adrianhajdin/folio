import { describe, expect, it } from "vitest";
import { sanitizeSectionHtml } from "./sanitize";
import { findViolations, TEST_IMAGE_HOST } from "./test-utils/invariants";

const clean = (html: string) => sanitizeSectionHtml(html, { imageHost: TEST_IMAGE_HOST });
const BLOB_IMG = `https://${TEST_IMAGE_HOST}/photos/me.webp`;

/**
 * Each attack: the input, and text that must not appear in the output
 * (checked case-insensitively). Every output is also run through the
 * invariant check below.
 */
const ATTACKS: { name: string; html: string; mustNotContain: string[] }[] = [
  // Scripts
  { name: "script tag", html: `<p>hi</p><script>alert(1)</script>`, mustNotContain: ["<script", "alert"] },
  { name: "script, mixed case", html: `<ScRiPt>alert(1)</sCrIpT><p>ok</p>`, mustNotContain: ["script", "alert"] },
  { name: "script with src", html: `<script src="https://evil.example/x.js"></script><p>ok</p>`, mustNotContain: ["script", "evil"] },
  { name: "nested script split", html: `<scr<script>ipt>alert(1)</scr</script>ipt><p>ok</p>`, mustNotContain: ["<script", "alert(1)</"] },
  { name: "unclosed script", html: `<p>ok</p><script>alert(1)`, mustNotContain: ["script", "alert"] },
  { name: "script inside allowed tag", html: `<div><span><script>alert(1)</script>text</span></div>`, mustNotContain: ["script", "alert"] },

  // Event handlers
  { name: "onerror on img", html: `<img src="x" onerror="alert(1)">`, mustNotContain: ["onerror", "alert"] },
  { name: "onclick on div", html: `<div onclick="alert(1)">x</div>`, mustNotContain: ["onclick", "alert"] },
  { name: "handler, uppercase", html: `<p ONMOUSEOVER="alert(1)">x</p>`, mustNotContain: ["onmouseover", "alert"] },
  { name: "handler without quotes", html: `<a href="#x" onfocus=alert(1) autofocus>x</a>`, mustNotContain: ["onfocus", "autofocus", "alert"] },
  { name: "handler after slash", html: `<p/onclick="alert(1)">x</p>`, mustNotContain: ["onclick", "alert"] },
  { name: "onload on section", html: `<section onload="alert(1)">x</section>`, mustNotContain: ["onload", "alert"] },
  { name: "svg onload", html: `<svg onload="alert(1)"><circle r="1"/></svg><p>ok</p>`, mustNotContain: ["svg", "onload", "alert"] },
  { name: "body onload", html: `<body onload="alert(1)"><p>ok</p></body>`, mustNotContain: ["body", "onload", "alert"] },

  // Links that run JavaScript
  { name: "javascript: href", html: `<a href="javascript:alert(1)">x</a>`, mustNotContain: ["javascript", "alert"] },
  { name: "javascript:, mixed case", html: `<a href="JaVaScRiPt:alert(1)">x</a>`, mustNotContain: ["javascript", "alert"] },
  { name: "javascript: with leading space", html: `<a href="  javascript:alert(1)">x</a>`, mustNotContain: ["javascript", "alert"] },
  { name: "javascript: with newline inside", html: `<a href="java\nscript:alert(1)">x</a>`, mustNotContain: ["script:", "alert"] },
  { name: "javascript: with tab entity", html: `<a href="jav&#x09;ascript:alert(1)">x</a>`, mustNotContain: ["ascript", "alert"] },
  { name: "javascript: decimal entities", html: `<a href="&#106;&#97;&#118;&#97;&#115;&#99;&#114;&#105;&#112;&#116;&#58;alert(1)">x</a>`, mustNotContain: ["&#106", "javascript", "alert"] },
  { name: "javascript: hex entities", html: `<a href="&#x6A;avascript&colon;alert(1)">x</a>`, mustNotContain: ["avascript", "alert"] },
  { name: "javascript: null byte", html: `<a href="java\u0000script:alert(1)">x</a>`, mustNotContain: ["script:", "alert"] },
  { name: "vbscript: href", html: `<a href="vbscript:msgbox(1)">x</a>`, mustNotContain: ["vbscript", "msgbox"] },
  { name: "data: html href", html: `<a href="data:text/html,<script>alert(1)</script>">x</a>`, mustNotContain: ["data:", "alert"] },
  { name: "data: base64 href", html: `<a href="data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==">x</a>`, mustNotContain: ["data:", "base64"] },
  { name: "protocol-relative href", html: `<a href="//evil.example">x</a>`, mustNotContain: ["evil"] },
  { name: "relative href", html: `<a href="/admin">x</a>`, mustNotContain: ["/admin"] },
  { name: "xlink:href", html: `<a xlink:href="javascript:alert(1)">x</a>`, mustNotContain: ["xlink", "javascript"] },
  { name: "formaction", html: `<a href="#a" formaction="javascript:alert(1)">x</a>`, mustNotContain: ["formaction", "javascript"] },

  // Frames, plugins and forms
  { name: "iframe", html: `<iframe src="https://evil.example"></iframe><p>ok</p>`, mustNotContain: ["iframe", "evil"] },
  { name: "iframe srcdoc", html: `<iframe srcdoc="<script>alert(1)</script>"></iframe><p>ok</p>`, mustNotContain: ["iframe", "srcdoc", "alert"] },
  { name: "frameset", html: `<frameset><frame src="javascript:alert(1)"></frameset><p>ok</p>`, mustNotContain: ["frame", "javascript"] },
  { name: "object", html: `<object data="https://evil.example/x.swf">fallback</object><p>ok</p>`, mustNotContain: ["object", "evil"] },
  { name: "embed", html: `<embed src="https://evil.example/x.swf"><p>ok</p>`, mustNotContain: ["embed", "evil"] },
  { name: "form with inputs", html: `<form action="https://evil.example"><input name="pw"><button>Go</button></form><p>ok</p>`, mustNotContain: ["form", "input", "button", "evil"] },
  { name: "button formaction", html: `<button formaction="javascript:alert(1)">Click</button><p>ok</p>`, mustNotContain: ["button", "javascript"] },
  { name: "textarea", html: `<textarea>secret</textarea><p>ok</p>`, mustNotContain: ["textarea", "secret"] },

  // Styles and things that load
  { name: "style tag", html: `<style>body{background:url(https://evil.example/x)}</style><p>ok</p>`, mustNotContain: ["style", "evil"] },
  { name: "style attribute", html: `<div style="background:url(https://evil.example/x)">x</div>`, mustNotContain: ["style", "evil"] },
  { name: "link stylesheet", html: `<link rel="stylesheet" href="https://evil.example/x.css"><p>ok</p>`, mustNotContain: ["<link", "evil"] },
  { name: "meta refresh", html: `<meta http-equiv="refresh" content="0;url=javascript:alert(1)"><p>ok</p>`, mustNotContain: ["meta", "refresh", "javascript"] },
  { name: "base tag", html: `<base href="https://evil.example/"><p>ok</p>`, mustNotContain: ["base", "evil"] },
  { name: "url() class", html: `<div class="p-4 bg-[url(https://evil.example/x.png)]">x</div>`, mustNotContain: ["url(", "evil"] },
  { name: "URL() class, uppercase", html: `<div class="bg-[URL(https://evil.example/x.png)]">x</div>`, mustNotContain: ["url(", "evil"] },
  { name: "arbitrary property with url", html: `<div class="[background-image:url(x.png)]">x</div>`, mustNotContain: ["url("] },
  { name: "image-set class", html: `<div class="bg-[image-set(x.png_1x)]">x</div>`, mustNotContain: ["image-set"] },
  { name: "escaped class", html: `<div class="bg-[u\\72l(x)]">x</div>`, mustNotContain: ["\\72"] },
  { name: "class with @import", html: `<div class="[@import_x]">x</div>`, mustNotContain: ["@import"] },
  { name: "class with declaration break", html: `<div class="[color:red;background:blue]">x</div>`, mustNotContain: [";background"] },

  // Images
  { name: "img from another host", html: `<img src="https://evil.example/pixel.png" alt="x">`, mustNotContain: ["<img", "evil"] },
  { name: "img over http on blob host", html: `<img src="http://${TEST_IMAGE_HOST}/a.png">`, mustNotContain: ["<img"] },
  { name: "img lookalike host", html: `<img src="https://${TEST_IMAGE_HOST}.evil.example/a.png">`, mustNotContain: ["<img", "evil"] },
  { name: "img with userinfo trick", html: `<img src="https://${TEST_IMAGE_HOST}@evil.example/a.png">`, mustNotContain: ["<img", "evil"] },
  { name: "img data: src", html: `<img src="data:image/svg+xml;base64,PHN2Zz4=">`, mustNotContain: ["<img", "data:"] },
  { name: "img from another Blob store", html: `<img src="https://other123.public.blob.vercel-storage.com/a.png">`, mustNotContain: ["<img", "other123"] },
  { name: "img on blob host, other port", html: `<img src="https://${TEST_IMAGE_HOST}:8443/a.png">`, mustNotContain: ["<img", "8443"] },
  { name: "img with backslashes", html: `<img src="https:\\\\${TEST_IMAGE_HOST}\\a.png">`, mustNotContain: ["<img"] },
  { name: "img protocol-relative", html: `<img src="//${TEST_IMAGE_HOST}/a.png">`, mustNotContain: ["<img"] },
  { name: "img from our app's API", html: `<img src="/api/images/import">`, mustNotContain: ["<img"] },
  { name: "img srcset", html:`<img src="${BLOB_IMG}" srcset="https://evil.example/a.png 2x" alt="me">`, mustNotContain: ["srcset", "evil"] },

  // Parser tricks (mXSS)
  { name: "noscript breakout", html: `<noscript><p title="</noscript><img src=x onerror=alert(1)>"></noscript>`, mustNotContain: ["onerror", "alert", "<img"] },
  { name: "title breakout", html: `<title><img src=x onerror=alert(1)></title><p>ok</p>`, mustNotContain: ["onerror", "<img"] },
  { name: "math mXSS", html: `<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>`, mustNotContain: ["onerror", "math", "<img"] },
  { name: "svg foreignObject", html: `<svg><foreignObject><img src=x onerror=alert(1)></foreignObject></svg>`, mustNotContain: ["onerror", "<img", "svg"] },
  { name: "template", html: `<template><img src=x onerror=alert(1)></template><p>ok</p>`, mustNotContain: ["template", "onerror"] },
  { name: "comment trick", html: `<!--><img src=x onerror=alert(1)>--><p>ok</p>`, mustNotContain: ["onerror", "<!--"] },
  { name: "conditional comment", html: `<!--[if IE]><script>alert(1)</script><![endif]--><p>ok</p>`, mustNotContain: ["script", "if ie"] },
  { name: "CDATA", html: `<![CDATA[<script>alert(1)</script>]]><p>ok</p>`, mustNotContain: ["<script", "cdata"] },
  { name: "attribute breakout", html: `<a title='x" onmouseover="alert(1)' href="#a">x</a>`, mustNotContain: ['" onmouseover'] },
  { name: "bad id", html: `<div id="x&quot; onclick=&quot;alert(1)">x</div>`, mustNotContain: ["onclick"] },
];

describe("sanitizeSectionHtml: attacks", () => {
  it.each(ATTACKS)("removes $name", ({ html, mustNotContain }) => {
    const out = clean(html).html;
    for (const bad of mustNotContain) expect(out.toLowerCase()).not.toContain(bad.toLowerCase());
    expect(findViolations(out)).toEqual([]);
  });

  it("removes every attack when they are all in one section", () => {
    const out = clean(`<section>${ATTACKS.map((a) => a.html).join("\n")}</section>`).html;
    expect(findViolations(out)).toEqual([]);
    expect(out.toLowerCase()).not.toMatch(/<script|onerror|onclick|javascript:|<iframe|<object|<embed|<form|<style/);
  });

  it("is idempotent on attack output", () => {
    for (const { html } of ATTACKS) {
      const once = clean(html).html;
      expect(clean(once).html).toBe(once);
    }
  });

  it("reports what it removed", () => {
    const { removed } = clean(`<p onclick="x()">a</p><script>x</script><a href="javascript:x()">b</a><img src="https://evil.example/a.png">`);
    expect(removed).toEqual(
      expect.arrayContaining(["onclick handler", "<script> tag", 'link to "javascript:x()"', "image from outside Folio storage"]),
    );
  });
});

describe("sanitizeSectionHtml: safe content", () => {
  it("keeps allowed tags, Tailwind classes and aria attributes", () => {
    const html = `<section id="work" class="mx-auto max-w-5xl md:grid-cols-[1fr_2fr] bg-accent/15 hover:text-fg"><h2 class="font-display text-[42px]" aria-label="Work">Work</h2><ul><li><strong>A</strong> <em>B</em></li></ul><figure><figcaption title="c">C</figcaption></figure><blockquote>Q</blockquote><hr /><br /></section>`;
    const result = clean(html);
    expect(result.html).toBe(html);
    expect(result.removed).toEqual([]);
  });

  it("keeps safe links and adds rel to external ones", () => {
    const out = clean(
      `<a href="https://github.com/maya" target="_blank">gh</a><a href="mailto:maya@okafor.dev">mail</a><a href="tel:+351123">tel</a><a href="#top">top</a>`,
    ).html;
    expect(out).toContain(`<a href="https://github.com/maya" target="_blank" rel="noopener noreferrer nofollow">gh</a>`);
    expect(out).toContain(`<a href="mailto:maya@okafor.dev">mail</a>`);
    expect(out).toContain(`<a href="tel:+351123">tel</a>`);
    expect(out).toContain(`<a href="#top">top</a>`);
  });

  it("overrides a rel the author set on external links", () => {
    const out = clean(`<a href="https://x.example" rel="opener">x</a>`).html;
    expect(out).toContain(`rel="noopener noreferrer nofollow"`);
  });

  it("drops unknown targets", () => {
    expect(clean(`<a href="#a" target="evil">x</a>`).html).toBe(`<a href="#a">x</a>`);
  });

  it("keeps images from our storage", () => {
    expect(clean(`<img src="${BLOB_IMG}" alt="Maya">`).html).toBe(`<img src="${BLOB_IMG}" alt="Maya" />`);
  });

  it("reads the storage host however it was written in the env", () => {
    for (const host of [TEST_IMAGE_HOST.toUpperCase(), `https://${TEST_IMAGE_HOST}/`, ` ${TEST_IMAGE_HOST} `]) {
      expect(sanitizeSectionHtml(`<img src="${BLOB_IMG}" alt="Maya">`, { imageHost: host }).html).toContain(BLOB_IMG);
    }
  });

  it("allows no image host when the setting isn't a hostname", () => {
    for (const host of ["*", "vercel-storage.com/x y", "localhost"]) {
      expect(sanitizeSectionHtml(`<img src="https://${host}/a.png">`, { imageHost: host }).html).toBe("");
    }
  });

  it("removes every uploaded image when no storage host is configured", () => {
    expect(sanitizeSectionHtml(`<p>a</p><img src="${BLOB_IMG}">`, { imageHost: "" }).html).toBe("<p>a</p>");
  });

  it("keeps the template photos the app serves itself, with or without a storage host", () => {
    const html = `<img src="/templates/portfolio-portrait.webp" alt="Noor" />`;
    expect(clean(html).html).toBe(html);
    expect(sanitizeSectionHtml(html, { imageHost: "" }).html).toBe(html);
  });

  it.each([
    "/templates/../api/views",
    "/templates/a/b.webp",
    "/templates/photo.webp?next=1",
    "/templates/photo.svg",
    "/templates/Photo.webp",
    "/templates/.webp",
    "//templates/photo.webp",
    "//evil.example/templates/photo.webp",
    "https://evil.example/templates/photo.webp",
    "templates/photo.webp",
    "/api/views",
    "/s/someone",
  ])("removes an image at %j: not a template photo", (src) => {
    expect(clean(`<p>a</p><img src="${src}" alt="x">`).html).toBe("<p>a</p>");
  });

  it("unwraps harmless tags that are not allowed and keeps their text", () => {
    expect(clean(`<article><b>Bold</b> <main>text</main></article>`).html).toBe("Bold text");
  });

  it("keeps text that only looks dangerous", () => {
    const out = clean(`<p>Use &lt;script&gt; carefully: javascript: is a scheme.</p>`).html;
    expect(out).toBe(`<p>Use &lt;script&gt; carefully: javascript: is a scheme.</p>`);
  });
});
