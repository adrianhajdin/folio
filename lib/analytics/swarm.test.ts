import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { browserBaseProperties } from "./client";
import { getBaseProperties } from "./events";
import { SWARM_COOKIE } from "./swarm";
import { enterSwarm, readSwarm } from "./swarm-server";

vi.mock("posthog-js", () => ({ default: { capture: vi.fn() } }));

const KEY = "test-key";
const REAL_USER = { simulated: false, swarm_persona: null, swarm_run: null };

beforeEach(() => {
  vi.stubEnv("SWARM_KEY", KEY);
  vi.stubEnv("NEXT_PUBLIC_ANALYTICS_SIMULATED", "false");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const open = (path: string) => enterSwarm(new NextRequest(`https://folio.site${path}`));
const jar = (value?: string) => ({ get: (name: string) => (name === SWARM_COOKIE && value ? { value } : undefined) });

/** The cookie value a link sets, as the server reads it back. */
function cookieFrom(path: string): string {
  const value = open(path)?.cookies.get(SWARM_COOKIE)?.value;
  if (!value) throw new Error("No cookie was set");
  return value;
}

describe("entering with a link", () => {
  it("sets the cookie and redirects without the parameters, keeping the rest", () => {
    const response = open(`/pricing?utm_source=x&swarm=busy-freelancer&run=dec-16&key=${KEY}`);
    expect(response?.status).toBe(307);
    expect(response?.headers.get("location")).toBe("https://folio.site/pricing?utm_source=x");
    expect(response?.headers.get("cache-control")).toContain("no-store");
    const cookie = response?.headers.get("set-cookie") ?? "";
    expect(cookie).toMatch(/Secure/i);
    expect(cookie).not.toContain(KEY);
  });

  it("ignores a wrong, missing or empty key", () => {
    for (const path of ["/?swarm=a&run=b&key=wrong", "/?swarm=a&run=b", "/?swarm=a&run=b&key=", `/?run=b&key=${KEY}`]) {
      expect(open(path)).toBeNull();
    }
  });

  it("lets nobody in when SWARM_KEY isn't set", () => {
    const cookie = cookieFrom(`/?swarm=a&run=b&key=${KEY}`);
    for (const unset of ["", "  "]) {
      vi.stubEnv("SWARM_KEY", unset);
      expect(open("/?swarm=a&run=b&key=")).toBeNull();
      expect(open(`/?swarm=a&run=b&key=${KEY}`)).toBeNull();
      expect(readSwarm(jar(cookie))).toBeNull();
    }
  });
});

describe("reading the cookie", () => {
  it("gives back the persona and run, whatever characters they use", () => {
    const query = new URLSearchParams({ swarm: "Café owner & co; 50%", run: "run=1 🚀", key: KEY });
    expect(readSwarm(jar(cookieFrom(`/?${query}`)))).toEqual({ persona: "Café owner & co; 50%", run: "run=1 🚀" });
  });

  it("still marks the browser when the link has no run, and caps long names", () => {
    expect(readSwarm(jar(cookieFrom(`/?swarm=student&key=${KEY}`)))).toEqual({ persona: "student", run: null });
    const long = readSwarm(jar(cookieFrom(`/?swarm=${encodeURIComponent("🚀".repeat(300))}&run=r&key=${KEY}`)));
    expect(long?.persona).toBe("🚀".repeat(100));
  });

  it("rejects a cookie that was made up, edited or signed with an old key", () => {
    const cookie = cookieFrom(`/?swarm=student&run=r1&key=${KEY}`);
    expect(readSwarm(jar())).toBeNull();
    expect(readSwarm(jar("persona=student&run=r1&sig=nope"))).toBeNull();
    expect(readSwarm(jar(cookie.replace("student", "founder")))).toBeNull();
    vi.stubEnv("SWARM_KEY", "new-key");
    expect(readSwarm(jar(cookie))).toBeNull();
  });
});

describe("base properties", () => {
  it("marks an AI user's events as simulated, whatever the caller says", () => {
    const swarm = { persona: "student", run: "r1" };
    const marked = { simulated: true, swarm_persona: "student", swarm_run: "r1" };
    expect(getBaseProperties({ swarm })).toMatchObject(marked);
    expect(getBaseProperties({ swarm, simulated: false })).toMatchObject(marked);
  });

  it("leaves real users alone", () => {
    expect(getBaseProperties()).toMatchObject(REAL_USER);
    vi.stubGlobal("document", { cookie: "a=1; b=2" });
    expect(browserBaseProperties()).toMatchObject(REAL_USER);
  });

  it("reads the same cookie in the browser", () => {
    const query = new URLSearchParams({ swarm: "Café owner & co; 50%", run: "run=1", key: KEY });
    const pair = open(`/?${query}`)?.headers.get("set-cookie")?.split("; ")[0];
    vi.stubGlobal("document", { cookie: `a=1; ${pair}; b=2` });
    expect(browserBaseProperties()).toMatchObject({
      simulated: true,
      swarm_persona: "Café owner & co; 50%",
      swarm_run: "run=1",
    });
  });
});
