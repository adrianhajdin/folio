import { describe, expect, it } from "vitest";
import { notHereDocument } from "./not-here";

const origin = "https://folio.test";

describe("notHereDocument", () => {
  it("offers a free name to whoever wants it", () => {
    const doc = notHereDocument("jordan", "free", origin);
    expect(doc).toContain("Claim");
    expect(doc).toContain("folio.test/s/jordan");
    expect(doc).toContain('name="robots" content="noindex"');
  });

  it("says a claimed but unpublished site isn't live", () => {
    expect(notHereDocument("maya", "offline", origin)).toContain("isn’t live");
  });

  it("has no JavaScript", () => {
    for (const state of ["free", "offline", "invalid"] as const) {
      expect(notHereDocument("maya", state, origin)).not.toMatch(/<script|\son\w+=/i);
    }
  });

  it("escapes a hostile name wherever it shows it", () => {
    const hostile = `"><script>alert(1)</script>`;
    for (const state of ["free", "offline"] as const) {
      const doc = notHereDocument(hostile, state, origin);
      expect(doc).toContain("&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;");
      expect(doc).not.toMatch(/<script/i);
    }
    expect(notHereDocument(hostile, "invalid", origin)).not.toMatch(/<script/i);
  });
});
