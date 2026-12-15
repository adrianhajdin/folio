import { auth } from "@clerk/nextjs/server";
import { TEMPLATES, type Template } from "@/lib/analytics/events";
import { parseBrief } from "@/lib/ai/brief";
import { writeSection, type BuildContext } from "@/lib/ai/build";
import type { RetrySectionResponse } from "@/lib/ai/build-events";
import { modelForVariant } from "@/lib/ai/first-draft-model";
import { aiErrorMessage, getOpenAI } from "@/lib/ai/openai";
import { allow } from "@/lib/ai/rate-limit";
import { checkRetryPass } from "@/lib/ai/retry-pass";
import { MAX_PROMPT_LENGTH } from "@/lib/pending-prompt";
import { canvasCss, MAX_CANVAS_CLASSES } from "@/lib/site/canvas-css";

/**
 * POST /api/build/section: "Try again" on a section the build couldn't write.
 * Part of the first build, so it uses the same model and experiment variant
 * (both from the retry pass) and joins the build's trace.
 * The build already cost its AI edit, so a retry costs nothing: only a request
 * with the retry pass the build signed (lib/ai/retry-pass.ts) is written, and
 * the rate limit below caps how often.
 */

export const maxDuration = 120;

const ID = /^[\w-]{1,64}$/;

const reply = (body: RetrySectionResponse, status = 200) => Response.json(body, { status });

export async function POST(request: Request) {
  const { userId } = await auth();
  if (!userId) return reply({ ok: false, message: "Sign in to build a site." }, 401);

  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const brief = parseBrief(body?.brief);
  const prompt = typeof body?.prompt === "string" ? body.prompt.trim().slice(0, MAX_PROMPT_LENGTH) : "";
  const index = body?.index;
  const siteId = typeof body?.siteId === "string" ? body.siteId : "";
  const traceId = typeof body?.traceId === "string" ? body.traceId : "";
  const template = TEMPLATES.includes(body?.template as Template) ? (body?.template as Template) : null;
  const known = Array.isArray(body?.classes)
    ? body.classes.filter((c): c is string => typeof c === "string").slice(0, MAX_CANVAS_CLASSES)
    : [];
  if (!brief || !prompt || !ID.test(siteId) || !ID.test(traceId) || !Number.isInteger(index)) {
    return reply({ ok: false, message: "That section can’t be rebuilt. Reload the page and start again." }, 400);
  }
  if ((index as number) < 0 || (index as number) >= brief.sections.length) {
    return reply({ ok: false, message: "That section isn’t in the plan." }, 400);
  }
  const pass = checkRetryPass(body?.retryPass, { userId, siteId, traceId, brief, prompt, template });
  if (!pass) {
    return reply({ ok: false, message: "That build has expired, so its sections can’t be retried for free. Ask the agent for the section instead." }, 403);
  }
  if (!allow("sectionRetry", userId)) {
    return reply({ ok: false, message: "That’s a lot of retries. Wait a bit and try again." }, 429);
  }

  try {
    const model = modelForVariant(pass.variant);
    getOpenAI();
    const ctx: BuildContext = {
      userId,
      siteId,
      traceId,
      model: model.model,
      variant: model.variant,
      template,
      signal: request.signal,
    };
    const written = await writeSection(ctx, brief, index as number, prompt);
    if (!written.ok) return reply({ ok: false, message: `I couldn’t write “${brief.sections[index as number].name}” this time.` });
    const { css, classes } = await canvasCss([written.html], known);
    return reply({ ok: true, name: written.name, html: written.html, css, classes });
  } catch (error) {
    console.error("Section retry failed", error);
    return reply({ ok: false, message: aiErrorMessage(error) }, 502);
  }
}
