import { describe, expect, it } from "vitest";
import { checkSlug, slugFromInput, suggestSlug } from "./slug";

describe("checkSlug", () => {
  it("accepts 3–30 lowercase letters, digits and inner hyphens", () => {
    expect(checkSlug("maya")).toEqual({ ok: true, slug: "maya" });
    expect(checkSlug("maya-okafor-2")).toEqual({ ok: true, slug: "maya-okafor-2" });
    expect(checkSlug("abc")).toMatchObject({ ok: true });
    expect(checkSlug("a".repeat(30))).toMatchObject({ ok: true });
  });

  it("refuses names that are too short or too long", () => {
    expect(checkSlug("ab")).toMatchObject({ ok: false });
    expect(checkSlug("a".repeat(31))).toMatchObject({ ok: false });
  });

  it("refuses other characters and edge hyphens", () => {
    for (const bad of ["-maya", "maya-", "ma ya", "maya!", "maya.dev", "../etc", "mäya", "<b>x</b>"]) {
      expect(checkSlug(bad)).toMatchObject({ ok: false });
    }
  });

  it("refuses reserved names", () => {
    for (const reserved of ["admin", "api", "dashboard", "editor", "folio", "settings", "www"]) {
      expect(checkSlug(reserved)).toMatchObject({ ok: false });
    }
  });

  it("refuses anything that isn't a string", () => {
    expect(checkSlug(undefined)).toMatchObject({ ok: false });
    expect(checkSlug(42)).toMatchObject({ ok: false });
  });
});

describe("slugFromInput", () => {
  it("turns what people type into a name", () => {
    expect(slugFromInput("Maya Okafor")).toBe("maya-okafor");
    expect(slugFromInput("José_García")).toBe("jose-garcia");
    expect(slugFromInput("a  --  b!!")).toBe("a-b");
    expect(slugFromInput("x".repeat(40))).toHaveLength(30);
  });
});

describe("suggestSlug", () => {
  it("suggests a name from the site title", () => {
    expect(suggestSlug("Maya Okafor · Frontend engineer")).toBe("maya-okafor");
    expect(suggestSlug("  Lisbon Transit  ")).toBe("lisbon-transit");
  });

  it("suggests nothing it couldn't claim", () => {
    expect(suggestSlug("")).toBe("");
    expect(suggestSlug("Al")).toBe("");
    expect(suggestSlug("Admin")).toBe("");
  });
});
