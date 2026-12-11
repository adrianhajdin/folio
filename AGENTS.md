<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->

# Folio

An AI site builder for one-page sites: portfolios, landing pages and link pages. A user describes what they need or pastes a resume, an AI agent designs and writes the page section by section, the user edits it by hand or by asking, and one click publishes it.

## Stack
- Next.js (App Router), TypeScript (strict), Tailwind
- Prisma ORM (current stable version) with Prisma Postgres
- Clerk for auth and billing
- PostHog for events, error tracking, session replay, LLM analytics, feature flags, experiments and surveys
- OpenAI through the OpenAI SDK
- Vercel Blob for images, deployed on Vercel
- No UI component library, no editor library

## Working
- Use pnpm.
- Before you say a step is done, make sure lint, type checks and the build pass.

## Design
`docs/prototype/index.html` and `docs/prototype/editor.html` are the visual source of truth. Copy their colors, fonts (Geist and Newsreader), spacing and components. Screens without a prototype reuse the same tokens. Never invent a new look.

## Product quality
Treat this as a real product with paying users, not a demo.
- The prototype sets the look, not the limits. If a screen or state is missing (loading, empty, error, success, 404, phone sizes), design it in the same style.
- Small touches that make it feel finished are your call: helpful empty states, clear error messages, confirmations before deleting, keyboard focus, sensible defaults.
- New features are not. If something outside the spec would help, suggest it and wait.
- At the end of each step, list in a line or two what you added that I didn't ask for.

## Sites
- A site is a list of sections (each with a name and its HTML), plus a theme and page info. Section HTML uses Tailwind classes and the theme's colors and fonts.
- Every change to a site is cleaned before it's saved: no scripts, event handlers, iframes or forms, and images only from our own storage. Normal links to other sites (GitHub, LinkedIn) are fine.
- The editor and the AI change a site through the same small set of functions. Nothing edits a site any other way.
- Published sites live at `/s/their-name` and load no JavaScript except the view counter.

## Rules (ask before changing these)
- Plans and limits come from Clerk, never from our database. One exception: the Free plan's monthly AI edit allowance comes from the `free-ai-allowance` PostHog flag payload (default 10).
- All analytics events are defined in one typed file. Nothing sends an event by typing its name somewhere else.
- Published sites never load PostHog or Clerk. Our server sends each view to PostHog as `site_viewed`, in a separate PostHog project.
- Every AI call is traced in PostHog.
- Never commit secrets. Keep `.env.example` up to date.
- Before using Clerk, PostHog or Prisma, read their installed skill or current docs. Don't rely on memory.

## Spec
The spec and the build order are in `docs/spec.md`. Before you start a step, read that step there.