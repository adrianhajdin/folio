import "server-only";

import { MODEL_VARIANTS, type ModelVariant, type Template } from "@/lib/analytics/events";
import { readFlag } from "@/lib/analytics/flags";
import { capture } from "@/lib/analytics/server";
import { fastModel, strongModel } from "./openai";

/**
 * The model for a site's first build (the brief and every section), from the
 * `first-draft-model` experiment: `strong` (the baseline) or `fast`, the chat
 * edit model. Only builds from a prompt are in the experiment. A build with a
 * template, or one where PostHog can't say, uses the strong model and has no
 * variant. Chat edits always use the fast model (`chatModel`).
 */

export const FIRST_DRAFT_EXPERIMENT = "first-draft-model";

export type FirstDraftModel = { model: string; variant: ModelVariant | null };

const isModelVariant = (value: unknown): value is ModelVariant => MODEL_VARIANTS.includes(value as ModelVariant);

/** The model a variant builds with; the strong one outside the experiment. Throws if its env var is missing. */
export function modelForVariant(variant: ModelVariant | null): FirstDraftModel {
  return { model: variant === "fast" ? fastModel() : strongModel(), variant };
}

/**
 * Picks the model for this person's first build and records their exposure to
 * the experiment. Call it only once the build will run (after the AI edit is
 * taken), so people who never get a build aren't counted. Check both models
 * are configured before (`fastModel()`, `strongModel()`): this then never throws.
 */
export async function pickFirstDraftModel(userId: string, template: Template | null): Promise<FirstDraftModel> {
  if (template) return modelForVariant(null);
  const result = await readFlag(FIRST_DRAFT_EXPERIMENT, userId);
  const variant = result?.enabled && isModelVariant(result.variant) ? result.variant : null;
  const picked = modelForVariant(variant);
  if (variant) {
    capture("$feature_flag_called", {
      distinctId: userId,
      properties: { $feature_flag: FIRST_DRAFT_EXPERIMENT, $feature_flag_response: variant },
    });
  }
  return picked;
}
