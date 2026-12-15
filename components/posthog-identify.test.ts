import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PENDING_PROMPT_KEY, readPendingPrompt, savePendingPrompt } from "@/lib/pending-prompt";
import { PostHogIdentify } from "./posthog-identify";

const { useAuth, posthog } = vi.hoisted(() => ({
  useAuth: vi.fn(),
  posthog: { get_distinct_id: vi.fn(), get_property: vi.fn(), identify: vi.fn(), reset: vi.fn(), register: vi.fn() },
}));
vi.mock("@clerk/nextjs", () => ({ useAuth }));
vi.mock("posthog-js", () => ({ default: posthog }));
vi.mock("react", () => ({ useEffect: (effect: () => void) => effect() }));

describe("pending prompt cleanup on sign-out", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
    });
    vi.stubGlobal("window", new EventTarget());
    vi.stubGlobal("StorageEvent", Event);
  });

  afterEach(() => vi.unstubAllGlobals());

  it("keeps the prompt while Clerk is loading or signed in, then removes it without analytics", () => {
    savePendingPrompt("Account prompt", null, "user_1");
    useAuth.mockReturnValue({ isLoaded: false, userId: undefined });
    PostHogIdentify();
    expect(localStorage.getItem(PENDING_PROMPT_KEY)).not.toBeNull();

    useAuth.mockReturnValue({ isLoaded: true, userId: "user_1" });
    PostHogIdentify();
    expect(readPendingPrompt("user_1")?.prompt).toBe("Account prompt");

    useAuth.mockReturnValue({ isLoaded: true, userId: null });
    PostHogIdentify();
    expect(localStorage.getItem(PENDING_PROMPT_KEY)).toBeNull();
  });

  it("removes a leftover account prompt on the first signed-out render", () => {
    savePendingPrompt("Account prompt", null, "user_1");
    useAuth.mockReturnValue({ isLoaded: true, userId: null });
    PostHogIdentify();
    expect(localStorage.getItem(PENDING_PROMPT_KEY)).toBeNull();
  });

  it("preserves an anonymous prompt for sign-up even when analytics resets", () => {
    savePendingPrompt("Sign-up prompt", null, null);
    posthog.get_property.mockReturnValue("identified");
    useAuth.mockReturnValue({ isLoaded: true, userId: null });
    PostHogIdentify();
    expect(posthog.reset).toHaveBeenCalledOnce();
    expect(readPendingPrompt("new_user")).toMatchObject({ prompt: "Sign-up prompt", ownerId: null });
  });
});
