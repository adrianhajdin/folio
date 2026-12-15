import { NextRequest } from "next/server";
import { expect, it, vi } from "vitest";
import * as limiter from "@/lib/ai/rate-limit";
import { capture } from "@/lib/analytics/server";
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
