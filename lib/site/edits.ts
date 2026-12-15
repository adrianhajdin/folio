import { SPOT_CLASSES, SPOT_IMAGE_CLASSES } from "./images";
import { cleanHref } from "./sanitize";

/**
 * Pure helpers for the editor's hand edits: which Tailwind classes a toolbar
 * button swaps, and turning what someone types into a link. The edited HTML
 * still goes through `updateSection`, which cleans it like any other change.
 */

/**
 * Marks an element the user hid with the toolbar. Tailwind's important
 * modifier makes it win over responsive classes like `sm:inline`, and no
 * generated section uses it, so the Sections tab can list exactly these.
 */
export const HIDE_CLASS = "hidden!";

const WEIGHTS = [
  "font-thin", "font-extralight", "font-light", "font-normal", "font-medium",
  "font-semibold", "font-bold", "font-extrabold", "font-black",
];
const STYLES = ["italic", "not-italic"];
const ALIGNS = ["text-left", "text-center", "text-right", "text-justify", "text-start", "text-end"];

export type TextAlign = "left" | "center" | "right";

/** Every class the toolbar can add. Compiled up front so a hand edit never waits on the server for CSS. */
export const EDITOR_CLASSES = [
  "font-bold", "font-normal", "italic", "not-italic", "text-left", "text-center", "text-right", HIDE_CLASS,
  ...SPOT_IMAGE_CLASSES, ...SPOT_CLASSES,
] as const;

/** `font-bold`, also when marked important (`font-bold!`, or the older `!font-bold`). */
const baseOf = (token: string) => token.replace(/^!|!$/, "");

/**
 * Removes every class in `group`, important ones too (base variant only;
 * `md:font-bold` stays), and adds `add`.
 */
function swap(tokens: readonly string[], group: readonly string[], add: string | null): string[] {
  const kept = tokens.filter((t) => !group.includes(t) && !group.includes(baseOf(t)));
  return add ? [...kept, add] : kept;
}

export const withBold = (tokens: readonly string[], bold: boolean) => swap(tokens, WEIGHTS, bold ? "font-bold" : "font-normal");
export const withItalic = (tokens: readonly string[], italic: boolean) => swap(tokens, STYLES, italic ? "italic" : "not-italic");
export const withAlign = (tokens: readonly string[], align: TextAlign) => swap(tokens, ALIGNS, `text-${align}`);
export const withHidden = (tokens: readonly string[], hidden: boolean) => swap(tokens, [HIDE_CLASS], hidden ? HIDE_CLASS : null);

export type LinkResult = { ok: true; href: string } | { ok: false; message: string };

const EMAIL = /^[^\s@/:]+@[^\s@/:]+\.[^\s@/:]+$/;
const PHONE = /^\+?[\d\s().-]{6,}$/;
const DOMAIN = /^[^\s/@:]+\.[a-z]{2,}([/?#]\S*)?$/i;

/**
 * Turns what someone typed in the link box into a safe href. Accepts full
 * links, `#anchors`, and the short forms people actually type: a bare domain
 * (`github.com/maya`), an email address or a phone number.
 */
export function normalizeLink(input: string): LinkResult {
  const value = input.trim();
  if (!value) return { ok: false, message: "Add a link, or press Escape to keep the old one." };

  let href: string;
  if (/^(https?:|mailto:|tel:|#)/i.test(value)) href = value;
  else if (EMAIL.test(value)) href = `mailto:${value}`;
  else if (PHONE.test(value)) href = `tel:${value.replace(/[\s().-]/g, "")}`;
  else if (DOMAIN.test(value)) href = `https://${value}`;
  else return { ok: false, message: "Use a web address, an email, a phone number or #section." };

  const clean = cleanHref(href);
  return clean ? { ok: true, href: clean } : { ok: false, message: "That link won’t work. Check it and try again." };
}
