import type { ImageKind } from "@/lib/images/rules";

/**
 * Where a page's images go. A site shows an image with an `<img>`, or keeps a
 * spot for one: a styled block (initials, a color field) marked with one of
 * these classes. The AI draws spots instead of images, since only the person
 * has their photos, and the editor lets them upload into a spot.
 *
 * The marker classes aren't Tailwind utilities, so they add no CSS.
 */
export const PHOTO_SPOT = "folio-photo";
export const IMAGE_SPOT = "folio-image";

/** Matches an element that is a spot for an image. */
export const SPOT_SELECTOR = `.${PHOTO_SPOT}, .${IMAGE_SPOT}`;

/** Classes the editor adds when it puts an image in a spot. Compiled up front with the other editor classes. */
export const SPOT_IMAGE_CLASSES = ["block", "size-full", "object-cover"] as const;
export const SPOT_CLASSES = ["overflow-hidden"] as const;

const tokens = (el: Element) => (el.getAttribute("class") ?? "").split(/\s+/).filter(Boolean);

export const isSpot = (el: Element) => tokens(el).some((t) => t === PHOTO_SPOT || t === IMAGE_SPOT);

/** The spot an element is, or sits in, if any. */
export const spotOf = (el: Element): Element | null => (isSpot(el) ? el : el.closest(SPOT_SELECTOR));

/**
 * A profile photo or a project image, which decides how big an upload is
 * stored. A marked spot says which; otherwise a round image is a photo.
 */
export function imageKindOf(el: Element): ImageKind {
  const spot = spotOf(el);
  if (spot) return tokens(spot).includes(PHOTO_SPOT) ? "photo" : "project";
  return tokens(el).includes("rounded-full") ? "photo" : "project";
}

/** What the editor calls it: "Photo" or "Image". */
export const imageLabel = (el: Element) => (imageKindOf(el) === "photo" ? "Photo" : "Image");

/** Whether the element shows an image now (an `<img>`, or a spot holding one). */
export const hasImage = (el: Element) => el.tagName === "IMG" || !!el.querySelector("img");

/**
 * Shows the image at `url` in `el`: a new source for an `<img>`, or an image
 * that fills a spot (in place of its initials or label). Returns false when
 * `el` is neither, e.g. the page changed while the upload was running.
 */
export function placeImage(el: Element, url: string): boolean {
  if (el.tagName === "IMG") {
    el.setAttribute("src", url);
    return true;
  }
  if (!isSpot(el)) return false;
  const doc = el.ownerDocument;
  const img = doc.createElement("img");
  img.setAttribute("src", url);
  // The spot's label says what belongs there ("Photo of Maya Okafor").
  img.setAttribute("alt", el.getAttribute("aria-label") ?? el.querySelector("img")?.getAttribute("alt") ?? "");
  img.setAttribute("class", SPOT_IMAGE_CLASSES.join(" "));
  el.replaceChildren(img);
  const classes = tokens(el);
  for (const c of SPOT_CLASSES) if (!classes.includes(c)) classes.push(c);
  el.setAttribute("class", classes.join(" "));
  return true;
}
