import { describe, expect, it } from "vitest";
import { compileClassesCss } from "./css";
import { EDITOR_CLASSES, HIDE_CLASS, normalizeLink, withAlign, withBold, withHidden, withItalic } from "./edits";
import { isSafeClass } from "./sanitize";

describe("toolbar class swaps", () => {
  it("replaces the weight but keeps the font family and responsive weights", () => {
    expect(withBold(["font-display", "font-semibold", "md:font-light"], false)).toEqual([
      "font-display",
      "md:font-light",
      "font-normal",
    ]);
    expect(withBold(["text-fg"], true)).toEqual(["text-fg", "font-bold"]);
  });

  it("toggles italic both ways", () => {
    expect(withItalic(["italic", "text-lg"], false)).toEqual(["text-lg", "not-italic"]);
    expect(withItalic(["not-italic"], true)).toEqual(["italic"]);
  });

  it("keeps one alignment", () => {
    expect(withAlign(["text-left", "text-center", "text-xl"], "right")).toEqual(["text-xl", "text-right"]);
  });

  it("replaces important weights, styles and alignments too, but not responsive ones", () => {
    expect(withBold(["font-semibold!", "md:font-light!"], false)).toEqual(["md:font-light!", "font-normal"]);
    expect(withBold(["!font-thin"], true)).toEqual(["font-bold"]);
    expect(withItalic(["italic!", "sm:italic"], false)).toEqual(["sm:italic", "not-italic"]);
    expect(withAlign(["text-center!", "!text-left", "lg:text-right!"], "right")).toEqual(["lg:text-right!", "text-right"]);
  });

  it("adds and removes the hide marker without touching responsive hiding", () => {
    expect(withHidden(["hidden", "sm:inline"], true)).toEqual(["hidden", "sm:inline", HIDE_CLASS]);
    expect(withHidden(["sm:inline", HIDE_CLASS], false)).toEqual(["sm:inline"]);
  });

  it("only adds classes the sanitizer keeps", () => {
    for (const c of EDITOR_CLASSES) expect(isSafeClass(c)).toBe(true);
  });

  it("compiles every toolbar class, including the hide marker", async () => {
    const css = await compileClassesCss([...EDITOR_CLASSES]);
    expect(css).toMatch(/\.hidden\\!\{display:none!important\}/);
    expect(css).toContain(".font-bold{");
    expect(css).toContain(".not-italic{");
  });
});

describe("normalizeLink", () => {
  const href = (input: string) => {
    const result = normalizeLink(input);
    return result.ok ? result.href : null;
  };

  it("keeps full links and anchors", () => {
    expect(href("https://github.com/maya")).toBe("https://github.com/maya");
    expect(href("  #work ")).toBe("#work");
    expect(href("mailto:maya@okafor.dev")).toBe("mailto:maya@okafor.dev");
  });

  it("completes the short forms people type", () => {
    expect(href("github.com/mayaokafor")).toBe("https://github.com/mayaokafor");
    expect(href("maya@okafor.dev")).toBe("mailto:maya@okafor.dev");
    expect(href("+351 912 345 678")).toBe("tel:+351912345678");
  });

  it("rejects anything unsafe or unclear", () => {
    expect(href("javascript:alert(1)")).toBeNull();
    expect(href("data:text/html,hi")).toBeNull();
    expect(href("//evil.example")).toBeNull();
    expect(href("#bad anchor")).toBeNull();
    expect(href("hello")).toBeNull();
    expect(href("")).toBeNull();
  });
});
