import { describe, expect, it } from "vitest";
import { TEMPLATE_LIST } from "@/lib/site/templates";
import { layoutSource, referenceHtml, usesTemplatePhoto } from "./template-reference";

describe("referenceHtml", () => {
  it.each(TEMPLATE_LIST.flatMap((t) => t.sections.map((s) => [t.name, s.name, s.html] as const)))(
    "%s / %s: keeps no photo path the model could copy",
    (_, __, html) => {
      const out = referenceHtml(html);
      expect(out).not.toContain("<img");
      expect(out).not.toContain("/templates/");
      if (html.includes("<img")) expect(out).toContain("[photo: ");
    },
  );

  it("keeps the photo's classes so its size and shape still show", () => {
    expect(referenceHtml('<img src="/templates/a.webp" alt="A loaf" class="size-24 rounded-full">')).toBe(
      '<div class="size-24 rounded-full">[photo: A loaf]</div>',
    );
  });
});

describe("layoutSource", () => {
  it("finds a template section by name, ignoring case and spaces", () => {
    expect(layoutSource("portfolio", "  selected WORK ")?.name).toBe("Selected work");
    expect(layoutSource("portfolio", "")).toBeNull();
    expect(layoutSource("portfolio", "Pricing")).toBeNull();
    expect(layoutSource(null, "Hero")).toBeNull();
  });
});

describe("usesTemplatePhoto", () => {
  it("spots a template photo however the src is written", () => {
    expect(usesTemplatePhoto('<img src="/templates/a.webp">')).toBe(true);
    expect(usesTemplatePhoto("<IMG alt='x' SRC='/templates/a.webp'>")).toBe(true);
    expect(usesTemplatePhoto("<img src=/templates/a.webp>")).toBe(true);
    expect(usesTemplatePhoto('<img src="https://store.public.blob.vercel-storage.com/a.webp">')).toBe(false);
    expect(usesTemplatePhoto("<p>/templates/ is where photos live</p>")).toBe(false);
  });
});
