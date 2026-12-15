import { auth } from "@clerk/nextjs/server";
import { siteAccess } from "@/lib/auth/site-access";
import { capture } from "@/lib/analytics/server";
import { runChatEdit, type ChatTarget } from "@/lib/ai/chat";
import { MAX_CHAT_HISTORY, MAX_CHAT_MESSAGE, type ChatResponse, type ChatTurn } from "@/lib/ai/chat-events";
import { aiErrorMessage, chatModel, getOpenAI } from "@/lib/ai/openai";
import { allow } from "@/lib/ai/rate-limit";
import { refundAiEdit, reserveAiEdit } from "@/lib/ai/usage";
import { aiAllowance } from "@/lib/billing/allowance";
import { currentPlan } from "@/lib/billing/plan";
import { limitMessage } from "@/lib/billing/plans";
import { canvasCss, MAX_CANVAS_CLASSES } from "@/lib/site/canvas-css";
import { parseSiteContent } from "@/lib/site/parse";
import { sanitizeSectionHtml } from "@/lib/site/sanitize";
import { LIMITS, type Site } from "@/lib/site/types";

/**
 * POST /api/chat: one chat edit. The agent changes the page through the site
 * functions on the server's copy, and the reply lists those calls as ops for
 * the editor to replay. Every request costs one AI edit, taken before OpenAI
 * is called and given back only if the request fails. A request that changes
 * the page also sends `ai_edit_applied`. Out of edits: HTTP 402 with `limit`.
 */

export const maxDuration = 120;

const ID = /^[\w-]{1,64}$/;
const MAX_PATH_DEPTH = 40;

const reply = (body: ChatResponse, status = 200) => Response.json(body, { status });
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

function readTarget(raw: unknown, site: Site): ChatTarget | null | "gone" {
  if (!isRecord(raw)) return { scope: "page" };
  const section = site.sections.find((s) => s.id === raw.sectionId);
  if (!section) return "gone";
  if (raw.path === null || raw.path === undefined) return { scope: "section", sectionId: section.id };

  const path = raw.path;
  if (
    !Array.isArray(path) ||
    !path.length ||
    path.length > MAX_PATH_DEPTH ||
    !path.every((i) => Number.isInteger(i) && i >= 0 && i < 10_000) ||
    typeof raw.html !== "string"
  ) {
    return null;
  }
  // Only context for the model, but it came from the browser: clean it like any HTML.
  const html = sanitizeSectionHtml(raw.html.slice(0, LIMITS.sectionBytes)).html.trim();
  if (!html) return "gone";
  const label = typeof raw.label === "string" && raw.label.length <= 30 ? raw.label : "Element";
  return { scope: "element", sectionId: section.id, path: path as number[], html, label };
}

function readHistory(raw: unknown): ChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(isRecord)
    .filter((t) => (t.role === "user" || t.role === "assistant") && typeof t.text === "string")
    .slice(-MAX_CHAT_HISTORY)
    .map((t) => ({ role: t.role as ChatTurn["role"], text: String(t.text).slice(0, 600) }));
}

export async function POST(request: Request) {
  const { userId, orgId, orgRole, has } = await auth();
  if (!userId) return reply({ ok: false, message: "Sign in to edit your site." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const siteId = typeof body?.siteId === "string" ? body.siteId : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!ID.test(siteId)) return reply({ ok: false, message: "That site doesn’t exist." }, 400);
  if (!message) return reply({ ok: false, message: "Ask for a change first." }, 400);
  if (message.length > MAX_CHAT_MESSAGE) {
    return reply({ ok: false, message: `Keep it under ${MAX_CHAT_MESSAGE.toLocaleString("en-US")} characters.` }, 400);
  }

  // Anyone on a site's team can ask for edits; each one counts against the person asking.
  const access = await siteAccess(siteId, { userId, orgId: orgId ?? null, orgRole: orgRole ?? null });
  if (access.kind === "denied") return reply({ ok: false, message: "That site doesn’t exist." }, 404);
  // The editor's copy, cleaned through the site functions with its ids kept.
  const site = parseSiteContent(body?.site, { id: siteId, ownerId: userId });
  if (!site) return reply({ ok: false, message: "I couldn’t read your page. Reload and try again." }, 400);
  const target = readTarget(body?.selection, site);
  if (target === "gone") return reply({ ok: false, message: "What you selected isn’t on the page any more. Select it again." }, 400);
  if (!target) return reply({ ok: false, message: "I couldn’t tell what you selected. Select it again." }, 400);
  const known = Array.isArray(body?.classes)
    ? body.classes.filter((c): c is string => typeof c === "string").slice(0, MAX_CANVAS_CLASSES)
    : [];

  let model: string;
  try {
    model = chatModel();
    getOpenAI();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return reply({ ok: false, message: aiErrorMessage(error) }, 503);
  }
  if (!allow("chat", userId)) {
    return reply({ ok: false, message: "That’s a lot of requests in the last hour. Wait a bit, or edit by hand: that’s always free." }, 429);
  }

  const plan = await currentPlan({ userId, orgId, has });
  const reserved = await reserveAiEdit(userId, plan, await aiAllowance(userId, plan));
  if (!reserved.ok) return reply({ ok: false, message: limitMessage(reserved.limit), limit: reserved.limit }, 402);

  const traceId = crypto.randomUUID();
  try {
    const result = await runChatEdit(
      { userId, siteId, traceId, model, signal: request.signal },
      site,
      target,
      message,
      readHistory(body?.history),
    );

    const htmls = [...result.site.sections.map((s) => s.html), result.elementHtml ?? ""];
    const { css, classes } = await canvasCss(htmls, known);

    if (result.ops.length) {
      await capture("ai_edit_applied", {
        distinctId: userId,
        properties: { site_id: siteId, scope: target.scope, ops: result.ops.length, edits_left: reserved.left },
      });
    }

    return reply({
      ok: true,
      message: result.message,
      scope: target.scope,
      ops: result.ops,
      changes: result.changes.map((c) => ({ tool: c.tool, text: c.change.summary })),
      css,
      classes,
      editsLeft: reserved.left,
    });
  } catch (error) {
    // A failed request costs nothing.
    await refundAiEdit(userId, reserved.month);
    const editsLeft = reserved.left + 1;
    if (request.signal.aborted) return reply({ ok: false, message: "Stopped.", editsLeft }, 499);
    console.error(`Chat edit ${traceId} failed`, error);
    return reply(
      { ok: false, message: aiErrorMessage(error, "Something went wrong while making that change. Try again."), editsLeft },
      502,
    );
  }
}
