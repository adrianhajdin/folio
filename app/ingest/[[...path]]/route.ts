// Keep the regional API and asset destinations used by the browser SDK.
const apiHost = new URL(process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com").hostname;
const assetHost = apiHost.replace(".i.posthog.com", "-assets.i.posthog.com");

// The browser SDK sends its project token in the payload or URL. Never copy
// the browser's Cookie, Authorization or application's internal headers.
const requestHeaders = [
  "accept", "content-type", "content-encoding", "origin", "user-agent",
  "if-none-match", "if-modified-since",
];
// Fetch decodes compressed responses, so do not relay content encoding or length.
const responseHeaders = [
  "cache-control", "content-type", "etag", "expires", "last-modified", "retry-after", "vary",
];

function selectHeaders(source: Headers, names: string[]): Headers {
  const headers = new Headers();
  for (const name of names) {
    const value = source.get(name);
    if (value !== null) headers.set(name, value);
  }
  return headers;
}

async function forward(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname.slice("/ingest".length) || "/";
  const isAsset = /^\/(static|array)(\/|$)/.test(pathname);
  const upstreamUrl = new URL(`https://${isAsset ? assetHost : apiHost}`);
  upstreamUrl.pathname = pathname;
  upstreamUrl.search = url.search;

  const headers = selectHeaders(request.headers, requestHeaders);
  // PostHog uses the referring origin for domain checks. Drop the page path and query.
  const referer = request.headers.get("referer");
  if (referer && URL.canParse(referer)) {
    const { origin } = new URL(referer);
    if (origin !== "null") headers.set("referer", `${origin}/`);
  }

  // Node fetch requires duplex for a streamed request body.
  const init: RequestInit & { duplex: "half" } = {
    method: request.method,
    headers,
    body: request.body,
    duplex: "half",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
  };
  try {
    const upstream = await fetch(upstreamUrl, init);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: selectHeaders(upstream.headers, responseHeaders),
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}

export { forward as GET, forward as HEAD, forward as POST };
