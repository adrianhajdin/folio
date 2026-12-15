import { Parser } from "htmlparser2";
import { ALLOWED_TAGS } from "../sanitize";

export const TEST_IMAGE_HOST = "store123.public.blob.vercel-storage.com";

const ALLOWED_TAG_SET = new Set<string>(ALLOWED_TAGS);
const ALLOWED_ATTRS: Record<string, string[]> = {
  "*": ["class", "id", "title"],
  a: ["href", "target", "rel"],
  img: ["src", "alt"],
};
/** A template photo served by the app itself, e.g. `/templates/portfolio-portrait.webp`. */
const TEMPLATE_IMAGE = /^\/templates\/[a-z0-9-]+\.(webp|jpg|png)$/;
const SAFE_HREF = /^(https?:\/\/|mailto:|tel:|#[\w-]*$)/;
const BANNED_CLASS = /url\(|image-set\(|\\|\/\//i;

/**
 * Re-parses sanitized HTML the way a browser would read the tags and returns
 * every rule it breaks. An empty list means the output is safe by our rules.
 */
export function findViolations(html: string): string[] {
  const problems: string[] = [];
  const parser = new Parser(
    {
      onopentag(name, attribs) {
        if (!ALLOWED_TAG_SET.has(name)) problems.push(`tag <${name}>`);
        for (const [attr, value] of Object.entries(attribs)) {
          const allowed =
            ALLOWED_ATTRS["*"].includes(attr) || (ALLOWED_ATTRS[name] ?? []).includes(attr) || /^aria-[a-z]+$/.test(attr);
          if (!allowed) problems.push(`attribute ${attr} on <${name}>`);
          if (attr.startsWith("on")) problems.push(`handler ${attr}`);
          if (attr === "href" && !SAFE_HREF.test(value)) problems.push(`href ${value}`);
          if (attr === "src" && !value.startsWith(`https://${TEST_IMAGE_HOST}/`) && !TEMPLATE_IMAGE.test(value)) {
            problems.push(`src ${value}`);
          }
          if (attr === "class" && BANNED_CLASS.test(value)) problems.push(`class ${value}`);
          if (attr === "target" && value !== "_blank" && value !== "_self") problems.push(`target ${value}`);
        }
        if (name === "a" && /^https?:/.test(attribs.href ?? "") && attribs.rel !== "noopener noreferrer nofollow") {
          problems.push(`external link without rel: ${attribs.href}`);
        }
      },
      oncomment() {
        problems.push("comment");
      },
      onprocessinginstruction(name) {
        problems.push(`processing instruction ${name}`);
      },
    },
    { decodeEntities: true },
  );
  parser.write(html);
  parser.end();
  return problems;
}
