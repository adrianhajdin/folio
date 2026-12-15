/**
 * The fonts a site may use. Only Google Fonts, only these families.
 * Copied from the editor prototype (docs/prototype/editor.html, FONT_META),
 * minus Satoshi, which is not on Google Fonts.
 */

export type FontCategory = "sans" | "serif" | "display" | "mono";

type FontMeta = {
  category: FontCategory;
  /** Weights to load. */
  weights: readonly number[];
  /** Also load the italic style. */
  italic?: boolean;
};

const w = (...weights: number[]) => weights;

export const SITE_FONTS = {
  Geist: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Inter: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Inter Tight": { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Fraunces: { category: "serif", weights: w(400, 500, 600, 700, 800) },
  "Space Grotesk": { category: "sans", weights: w(400, 500, 600, 700) },
  "JetBrains Mono": { category: "mono", weights: w(400, 500, 700) },
  "EB Garamond": { category: "serif", weights: w(400, 500, 600, 700, 800) },
  Karla: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Plus Jakarta Sans": { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Syne: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Manrope: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Cormorant Garamond": { category: "serif", weights: w(400, 500, 600, 700) },
  "Bebas Neue": { category: "display", weights: w(400) },
  "Playfair Display": { category: "serif", weights: w(400, 500, 600, 700, 800) },
  "DM Sans": { category: "sans", weights: w(400, 500, 600, 700) },
  "Young Serif": { category: "serif", weights: w(400) },
  Figtree: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Instrument Serif": { category: "serif", weights: w(400), italic: true },
  "Instrument Sans": { category: "sans", weights: w(400, 500, 600, 700) },
  "Bricolage Grotesque": { category: "sans", weights: w(400, 600, 700, 800) },
  Unbounded: { category: "display", weights: w(400, 500, 800) },
  Newsreader: { category: "serif", weights: w(400, 500, 600, 700) },
  "DM Serif Display": { category: "serif", weights: w(400) },
  "Libre Caslon Text": { category: "serif", weights: w(400, 700) },
  Lora: { category: "serif", weights: w(400, 500, 600, 700) },
  Outfit: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Sora: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Urbanist: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Archivo: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Archivo Black": { category: "display", weights: w(400) },
  Anton: { category: "display", weights: w(400) },
  "IBM Plex Sans": { category: "sans", weights: w(400, 500, 600, 700) },
  "IBM Plex Mono": { category: "mono", weights: w(400, 500, 600, 700) },
  "Space Mono": { category: "mono", weights: w(400, 700) },
  "Work Sans": { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Onest: { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Gloock: { category: "serif", weights: w(400) },
  "Bodoni Moda": { category: "serif", weights: w(400, 500, 600, 700, 800) },
  Spectral: { category: "serif", weights: w(400, 500, 600, 700, 800) },
  "Crimson Pro": { category: "serif", weights: w(400, 500, 600, 700, 800) },
  "Familjen Grotesk": { category: "sans", weights: w(400, 500, 600, 700) },
  "Darker Grotesque": { category: "sans", weights: w(400, 500, 600, 700, 800) },
  "Red Hat Display": { category: "sans", weights: w(400, 500, 600, 700, 800) },
  Epilogue: { category: "sans", weights: w(400, 500, 600, 700, 800) },
} as const satisfies Record<string, FontMeta>;

export type SiteFont = keyof typeof SITE_FONTS;

export function isSiteFont(name: unknown): name is SiteFont {
  return typeof name === "string" && Object.hasOwn(SITE_FONTS, name);
}

const FALLBACK: Record<FontCategory, string> = {
  sans: "system-ui,sans-serif",
  display: "system-ui,sans-serif",
  serif: "Georgia,serif",
  mono: "ui-monospace,Menlo,monospace",
};

/** CSS font-family value. Only call with an allowlisted name: it goes into CSS as is. */
export function fontStack(name: SiteFont): string {
  return `'${name}',${FALLBACK[SITE_FONTS[name].category]}`;
}

function familyParam(name: SiteFont): string {
  const meta: FontMeta = SITE_FONTS[name];
  const family = name.replace(/ /g, "+");
  if (meta.italic) {
    const axis = [...meta.weights.map((wt) => `0,${wt}`), ...meta.weights.map((wt) => `1,${wt}`)];
    return `family=${family}:ital,wght@${axis.join(";")}`;
  }
  return `family=${family}:wght@${meta.weights.join(";")}`;
}

/** One Google Fonts stylesheet URL that loads every font the theme uses. */
export function googleFontsHref(fonts: readonly SiteFont[]): string {
  const unique = [...new Set(fonts)];
  return `https://fonts.googleapis.com/css2?${unique.map(familyParam).join("&")}&display=swap`;
}
