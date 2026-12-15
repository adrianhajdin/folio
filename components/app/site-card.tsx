import Link from "next/link";
import { Suspense } from "react";
import type { SiteSummary } from "@/lib/db/sites";
import type { ViewStats } from "@/lib/views/stats";
import { thumbnailDocument } from "@/lib/site/thumbnail";
import { SiteViews, SiteViewsNotLive, SiteViewsSkeleton } from "./site-views";

const relative = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 3600],
  ["month", 30 * 24 * 3600],
  ["week", 7 * 24 * 3600],
  ["day", 24 * 3600],
  ["hour", 3600],
  ["minute", 60],
];

/** "just now", "5 minutes ago", "yesterday". */
export function editedAgo(date: Date, now: Date): string {
  const seconds = Math.round((date.getTime() - now.getTime()) / 1000);
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit);
  }
  return "just now";
}

/**
 * One site on the dashboard: a live thumbnail of its top, its name and status,
 * a way into the editor, and its views. `views` is the user's shared stats
 * request; it streams in, so a slow PostHog never holds the card up.
 */
export async function SiteCard({
  site,
  now,
  views,
  upgrade,
}: {
  site: SiteSummary;
  now: Date;
  views: Promise<ViewStats>;
  /** Free only: the Pro plan's Clerk id, for the locked view history's paywall. Null on Pro. */
  upgrade: { planId: string | null } | null;
}) {
  const name = site.title.split(/ · | \| | — /)[0] || "Untitled site";
  const empty = site.content.sections.every((s) => s.hidden);
  const doc = empty ? null : await thumbnailDocument(site.content);
  const live = site.publishedAt !== null;
  const href = `/editor/${site.id}`;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-[18px] border border-line bg-white shadow-[0_18px_40px_-34px_rgba(16,70,34,.5)] transition-[border-color,box-shadow] focus-within:border-green/50 hover:border-[#C5D6C4] hover:shadow-[0_24px_50px_-34px_rgba(16,70,34,.6)]">
      <div
        className="relative aspect-[16/10] overflow-hidden border-b border-line"
        style={{ backgroundColor: site.content.theme.colors.bg }}
      >
        {doc ? (
          // Rendered at 4× the card's width, then scaled down: a desktop-width page in a card-sized frame.
          <iframe
            title={`Preview of ${name}`}
            srcDoc={doc}
            sandbox=""
            loading="lazy"
            tabIndex={-1}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 left-0 h-[400%] w-[400%] origin-top-left scale-25 border-0"
          />
        ) : (
          <div className="grid h-full place-items-center text-[13px] text-muted">No sections yet</div>
        )}
      </div>
      <div className="flex items-center gap-3 px-4 py-3.5">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-semibold">
            {/* The whole card is the link; this keeps one focusable name for it. */}
            <Link href={href} className="outline-none after:absolute after:inset-0 after:content-['']">
              {name}
            </Link>
          </h2>
          <p className="mt-0.5 truncate text-[13px] text-muted">
            Edited <time dateTime={site.updatedAt.toISOString()}>{editedAgo(site.updatedAt, now)}</time>
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-[9px] py-[3px] text-[11.5px] font-medium ${live ? "bg-green-soft text-green" : "bg-mint-2 text-ink-2"}`}
        >
          {live ? "Live" : "Draft"}
        </span>
        <span aria-hidden="true" className="shrink-0 text-[13.5px] font-semibold text-green group-hover:underline">
          Edit →
        </span>
      </div>
      {/* A name is claimed on the first publish, so a site without one has never had visitors. */}
      {site.slug ? (
        <Suspense fallback={<SiteViewsSkeleton />}>
          <SiteViews stats={views} siteId={site.id} upgrade={upgrade} />
        </Suspense>
      ) : (
        <SiteViewsNotLive />
      )}
    </article>
  );
}
