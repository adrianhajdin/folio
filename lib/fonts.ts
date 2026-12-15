import { Geist, Newsreader } from "next/font/google";

/** Body and UI text. Exposed as --font-geist, used by `font-sans` (app/theme.css). */
export const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

/** Display serif for headings. Exposed as --font-newsreader, used by `font-serif`. */
export const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  style: ["normal", "italic"],
  axes: ["opsz"],
  display: "swap",
});

/** Put on <html> so every route can use the font utilities. */
export const fontVariables = `${geist.variable} ${newsreader.variable}`;
