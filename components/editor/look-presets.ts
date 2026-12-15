import type { SiteFont } from "@/lib/site/fonts";
import type { ThemeColors, ThemeMode } from "@/lib/site/types";

/** The Look tab's choices, from docs/prototype/editor.html (ACCENTS, PAIRINGS, PALETTES). */

export const ACCENTS = [
  { name: "Tomato", hex: "#f2542d" },
  { name: "Cobalt", hex: "#3047f0" },
  { name: "Jade", hex: "#0e9f6e" },
  { name: "Violet", hex: "#7b61ff" },
  { name: "Amber", hex: "#e8a317" },
  { name: "Rose", hex: "#e5487d" },
] as const;

/** Headline / text pairs. The prototype's "Studio" pair is left out: Satoshi isn't on Google Fonts. */
export const PAIRINGS = [
  { name: "Modern", display: "Geist", body: "Geist" },
  { name: "Swiss", display: "Inter Tight", body: "Inter" },
  { name: "Editorial", display: "Fraunces", body: "Inter" },
  { name: "Tech", display: "Space Grotesk", body: "JetBrains Mono" },
  { name: "Classic", display: "EB Garamond", body: "Karla" },
  { name: "Friendly", display: "Plus Jakarta Sans", body: "Plus Jakarta Sans" },
  { name: "Bold", display: "Syne", body: "Manrope" },
  { name: "Elegant", display: "Cormorant Garamond", body: "Manrope" },
  { name: "Poster", display: "Bebas Neue", body: "Inter" },
  { name: "Magazine", display: "Playfair Display", body: "DM Sans" },
] as const satisfies readonly { name: string; display: SiteFont; body: SiteFont }[];

/** Neutral colors for each mode, used when a site switches to a mode it has no colors for yet. */
export const MODE_PALETTES: Record<ThemeMode, ThemeColors> = {
  light: { bg: "#fbfaf7", surface: "#ffffff", fg: "#141412", muted: "#6e6c66", line: "#e6e3dc" },
  dark: { bg: "#0c0c0d", surface: "#18181a", fg: "#f4f3ef", muted: "#9a9893", line: "#2a2a2d" },
};

export const CORNER_OPTIONS = [
  { value: "sharp", label: "Sharp" },
  { value: "soft", label: "Soft" },
  { value: "round", label: "Round" },
] as const;
