import { createHash } from "node:crypto";

/**
 * The only JavaScript a published site loads: one beacon to `/api/views` with
 * the page's name, the referrer and its `utm_source` tag (`ref` is accepted
 * too). No cookies, no storage, nothing else. It's inline, so the page makes
 * no extra request for it, and the CSP allows exactly this script by its hash.
 */
export const VIEW_COUNTER_SCRIPT =
  '(function(){try{var q=new URLSearchParams(location.search);navigator.sendBeacon("/api/views",JSON.stringify({slug:location.pathname.split("/")[2],referrer:document.referrer,utm_source:q.get("utm_source")||q.get("ref")}))}catch(e){}})()';

/** For the CSP: `'sha256-…'`. */
export const VIEW_COUNTER_CSP_SOURCE = `'sha256-${createHash("sha256").update(VIEW_COUNTER_SCRIPT).digest("base64")}'`;

/** Adds the counter just before `</body>`. */
export function withViewCounter(html: string): string {
  const at = html.lastIndexOf("</body>");
  if (at === -1) return html;
  return `${html.slice(0, at)}<script>${VIEW_COUNTER_SCRIPT}</script>\n${html.slice(at)}`;
}
