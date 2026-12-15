import { IMAGE_SPOT, PHOTO_SPOT } from "@/lib/site/images";
import { ALLOWED_TAGS } from "@/lib/site/sanitize";

/**
 * Rules for the HTML the AI writes, shared by the build and chat edits so both
 * write sections the same way. The sanitizer enforces the tags and attributes
 * either way; these keep the model from writing things that get removed.
 */

/** Tags, attributes and links, for edits to an existing page. The build adds its own first-draft rules. */
export const HTML_TAG_RULES = `The HTML:
- Only these tags: ${ALLOWED_TAGS.join(", ")}. Anything else is removed. There are no buttons, forms or inputs: calls to action are <a> links styled as buttons.
- Attributes: class, id, href, src, alt, title, target, rel, aria-*. No style attribute, no scripts, no event handlers, no SVG.
- Images are the person's own uploads: keep every existing <img> exactly as it is and never add new ones.
- A block with the class ${PHOTO_SPOT} or ${IMAGE_SPOT} is a spot the person uploads a photo into: keep it, its class and its aria-label. When they want room for a new photo, add a styled block like that (with a fixed size or aspect ratio), never an <img>.
- Links: http(s), mailto:, tel: or #id of a section. Open external links with target="_blank".`;

export const CLASS_RULES = `The classes:
- Colors are theme tokens only: bg, surface, fg, muted, line, accent, on-accent (text on an accent background), plus white, black and transparent. Use them as bg-*, text-*, border-*, from-*/to-* and so on, with opacity like bg-accent/10 or border-fg/15. Other palette colors (bg-blue-500, text-gray-600) do not exist here and render as nothing.
- Fonts: font-display for headings and big type, font-body for text, font-mono. Corners: rounded-theme for cards and buttons (it follows the theme), rounded-full for pills and avatars.
- Mobile first, and good on both: the page is 390px wide on a phone and 1200px on a desktop. Use md: and lg: for larger screens. Never let text or grids overflow on a phone.
- Any other Tailwind utility works: spacing, grid, flex, sizes, tracking, leading, borders, shadows, gradients, arbitrary values like text-[56px]. Arbitrary values must not load anything (no url()).`;
