import sanitizeHtml from "sanitize-html";

/**
 * The allowlist sanitizer every piece of section HTML goes through before it is
 * saved (docs/spec.md → Safety). Works the same in the browser and on the
 * server. Anything not explicitly allowed here is removed.
 */

export const ALLOWED_TAGS = [
  "section", "div", "h1", "h2", "h3", "h4", "h5", "h6", "p", "span", "a", "img",
  "ul", "ol", "li", "strong", "em", "br", "hr", "figure", "figcaption",
  "blockquote", "nav", "header", "footer",
] as const;

/** Attributes allowed on every allowed tag. `aria-*` is allowed too. */
const GLOBAL_ATTRIBUTES = ["class", "id", "title"] as const;
const TAG_ATTRIBUTES: Record<string, readonly string[]> = {
  a: ["href", "target", "rel"],
  img: ["src", "alt"],
};

/**
 * Dropped together with everything inside them. Other tags that are not
 * allowed (`article`, `main`, `b`…) are unwrapped and their text is kept.
 */
const DROP_WITH_CONTENT = [
  "script", "style", "iframe", "object", "embed", "form", "input", "button",
  "select", "option", "textarea", "template", "noscript", "noembed", "noframes",
  "svg", "math", "title", "xmp", "plaintext", "head", "canvas", "video", "audio",
];

const HREF_SCHEMES = new Set(["http:", "https:", "mailto:", "tel:"]);
const EXTERNAL_REL = "noopener noreferrer nofollow";

const ALLOWED_TAG_SET = new Set<string>(ALLOWED_TAGS);
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
const ARIA = /^aria-[a-z]+$/;
const SAFE_ID = /^[A-Za-z][\w-]{0,63}$/;

/** Characters a Tailwind class may contain, including arbitrary values like `bg-[#123456]`. */
const CLASS_CHARS = /^[A-Za-z0-9_\-:/.[\]#%(),!@&>*=+~'"]+$/;
/** Anything in an arbitrary value that could make the page load something, or break out of it. */
const CLASS_BANNED = ["url(", "image-set(", "image(", "src(", "cross-fade(", "element(", "@import", "//", "expression("];
const MAX_CLASS_LENGTH = 120;
const MAX_VARIANTS = 8;
const MAX_SELECTOR_COPIES = 8;

/** Bound the work Tailwind's nesting pass can do before CSS optimization. */
function hasBoundedVariants(token: string): boolean {
  const closers: string[] = [];
  let quote = "";
  let start = 0;
  let variants = 0;
  let copies = 1;

  // Like Tailwind's candidate parser, split only on top-level colons. Braces
  // and escapes are already excluded by CLASS_CHARS.
  for (let i = 0; i < token.length; i++) {
    const char = token[i];
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === "'" || char === '"') {
      quote = char;
    } else if (char === "[" || char === "(") {
      closers.push(char === "[" ? "]" : ")");
    } else if (char === "]" || char === ")") {
      if (closers.pop() !== char) return false;
    } else if (char === ":" && closers.length === 0) {
      if (++variants > MAX_VARIANTS) return false;
      const variant = token.slice(start, i);
      start = i + 1;

      // Each & or list entry can copy the whole parent selector. Charge for
      // both conservatively, including inside functions and compound variants.
      // Tailwind's marker and selection variants also emit multiple rules.
      const branches = /(?:^|-)marker(?:\/|$)/.test(variant) ? 4
        : /(?:^|-)selection(?:\/|$)/.test(variant) ? 2 : 1;
      copies *= branches * (1 + (variant.match(/[&,]/g)?.length ?? 0));
      if (copies > MAX_SELECTOR_COPIES) return false;
    }
  }

  return !quote && closers.length === 0;
}

export type SanitizeOptions = {
  /** Hostname uploaded images may come from. Defaults to `NEXT_PUBLIC_BLOB_HOST`. Unset means no uploaded images. */
  imageHost?: string;
};

/**
 * The photos that ship with the templates (lib/site/templates): files in
 * `public/templates/`, served by this app. The only images allowed besides
 * uploads, and only by this exact shape of path, so nothing else on our
 * origin (an API route, a redirect) can be used as an image.
 */
const TEMPLATE_IMAGE = /^\/templates\/[a-z0-9]+(?:-[a-z0-9]+)*\.(?:webp|jpg|png)$/;

export type SanitizeResult = {
  html: string;
  /** What was taken out, in words, e.g. `<script> tag`. Empty when nothing was. */
  removed: string[];
};

/** Returns a safe href, or null if it must go. Expects the decoded attribute value. */
export function cleanHref(raw: string): string | null {
  const value = raw.trim();
  if (!value || CONTROL_CHARS.test(value)) return null;
  if (value.startsWith("#")) return /^#[\w-]*$/.test(value) ? value : null;
  let url: URL;
  try {
    url = new URL(value); // throws for relative and protocol-relative URLs
  } catch {
    return null;
  }
  if (!HREF_SCHEMES.has(url.protocol)) return null;
  // The text must start with the scheme itself, not reach it through parser leniency.
  if (!value.toLowerCase().startsWith(url.protocol)) return null;
  return value;
}

/**
 * The Blob host setting as a bare lowercase hostname, so a value pasted as
 * `https://Abc.public.blob.vercel-storage.com/` still works instead of
 * quietly removing every upload. Anything that isn't a plain hostname is null.
 */
export function normalizeImageHost(raw: string | undefined): string | null {
  const host = (raw ?? "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/\/+$/, "");
  return /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(host) ? host : null;
}

/**
 * An image may come from two places only: our Blob store (over https, on its
 * default port) or a template photo this app serves itself. No other host.
 */
export function isAllowedImageSrc(raw: string, imageHost: string | undefined): boolean {
  const value = raw.trim();
  if (TEMPLATE_IMAGE.test(value)) return true;
  const host = normalizeImageHost(imageHost);
  if (!host || CONTROL_CHARS.test(value)) return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === host &&
      url.port === "" &&
      !url.username &&
      !url.password &&
      value.toLowerCase().startsWith(`https://${host}/`)
    );
  } catch {
    return false;
  }
}

export function isSafeClass(token: string): boolean {
  if (token.length > MAX_CLASS_LENGTH || !CLASS_CHARS.test(token)) return false;
  const lower = token.toLowerCase();
  return !CLASS_BANNED.some((bad) => lower.includes(bad)) && hasBoundedVariants(token);
}

const isExternal = (href: string) => /^https?:/i.test(href);

/** A short, printable piece of a removed value, for the `removed` report. */
const preview = (value: string) => value.trim().replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 40);

export function sanitizeSectionHtml(raw: string, options: SanitizeOptions = {}): SanitizeResult {
  const imageHost = options.imageHost ?? process.env.NEXT_PUBLIC_BLOB_HOST;
  const removed = new Set<string>();

  /** Our own rules, applied to the decoded attributes of every allowed tag. */
  function cleanAttributes(tag: string, attribs: Record<string, string>): Record<string, string> {
    const out: Record<string, string> = {};
    const allowedHere = TAG_ATTRIBUTES[tag] ?? [];

    for (const [name, value] of Object.entries(attribs)) {
      const attr = name.toLowerCase();
      const isAllowed =
        (GLOBAL_ATTRIBUTES as readonly string[]).includes(attr) || allowedHere.includes(attr) || ARIA.test(attr);
      if (!isAllowed) {
        removed.add(attr.startsWith("on") ? `${attr} handler` : `${attr} attribute`);
        continue;
      }
      if (attr === "class") {
        const tokens = value.split(/\s+/).filter(Boolean);
        const kept = tokens.filter((t) => {
          if (isSafeClass(t)) return true;
          removed.add(`class "${preview(t)}"`);
          return false;
        });
        if (kept.length) out.class = kept.join(" ");
      } else if (attr === "id") {
        if (SAFE_ID.test(value)) out.id = value;
        else removed.add("invalid id");
      } else if (attr === "href") {
        const href = cleanHref(value);
        if (href) out.href = href;
        else removed.add(`link to "${preview(value)}"`);
      } else if (attr === "src") {
        if (isAllowedImageSrc(value, imageHost)) out.src = value.trim();
        else removed.add("image from outside Folio storage");
      } else if (attr === "target") {
        if (value === "_blank" || value === "_self") out.target = value;
      } else {
        out[attr] = value;
      }
    }

    if (tag === "a" && out.href && isExternal(out.href)) out.rel = EXTERNAL_REL;
    else if (tag === "a" && out.target === "_blank") out.rel = "noopener noreferrer";
    return out;
  }

  const html = sanitizeHtml(raw, {
    allowedTags: [...ALLOWED_TAGS],
    allowedAttributes: {
      "*": [...GLOBAL_ATTRIBUTES, "aria-*"],
      ...Object.fromEntries(Object.entries(TAG_ATTRIBUTES).map(([t, a]) => [t, [...a]])),
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: { img: ["https"] },
    allowedSchemesAppliedToAttributes: ["href", "src"],
    allowProtocolRelative: false,
    allowedStyles: {},
    disallowedTagsMode: "discard",
    nonTextTags: DROP_WITH_CONTENT,
    allowVulnerableTags: false,
    parseStyleAttributes: false,
    transformTags: {
      "*": (tagName, attribs) => {
        const tag = tagName.toLowerCase();
        if (!ALLOWED_TAG_SET.has(tag)) {
          removed.add(`<${tag}> tag`);
          return { tagName, attribs: {} };
        }
        return { tagName: tag, attribs: cleanAttributes(tag, attribs) };
      },
    },
    // An image without an allowed source is removed entirely.
    exclusiveFilter: (frame) => frame.tag === "img" && !frame.attribs.src,
  });

  return { html: html.trim(), removed: [...removed] };
}
