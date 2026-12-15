import { beforeEach, describe, expect, it, vi } from "vitest";

const getFeatureFlagResult = vi.fn();
const capture = vi.fn();
vi.mock("@/lib/analytics/server", () => ({
  getAppPostHog: () => ({ getFeatureFlagResult }),
  capture: (...args: unknown[]) => capture(...args),
}));

process.env.OPENAI_MODEL_STRONG = "strong-model";
process.env.OPENAI_MODEL_FAST = "fast-model";

const { modelForVariant, pickFirstDraftModel } = await import("./first-draft-model");

const flag = (variant: string | undefined, enabled = true) => ({ key: "first-draft-model", enabled, variant, payload: undefined });

describe("pickFirstDraftModel", () => {
  beforeEach(() => {
    getFeatureFlagResult.mockReset();
    capture.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it.each([
    ["strong", "strong-model"],
    ["fast", "fast-model"],
  ] as const)("builds a prompt's draft with the %s variant's model and records the exposure", async (variant, model) => {
    getFeatureFlagResult.mockResolvedValue(flag(variant));
    await expect(pickFirstDraftModel("user_1", null)).resolves.toEqual({ model, variant });
    // The SDK must not send its own exposure; ours is sent only for a variant actually used.
    expect(getFeatureFlagResult).toHaveBeenCalledWith("first-draft-model", "user_1", { sendFeatureFlagEvents: false });
    expect(capture).toHaveBeenCalledExactlyOnceWith("$feature_flag_called", {
      distinctId: "user_1",
      properties: { $feature_flag: "first-draft-model", $feature_flag_response: variant },
    });
  });

  it("keeps templated builds on the strong model, outside the experiment", async () => {
    await expect(pickFirstDraftModel("user_1", "portfolio")).resolves.toEqual({ model: "strong-model", variant: null });
    expect(getFeatureFlagResult).not.toHaveBeenCalled();
    expect(capture).not.toHaveBeenCalled();
  });

  it("uses the strong model, with no variant and no exposure, when PostHog can't say", async () => {
    for (const result of [undefined, flag(undefined, false), flag("test")]) {
      getFeatureFlagResult.mockResolvedValueOnce(result);
      await expect(pickFirstDraftModel("user_1", null)).resolves.toEqual({ model: "strong-model", variant: null });
    }
    getFeatureFlagResult.mockRejectedValueOnce(new Error("ECONNREFUSED"));
    await expect(pickFirstDraftModel("user_1", null)).resolves.toEqual({ model: "strong-model", variant: null });
    expect(capture).not.toHaveBeenCalled();
  });

  it("gives up on a slow PostHog without counting an exposure", async () => {
    vi.useFakeTimers();
    try {
      getFeatureFlagResult.mockReturnValue(new Promise(() => {}));
      const picked = pickFirstDraftModel("user_1", null);
      await vi.advanceTimersByTimeAsync(1500);
      await expect(picked).resolves.toEqual({ model: "strong-model", variant: null });
      expect(capture).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("modelForVariant", () => {
  it("maps a retry's variant back to the build's model", () => {
    expect(modelForVariant("fast")).toEqual({ model: "fast-model", variant: "fast" });
    expect(modelForVariant("strong")).toEqual({ model: "strong-model", variant: "strong" });
    expect(modelForVariant(null)).toEqual({ model: "strong-model", variant: null });
  });
});
