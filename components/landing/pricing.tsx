import Link from "next/link";
import type { ReactNode } from "react";
import { pill } from "@/components/pill";
import { BoltIcon, CheckIcon, LayersIcon } from "./icons";
import { SectionHeading } from "./section-heading";
import { Moon } from "./sky";

function Features({ items, pro }: { items: ReactNode[]; pro?: boolean }) {
  return (
    <ul className="m-0 mb-6 grid list-none gap-2.5 p-0 text-[14px]">
      {items.map((item, i) => (
        <li key={i} className="flex items-center gap-2.5">
          <span
            className={`grid size-[18px] flex-none place-items-center rounded-md ${pro ? "bg-lime text-ink" : "bg-[#E1F1E4] text-green"}`}
          >
            <CheckIcon className="size-3" />
          </span>
          {item}
        </li>
      ))}
    </ul>
  );
}

const planIcon = "mb-3.5 grid size-9 place-items-center rounded-[11px] [&_svg]:size-[18px]";

export function Pricing() {
  return (
    <section
      id="pricing"
      className="relative overflow-hidden bg-[linear-gradient(180deg,var(--color-mint)_0%,#EAF3E8_60%,#DDEEDC_100%)] pb-[180px]"
    >
      <div className="relative z-2 mx-auto max-w-[1140px] px-5 md:px-7 md:pt-24">
        <SectionHeading
          eyebrow="Pricing"
          title={
            <>
              Free to start. <em>Pro when it counts.</em>
            </>
          }
          lead="Build and publish for free. Upgrade when you want more AI help and the full picture of who visits."
        />
        <div className="relative z-2 mt-12 grid grid-cols-[minmax(0,420px)] justify-center gap-[18px] md:grid-cols-[repeat(2,minmax(0,330px))]">
          <div className="relative flex flex-col gap-1 overflow-hidden rounded-3xl border border-line bg-white/86 p-[26px] shadow-[0_30px_60px_-40px_rgba(16,70,34,.5)] backdrop-blur-[6px]">
            <span className={`${planIcon} bg-green-soft text-green`}>
              <LayersIcon />
            </span>
            <h3 className="m-0 font-serif text-[28px] font-medium tracking-[-.01em]">Free</h3>
            <p className="m-0 mb-3.5 text-[14px] text-muted">Everything you need to get a great site live.</p>
            <div className="mb-[18px] font-serif text-[46px] leading-none">
              $0<small className="ml-1 font-sans text-[14px] text-muted">forever</small>
            </div>
            <Features
              items={[
                "Unlimited one-page sites",
                "10 AI edits a month",
                "Unlimited edits by hand",
                "Visitor stats for the last 7 days",
              ]}
            />
            <Link href="/sign-up" className={pill("light", { className: "mt-auto" })}>
              Start for free
            </Link>
          </div>

          <div className="bg-plan-pro relative flex flex-col gap-1 overflow-hidden rounded-3xl p-[26px] text-[#EAF5EC] shadow-[inset_0_0_0_1px_rgba(214,247,107,.18),0_40px_70px_-30px_rgba(11,58,30,.75)]">
            <span className="absolute top-[22px] right-5 rounded-full bg-lime px-2.5 py-1 text-[11.5px] font-semibold text-ink">
              Most popular
            </span>
            <Moon className="top-[58px] right-[26px] size-6 shadow-[0_0_30px_8px_rgba(240,222,140,.35)]" />
            <span className={`${planIcon} bg-lime/14 text-lime`}>
              <BoltIcon />
            </span>
            <h3 className="m-0 font-serif text-[28px] font-medium tracking-[-.01em]">Pro</h3>
            <p className="m-0 mb-3.5 text-[14px] text-[#EAF5EC]/72">For when you’re actively job hunting.</p>
            <div className="mb-[18px] font-serif text-[46px] leading-none">
              $9<small className="ml-1 font-sans text-[14px] text-[#EAF5EC]/70">a month</small>
            </div>
            <Features
              pro
              items={["200 AI edits a month", "Full visitor history, by source", "Remove the “Made with Folio” badge"]}
            />
            <Link href="/sign-up" className={pill("lime", { className: "mt-auto" })}>
              Go Pro <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </div>

      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[300px] w-full"
        viewBox="0 0 1440 300"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="hill-1" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9FD8AC" />
            <stop offset="1" stopColor="#5DB474" />
          </linearGradient>
          <linearGradient id="hill-2" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4FA868" />
            <stop offset="1" stopColor="#1F6B39" />
          </linearGradient>
          <linearGradient id="hill-3" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2C7F47" />
            <stop offset="1" stopColor="#0E3F20" />
          </linearGradient>
          <filter id="hill-blur">
            <feGaussianBlur stdDeviation="3" />
          </filter>
        </defs>
        <path
          d="M0 170 C 160 110, 300 150, 420 120 S 700 60, 860 120 S 1180 90, 1300 130 S 1440 110, 1440 110 V300 H0Z"
          fill="url(#hill-1)"
          opacity=".55"
          filter="url(#hill-blur)"
        />
        <path
          d="M0 210 C 120 160, 260 200, 380 170 S 620 120, 760 180 S 1040 150, 1180 190 S 1380 160, 1440 180 V300 H0Z"
          fill="url(#hill-2)"
          opacity=".85"
        />
        <path d="M0 250 C 180 215, 340 245, 520 230 S 860 200, 1020 240 S 1300 225, 1440 240 V300 H0Z" fill="url(#hill-3)" />
      </svg>
    </section>
  );
}
