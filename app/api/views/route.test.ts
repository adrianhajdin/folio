import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import * as limiter from "@/lib/ai/rate-limit";
import { capture } from "@/lib/analytics/server";
import { SWARM_COOKIE } from "@/lib/analytics/swarm";
import { enterSwarm } from "@/lib/analytics/swarm-server";
import { liveSiteId } from "@/lib/site/public-page";
import { POST } from "./route";

vi.mock("@/lib/analytics/server", () => ({ capture: vi.fn() }));
vi.mock("@/lib/site/public-page", () => ({ liveSiteId: vi.fn() }));

function view(ip: string, slug: string, agent = "Mozilla/5.0 browser") {
  return POST(new NextRequest("https://folio.site/api/views", {
    method: "POST",
    headers: { "user-agent": agent, "x-forwarded-for": ip },
    body: JSON.stringify({ slug }),
  }));
}

it("limits lookups per caller and only reserves visitor quota for live sites", async () => {
  const allow = vi.spyOn(limiter, "allow");
  const lookup = vi.mocked(liveSiteId).mockResolvedValue(null);
  for (let i = 0; i < limiter.LIMITS.viewIp.limit; i++) {
    expect((await view("192.0.2.1", `missing-${i}`, `Mozilla/5.0 browser-${i}`)).status).toBe(204);
  }
  expect(allow.mock.calls.every(([kind]) => kind === "viewIp")).toBe(true);
  expect(capture).not.toHaveBeenCalled();

  lookup.mockClear().mockResolvedValue("site-id");
  expect((await view("192.0.2.1", "live-page", "Mozilla/5.0 another browser")).status).toBe(204);
  expect(lookup).not.toHaveBeenCalled();

  expect((await view("192.0.2.2", "live-page")).status).toBe(204);
  expect(lookup).toHaveBeenCalledWith("live-page");
  expect(capture).toHaveBeenCalledWith("site_viewed", expect.objectContaining({
    properties: expect.objectContaining({ site_id: "site-id", slug: "live-page" }),
  }));
  allow.mockRestore();
});

it("counts AI test users in headless browsers, marked, and still drops other bots", async () => {
  vi.stubEnv("SWARM_KEY", "test-key");
  vi.mocked(liveSiteId).mockResolvedValue("site-id");
  vi.mocked(capture).mockClear();
  const headless = (cookie: string) =>
    POST(new NextRequest("https://folio.site/api/views", {
      method: "POST",
      headers: { "user-agent": "Mozilla/5.0 HeadlessChrome/143.0.0.0", "x-forwarded-for": "192.0.2.3", cookie },
      body: JSON.stringify({ slug: "live-page" }),
    }));

  await headless("");
  await headless(`${SWARM_COOKIE}=${encodeURIComponent("persona=student&run=r1&sig=forged")}`);
  expect(capture).not.toHaveBeenCalled();

  const entered = enterSwarm(new NextRequest("https://folio.site/s/live-page?swarm=student&run=r1&key=test-key"));
  await headless(entered!.headers.get("set-cookie")!.split("; ")[0]);
  expect(capture).toHaveBeenCalledExactlyOnceWith(
    "site_viewed",
    expect.objectContaining({ swarm: { persona: "student", run: "r1" } }),
  );
  vi.unstubAllEnvs();
});
