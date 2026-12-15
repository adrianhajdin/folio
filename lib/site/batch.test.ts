import { describe, expect, it } from "vitest";
import { applySiteOp, applySiteOps, type SiteOp } from "./batch";
import { createSite } from "./ops";
import type { Site } from "./types";

function abc(): Site {
  const made = createSite({
    ownerId: "user_1",
    sections: ["A", "B", "C"].map((name) => ({ name, html: `<section><h2>${name}</h2></section>` })),
  });
  if (!made.ok) throw new Error(made.error.message);
  return made.site;
}

describe("applySiteOps", () => {
  it("replaying ops recorded on one copy gives an identical site on another", () => {
    const original = abc();
    const [a, b] = original.sections.map((s) => s.id);
    const planned: SiteOp[] = [
      { op: "setTheme", patch: { accent: "#1f6feb" } },
      { op: "insertSection", name: "New", html: "<section><p>Hi</p></section>", index: 1 },
      { op: "duplicateSection", id: b },
      { op: "updateSection", id: a, html: '<section><h1 class="text-6xl">A</h1></section>' },
      { op: "moveSection", id: b, toIndex: 0 },
      { op: "setSectionHidden", id: a, hidden: true },
    ];

    // The first copy runs them and records the ids it made, like the server does.
    let server = original;
    const recorded: SiteOp[] = [];
    for (const op of planned) {
      const result = applySiteOp(server, op);
      if (!result.ok) throw new Error(result.error.message);
      server = result.site;
      if (op.op === "insertSection") recorded.push({ ...op, id: result.change.sectionId });
      else if (op.op === "duplicateSection") recorded.push({ ...op, copyId: result.change.sectionId });
      else recorded.push(op);
    }

    const replay = applySiteOps(structuredClone(original), recorded);
    expect(replay.ok).toBe(true);
    if (replay.ok) {
      expect(replay.site).toEqual(server);
      expect(replay.changes).toHaveLength(planned.length);
    }
  });

  it("is all or nothing: a refused op leaves the site as it was", () => {
    const site = abc();
    const result = applySiteOps(site, [
      { op: "setTheme", patch: { accent: "#1f6feb" } },
      { op: "deleteSection", id: "nope" },
    ]);
    expect(result.ok).toBe(false);
    expect(site.theme.accent).not.toBe("#1f6feb");
  });
});
