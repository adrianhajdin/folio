import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { VIEW_COUNTER_CSP_SOURCE, VIEW_COUNTER_SCRIPT, withViewCounter } from "./counter";
import { cleanTag, isBot, referrerHost, sourceLabel, viewOrigin } from "./source";
import { lastDays, STATS_DAYS, summarize } from "./stats";
import { visitorId } from "./visitor";

vi.mock("next/cache", () => ({ cacheLife: () => {} }));

const CHROME =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

describe("view counter", () => {
  it("stays under 1 KB", () => {
    expect(new TextEncoder().encode(VIEW_COUNTER_SCRIPT).length).toBeLessThan(1024);
  });

  it("is allowed by exactly its own hash", () => {
    const hash = createHash("sha256").update(VIEW_COUNTER_SCRIPT).digest("base64");
    expect(VIEW_COUNTER_CSP_SOURCE).toBe(`'sha256-${hash}'`);
  });

  it("goes just before </body>, byte for byte", () => {
    const html = withViewCounter("<html><body><main>hi</main></body></html>");
    expect(html).toBe(`<html><body><main>hi</main><script>${VIEW_COUNTER_SCRIPT}</script>\n</body></html>`);
  });

  it("leaves a document without a body alone", () => {
    expect(withViewCounter("<p>x</p>")).toBe("<p>x</p>");
  });
});

describe("viewOrigin", () => {
  const ownHost = "folio.site";

  it("prefers the utm_source tag", () => {
    expect(viewOrigin({ referrer: "https://www.linkedin.com/feed/", utmSource: "Resume", ownHost })).toEqual({
      source: "resume",
      referrerHost: "linkedin.com",
      utmSource: "resume",
    });
  });

  it("names known referrers and keeps only the host", () => {
    expect(viewOrigin({ referrer: "https://lnkd.in/abc?token=secret", ownHost }).source).toBe("linkedin");
    expect(viewOrigin({ referrer: "https://t.co/xyz", ownHost }).source).toBe("x");
    expect(viewOrigin({ referrer: "https://www.google.co.uk/", ownHost }).source).toBe("google");
    expect(viewOrigin({ referrer: "https://l.instagram.com/?u=x", ownHost }).source).toBe("instagram");
    const other = viewOrigin({ referrer: "https://dev.to/maya/my-post?x=1", ownHost });
    expect(other).toEqual({ source: "dev.to", referrerHost: "dev.to", utmSource: null });
  });

  it("is direct with no referrer, a junk referrer, or our own host", () => {
    expect(viewOrigin({ ownHost }).source).toBe("direct");
    expect(viewOrigin({ referrer: "", utmSource: "  ", ownHost }).source).toBe("direct");
    expect(viewOrigin({ referrer: "javascript:alert(1)", ownHost }).source).toBe("direct");
    expect(viewOrigin({ referrer: "https://folio.site/s/other", ownHost })).toEqual({
      source: "direct",
      referrerHost: null,
      utmSource: null,
    });
  });

  it("cleans and caps tags", () => {
    expect(cleanTag("<script>alert(1)</script>")).toBe("scriptalert1script");
    expect(cleanTag("Twitter")).toBe("x");
    // Names every object has are still just tags.
    for (const tag of ["constructor", "__proto__", "tostring"]) expect(cleanTag(tag)).toBe(tag);
    expect(cleanTag("a".repeat(100))).toHaveLength(40);
    expect(cleanTag(42)).toBeNull();
    expect(cleanTag("!!!")).toBeNull();
  });

  it("only reads http(s) referrers", () => {
    expect(referrerHost("android-app://com.slack/")).toBeNull();
    expect(referrerHost("not a url")).toBeNull();
    expect(referrerHost("https://M.Facebook.com/x")).toBe("facebook.com");
  });

  it("labels sources for the dashboard", () => {
    expect(sourceLabel("linkedin")).toBe("LinkedIn");
    expect(sourceLabel("direct")).toBe("Direct");
    expect(sourceLabel("dev.to")).toBe("dev.to");
    expect(sourceLabel("constructor")).toBe("constructor");
    expect(sourceLabel("__proto__")).toBe("__proto__");
  });
});

describe("isBot", () => {
  it("lets browsers through", () => {
    expect(isBot(CHROME)).toBe(false);
    expect(isBot("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [LinkedInApp]")).toBe(false);
  });

  it("drops crawlers, previewers, scripts and empty agents", () => {
    expect(isBot(null)).toBe(true);
    expect(isBot("")).toBe(true);
    expect(isBot("Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)")).toBe(true);
    expect(isBot("facebookexternalhit/1.1")).toBe(true);
    expect(isBot("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36")).toBe(true);
    expect(isBot("curl/8.7.1")).toBe(true);
    expect(isBot("python-requests/2.32.3")).toBe(true);
  });
});

describe("visitorId", () => {
  const day = new Date("2026-12-15T10:00:00Z");

  it("is the same for one visitor all day, and different the next day", () => {
    const a = visitorId("1.2.3.4", CHROME, day);
    expect(a).toMatch(/^[0-9a-f]{32}$/);
    expect(visitorId("1.2.3.4", CHROME, new Date("2026-12-15T23:59:59Z"))).toBe(a);
    expect(visitorId("1.2.3.4", CHROME, new Date("2026-12-16T00:00:00Z"))).not.toBe(a);
  });

  it("differs by IP and by browser", () => {
    const a = visitorId("1.2.3.4", CHROME, day);
    expect(visitorId("1.2.3.5", CHROME, day)).not.toBe(a);
    expect(visitorId("1.2.3.4", `${CHROME} Edg/131`, day)).not.toBe(a);
  });

  it("never contains the IP", () => {
    expect(visitorId("1.2.3.4", CHROME, day)).not.toContain("1.2.3.4");
  });
});

describe("stats", () => {
  const A = "11111111-1111-4111-8111-111111111111";
  const B = "22222222-2222-4222-8222-222222222222";

  it("lists the last 30 days, oldest first, across a month boundary", () => {
    const days = lastDays("2026-12-15");
    expect(days).toHaveLength(STATS_DAYS);
    expect(days[0]).toBe("2026-11-16");
    expect(days.at(-1)).toBe("2026-12-15");
  });

  it("totals days and ranks sources per site, with every site and day present", () => {
    const days = lastDays("2026-12-15");
    const out = summarize(
      [
        [A, "2026-12-15", "linkedin", 5],
        [A, "2026-12-15", "direct", 2],
        [A, "2026-12-14", "github", 3],
        [A, "2026-12-01", "linkedin", 1],
        [A, "2026-12-01", "dev.to", 1],
        [A, "2026-12-02", "x", 1],
      ],
      [A, B],
      days,
    );
    expect(out[A].total).toBe(13);
    expect(out[A].days).toHaveLength(STATS_DAYS);
    expect(out[A].days.at(-1)).toEqual({ date: "2026-12-15", views: 7 });
    expect(out[A].sources).toEqual([
      { source: "linkedin", views: 6 },
      { source: "github", views: 3 },
      { source: "direct", views: 2 },
    ]);
    expect(out[B]).toEqual({ total: 0, days: days.map((date) => ({ date, views: 0 })), sources: [] });
  });

  it("lists a shorter window when asked (Free's 7 days)", () => {
    const days = lastDays("2026-12-15", 7);
    expect(days).toEqual(["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
  });

  it("counts views before the bars in the total and sources, but not in the bars (Pro's full history)", () => {
    const days = lastDays("2026-12-15");
    const out = summarize(
      [
        [A, "2026-12-15", "linkedin", 2],
        [A, "older", "github", 40],
        [A, "older", "linkedin", 1],
      ],
      [A],
      days,
    );
    expect(out[A].total).toBe(43);
    expect(out[A].days.reduce((n, d) => n + d.views, 0)).toBe(2);
    expect(out[A].sources[0]).toEqual({ source: "github", views: 40 });
  });
});
