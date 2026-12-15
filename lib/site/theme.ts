import { fontStack, isSiteFont, type SiteFont } from "./fonts";
import type { Corners, SiteError, Theme, ThemeColors, ThemeMode } from "./types";

/** The prototype's "Paper" look with the Tomato accent. */
export const DEFAULT_THEME: Theme = {
  mode: "light",
  accent: "#f2542d",
  colors: { bg: "#fbfaf7", surface: "#f1efe9", fg: "#141412", muted: "#6e6c66", line: "#e6e3dc" },
  fonts: { display: "Fraunces", body: "Inter" },
  corners: "soft",
};

/** The value behind `rounded-theme` for each corner style. */
export const CORNER_RADIUS: Record<Corners, string> = {
  sharp: "0px",
  soft: "0.75rem",
  round: "1.5rem",
};

const COLOR_KEYS = ["bg", "surface", "fg", "muted", "line"] as const satisfies readonly (keyof ThemeColors)[];
const MODES: readonly ThemeMode[] = ["light", "dark"];
const CORNERS: readonly Corners[] = ["sharp", "soft", "round"];
const HEX = /^#[0-9a-f]{6}$/i;

type Validated = { ok: true; theme: Theme } | { ok: false; error: SiteError };

const fail = (message: string): Validated => ({ ok: false, error: { code: "invalid_theme", message } });

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/**
 * Checks a whole theme and returns a clean copy. Theme values are written into
 * CSS, so this is strict: colors are `#rrggbb` only, fonts come from the
 * allowlist, and everything else is an enum. Unknown keys are dropped.
 */
export function validateTheme(input: unknown): Validated {
  if (!isRecord(input)) return fail("Theme must be an object.");
  const { mode, accent, colors, fonts, corners } = input;

  if (!MODES.includes(mode as ThemeMode)) return fail(`Mode must be "light" or "dark".`);
  if (typeof accent !== "string" || !HEX.test(accent)) return fail("Accent must be a color like #f2542d.");
  if (!CORNERS.includes(corners as Corners)) return fail(`Corners must be "sharp", "soft" or "round".`);

  if (!isRecord(colors)) return fail("Colors are missing.");
  const clean = {} as ThemeColors;
  for (const key of COLOR_KEYS) {
    const value = colors[key];
    if (typeof value !== "string" || !HEX.test(value)) return fail(`Color "${key}" must be like #ffffff.`);
    clean[key] = value.toLowerCase();
  }

  if (!isRecord(fonts)) return fail("Fonts are missing.");
  const { display, body } = fonts;
  if (typeof display !== "string" || typeof body !== "string") return fail("Fonts must be font names.");
  if (!isSiteFont(display)) return fail(`"${display.slice(0, 60)}" is not one of the available fonts.`);
  if (!isSiteFont(body)) return fail(`"${body.slice(0, 60)}" is not one of the available fonts.`);

  return {
    ok: true,
    theme: {
      mode: mode as ThemeMode,
      accent: accent.toLowerCase(),
      colors: clean,
      fonts: { display, body },
      corners: corners as Corners,
    },
  };
}

const DARK_TEXT = "#111111";
const LIGHT_TEXT = "#ffffff";

/** WCAG relative luminance of a `#rrggbb` color. */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two `#rrggbb` colors, from 1 to 21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Near-black or white: whichever has the higher contrast ratio on the accent. */
export function onAccent(hex: string): string {
  if (!HEX.test(hex)) return LIGHT_TEXT;
  return contrastRatio(hex, DARK_TEXT) > contrastRatio(hex, LIGHT_TEXT) ? DARK_TEXT : LIGHT_TEXT;
}

/**
 * The theme as CSS variables, plus page defaults. The site's Tailwind colors,
 * fonts and radius all point at these variables (see `lib/site/css.ts`).
 * Falls back to the default theme if handed anything invalid, so nothing
 * unchecked is ever written into a stylesheet.
 */
export function themeToCss(input: Theme): string {
  const checked = validateTheme(input);
  const theme = checked.ok ? checked.theme : DEFAULT_THEME;
  const vars: Record<string, string> = {
    "--site-bg": theme.colors.bg,
    "--site-surface": theme.colors.surface,
    "--site-fg": theme.colors.fg,
    "--site-muted": theme.colors.muted,
    "--site-line": theme.colors.line,
    "--site-accent": theme.accent,
    "--site-on-accent": onAccent(theme.accent),
    "--site-font-display": fontStack(theme.fonts.display as SiteFont),
    "--site-font-body": fontStack(theme.fonts.body as SiteFont),
    "--site-radius": CORNER_RADIUS[theme.corners],
  };
  const declarations = Object.entries(vars)
    .map(([k, v]) => `${k}:${v};`)
    .join("");
  // Page defaults go in Tailwind's base layer so utility classes still win over them.
  return (
    `:root{${declarations}color-scheme:${theme.mode};}` +
    `@layer base{body{background:var(--site-bg);color:var(--site-fg);font-family:var(--site-font-body);` +
    `-webkit-font-smoothing:antialiased;}` +
    `h1,h2,h3,h4,h5,h6{font-family:var(--site-font-display);}` +
    // Keyboard focus and text selection in the site's own accent, and menu links that glide to their section.
    `a:focus-visible{outline:2px solid var(--site-accent);outline-offset:3px;}` +
    `::selection{background:var(--site-accent);color:var(--site-on-accent);}` +
    `@media (prefers-reduced-motion:no-preference){html{scroll-behavior:smooth;}}}`
  );
}
