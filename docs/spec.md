# Folio spec

Folio is an AI site builder for one-page sites. It's for anyone who needs one good page fast: a portfolio, a landing page for a product, or a link page. Design source of truth: `docs/prototype/index.html` and `docs/prototype/editor.html`. Rules: `AGENTS.md`.

## The one flow
1. **Describe.** A visitor types in the landing page prompt box (or pastes a resume) → `prompt_submitted`. The prompt is kept through sign-up.
2. **Sign up** with Clerk → `signed_up`.
3. **Build live.** The editor opens and the AI posts a design brief in chat. Then sections appear on the canvas one at a time → `site_generated`.
4. **Edit** by hand (`site_edited`) or by asking (`ai_edit_applied`).
5. **Publish** to `/s/[slug]` → `site_published`. **Share** with tagged links (`?ref=linkedin`).

## Features
**Landing page (`/`).** Port the prototype: hero with prompt box and Portfolio / Landing page / Link page chips, features bento, pricing, FAQ, final CTA. Submitting goes to sign-up, or straight to the editor if signed in.

**Accounts.** Clerk sign-up and sign-in, styled with our tokens. `/dashboard`, `/new`, `/editor/*` and `/settings/*` need sign-in. A user row is created on first request; that's when `signed_up` fires.

**AI build** (free, doesn't use an AI edit):
- Input: the prompt, plus an optional template.
- Call 1, the design brief (structured output): site type, audience, design direction, theme (colors and fonts from the allowlist), and the planned sections (name and purpose). It shows in chat as a message and a change card.
- Then one call per section, which returns that section's HTML. Each section is cleaned, inserted through the site functions and scrolled into view as it arrives, streamed to the editor.
- A failed section retries once, then shows a placeholder with "Try again". The first-draft model comes from the experiment (below).

**Templates.** Three optional starting points: Portfolio, Landing page and Link page. Each is a theme plus a section list with placeholder content. The user picks one on `/new` (or "Start from scratch"), then the AI fills it with their content.

**Editor (`/editor/[siteId]`), as in the prototype:**
- Top bar: logo, site name with link and status (Draft / Live / Unpublished changes), desktop/mobile toggle, Undo, "N AI edits left", Preview, Publish, panel toggle.
- Left, Agent chat: "Talking about @Element" context, suggestion chips, change cards with Undo. When edits run out, the agent says so and the paywall opens. Hand editing is always free.
- Center canvas: the site renders in a sandboxed iframe. Hover outline and click to select; double-click edits text in place. A floating toolbar adapts to what's selected. Text: bold, italic, align, edit, link, hide. Image: upload, replace, remove. Section: move, duplicate, delete, hide. Every toolbar has "Ask AI".
- Right, Look tab: accent swatches and a custom color, font pairings, corners (sharp/soft/round), light/dark. Sections tab: show/hide, reorder, duplicate, delete (with undo), and "add a section" by describing it (AI, costs 1 edit).
- Undo with ⌘Z (50 steps per session). Autosave 1 s after the last change. Under 900px wide, the editor switches to tabs (Chat / Page / Look).

**Images.** The profile photo and project images upload to Vercel Blob through our server. JPG, PNG or WebP up to 5 MB, resized in the browser first (photo 480px, project 1600px). Drag and drop works onto an image.

**Publishing.** The first publish asks the user to claim a slug: 3–30 characters (a–z, 0–9, -), unique, not reserved, checked live. Publish copies the draft into a published snapshot, along with CSS compiled on the server from the Tailwind classes it uses. `/s/[slug]` is server-rendered HTML with no JS except an inline view counter under 1 KB. It shows a "Made with Folio" badge on Free and has an OG image. An unknown slug shows a styled 404 ("This name is free. Claim it."). After publishing, the share dialog opens: copy link, tagged links for LinkedIn, GitHub, Instagram and Resume, and the OG preview.

**Site views.** The counter POSTs `{slug, ref}` to `/api/views`. The server ignores bots, counts each visitor once per site per day (hash of IP + user agent + a daily salt, never stored raw), adds 1 to `ViewDaily(siteId, date, source)` in Postgres, and sends `site_viewed` to the separate sites PostHog project.

**Dashboard (`/dashboard`).** Site cards show a thumbnail, status, views over the last 7 days and an Edit link. Also: a New site button, AI edits left, an Upgrade button, and an empty state that links to `/new`. Stats per site: views per day and by source. Free sees 7 days; older data is locked behind the paywall.

**Settings.** Site settings: change the slug (the old one 404s), page title and description, unpublish, and delete (confirmed by typing the site name). Account: Clerk's user profile, current plan, usage this month, and manage subscription.

**Plans** (Clerk Billing):

| | Free | Pro, $9/month |
|---|---|---|
| AI edits a month | 10 (from the `free-ai-allowance` flag) | 200 |
| "Made with Folio" badge | shown | removed |
| Visitor stats | last 7 days | full history, by source |

- Clerk decides the plan. Clerk features `ai_edits_200`, `no_badge` and `full_stats` are checked with `has()` on the server.
- The only exception: the flag payload sets the Free allowance.
- One AI edit = one chat request that changes the page. Requests that fail or change nothing cost 0, and so does the first build.
- Usage is counted per calendar month (UTC) in `Usage(userId, month, count)`. The limit is checked on the server before calling OpenAI.

## Site format
```ts
type Site = {
  id: string; ownerId: string; slug: string | null;
  page: { title: string; description: string };
  theme: { mode: 'light' | 'dark'; accent: string; colors: { bg; surface; fg; muted; line };
           fonts: { display: string; body: string }; corners: 'sharp' | 'soft' | 'round' };
  sections: { id: string; name: string; html: string; hidden: boolean }[];
  published: { sections; theme; page; css: string; at: Date } | null;
};
```
- Theme values become CSS variables. Section HTML uses Tailwind classes mapped to them (`bg-bg`, `text-fg`, `bg-accent`, `text-on-accent`, `font-display`, `rounded-theme`). Fonts come from a fixed allowlist of Google Fonts.
- **Site functions** (`lib/site/ops.ts`) are the only way to change a site: `createSite`, `setTheme`, `setPageInfo`, `insertSection`, `updateSection`, `moveSection`, `duplicateSection`, `deleteSection`, `setSectionHidden`. The editor calls them and the AI's tools map 1:1 onto them.
- Each function cleans, validates and saves, then returns the new site and a change summary (used for change cards and undo).

## Safety (every change, before it's saved)
- An allowlist sanitizer keeps only layout and text tags (`section div h1–h6 p span a img ul ol li strong em br hr figure figcaption blockquote nav header footer`).
- Attributes allowed: `class id href src alt title target rel aria-*`. No `style` attribute.
- Removed: `script`, `style`, `iframe`, `object`, `embed`, `form`, `input`, `button`, every `on*` handler, and `javascript:` and `data:` URLs.
- `href` may only be http(s), mailto, tel or `#anchor`. External links get `rel="noopener noreferrer nofollow"`.
- `img src` must be on our Blob host; anything else is removed.
- Class names containing `url(` or arbitrary values that load something are removed.
- Limits: 50 KB per section, 20 sections, 200 KB per site. Invalid output from the AI is rejected and retried once.

## Analytics (PostHog)
- All events are defined in `lib/analytics/events.ts`: a typed map of event names to properties. `track()` (client) and `capture()` (server) only accept names from it.
- After sign-up, PostHog identifies the user by their Clerk ID, so the anonymous `prompt_submitted` joins the funnel.
- The app gets session replay (inputs masked) and error tracking. Published sites get neither.

| Event | Fired from | Key properties |
|---|---|---|
| `prompt_submitted` | landing, client | `length`, `template`, `has_link` |
| `signed_up` | server, first user row | `method` |
| `site_generated` | server, build done | `site_id`, `template`, `model_variant`, `sections`, `duration_ms` |
| `site_edited` | server, hand-edit save (at most 1 a minute per site) | `site_id`, `kind` |
| `site_published` | server | `site_id`, `first_publish` |
| `ai_edit_applied` | server | `site_id`, `scope` (element/section/page), `ops`, `edits_left` |
| `site_viewed` | server, **sites project** | `slug`, `source` |
| `paywall_shown` | client | `reason` (ai_limit/badge/stats) |
| `checkout_started` | client | `from` |
| `subscription_started` | server, Clerk billing webhook | `plan` |

- **Funnel:** prompt_submitted → signed_up → site_generated → site_edited → site_published.
- **AI tracing:** every OpenAI call goes through PostHog LLM analytics, with one trace per build or chat request (`site_id`, `step`, `model`).
- **Flag:** `free-ai-allowance`, payload `{ "edits": 10 }`.
- **Experiment:** `first-draft-model`, with control = fast model and test = strong model. It applies to the brief and section calls of the first build only; chat edits always use the strong model. Model names come from env (`OPENAI_MODEL_FAST`, `OPENAI_MODEL_STRONG`). Primary metric: published within 7 days of `site_generated`. Secondary: build time, AI cost, survey score.
- **Survey:** once per user, right after their first build: "How close is this to what you wanted?" (1–5).

## Out of scope
Custom domains, multiple pages, forms, e-commerce, teams.

## Build order
Each step updates `.env.example` and ends with lint, type checks and the build passing.

1. **PostHog and the events file.** Switch to pnpm. Add the PostHog client and server SDKs, a reverse proxy, `events.ts` with typed `track`/`capture`, and error tracking. *See it:* open `localhost:3000` and the `$pageview` appears in PostHog's live events.
2. **Landing page.** Port `index.html` with Tailwind tokens, Geist and Newsreader, desktop and phone. The prompt box fires `prompt_submitted` and stores the prompt. *See it:* the page matches the prototype at both widths, and submitting logs the event.
3. **Accounts.** Clerk sign-up and sign-in pages, protected routes, user row, identify, `signed_up`, and a placeholder dashboard. *See it:* sign up from the landing prompt, land on the dashboard with your prompt shown, and `signed_up` appears under your user.
4. **Site format and safety layer.** Types, theme to CSS variables, sanitizer with unit tests, site functions, server Tailwind compile. *See it:* a dev-only `/dev/render` page shows a sample site, including a hostile section rendered harmless.
5. **Editor.** Port `editor.html` against an in-memory sample site using the site functions: canvas, select, toolbar, inline text, Look and Sections tabs, undo, mobile view, empty chat panel. *See it:* at `/editor/demo`, edit text, change colors and fonts, reorder sections and undo.
6. **AI build and chat edits.** OpenAI SDK, brief and streamed sections, chat tools mapped to the site functions, change cards with undo, LLM traces. *See it:* type a prompt and watch sections appear, ask "make my name bigger" and see the change card, then find both traces in PostHog.
7. **Templates.** The three templates and the `/new` picker; the landing chips preselect one. *See it:* pick Link page and the AI fills it with your links.
8. **Saving, image uploads and dashboard.** Prisma Postgres (`User`, `Site`, `Usage`, `ViewDaily`), autosave and load, Blob uploads, dashboard list and empty state. *See it:* build a site and refresh, and it's still there. Upload a photo; the dashboard lists your sites.
9. **Publishing, site views and settings.** Slug claim, snapshot and CSS, `/s/[slug]`, 404, badge, OG image, share dialog, view counter, stats, site settings. *See it:* publish and open the link in a private window. DevTools shows only the counter script, and the view shows up on the dashboard and in the sites project.
10. **Billing.** Clerk plans and features, pricing and paywall modal, usage enforcement, badge and stats gating, `checkout_started`, and the `subscription_started` webhook (through a local tunnel). *See it:* use up your Free edits, hit the paywall, pay with a test card, and see 200 edits and no badge.
11. **Flag, experiment and survey.** *See it:* set the flag payload to 3 and the editor shows 3 edits left. Both experiment variants show in trace properties. The survey appears after a first build.
12. **Deploy.** Vercel project, production Prisma Postgres, Clerk production instance and webhooks, Blob, both PostHog projects. *See it:* the whole flow works on the production URL, from prompt to a shared `/s/[slug]`.
