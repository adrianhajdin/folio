import { beforeEach, describe, expect, it, vi } from "vitest";

const getUserBillingSubscription = vi.fn();

vi.mock("@clerk/nextjs/server", () => ({
  createClerkClient: () => ({ billing: { getUserBillingSubscription } }),
}));
vi.mock("next/cache", () => ({ io: async () => {}, cacheLife: vi.fn(), cacheTag: vi.fn(), revalidateTag: vi.fn() }));

const { currentPlan, paidFor } = await import("./plan");

/** A `has` that reads a session token's `pla` claim, like Clerk's. */
const session = (pla: string[]) => (params: { plan: string }) => {
  const [scope, id] = params.plan.includes(":") ? params.plan.split(":") : [null, params.plan];
  return pla.some((p) => {
    const [s, v] = p.split(":");
    return v === id && (scope === null || s === scope);
  });
};
const subscribed = { subscriptionItems: [{ id: "si_1", status: "active", plan: { slug: "pro" }, periodStart: 0, createdAt: 0 }] };

beforeEach(() => {
  getUserBillingSubscription.mockReset();
});

describe("currentPlan", () => {
  it("reads Pro from the session on the personal account", async () => {
    expect(await currentPlan({ userId: "user_a", orgId: null, has: session(["u:pro"]) })).toBe("pro");
    expect(getUserBillingSubscription).not.toHaveBeenCalled();
  });

  it("says Free on the personal account without asking Clerk", async () => {
    expect(await currentPlan({ userId: "user_a", orgId: null, has: session(["u:free_user"]) })).toBe("free");
    expect(getUserBillingSubscription).not.toHaveBeenCalled();
  });

  it("keeps the person's Pro plan while a team is active", async () => {
    getUserBillingSubscription.mockResolvedValue(subscribed);
    expect(await currentPlan({ userId: "user_b", orgId: "org_1", has: session(["o:free_org"]) })).toBe("pro");
  });

  it("doesn't count a team's plan as the person's", async () => {
    getUserBillingSubscription.mockResolvedValue({ subscriptionItems: [] });
    expect(await currentPlan({ userId: "user_c", orgId: "org_1", has: session(["o:pro"]) })).toBe("free");
  });

  it("sees an upgrade made with a team active on the next request", async () => {
    getUserBillingSubscription.mockResolvedValueOnce({ subscriptionItems: [] }).mockResolvedValueOnce(subscribed);
    expect(await currentPlan({ userId: "user_d", orgId: "org_1", has: session([]) })).toBe("free");
    expect(await currentPlan({ userId: "user_d", orgId: "org_1", has: session([]) })).toBe("pro");
  });

  it("falls back to Free when Clerk can't be reached", async () => {
    getUserBillingSubscription.mockImplementation(async () => {
      throw Object.assign(new Error("down"), { status: 500 });
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await currentPlan({ userId: "user_e", orgId: "org_1", has: session([]) })).toBe("free");
    expect(log).toHaveBeenCalledOnce();
    log.mockRestore();
  });
});

describe("paidFor", () => {
  const now = 1_000_000;
  const item = (status: string, periodEnd: number | null, endedAt: number | null = null) => ({ status, periodEnd, endedAt });

  it("counts an active item", () => expect(paidFor(item("active", null), now)).toBe(true));

  it("counts a canceled item until its paid period ends", () => {
    expect(paidFor(item("canceled", now + 1), now)).toBe(true);
    expect(paidFor(item("canceled", now - 1), now)).toBe(false);
  });

  it("doesn't count an ended or upcoming item, or a canceled one that ended early", () => {
    expect(paidFor(item("ended", now + 1), now)).toBe(false);
    expect(paidFor(item("upcoming", now + 1), now)).toBe(false);
    expect(paidFor(item("canceled", now + 1, now - 1), now)).toBe(false);
    expect(paidFor(item("canceled", null), now)).toBe(false);
  });
});
