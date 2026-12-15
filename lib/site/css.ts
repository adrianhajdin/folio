import "server-only";

import { compile, optimize } from "@tailwindcss/node";
import { Parser } from "htmlparser2";
import { isSafeClass } from "./sanitize";
import type { Section } from "./types";

/**
 * Compiles the Tailwind CSS a site needs, on the server, from the classes its
 * sections actually use. Published pages (step 9) store this CSS in their
 * snapshot, so a visitor never runs Tailwind or any JavaScript.
 *
 * Site colors, fonts and the radius are limited to theme tokens. Each points
 * at a CSS variable set by `themeToCss()`, so the same CSS works for any theme.
 * Default palette classes like `bg-red-500` produce nothing on purpose.
 */
const SITE_TAILWIND_INPUT = `
@layer theme, base, components, utilities;
@import "tailwindcss/theme.css" layer(theme);
@import "tailwindcss/preflight.css" layer(base);
@import "tailwindcss/utilities.css" layer(utilities);

@theme inline {
  --color-*: initial;
  --color-bg: var(--site-bg);
  --color-surface: var(--site-surface);
  --color-fg: var(--site-fg);
  --color-muted: var(--site-muted);
  --color-line: var(--site-line);
  --color-accent: var(--site-accent);
  --color-on-accent: var(--site-on-accent);
  --color-white: #fff;
  --color-black: #000;
  --color-transparent: transparent;
  --color-current: currentColor;

  --font-*: initial;
  --font-display: var(--site-font-display);
  --font-body: var(--site-font-body);
  --font-mono: ui-monospace, Menlo, monospace;

  --radius-theme: var(--site-radius);
}
`;

/**
 * Every class token used in the given HTML, read with a real HTML parser.
 * Unsafe tokens are skipped even though saved HTML is already clean, so a bad
 * database row still can't make the CSS load anything.
 */
export function classCandidates(html: string): string[] {
  const found = new Set<string>();
  const parser = new Parser({
    onattribute(name, value) {
      if (name.toLowerCase() !== "class") return;
      for (const token of value.split(/\s+/)) if (token && isSafeClass(token)) found.add(token);
    },
  });
  parser.write(html);
  parser.end();
  return [...found];
}

/**
 * Minified CSS for these sections (preflight plus the utilities they use).
 * Hidden sections are skipped unless `includeHidden` is set, which the editor
 * preview needs.
 *
 * A fresh compiler runs on every call: Tailwind's `build()` remembers every
 * class it has seen, so a shared one would mix other sites' classes in.
 */
export async function compileSiteCss(
  sections: readonly Section[],
  { includeHidden = false }: { includeHidden?: boolean } = {},
): Promise<string> {
  const html = sections
    .filter((s) => includeHidden || !s.hidden)
    .map((s) => s.html)
    .join("\n");
  return compileClassesCss(classCandidates(html));
}

/**
 * Minified CSS for a list of class names. The editor uses it to style classes
 * a hand edit just added. Unsafe tokens are dropped, as in `classCandidates`.
 */
export async function compileClassesCss(candidates: readonly string[]): Promise<string> {
  const compiler = await compile(SITE_TAILWIND_INPUT, {
    base: process.cwd(),
    onDependency: () => {},
  });
  const css = compiler.build(candidates.filter(isSafeClass));
  return optimize(css, { minify: true }).code;
}
