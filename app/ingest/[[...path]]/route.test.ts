import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("PostHog proxy", () => {
  it.each([
    ["POST", "/e/", "eu.i.posthog.com"],
    ["GET", "/static/recorder.js", "eu-assets.i.posthog.com"],
    ["GET", "/array/project/config.js", "eu-assets.i.posthog.com"],
  ])("forwards %s %s without application credentials", async (method, path, host) => {
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://eu.i.posthog.com");
    const body = method === "POST" ? new Uint8Array([0, 128, 255]) : undefined;
    const fetchUpstream = vi.fn(async (url: URL, init: RequestInit) => {
      expect(url.href).toBe(`https://${host}${path}?v=1&v=2`);
      const forwarded = new Request(url, init);
      expect(forwarded.method).toBe(method);
      expect(forwarded.headers.get("cookie")).toBeNull();
      expect(forwarded.headers.get("authorization")).toBeNull();
      expect(forwarded.headers.get("x-clerk-auth-token")).toBeNull();
      expect(forwarded.headers.get("x-forwarded-host")).toBeNull();
      expect(forwarded.headers.get("referer")).toBe("https://folio.example/");
      if (body) {
        expect(forwarded.headers.get("content-type")).toBe("application/octet-stream");
        expect(new Uint8Array(await forwarded.arrayBuffer())).toEqual(body);
      }
      return new Response("upstream", {
        status: 200,
        headers: { "cache-control": "max-age=60", "set-cookie": "upstream=value" },
      });
    });
    vi.stubGlobal("fetch", fetchUpstream);
    const { GET, POST } = await import("./route");
    const response = await (method === "POST" ? POST : GET)(
      new Request(`https://folio.example/ingest${path}?v=1&v=2`, {
        method,
        body,
        headers: {
          cookie: "__session=synthetic",
          authorization: "Bearer synthetic",
          "x-clerk-auth-token": "synthetic",
          "x-forwarded-host": "internal.example",
          "content-type": "application/octet-stream",
          referer: "https://folio.example/editor?private=value",
        },
      }),
    );
    expect(fetchUpstream).toHaveBeenCalledOnce();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("upstream");
    expect(response.headers.get("cache-control")).toBe("max-age=60");
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
