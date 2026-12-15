import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FolioPricingTable, PricingSkeleton } from "@/components/billing/pricing-table";
import { SectionHeading } from "@/components/landing/section-heading";
import { Logo } from "@/components/logo";

export const metadata: Metadata = {
  title: "Pricing · Folio",
  description: "Build and publish for free. Upgrade to Pro for 200 AI edits a month, your full visitor history and no badge.",
};

/**
 * Plans and checkout, from Clerk Billing. Anyone can open it; checkout asks
 * signed-out visitors to sign in first.
 */
export default function PricingPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-[linear-gradient(180deg,var(--color-mint)_0%,#EAF3E8_60%,#DDEEDC_100%)] text-[15px] leading-[1.55] text-ink">
      <header className="mx-auto flex h-16 w-full max-w-[1140px] items-center px-5 md:px-7">
        <Logo size="sm" />
        <Link href="/dashboard" className="ml-auto text-[14px] font-medium text-ink-2 no-underline hover:text-ink">
          Your sites <span aria-hidden="true">→</span>
        </Link>
      </header>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 pt-10 pb-24 md:px-7 md:pt-16">
        <SectionHeading
          eyebrow="Pricing"
          title={
            <>
              Free to start. <em>Pro when it counts.</em>
            </>
          }
          lead="Build and publish for free. Upgrade when you want more AI help and the full picture of who visits."
        />
        <div className="mt-12">
          {/* The table reads `?from=` for analytics. */}
          <Suspense fallback={<PricingSkeleton />}>
            <FolioPricingTable />
          </Suspense>
        </div>
        <p className="mt-8 text-center text-[13.5px] text-muted">
          Cancel anytime. AI edits reset on the 1st of each month, and editing by hand is always free.
        </p>
      </main>
    </div>
  );
}
