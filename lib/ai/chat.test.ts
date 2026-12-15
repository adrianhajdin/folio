import { beforeEach, describe, expect, it, vi } from "vitest";
import { applySiteOps } from "@/lib/site/batch";
import { createSite } from "@/lib/site/ops";
import type { Site } from "@/lib/site/types";

/**
 * Chat edits without OpenAI: `respond` is replaced with scripted turns, so
 * these check what the loop does with the model's tool calls.
 */
const respond = vi.fn();
vi.mock("./openai", () => ({ respond: (...args: unknown[]) => respond(...args) }));

const { checkElementHtml, elementTooBig, runChatEdit, themePatch } = await import("./chat");

const ctx = { userId: "user_1", siteId: "site_1", traceId: "trace_1", model: "fast" };

function site(): Site {
  const made = createSite({
    id: "site_1",
    ownerId: "user_1",
    sections: [
      { id: "s_hero", name: "Hero", html: '<section><h1 class="text-4xl">Maya</h1><p>Designer</p></section>' },
      { id: "s_work", name: "Work", html: "<section><h2>Work</h2></section>" },
    ],
  });
  if (!made.ok) throw new Error(made.error.message);
  return made.site;
}

type Call = { name: string; args: unknown };
let ids = 0;
/** One model turn: these tool calls, or a text reply when there are none. */
const turn = (calls: Call[], text = "") => ({
  id: `resp_${++ids}`,
  output_text: text,
  output: calls.map((c) => ({ type: "function_call", call_id: `call_${++ids}`, name: c.name, arguments: JSON.stringify(c.args) })),
});
/** What the loop sent back to the model on turn `n` (1-based). */
const toolOutputs = (n: number) => (respond.mock.calls[n - 1][0].input as { output: string }[]).map((o) => o.output);

beforeEach(() => respond.mockReset());

describe("runChatEdit", () => {
  it("page scope: runs the calls, records the new section's id, and returns the reply", async () => {
    const first = turn([
      { name: "setTheme", args: { mode: null, accent: "#1f6feb", colors: null, fonts: null, corners: null } },
      { name: "insertSection", args: { name: "Contact", html: "<section><p>hi@maya.design</p></section>", position: 2 } },
    ]);
    respond.mockResolvedValueOnce(first).mockResolvedValueOnce(turn([], "I made the accent blue and added a contact section."));

    const start = site();
    const result = await runChatEdit(ctx, start, { scope: "page" }, "blue accent and a contact section", []);

    expect(result.message).toBe("I made the accent blue and added a contact section.");
    expect(result.ops.map((o) => o.op)).toEqual(["setTheme", "insertSection"]);
    const insert = result.ops[1];
    expect(insert.op === "insertSection" && insert.id).toBe(result.site.sections[2].id);
    // The editor's replay ends up with exactly the server's site.
    const replay = applySiteOps(start, result.ops);
    expect(replay.ok && replay.site).toEqual(result.site);
    // The second turn continued the first one with the tool results.
    expect(respond.mock.calls[1][0].previousResponseId).toBe(first.id);
  });

  it("feeds a refused change back to the model so it can fix it", async () => {
    respond
      .mockResolvedValueOnce(turn([{ name: "setTheme", args: { mode: null, accent: null, colors: null, fonts: { display: "Comic Sans", body: null }, corners: null } }]))
      .mockResolvedValueOnce(turn([{ name: "setTheme", args: { mode: null, accent: null, colors: null, fonts: { display: "Inter", body: null }, corners: null } }]))
      .mockResolvedValueOnce(turn([], "Switched the headings to Inter."));

    const result = await runChatEdit(ctx, site(), { scope: "page" }, "use comic sans", []);
    expect(toolOutputs(2)[0]).toMatch(/^Refused/);
    expect(result.ops).toHaveLength(1);
    expect(result.site.theme.fonts.display).toBe("Inter");
  });

  it("section scope: refuses calls about any other section", async () => {
    respond
      .mockResolvedValueOnce(
        turn([
          { name: "deleteSection", args: { section_id: "s_work" } },
          { name: "updateSection", args: { section_id: "s_hero", name: null, html: "<section><h1>Maya Okafor</h1></section>" } },
        ]),
      )
      .mockResolvedValueOnce(turn([], "Done."));

    const result = await runChatEdit(ctx, site(), { scope: "section", sectionId: "s_hero" }, "full name", []);
    expect(toolOutputs(2)[0]).toMatch(/Only the selected section/);
    expect(result.ops).toEqual([{ op: "updateSection", id: "s_hero", html: "<section><h1>Maya Okafor</h1></section>" }]);
    expect(result.site.sections.map((s) => s.id)).toEqual(["s_hero", "s_work"]);
  });

  it("section scope: page-wide tools aren't offered", async () => {
    respond.mockResolvedValueOnce(turn([], "Done."));
    await runChatEdit(ctx, site(), { scope: "section", sectionId: "s_hero" }, "x", []);
    const names = (respond.mock.calls[0][0].tools as { name: string }[]).map((t) => t.name);
    expect(names).not.toContain("setTheme");
    expect(names).not.toContain("insertSection");
  });

  it("element scope: only updateElement, cleaned, with the selected path", async () => {
    respond
      .mockResolvedValueOnce(turn([{ name: "setTheme", args: { mode: "dark", accent: null, colors: null, fonts: null, corners: null } }]))
      .mockResolvedValueOnce(turn([{ name: "updateElement", args: { html: '<h1 class="text-6xl" onclick="x()">Maya</h1>' } }]))
      .mockResolvedValueOnce(turn([], "Made your name bigger."));

    const target = { scope: "element" as const, sectionId: "s_hero", path: [0, 0], html: '<h1 class="text-4xl">Maya</h1>', label: "Heading" };
    const result = await runChatEdit(ctx, site(), target, "bigger", []);

    expect(toolOutputs(2)[0]).toMatch(/isn’t available/);
    expect(result.ops).toEqual([{ op: "updateElement", sectionId: "s_hero", path: [0, 0], html: '<h1 class="text-6xl">Maya</h1>' }]);
    expect(result.site.theme.mode).toBe("light");
  });

  it("changes nothing when the model only answers", async () => {
    respond.mockResolvedValueOnce(turn([], "I can’t add a contact form, but I can add a section with your email."));
    const result = await runChatEdit(ctx, site(), { scope: "page" }, "add a form", []);
    expect(result.ops).toEqual([]);
    expect(result.message).toMatch(/contact form/);
  });

  it("stops after a few turns even if the model keeps calling tools", async () => {
    respond.mockImplementation(() => Promise.resolve(turn([{ name: "deleteSection", args: { section_id: "nope" } }])));
    const result = await runChatEdit(ctx, site(), { scope: "page" }, "x", []);
    expect(respond).toHaveBeenCalledTimes(4);
    expect(result.ops).toEqual([]);
    expect(result.message).toMatch(/couldn’t make that change/);
  });
});

describe("themePatch", () => {
  it("keeps only what differs from the current theme", () => {
    const theme = site().theme;
    const patch = themePatch(
      { mode: theme.mode, accent: "#1F4ED8", colors: { ...theme.colors, muted: null }, fonts: { ...theme.fonts }, corners: theme.corners },
      theme,
    );
    expect(patch).toEqual({ accent: "#1F4ED8" });
  });
});

describe("checkElementHtml", () => {
  it("accepts one element and cleans it", () => {
    expect(checkElementHtml('<a href="javascript:alert(1)" class="underline">Hi</a>')).toEqual({ ok: true, html: '<a class="underline">Hi</a>' });
  });

  it("refuses more than one element, bare text, or nothing left", () => {
    expect(checkElementHtml("<p>a</p><p>b</p>").ok).toBe(false);
    expect(checkElementHtml("just text").ok).toBe(false);
    expect(checkElementHtml("<script>x</script>").ok).toBe(false);
  });
});

describe("elementTooBig", () => {
  const big = (bytes: number) => `<p>${"a".repeat(bytes)}</p>`;

  it("allows an element that keeps the section and page within limits", () => {
    const s = site();
    expect(elementTooBig(s, s.sections[0], "<p>Designer</p>", big(1000))).toBeNull();
    expect(elementTooBig(s, s.sections[0], big(60 * 1024), "<p>short</p>")).toBeNull();
  });

  it("refuses one that would make its section too large", () => {
    const s = site();
    expect(elementTooBig(s, s.sections[0], "<p>Designer</p>", big(50 * 1024))).toMatch(/section too large/);
  });

  it("refuses one that would make the page too large", () => {
    const s = site();
    const full = { ...s, sections: [...s.sections, ...Array.from({ length: 4 }, (_, i) => ({ ...s.sections[1], id: `s_${i}`, html: big(49 * 1024) }))] };
    expect(elementTooBig(full, full.sections[0], "<p>Designer</p>", big(10 * 1024))).toMatch(/page too large/);
  });
});
