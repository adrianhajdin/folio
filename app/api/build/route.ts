import { auth } from "@clerk/nextjs/server";
import { siteAccess } from "@/lib/auth/site-access";
import { TEMPLATES, type Template } from "@/lib/analytics/events";
import { captureConfirmed } from "@/lib/analytics/server";
import { limited, writeBrief, writeSection, type BuildContext, type WrittenSection } from "@/lib/ai/build";
import type { BuildEvent, BuildRefusal } from "@/lib/ai/build-events";
import { pickFirstDraftModel } from "@/lib/ai/first-draft-model";
import { aiErrorMessage, fastModel, getOpenAI, strongModel } from "@/lib/ai/openai";
import { allow } from "@/lib/ai/rate-limit";
import { signRetryPass } from "@/lib/ai/retry-pass";
import { refundAiEdit, reserveAiEdit } from "@/lib/ai/usage";
import { aiAllowance } from "@/lib/billing/allowance";
import { currentPlan } from "@/lib/billing/plan";
import { limitMessage } from "@/lib/billing/plans";
import { MAX_PROMPT_LENGTH } from "@/lib/pending-prompt";
import { canvasCss } from "@/lib/site/canvas-css";
import { createSite, insertSection } from "@/lib/site/ops";
import type { Site } from "@/lib/site/types";

/**
 * POST /api/build: the first AI build of a site, streamed as newline-delimited
 * JSON (`BuildEvent`, lib/ai/build-events.ts). The brief comes first, then the
 * sections in page order, each one already cleaned by the site functions.
 *
 * A build costs one AI edit, with or without a template, taken before the
 * stream starts (out of edits: HTTP 402 with `limit`). It's given back if the
 * build fails or gets no section onto the page. "Try again" on one section
 * (/api/build/section) is part of the build and costs nothing more.
 */

// A brief plus up to eight sections on a strong model.
export const maxDuration = 300;

/** Sections written at once. They still arrive in page order. */
const CONCURRENCY = 3;

const SITE_ID = /^[\w-]{1,64}$/;

const fail = (status: number, message: string, extra?: Omit<BuildRefusal, "message">) =>
  Response.json({ message, ...extra } satisfies BuildRefusal, { status });

const isTemplate = (v: unknown): v is Template => TEMPLATES.includes(v as Template);

export async function POST(request: Request) {
  const { userId, orgId, orgRole, has } = await auth();
  if (!userId) return fail(401, "Sign in to build a site.");

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
  const siteId = typeof body?.siteId === "string" ? body.siteId : "";
  const template = isTemplate(body?.template) ? body.template : null;
  if (!prompt) return fail(400, "Describe your site first.");
  if (prompt.length > MAX_PROMPT_LENGTH) return fail(400, `Keep it under ${MAX_PROMPT_LENGTH.toLocaleString("en-US")} characters.`);
  if (!SITE_ID.test(siteId)) return fail(400, "That site doesn’t exist.");
  // A new site isn't saved until its first change arrives, so only refuse someone else's.
  // The build's edit is still the person's own, on a team site too.
  const access = await siteAccess(siteId, { userId, orgId: orgId ?? null, orgRole: orgRole ?? null });
  if (access.kind === "denied") return fail(404, "That site doesn’t exist.");
  // A new site is created in the account active now (its first save), so it's a team site if a team is.
  const teamSite = access.kind === "allowed" ? access.orgId !== null : !!orgId;

  try {
    // Either model may build this draft (the first-draft-model experiment), so both must be set.
    strongModel();
    fastModel();
    getOpenAI();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    return fail(503, aiErrorMessage(error));
  }
  if (!allow("build", userId)) return fail(429, "You’ve started a lot of builds in the last hour. Try again a bit later.");

  const plan = await currentPlan({ userId, orgId, has });
  const reserved = await reserveAiEdit(userId, plan, await aiAllowance(userId, plan));
  if (!reserved.ok) return fail(402, limitMessage(reserved.limit), { limit: reserved.limit });
  // Only now, once the build will run: reading the experiment counts the person as exposed.
  const model = await pickFirstDraftModel(userId, template);
  let refunded = false;
  /** Gives the build's edit back (once). Returns the edits left after that. */
  const refund = async () => {
    if (!refunded) {
      refunded = true;
      await refundAiEdit(userId, reserved.month);
    }
    return reserved.left + 1;
  };

  const ctx: BuildContext = {
    userId,
    siteId,
    traceId: crypto.randomUUID(),
    model: model.model,
    variant: model.variant,
    template,
    signal: request.signal,
  };
  const started = Date.now();
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: BuildEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // The editor went away; the signal stops the rest.
        }
      };

      let built = 0;
      try {
        send({ type: "start", traceId: ctx.traceId, editsLeft: reserved.left });

        const brief = await writeBrief(ctx, prompt);
        if (!brief) {
          send({
            type: "error",
            message: "I couldn’t plan your page from that. Try describing it a little differently.",
            editsLeft: await refund(),
          });
          return;
        }
        send({ type: "brief", brief });
        const retryPass = signRetryPass({ userId, siteId, traceId: ctx.traceId, brief, prompt, template }, ctx.variant);

        // The server's own copy, so the page-wide limits are checked as sections arrive.
        const made = createSite({ id: siteId, ownerId: userId, theme: brief.theme, page: brief.page });
        if (!made.ok) throw new Error(made.error.message);
        let site: Site = made.site;

        const results = limited(
          brief.sections.map((_, i) => () => writeSection(ctx, brief, i, prompt)),
          CONCURRENCY,
        );
        for (const [index, pending] of results.entries()) {
          let written: WrittenSection;
          try {
            written = await pending;
          } catch (error) {
            if (request.signal.aborted) throw error;
            console.error(`Build ${ctx.traceId}: section ${index} failed`, error);
            written = { ok: false };
          }
          const inserted = written.ok ? insertSection(site, { name: written.name, html: written.html }) : null;
          if (!inserted?.ok) {
            send({ type: "section_failed", index, name: brief.sections[index].name });
            continue;
          }
          site = inserted.site;
          built++;
          const section = site.sections.at(-1)!;
          const { css, classes } = await canvasCss(site.sections.map((s) => s.html));
          send({ type: "section", index, name: section.name, html: section.html, css, classes, retryPass });
        }

        if (!built) {
          send({
            type: "error",
            message: "I couldn’t write any of your sections. Try again in a moment.",
            editsLeft: await refund(),
          });
          return;
        }
        const durationMs = Date.now() - started;
        send({ type: "done", sections: built, failed: brief.sections.length - built, durationMs });
        await captureConfirmed("site_generated", {
          distinctId: userId,
          properties: {
            site_id: siteId,
            template,
            model_variant: ctx.variant,
            sections: built,
            duration_ms: durationMs,
            team_site: teamSite,
          },
        });
      } catch (error) {
        // Stopped or failed before the end: give the edit back, unless a section already
        // reached the page (the editor keeps those, so the build did its work).
        const editsLeft = built ? undefined : await refund();
        if (request.signal.aborted) return;
        console.error(`Build ${ctx.traceId} failed`, error);
        send({ type: "error", message: aiErrorMessage(error), editsLeft });
      } finally {
        try {
          controller.close();
        } catch {
          // Already closed by a disconnect.
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
