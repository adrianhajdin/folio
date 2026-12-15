import { escapeHtml } from "./render";

/**
 * Folio's own 404 for a name: "free" when nobody has it (anyone can claim it),
 * "offline" when its owner unpublished it, "invalid" for a name nobody could claim. Same look as the app's 404 page
 * (night sky, Newsreader headline, lime button), as static HTML and CSS.
 */
export function notHereDocument(slug: string, state: "free" | "offline" | "invalid", origin: string): string {
  const host = escapeHtml(new URL(origin).host);
  const name = escapeHtml(slug.slice(0, 60));
  const copy =
    state === "invalid"
      ? {
          title: "Page not found",
          headline: `This page <em>isn’t here.</em>`,
          body: "The link may be mistyped or old. Check it with whoever shared it.",
          cta: "Back to Folio",
        }
      : state === "free"
      ? {
          title: "This name is free",
          headline: `This name is <em>free.</em> Claim&nbsp;it.`,
          body: `Nobody has <b>${host}/s/${name}</b> yet. Describe your site in a sentence or two, and Folio designs and writes it. Publish, and this link is yours.`,
          cta: "Claim this name",
        }
      : {
          title: "This site isn’t live",
          headline: `This site <em>isn’t live</em> right now.`,
          body: `Its owner took <b>${host}/s/${name}</b> offline for now. Check back later.`,
          cta: "Make your own with Folio",
        };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${copy.title} · Folio</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,400&display=swap">
<style>
*{box-sizing:border-box}
html,body{margin:0;min-height:100%}
body{min-height:100dvh;display:flex;flex-direction:column;font:15px/1.55 Geist,system-ui,sans-serif;color:#e8f4ea;
background:radial-gradient(90% 70% at 85% 0%,#124526 0%,transparent 60%),radial-gradient(70% 60% at 10% 100%,#0b2817 0%,transparent 70%),linear-gradient(180deg,#020a05,#05140b);}
a{color:inherit}
.top{width:100%;max-width:1140px;margin:0 auto;padding:22px 20px}
.logo{display:inline-flex;align-items:center;gap:9px;font-family:Newsreader,Georgia,serif;font-size:24px;font-weight:500;letter-spacing:-.01em;text-decoration:none}
.logo i{width:22px;height:22px;border-radius:7px;background:linear-gradient(145deg,#1E8A4A,#0B3A1E);position:relative;display:inline-block;box-shadow:inset 0 1px 0 rgba(255,255,255,.25)}
.logo i::after{content:"";position:absolute;width:7px;height:7px;border-radius:50%;background:#d6f76b;right:4px;top:4px;box-shadow:0 0 8px #d6f76b}
main{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 20px 96px}
.k{font-size:13px;font-weight:600;letter-spacing:.02em;color:#d6f76b}
h1{max-width:min(12em,100%);margin:16px auto 18px;font-family:Newsreader,Georgia,serif;font-weight:400;font-size:clamp(40px,5vw,64px);line-height:1.02;letter-spacing:-.018em}
h1 em{font-style:italic;color:#d9f8c5}
p{max-width:min(30em,100%);margin:0 0 30px;color:rgba(232,244,234,.75)}
p b{color:#e8f4ea;font-weight:500;word-break:break-all}
.cta{display:inline-flex;align-items:center;gap:8px;padding:11px 20px;border-radius:999px;background:#d6f76b;color:#0b1a12;font-weight:600;font-size:14.5px;text-decoration:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.2),0 10px 30px -10px rgba(214,247,107,.6)}
.cta:hover{filter:brightness(1.05)}
.cta:focus-visible,.logo:focus-visible{outline:2px solid #d6f76b;outline-offset:3px}
@media (min-width:900px){.top{padding:22px 28px}}
</style>
</head>
<body>
<div class="top"><a class="logo" href="${escapeHtml(origin)}/"><i aria-hidden="true"></i>Folio</a></div>
<main>
<span class="k">404</span>
<h1>${copy.headline}</h1>
<p>${copy.body}</p>
<a class="cta" href="${escapeHtml(origin)}/">${copy.cta} <span aria-hidden="true">→</span></a>
</main>
</body>
</html>
`;
}
