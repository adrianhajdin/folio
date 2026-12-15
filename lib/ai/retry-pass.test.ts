import { beforeAll, describe, expect, it } from "vitest";
import { checkBrief, parseBrief, type Brief } from "./brief";
import { checkRetryPass, RETRY_PASS_TTL_MS, signRetryPass, type RetryPassFields } from "./retry-pass";

beforeAll(() => {
  process.env.CLERK_SECRET_KEY ??= "sk_test_retry_pass";
});

const checked = checkBrief({
  site_type: "portfolio",
  audience: "Hiring managers.",
  direction: "Editorial and calm.",
  message: "An editorial look.",
  style_guide: "Sections py-24 px-6.",
  page: { title: "Maya Okafor · Product designer", description: "Product designer in Berlin." },
  theme: {
    mode: "light",
    accent: "#F2542D",
    colors: { bg: "#fbfaf7", surface: "#f1efe9", fg: "#141412", muted: "#5f5d57", line: "#e6e3dc" },
    fonts: { display: "Fraunces", body: "Inter" },
    corners: "soft",
  },
  sections: [
    { name: "Intro", purpose: "Name and role.", layout_from: "" },
    { name: "Projects", purpose: "Kestrel app.", layout_from: "" },
    { name: "Contact", purpose: "Email.", layout_from: "" },
  ],
});
if (!checked.ok) throw new Error(checked.problem);
const brief: Brief = checked.brief;

const fields: RetryPassFields = {
  userId: "user_1",
  siteId: "site_1",
  traceId: "trace_1",
  brief,
  prompt: "I'm a product designer in Berlin",
  template: null,
};
const now = 1_800_000_000_000;

describe("retry pass", () => {
  it("accepts the build's own pass, with the brief as the browser sends it back", () => {
    const pass = signRetryPass(fields, "fast", now);
    const roundTrip = parseBrief(JSON.parse(JSON.stringify(brief)));
    expect(roundTrip).not.toBeNull();
    expect(checkRetryPass(pass, { ...fields, brief: roundTrip! }, now + 1000)).toEqual({ variant: "fast" });
  });

  it("carries the build's experiment variant, or none", () => {
    expect(checkRetryPass(signRetryPass(fields, "strong", now), fields, now)).toEqual({ variant: "strong" });
    expect(checkRetryPass(signRetryPass(fields, null, now), fields, now)).toEqual({ variant: null });
  });

  it("refuses a pass whose variant was changed", () => {
    const [expires, , sig] = signRetryPass(fields, "strong", now).split(".");
    for (const variant of ["fast", "none", "test"]) {
      expect(checkRetryPass(`${expires}.${variant}.${sig}`, fields, now)).toBe(false);
    }
  });

  it("refuses it for another person, site, trace, prompt or template", () => {
    const pass = signRetryPass(fields, "strong", now);
    for (const other of [
      { userId: "user_2" },
      { siteId: "site_2" },
      { traceId: "trace_2" },
      { prompt: "Something else" },
      { template: "portfolio" as const },
    ]) {
      expect(checkRetryPass(pass, { ...fields, ...other }, now)).toBe(false);
    }
  });

  it("refuses it for a changed brief", () => {
    const pass = signRetryPass(fields, "strong", now);
    const changed = { ...brief, sections: [...brief.sections, { name: "More", purpose: "x", layout_from: "" }] };
    expect(checkRetryPass(pass, { ...fields, brief: changed }, now)).toBe(false);
  });

  it("expires", () => {
    const pass = signRetryPass(fields, "strong", now);
    expect(checkRetryPass(pass, fields, now + RETRY_PASS_TTL_MS + 1)).toBe(false);
  });

  it("refuses a missing, malformed, old-format or forged pass", () => {
    const [expires, variant, sig] = signRetryPass(fields, "strong", now).split(".");
    for (const pass of [
      undefined,
      "",
      "fake",
      `${expires}.${sig}`,
      `${expires}.${variant}.${"A".repeat(43)}`,
      `${Number(expires) + 1}.${variant}.${sig}`,
    ]) {
      expect(checkRetryPass(pass, fields, now)).toBe(false);
    }
  });
});
