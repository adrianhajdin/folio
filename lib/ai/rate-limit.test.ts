import { expect, it, vi } from "vitest";
import { allow, LIMITS } from "./rate-limit";

it("protects active quotas at capacity and admits new keys after expiration", () => {
  const now = vi.spyOn(Date, "now").mockReturnValue(0);
  try {
    for (let i = 0; i < LIMITS.view.limit; i++) expect(allow("view", "existing")).toBe(true);
    for (let i = 1; i < 10_000; i++) {
      if (!allow("view", `visitor-${i}`)) throw new Error(`Rejected key ${i} before capacity`);
    }

    expect(allow("view", "new")).toBe(false);
    expect(allow("view", "existing")).toBe(false);
    expect(allow("view", "visitor-1")).toBe(true);
    expect(allow("chat", "account")).toBe(true);

    now.mockReturnValue(LIMITS.viewIp.ms);
    expect(allow("viewIp", "caller")).toBe(true);
    expect(allow("view", "new")).toBe(false);

    now.mockReturnValue(LIMITS.view.ms);
    expect(allow("view", "new")).toBe(true);
    expect(allow("view", "existing")).toBe(true);
  } finally {
    now.mockRestore();
  }
});
