import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { SiteCard } from "@/components/app/site-card";
import { SiteComing } from "@/components/app/site-coming";
import { pill } from "@/components/pill";
import { aiEditsLeft } from "@/lib/ai/usage";
import { requireAccount } from "@/lib/auth/account";
import { activeScope, teamName } from "@/lib/auth/site-access";
import { aiAllowance } from "@/lib/billing/allowance";
import { proPlanId } from "@/lib/billing/plan";
import { FREE_STATS_DAYS } from "@/lib/billing/plans";
import { listSites } from "@/lib/db/sites";
import { utcDay } from "@/lib/views/visitor";
import { getViewStats, type StatsWindow } from "@/lib/views/stats";

export const metadata: Metadata = { title: "Your sites · Folio" };

/**
 * The active account's sites, newest edit first: the person's own, or their
 * team's when a team is picked in the switcher. A prompt waiting from the
 * landing page skips this and opens the editor.
 */
export default async function DashboardPage() {
  const { userId, plan, actor } = await requireAccount();
  const pro = plan === "pro";
  // Everything below is per request: the database, this month's usage and "edited 5 minutes ago"
  // all read the clock, which Cache Components won't allow while prerendering.
  await io();
  const now = new Date();
  const [sites, { allowance, editsLeft }, planId, team] = await Promise.all([
    listSites(activeScope(actor)),
    aiAllowance(userId, plan).then(async (allowance) => ({
      allowance,
      editsLeft: await aiEditsLeft(userId, allowance, now),
    })),
    pro ? null : proPlanId(),
    actor.orgId ? teamName(actor.orgId) : null,
  ]);
  const live = sites.filter((s) => s.slug);
  // Free sees the last 7 days; Pro everything since its first publish (plans come from Clerk).
  const firstPublish = live
    .map((s) => s.firstPublishedAt)
    .filter((d): d is Date => d !== null)
    .reduce<Date | null>((a, b) => (a && a < b ? a : b), null);
  const window: StatsWindow = pro
    ? { kind: "all", since: utcDay(firstPublish ?? now) }
    : { kind: "days", days: FREE_STATS_DAYS };
  // One PostHog query for every site that has ever been live, not awaited here: each card
  // streams its numbers in when they arrive. Never rejects.
  const views = getViewStats(
    live.map((s) => s.id),
    now,
    window,
  );
  const upgrade = pro ? null : { planId };

  return (
    <SiteComing>
      {sites.length === 0 ? (
        <section className="mx-auto w-full max-w-[680px] py-14 text-center md:py-20">
          <span className="text-[13px] font-semibold tracking-[.02em] text-green">
            {actor.orgId ? `${team ?? "Team"} sites` : "Your sites"}
          </span>
          <h1 className="mt-3 mb-4 font-serif text-[clamp(36px,5vw,52px)] leading-[1.05] font-normal tracking-[-.018em]">
            Tell us what to <em className="text-green italic">build.</em>
          </h1>
          <p className="mx-auto mb-7 max-w-[30em] text-muted">
            {actor.orgId
              ? "Sites you make here belong to the team: everyone on it can edit them, and admins publish them."
              : "Describe your site in a sentence or two, or paste your resume. Folio designs and writes it from there."}
          </p>
          <Link href="/editor/new" className={pill("green")}>
            Describe your site <span aria-hidden="true">→</span>
          </Link>
        </section>
      ) : (
        <section className="w-full py-10 md:py-14">
          <div className="mb-8 flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="min-w-0 flex-1">
              <span className="text-[13px] font-semibold tracking-[.02em] text-green">
                {actor.orgId ? "Team dashboard" : "Dashboard"}
              </span>
              <h1 className="mt-2 font-serif text-[clamp(32px,4.4vw,44px)] leading-[1.05] font-normal tracking-[-.018em] break-words">
                {actor.orgId ? (team ?? "Team") : "Your"} <em className="text-green italic">sites</em>
              </h1>
            </div>
            <p
              className="text-[13.5px] text-muted"
              title={`AI edits reset on the 1st of each month. ${pro ? "Pro" : "Free"} includes ${allowance}.`}
            >
              <b className="font-semibold text-ink">{editsLeft}</b> AI {editsLeft === 1 ? "edit" : "edits"} left this month
            </p>
            {pro ? (
              <span className="rounded-full bg-lime px-2.5 py-1 text-[12px] font-semibold text-ink">Pro</span>
            ) : (
              <Link href="/pricing?from=dashboard" className={pill("light", { size: "sm" })}>
                Upgrade
              </Link>
            )}
            <Link href="/editor/new" className={pill("green", { size: "sm" })}>
              <span aria-hidden="true">+</span> New site
            </Link>
          </div>
          <ul className="grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-2 lg:grid-cols-3">
            {sites.map((site) => (
              <li key={site.id}>
                <SiteCard site={site} now={now} views={views} upgrade={upgrade} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </SiteComing>
  );
}
