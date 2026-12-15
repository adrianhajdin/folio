import "server-only";

import { ElementType, parseDocument } from "htmlparser2";
import type OpenAI from "openai";
import { zodResponsesFunction } from "openai/helpers/zod";
import { z } from "zod";
import type { AiEditScope } from "@/lib/analytics/events";
import { applySiteOp, type SiteOp } from "@/lib/site/batch";
import { SITE_FONTS } from "@/lib/site/fonts";
import type { ThemePatch } from "@/lib/site/ops";
import { sanitizeSectionHtml } from "@/lib/site/sanitize";
import { LIMITS, type Change, type Site, type Theme, type ThemeColors } from "@/lib/site/types";
import type { ChatTurn } from "./chat-events";
import { CLASS_RULES, HTML_TAG_RULES } from "./html-rules";
import { respond, type Trace } from "./openai";

/**
 * Chat edits: the person asks for a change and the agent makes it with tools
 * that map 1:1 onto the site functions. Every call runs on the server's copy
 * of the site right away, so a refused change goes back to the model with the
 * reason, and what succeeded is returned as a list of ops for the editor to
 * replay.
 *
 * What's selected limits what the agent can touch: an element gets one tool
 * that replaces just that element, a section gets tools that only act on it,
 * and with nothing selected the whole page is open.
 */

export type ChatTarget =
  | { scope: "page" }
  | { scope: "section"; sectionId: string }
  | { scope: "element"; sectionId: string; path: number[]; html: string; label: string };

export type ChatContext = {
  userId: string;
  siteId: string;
  traceId: string;
  model: string;
  signal?: AbortSignal;
};

export type ChatResult = {
  /** The agent's reply to show in chat. */
  message: string;
  ops: SiteOp[];
  changes: { tool: string; change: Change }[];
  /** The server's copy after the change. For an element edit the element isn't spliced in here; see `elementHtml`. */
  site: Site;
  /** The cleaned replacement element, for an element edit. */
  elementHtml: string | null;
};

/** Model turns per request: enough to fix a refused change once or twice. */
const MAX_TURNS = 4;
/** Site function calls per request. Past this, it's not "the change they asked for" any more. */
const MAX_OPS = 24;

// ---------------------------------------------------------------------------
// Tools
// ---------------------------------------------------------------------------

const hex = z.string().describe("A color like #1f6feb.");
const nullable = <T extends z.ZodType>(schema: T) => schema.nullable();

const SetThemeArgs = z.object({
  mode: nullable(z.enum(["light", "dark"])).describe("Light or dark. When you switch it, also set all five colors to fit."),
  accent: nullable(hex),
  colors: nullable(
    z.object({ bg: nullable(hex), surface: nullable(hex), fg: nullable(hex), muted: nullable(hex), line: nullable(hex) }),
  ),
  fonts: nullable(z.object({ display: nullable(z.string()), body: nullable(z.string()) })),
  corners: nullable(z.enum(["sharp", "soft", "round"])),
});
const SetPageInfoArgs = z.object({ title: nullable(z.string()), description: nullable(z.string()) });
const InsertSectionArgs = z.object({
  name: z.string().describe("Short name, e.g. Projects."),
  html: z.string(),
  position: z.number().int().describe("Where it goes: 0 is the top, the number of sections is the end."),
});
const UpdateSectionArgs = z.object({
  section_id: z.string(),
  name: nullable(z.string()).describe("A new name, or null to keep it."),
  html: nullable(z.string()).describe("The whole new HTML of the section, or null to keep it."),
});
const SectionIdArgs = z.object({ section_id: z.string() });
const MoveSectionArgs = z.object({ section_id: z.string(), to_position: z.number().int().describe("0 is the top.") });
const SetHiddenArgs = z.object({ section_id: z.string(), hidden: z.boolean() });
const UpdateElementArgs = z.object({ html: z.string().describe("The selected element's new HTML: exactly one element.") });

const TOOLS = {
  setTheme: { args: SetThemeArgs, description: "Change the theme: colors, fonts, corners, light or dark. Only pass what changes." },
  setPageInfo: { args: SetPageInfoArgs, description: "Change the page title or description (browser tab and link previews)." },
  insertSection: { args: InsertSectionArgs, description: "Add a new section." },
  updateSection: { args: UpdateSectionArgs, description: "Rewrite a section's HTML and/or rename it." },
  moveSection: { args: MoveSectionArgs, description: "Move a section to another position." },
  duplicateSection: { args: SectionIdArgs, description: "Copy a section; the copy goes right after it." },
  deleteSection: { args: SectionIdArgs, description: "Delete a section." },
  setSectionHidden: { args: SetHiddenArgs, description: "Hide or show a section without deleting it." },
  updateElement: { args: UpdateElementArgs, description: "Replace the selected element with new HTML." },
} as const;

type ToolName = keyof typeof TOOLS;

const SCOPE_TOOLS: Record<AiEditScope, ToolName[]> = {
  page: ["setTheme", "setPageInfo", "insertSection", "updateSection", "moveSection", "duplicateSection", "deleteSection", "setSectionHidden"],
  section: ["updateSection", "moveSection", "duplicateSection", "deleteSection", "setSectionHidden"],
  element: ["updateElement"],
};

const toolDefinitions = (scope: AiEditScope): OpenAI.Responses.Tool[] =>
  SCOPE_TOOLS[scope].map((name) =>
    zodResponsesFunction({ name, parameters: TOOLS[name].args, description: TOOLS[name].description }),
  );

/**
 * Only what actually changes: models often send back the whole theme, and an
 * unchanged value would make the change card list things that didn't change.
 */
export function themePatch(args: z.infer<typeof SetThemeArgs>, current: Theme): ThemePatch {
  const patch: ThemePatch = {};
  const same = (a: string | null, b: string) => a === null || a.toLowerCase() === b.toLowerCase();
  if (args.mode && args.mode !== current.mode) patch.mode = args.mode;
  if (args.accent && !same(args.accent, current.accent)) patch.accent = args.accent;
  if (args.corners && args.corners !== current.corners) patch.corners = args.corners;
  if (args.colors) {
    const colors: Partial<ThemeColors> = {};
    for (const key of Object.keys(args.colors) as (keyof ThemeColors)[]) {
      const value = args.colors[key];
      if (value && !same(value, current.colors[key])) colors[key] = value;
    }
    if (Object.keys(colors).length) patch.colors = colors;
  }
  if (args.fonts) {
    const fonts: Partial<Theme["fonts"]> = {};
    if (args.fonts.display && args.fonts.display !== current.fonts.display) fonts.display = args.fonts.display;
    if (args.fonts.body && args.fonts.body !== current.fonts.body) fonts.body = args.fonts.body;
    if (Object.keys(fonts).length) patch.fonts = fonts;
  }
  return patch;
}

/** Cleans a replacement element and checks it is exactly one element. */
export function checkElementHtml(html: string): { ok: true; html: string } | { ok: false; message: string } {
  if (new TextEncoder().encode(html).length > LIMITS.sectionBytes) return { ok: false, message: "That element is too large." };
  const clean = sanitizeSectionHtml(html).html.trim();
  if (!clean) return { ok: false, message: "Nothing was left after cleaning. Use only the allowed tags and attributes." };
  const roots = parseDocument(clean).children.filter(
    (node) => node.type !== ElementType.Text || ("data" in node && String(node.data).trim()),
  );
  if (roots.length !== 1 || roots[0].type !== ElementType.Tag) {
    return { ok: false, message: "Answer with exactly one element (one root tag, nothing around it)." };
  }
  return { ok: true, html: clean };
}

const bytes = (html: string) => new TextEncoder().encode(html).length;

/**
 * Whether swapping `before` for `after` would take the section or the page
 * past the limits the editor's replay enforces. The element is spliced in by
 * the editor (it needs a DOM), so this works from sizes: near enough, and the
 * replay still checks the real result.
 */
export function elementTooBig(site: Site, section: Site["sections"][number] | undefined, before: string, after: string): string | null {
  const growth = bytes(after) - bytes(before);
  if (growth <= 0) return null;
  if (section && bytes(section.html) + growth > LIMITS.sectionBytes) {
    return "That would make the section too large. Make the element shorter.";
  }
  const total = site.sections.reduce((sum, s) => sum + bytes(s.html), 0);
  if (total + growth > LIMITS.siteBytes) return "That would make the page too large. Make the element shorter.";
  return null;
}

type Run = {
  site: Site;
  target: ChatTarget;
  ops: SiteOp[];
  changes: { tool: string; change: Change }[];
  elementHtml: string | null;
};

const ok = (summary: string) => `Done: ${summary}.`;
const refused = (message: string) => `Refused, nothing changed: ${message}`;

/** Runs one tool call on the server's copy of the site and says what happened, for the model. */
function runTool(run: Run, name: string, rawArgs: string): string {
  if (!(name in TOOLS) || !SCOPE_TOOLS[run.target.scope].includes(name as ToolName)) {
    return refused(`"${name}" isn’t available for this request.`);
  }
  if (run.ops.length >= MAX_OPS) return refused("That is already a lot of changes for one request. Stop here.");

  let json: unknown;
  try {
    json = JSON.parse(rawArgs);
  } catch {
    return refused("The arguments weren’t valid JSON.");
  }
  const parsed = TOOLS[name as ToolName].args.safeParse(json);
  if (!parsed.success) return refused(`Bad arguments: ${parsed.error.issues[0]?.message ?? "check them"}.`);
  const args = parsed.data as Record<string, unknown>;
  const target = run.target;

  // A selected section: every call must be about that section.
  if (target.scope === "section" && args.section_id !== target.sectionId) {
    return refused(`Only the selected section (id "${target.sectionId}") can change in this request.`);
  }

  if (name === "updateElement") {
    if (target.scope !== "element") return refused("Nothing is selected.");
    const checked = checkElementHtml(String(args.html));
    if (!checked.ok) return refused(checked.message);
    const section = run.site.sections.find((s) => s.id === target.sectionId);
    const tooBig = elementTooBig(run.site, section, target.html, checked.html);
    if (tooBig) return refused(tooBig);
    const op: SiteOp = { op: "updateElement", sectionId: target.sectionId, path: target.path, html: checked.html };
    const change: Change = {
      kind: "section_update",
      summary: `Edited the ${target.label.toLowerCase()} in "${section?.name ?? "the page"}"`,
      sectionId: target.sectionId,
    };
    // Only the last version counts: a second call replaces the first.
    run.ops = [op];
    run.changes = [{ tool: name, change }];
    run.elementHtml = checked.html;
    return ok(change.summary);
  }

  const op = toOp(name as Exclude<ToolName, "updateElement">, args, run.site);
  if (op.op === "setTheme" && !Object.keys(op.patch).length) return refused("That is already the theme.");
  const result = applySiteOp(run.site, op);
  if (!result.ok) return refused(result.error.message);

  // New sections keep the id the server gave them, so the editor's replay matches.
  if (op.op === "insertSection") op.id = result.change.sectionId;
  if (op.op === "duplicateSection") op.copyId = result.change.sectionId;
  run.site = result.site;
  run.ops.push(op);
  run.changes.push({ tool: name, change: result.change });
  const idNote = op.op === "insertSection" || op.op === "duplicateSection" ? ` (new section id "${result.change.sectionId}")` : "";
  return ok(result.change.summary + idNote);
}

function toOp(name: Exclude<ToolName, "updateElement">, args: Record<string, unknown>, site: Site): SiteOp {
  const id = String(args.section_id ?? "");
  switch (name) {
    case "setTheme":
      return { op: "setTheme", patch: themePatch(args as z.infer<typeof SetThemeArgs>, site.theme) };
    case "setPageInfo": {
      const { title, description } = args as z.infer<typeof SetPageInfoArgs>;
      return { op: "setPageInfo", info: { ...(title !== null && { title }), ...(description !== null && { description }) } };
    }
    case "insertSection": {
      const { name: sectionName, html, position } = args as z.infer<typeof InsertSectionArgs>;
      // No id yet: the site function makes one, and it is copied onto the op from the result.
      return { op: "insertSection", name: sectionName, html, index: position };
    }
    case "updateSection": {
      const { name: sectionName, html } = args as z.infer<typeof UpdateSectionArgs>;
      return { op: "updateSection", id, ...(sectionName !== null && { name: sectionName }), ...(html !== null && { html }) };
    }
    case "moveSection":
      return { op: "moveSection", id, toIndex: (args as z.infer<typeof MoveSectionArgs>).to_position };
    case "duplicateSection":
      return { op: "duplicateSection", id };
    case "deleteSection":
      return { op: "deleteSection", id };
    case "setSectionHidden":
      return { op: "setSectionHidden", id, hidden: (args as z.infer<typeof SetHiddenArgs>).hidden };
  }
}

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

const FONT_LIST = Object.keys(SITE_FONTS).join(", ");

const INSTRUCTIONS = `You edit one-page websites for Folio, an AI site builder. The person who owns the page asks for a change. Make exactly that change with your tools, then reply.

Change only what they asked:
- Touch nothing else. Every other section, element, word, class, link and setting stays exactly as it is.
- When you rewrite HTML, copy everything you are not changing character for character: same tags, classes, ids, links and text.
- Pick the smallest tool that does it. Colors, fonts, corners and light or dark mode are setTheme, never rewritten classes. Hiding a section is setSectionHidden, not deleting it.
- Never invent facts about the person: no made-up employers, clients, numbers, awards, quotes or testimonials. If they ask for content you don't have (like testimonials), use clearly marked placeholders they can fill in, such as "Client name".
- If the request is unclear, or it needs something a page here can't have (forms, scripts, video, more pages, images from other sites), change nothing and say so in one sentence, with what you can do instead.
- If a tool call is refused, fix it and try again, or explain why you couldn't.

Your reply: one or two short sentences in plain text, no markdown, saying what you changed. Talk to them as "you".

Theme fonts must come from this list: ${FONT_LIST}.
In dark mode bg is dark and fg is light; in light mode the opposite. Keep text readable.

${HTML_TAG_RULES}

${CLASS_RULES}`;

const SCOPE_NOTES: Record<AiEditScope, string> = {
  page: "Nothing is selected, so the whole page is open to change. Still change only what the request needs.",
  section: "They selected one section. Only that section can change: every tool call must use its id.",
  element:
    "They selected one element. Only that element can change. Answer with updateElement and the element's complete new HTML: one root element, everything you aren't changing copied exactly.",
};

function themeSummary(site: Site): string {
  const t = site.theme;
  const c = t.colors;
  return `${t.mode} mode, accent ${t.accent}, bg ${c.bg}, surface ${c.surface}, fg ${c.fg}, muted ${c.muted}, line ${c.line}, display font ${t.fonts.display}, body font ${t.fonts.body}, ${t.corners} corners`;
}

const sectionList = (site: Site) =>
  site.sections.map((s, i) => `${i}. id="${s.id}" "${s.name}"${s.hidden ? " (hidden)" : ""}`).join("\n") || "(no sections yet)";

const sectionBlock = (s: Site["sections"][number]) => `<<<section id="${s.id}" name="${s.name}">>>\n${s.html}\n<<<end>>>`;

export function chatInput(site: Site, target: ChatTarget, request: string, history: readonly ChatTurn[]): string {
  const parts = [
    `Page title: ${site.page.title || "(none)"}\nPage description: ${site.page.description || "(none)"}`,
    `Theme: ${themeSummary(site)}`,
    `Sections, top to bottom (position. id "name"):\n${sectionList(site)}`,
  ];

  if (target.scope === "page") {
    parts.push(`Every section's HTML:\n${site.sections.map(sectionBlock).join("\n\n")}`);
  } else {
    const section = site.sections.find((s) => s.id === target.sectionId);
    if (target.scope === "section" && section) {
      parts.push(`The selected section, id "${section.id}":\n${sectionBlock(section)}`);
    } else if (target.scope === "element" && section) {
      parts.push(
        `The section it is in, for context only (don't change anything else in it):\n${sectionBlock(section)}`,
        `The selected element (a ${target.label.toLowerCase()}), the only thing you may change:\n${target.html}`,
      );
    }
  }

  if (history.length) {
    parts.push(`Earlier in this chat:\n${history.map((t) => `${t.role === "user" ? "Them" : "You"}: ${t.text}`).join("\n")}`);
  }
  parts.push(`${SCOPE_NOTES[target.scope]}\n\nTheir request:\n"""\n${request}\n"""`);
  return parts.join("\n\n");
}

// ---------------------------------------------------------------------------
// The loop
// ---------------------------------------------------------------------------

function trace(ctx: ChatContext, scope: AiEditScope, turn: number): Trace {
  return {
    traceId: ctx.traceId,
    distinctId: ctx.userId,
    spanName: turn === 1 ? "chat edit" : `chat edit (turn ${turn})`,
    properties: { site_id: ctx.siteId, step: "chat", model: ctx.model, scope, turn },
  };
}

export async function runChatEdit(
  ctx: ChatContext,
  site: Site,
  target: ChatTarget,
  request: string,
  history: readonly ChatTurn[],
): Promise<ChatResult> {
  const run: Run = { site, target, ops: [], changes: [], elementHtml: null };
  const tools = toolDefinitions(target.scope);
  let input: string | OpenAI.Responses.ResponseInputItem[] = chatInput(site, target, request, history);
  let previousResponseId: string | undefined;
  let message = "";

  for (let turn = 1; turn <= MAX_TURNS; turn++) {
    const response = await respond({
      model: ctx.model,
      instructions: INSTRUCTIONS,
      input,
      tools,
      previousResponseId,
      maxOutputTokens: 16000,
      trace: trace(ctx, target.scope, turn),
      signal: ctx.signal,
    });
    previousResponseId = response.id;
    message = response.output_text.trim() || message;

    const calls = response.output.filter((item): item is OpenAI.Responses.ResponseFunctionToolCall => item.type === "function_call");
    if (!calls.length) break;
    input = calls.map((call) => ({
      type: "function_call_output" as const,
      call_id: call.call_id,
      output: runTool(run, call.name, call.arguments),
    }));
  }

  if (!message) {
    message = run.ops.length ? "Done. Here’s what I changed." : "I couldn’t make that change. Try saying it another way.";
  }
  return { message, ops: run.ops, changes: run.changes, site: run.site, elementHtml: run.elementHtml };
}
