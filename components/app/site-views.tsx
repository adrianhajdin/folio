import { PaywallButton } from "@/components/billing/paywall-button";
import { sourceLabel } from "@/lib/views/source";
import type { ViewStats } from "@/lib/views/stats";

const number = new Intl.NumberFormat("en");
const shortDate = new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" });

const strip = "flex min-h-[58px] flex-col justify-center gap-1.5 border-t border-line px-4 py-3";
const note = "text-[12.5px] text-muted";

/** Placeholder while the numbers load. Same height as the real strip, so the card doesn't jump. */
export function SiteViewsSkeleton() {
  return (
    <div className={strip} aria-hidden="true">
      <div className="flex items-end gap-3">
        <div className="h-4 w-24 animate-pulse rounded-full bg-mint-2" />
        <div className="ml-auto h-6 w-28 animate-pulse rounded-md bg-mint-2" />
      </div>
      <div className="h-3 w-40 animate-pulse rounded-full bg-mint-2" />
    </div>
  );
}

/** A site that has never been published has no link, so nothing to count yet. */
export function SiteViewsNotLive() {
  return (
    <div className={strip}>
      <p className={note}>Publish it to start counting views.</p>
    </div>
  );
}

/** One small bar per day. Decorative: the label carries the numbers. */
function Bars({ days }: { days: { date: string; views: number }[] }) {
  const max = Math.max(1, ...days.map((d) => d.views));
  const w = 4;
  const gap = 2;
  const h = 24;
  const best = days.reduce((a, b) => (b.views > a.views ? b : a), days[0]);
  const label = `Views per day over the last ${days.length} days. Busiest day: ${shortDate.format(new Date(`${best.date}T00:00:00Z`))}, ${number.format(best.views)}.`;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${days.length * (w + gap) - gap} ${h}`}
      className="ml-auto h-6 w-28 shrink-0"
      preserveAspectRatio="none"
    >
      {days.map((d, i) => {
        const bh = d.views > 0 ? Math.max(3, (d.views / max) * h) : 2;
        return (
          <rect
            key={d.date}
            x={i * (w + gap)}
            y={h - bh}
            width={w}
            height={bh}
            rx={1}
            className={d.views > 0 ? "fill-green" : "fill-mint-2"}
          />
        );
      })}
    </svg>
  );
}

/**
 * Free sees the last 7 days; older views stay locked behind the paywall. The
 * link sits above the card's own link (which covers the whole card).
 */
function Locked({ planId }: { planId: string | null }) {
  return (
    <PaywallButton
      reason="stats"
      planId={planId}
      className="relative z-1 text-[12.5px] font-semibold text-green hover:underline"
    >
      Full history with Pro
    </PaywallButton>
  );
}

/**
 * A site's views and the top places they came from, for its card. Free: the
 * last 7 days. Pro: every view since the first publish, with 30 days of bars.
 */
export async function SiteViews({
  stats,
  siteId,
  upgrade,
}: {
  stats: Promise<ViewStats>;
  siteId: string;
  /** Free only: the Pro plan's Clerk id for the paywall. Null on Pro. */
  upgrade: { planId: string | null } | null;
}) {
  const result = await stats;

  if (result.status !== "ok") {
    return (
      <div className={strip}>
        <p className={note}>
          {result.status === "unconfigured"
            ? "View counts aren’t connected yet."
            : "Views aren’t available right now. They’ll be back shortly."}
        </p>
      </div>
    );
  }

  const allTime = result.window === "all";
  const span = allTime ? "all time" : `${result.bars} days`;
  const views = result.sites[siteId];
  if (!views || views.total === 0) {
    return (
      <div className={strip}>
        <p className={note}>
          {allTime ? "No views yet." : `No views in the last ${result.bars} days.`} Share your link to get some.
        </p>
        {upgrade && <Locked planId={upgrade.planId} />}
      </div>
    );
  }

  return (
    <div className={strip}>
      <div className="flex items-end gap-3">
        <p className="text-[13px] text-muted">
          <b className="text-[15px] font-semibold text-ink tabular-nums">{number.format(views.total)}</b>{" "}
          {views.total === 1 ? "view" : "views"} · {span}
        </p>
        <Bars days={views.days} />
      </div>
      <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-[12.5px] text-muted" aria-label="Top sources">
        {views.sources.map((s) => (
          <li key={s.source} className="max-w-full truncate">
            {sourceLabel(s.source)} <span className="font-medium text-ink-2 tabular-nums">{number.format(s.views)}</span>
          </li>
        ))}
      </ul>
      {upgrade && <Locked planId={upgrade.planId} />}
    </div>
  );
}
