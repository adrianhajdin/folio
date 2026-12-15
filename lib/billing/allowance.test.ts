import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getFeatureFlagResult = vi.fn();
let configured = true;
vi.mock("@/lib/analytics/server", () => ({
  getAppPostHog: () => (configured ? { getFeatureFlagResult } : null),
}));

const { aiAllowance, editsFromPayload, freeAiAllowance } = await import("./allowance");

const flag = (payload: unknown, enabled = true) => ({ key: "free-ai-allowance", enabled, variant: undefined, payload });

describe("editsFromPayload", () => {
  it("reads edits from an object or its JSON", () => {
    expect(editsFromPayload({ edits: 3 })).toBe(3);
    expect(editsFromPayload('{"edits": 25}')).toBe(25);
    expect(editsFromPayload({ edits: 0 })).toBe(0);
  });

  it("rejects anything that isn't a whole number from 0 up", () => {
    for (const bad of [undefined, null, 10, "10", "{", [], {}, { edits: "10" }, { edits: -1 }, { edits: 2.5 }, { edits: Infinity }]) {
      expect(editsFromPayload(bad)).toBeNull();
    }
  });
});

describe("freeAiAllowance", () => {
  beforeEach(() => {
    configured = true;
    getFeatureFlagResult.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("uses the flag's payload for this person, without a $feature_flag_called event", async () => {
    getFeatureFlagResult.mockResolvedValue(flag({ edits: 3 }));
    await expect(freeAiAllowance("user_1")).resolves.toBe(3);
    expect(getFeatureFlagResult).toHaveBeenCalledWith("free-ai-allowance", "user_1", { sendFeatureFlagEvents: false });
  });

  it("falls back to 10 when PostHog isn't configured", async () => {
    configured = false;
    await expect(freeAiAllowance("user_1")).resolves.toBe(10);
  });

  it("falls back to 10 when PostHog can't be reached", async () => {
    getFeatureFlagResult.mockResolvedValue(undefined);
    await expect(freeAiAllowance("user_1")).resolves.toBe(10);
    getFeatureFlagResult.mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(freeAiAllowance("user_1")).resolves.toBe(10);
  });

  it("falls back to 10 when PostHog is slow", async () => {
    vi.useFakeTimers();
    getFeatureFlagResult.mockReturnValue(new Promise(() => {}));
    const allowance = freeAiAllowance("user_1");
    await vi.advanceTimersByTimeAsync(1500);
    await expect(allowance).resolves.toBe(10);
  });

  it("falls back to 10 when the flag is off or its payload is wrong", async () => {
    getFeatureFlagResult.mockResolvedValue(flag({ edits: 3 }, false));
    await expect(freeAiAllowance("user_1")).resolves.toBe(10);
    getFeatureFlagResult.mockResolvedValue(flag({ edits: "lots" }));
    await expect(freeAiAllowance("user_1")).resolves.toBe(10);
  });
});

describe("aiAllowance", () => {
  it("gives Pro 200 without asking PostHog", async () => {
    getFeatureFlagResult.mockReset();
    await expect(aiAllowance("user_1", "pro")).resolves.toBe(200);
    expect(getFeatureFlagResult).not.toHaveBeenCalled();
  });
});
