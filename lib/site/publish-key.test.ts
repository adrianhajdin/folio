import { describe, expect, it } from "vitest";
import { publishKey } from "./publish-key";
import { DEFAULT_THEME } from "./theme";
import type { SiteContent } from "./types";

const base: SiteContent = {
  page: { title: "Maya", description: "Hi" },
  theme: DEFAULT_THEME,
  sections: [
    { id: "a", name: "Hero", html: "<p>Hello</p>", hidden: false },
    { id: "b", name: "Notes", html: "<p>Draft notes</p>", hidden: true },
  ],
};

/** Reverses every object's keys, as Postgres JSONB may reorder them. */
function reorder(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(reorder);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).reverse().map(([k, v]) => [k, reorder(v)]));
  }
  return value;
}

describe("publishKey", () => {
  it("is the same after a round trip that reorders keys", () => {
    expect(publishKey(reorder(base) as SiteContent)).toBe(publishKey(base));
  });

  it("ignores what visitors never see: hidden sections and section names", () => {
    const published = { ...base, sections: base.sections.filter((s) => !s.hidden) };
    expect(publishKey(published)).toBe(publishKey(base));
    const renamed = { ...base, sections: base.sections.map((s) => ({ ...s, name: "Renamed" })) };
    expect(publishKey(renamed)).toBe(publishKey(base));
  });

  it("changes with anything visitors see", () => {
    const key = publishKey(base);
    expect(publishKey({ ...base, page: { ...base.page, title: "Maya O." } })).not.toBe(key);
    expect(publishKey({ ...base, theme: { ...base.theme, accent: "#123456" } })).not.toBe(key);
    expect(publishKey({ ...base, sections: base.sections.map((s) => ({ ...s, hidden: false })) })).not.toBe(key);
    expect(publishKey({ ...base, sections: [{ ...base.sections[0], html: "<p>Hello!</p>" }, base.sections[1]] })).not.toBe(key);
    const swapped = { ...base, sections: [...base.sections, { id: "c", name: "C", html: "<p>C</p>", hidden: false }] };
    expect(publishKey({ ...swapped, sections: [swapped.sections[2], swapped.sections[0], swapped.sections[1]] })).not.toBe(
      publishKey(swapped),
    );
  });
});
