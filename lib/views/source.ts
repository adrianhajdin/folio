/**
 * Where a published-site view came from, worked out on the server from what
 * the counter sends: the page's `utm_source` (or the older `ref`) tag, and
 * `document.referrer`. Pure functions, shared by `/api/views` and the
 * dashboard labels, so they are easy to test.
 */

/** A tag or a known site, e.g. `linkedin`, or a referring host, e.g. `dev.to`. `direct` when there's neither. */
export type ViewOrigin = {
  /** What the dashboard groups by. */
  source: string;
  /** The referring site's host only, never its path. Null when there was none (or it was us). */
  referrerHost: string | null;
  /** The cleaned `utm_source` tag, or null. */
  utmSource: string | null;
};

const MAX_TAG = 40;

/** Hosts that mean the same place, by their registrable part. Checked after `www.` and the like are dropped. */
const KNOWN_HOSTS: [RegExp, string][] = [
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "linkedin"],
  [/(^|\.)github\.com$/, "github"],
  [/(^|\.)instagram\.com$/, "instagram"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "facebook"],
  [/^t\.co$|(^|\.)twitter\.com$|(^|\.)x\.com$/, "x"],
  [/(^|\.)threads\.(net|com)$/, "threads"],
  [/(^|\.)bsky\.app$/, "bluesky"],
  [/(^|\.)reddit\.com$/, "reddit"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "youtube"],
  [/^news\.ycombinator\.com$/, "hacker news"],
  [/(^|\.)google\.[a-z.]+$/, "google"],
  [/(^|\.)bing\.com$/, "bing"],
  [/(^|\.)duckduckgo\.com$/, "duckduckgo"],
];

/** Tags people type differently for the same place. */
const TAG_ALIASES: Record<string, string> = {
  twitter: "x",
  "x.com": "x",
  li: "linkedin",
  "linkedin.com": "linkedin",
  gh: "github",
  "github.com": "github",
  ig: "instagram",
  "instagram.com": "instagram",
  cv: "resume",
  fb: "facebook",
};

/** A `utm_source` value cut down to something safe to store and group by. Null if nothing is left. */
export function cleanTag(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const tag = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._ -]/g, "")
    .replace(/\s+/g, " ")
    .slice(0, MAX_TAG)
    .trim();
  if (!tag) return null;
  // Own keys only: a tag like `constructor` is just a tag.
  return Object.hasOwn(TAG_ALIASES, tag) ? TAG_ALIASES[tag] : tag;
}

/** The referrer's host, lowercased, without `www.`, `m.` or `l.` prefixes. Null for anything but an http(s) URL. */
export function referrerHost(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw) return null;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|l|lm|mobile)\./, "");
  return host || null;
}

/** `linkedin` for `linkedin.com`, otherwise the host itself. */
function placeOf(host: string): string {
  for (const [pattern, name] of KNOWN_HOSTS) if (pattern.test(host)) return name;
  return host;
}

/**
 * Works out a view's origin. The tag wins, because the owner chose it when
 * sharing the link; then the referring site; then `direct`. A referrer on our
 * own host (one Folio page linking to another, or the owner's own tab) counts
 * as direct.
 */
export function viewOrigin(input: { referrer?: unknown; utmSource?: unknown; ownHost: string }): ViewOrigin {
  const utmSource = cleanTag(input.utmSource);
  const host = referrerHost(input.referrer);
  const external = host && host !== input.ownHost.toLowerCase().replace(/^www\./, "") ? host : null;
  return {
    source: utmSource ?? (external ? placeOf(external) : "direct"),
    referrerHost: external,
    utmSource,
  };
}

const LABELS: Record<string, string> = {
  direct: "Direct",
  linkedin: "LinkedIn",
  github: "GitHub",
  instagram: "Instagram",
  facebook: "Facebook",
  x: "X",
  threads: "Threads",
  bluesky: "Bluesky",
  reddit: "Reddit",
  youtube: "YouTube",
  "hacker news": "Hacker News",
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  resume: "Resume",
  email: "Email",
};

/** How the dashboard names a source: `LinkedIn`, `Direct`, or a host as it is (`dev.to`). */
export function sourceLabel(source: string): string {
  return Object.hasOwn(LABELS, source) ? LABELS[source] : source;
}

/**
 * Automated clients that sometimes run scripts (headless browsers, link
 * previewers, monitors). Most crawlers never run the counter at all; this
 * catches the ones that do.
 */
const BOT_UA =
  /bot\b|bot\/|crawl|spider|slurp|preview|scrape|fetch|headless|phantom|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|facebookexternalhit|embedly|whatsapp|telegram|discord|slack|skype|vkshare|quora link|curl|wget|python|java\/|go-http|okhttp|axios|node-fetch|undici|httpclient|libwww/i;

/** True for a missing user agent or one that names an automated client. */
export function isBot(userAgent: string | null): boolean {
  return !userAgent || userAgent.length < 10 || BOT_UA.test(userAgent);
}
