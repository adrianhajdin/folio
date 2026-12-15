import "server-only";

import { OpenAI as TracedOpenAI } from "@posthog/ai/openai";
import OpenAI, { APIError } from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import type { z } from "zod";
import { getAppPostHog } from "@/lib/analytics/server";
import type { ModelVariant } from "@/lib/analytics/events";

/**
 * The one OpenAI client. When PostHog is configured it is PostHog's wrapper, so
 * every call is sent to LLM analytics as `$ai_generation` (tokens, latency,
 * cost). Pass `posthogTraceId`, `posthogDistinctId` and `posthogProperties`
 * on each call to group calls into one trace per build or chat request.
 */

export class AiNotConfiguredError extends Error {
  constructor(variable: string) {
    super(`${variable} is not set. Add it to .env.local to use the AI build.`);
    this.name = "AiNotConfiguredError";
  }
}

/** What to tell the person when an AI call fails, without leaking internals. */
export function aiErrorMessage(error: unknown, fallback = "Something went wrong while building your page. Try again."): string {
  if (error instanceof AiNotConfiguredError) return "The AI isn’t set up on this server yet.";
  if (error instanceof APIError) {
    if (error.status === 429) return "The AI is busy right now. Wait a minute and try again.";
    if (error.status === 401 || error.status === 403) return "The AI isn’t set up right on our side. We’re on it.";
  }
  return fallback;
}

type Client = TracedOpenAI | OpenAI;
let client: Client | null = null;

export function getOpenAI(): Client {
  if (client) return client;
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new AiNotConfiguredError("OPENAI_API_KEY");

  // A section can take a while on a strong model; anything past two minutes is stuck.
  const options = { apiKey, timeout: 120_000, maxRetries: 1 };
  const posthog = getAppPostHog();
  client = posthog ? new TracedOpenAI({ ...options, posthog }) : new OpenAI(options);
  return client;
}

function model(variable: "OPENAI_MODEL_FAST" | "OPENAI_MODEL_STRONG"): string {
  const name = process.env[variable]?.trim();
  if (!name) throw new AiNotConfiguredError(variable);
  return name;
}

/** How a call shows up in PostHog LLM analytics: one trace per build or chat request. */
export type Trace = {
  traceId: string;
  /** The Clerk user ID, so generations join the person. */
  distinctId: string;
  /** Readable name in the trace tree, e.g. `brief` or `section: Projects`. */
  spanName: string;
  /** Always includes `site_id`, `step` and `model` (docs/spec.md → AI tracing). */
  properties: { site_id: string; step: string; model: string } & Record<string, string | number | boolean | null>;
};

type ParseArgs<S extends z.ZodType> = {
  model: string;
  instructions: string;
  input: string;
  schema: S;
  /** Name of the output format, sent to OpenAI. */
  schemaName: string;
  maxOutputTokens: number;
  trace: Trace;
  signal?: AbortSignal;
};

/**
 * One structured-output call (Responses API). Returns the parsed object, or
 * `null` when the model refused or stopped early. Throws on API errors.
 */
export async function parseStructured<S extends z.ZodType>(args: ParseArgs<S>): Promise<z.infer<S> | null> {
  const openai = getOpenAI();
  const body = {
    model: args.model,
    instructions: args.instructions,
    input: args.input,
    text: { format: zodTextFormat(args.schema, args.schemaName) },
    max_output_tokens: args.maxOutputTokens,
  };
  const options = { signal: args.signal };
  // The tracing fields are only understood by PostHog's wrapper; OpenAI would reject them.
  const response =
    openai instanceof TracedOpenAI
      ? await openai.responses.parse(
          {
            ...body,
            posthogDistinctId: args.trace.distinctId,
            posthogTraceId: args.trace.traceId,
            posthogProperties: { ...args.trace.properties, $ai_span_name: args.trace.spanName },
            // Send before the function finishes; serverless may freeze right after.
            posthogCaptureImmediate: true,
          },
          options,
        )
      : await openai.responses.parse(body, options);
  return (response.output_parsed as z.infer<S> | null) ?? null;
}

type RespondArgs = {
  model: string;
  instructions: string;
  /** The request, or the tool results that answer the previous response's calls. */
  input: string | OpenAI.Responses.ResponseInputItem[];
  tools: OpenAI.Responses.Tool[];
  /** Continues that response's conversation, so tool results only need to send what's new. */
  previousResponseId?: string;
  maxOutputTokens: number;
  trace: Trace;
  signal?: AbortSignal;
};

/** One turn of a tool-calling conversation (Responses API). Throws on API errors. */
export async function respond(args: RespondArgs): Promise<OpenAI.Responses.Response> {
  const openai = getOpenAI();
  const body = {
    model: args.model,
    instructions: args.instructions,
    input: args.input,
    tools: args.tools,
    parallel_tool_calls: true,
    previous_response_id: args.previousResponseId,
    max_output_tokens: args.maxOutputTokens,
    stream: false as const,
  };
  const options = { signal: args.signal };
  return openai instanceof TracedOpenAI
    ? openai.responses.create(
        {
          ...body,
          posthogDistinctId: args.trace.distinctId,
          posthogTraceId: args.trace.traceId,
          posthogProperties: { ...args.trace.properties, $ai_span_name: args.trace.spanName },
          posthogCaptureImmediate: true,
        },
        options,
      )
    : openai.responses.create(body, options);
}

/** The model for chat edits: the fast one, so a change lands in seconds. */
export function chatModel(): string {
  return model("OPENAI_MODEL_FAST");
}

export type FirstDraftModel = { model: string; variant: ModelVariant };

/**
 * The model for a site's first build (the brief and every section).
 *
 * The strong model for now. Step 11 lets the `first-draft-model` experiment
 * pick: control = `OPENAI_MODEL_FAST`, test = `OPENAI_MODEL_STRONG`. Until
 * then every build is reported as the `test` variant, which it matches.
 */
export function firstDraftModel(): FirstDraftModel {
  return { model: model("OPENAI_MODEL_STRONG"), variant: "test" };
}
