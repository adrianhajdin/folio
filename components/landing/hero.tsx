import { Show, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { pill } from "@/components/pill";
import { GitHubIcon, InstagramIcon, LinkedInIcon, ResumeIcon } from "./icons";
import { PromptBox } from "./prompt-box";
import { Sky } from "./sky";

const NAV = [
  { href: "#features", label: "Features" },
  { href: "#templates", label: "Templates" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
];

export function Hero() {
  return (
    <header className="bg-night relative overflow-hidden pb-[150px] text-night-ink">
      <Sky
        stars={70}
        vortexClassName="top-[-18%] -right-1/2 h-[120%] w-[140%] opacity-95 md:right-[-12%] md:w-[78%]"
        moonClassName="top-[86px] right-6 size-7 md:top-[128px] md:right-[21%] md:size-12"
      />
      <div className="mx-auto max-w-[1140px] px-5 md:px-7">
        <nav aria-label="Main" className="relative z-2 flex items-center gap-7 py-[22px]">
          <Logo />
          <div className="hidden gap-1 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-2.5 py-1.5 text-[14px] text-night-ink/75 no-underline transition-colors hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            {/* Most visitors are signed out, so the static shell shows those links until auth resolves. */}
            <Suspense fallback={<SignedOutLinks />}>
              <Show when="signed-out">
                <SignedOutLinks />
              </Show>
              <Show when="signed-in">
                <Link href="/dashboard" className={pill("ghost", { size: "sm" })}>
                  Your site
                </Link>
                <span className="ml-1.5 flex size-8 items-center justify-center">
                  <UserButton />
                </span>
              </Show>
            </Suspense>
          </div>
        </nav>

        <div className="relative z-2 mx-auto max-w-[820px] pt-10 md:pt-[72px]">
          <h1 className="mb-[22px] font-serif text-[clamp(44px,6vw,80px)] leading-[1.01] font-normal tracking-[-.018em]">
            Describe it. Get a site <em className="text-night-highlight italic">people remember.</em>
          </h1>
          <p className="m-0 max-w-[36em] text-[17px] leading-[1.55] text-night-ink/78">
            A portfolio, a landing page or a link page. Describe it in a few sentences and get a designed
            site in minutes. Change anything by asking or by editing it yourself, then share one link
            everywhere.
          </p>
          <PromptBox />
        </div>

        <div className="relative z-2 mt-14 flex flex-wrap items-center justify-center gap-[18px] text-[14.5px] font-medium text-night-ink/85 md:gap-[34px]">
          <span className="font-normal text-night-ink/55">One link for</span>
          <b className="flex items-center gap-2 font-semibold">
            <LinkedInIcon className="size-[18px]" />
            LinkedIn
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <GitHubIcon className="size-[18px]" />
            GitHub
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <InstagramIcon className="size-[18px]" />
            Instagram
          </b>
          <b className="flex items-center gap-2 font-semibold">
            <ResumeIcon className="size-[18px]" />
            Your resume
          </b>
        </div>
      </div>
      <div className="absolute inset-x-0 -bottom-px h-[200px] bg-[linear-gradient(180deg,rgba(243,247,242,0),var(--color-mint)_92%)]" />
    </header>
  );
}

function SignedOutLinks() {
  return (
    <>
      <Link
        href="/sign-in"
        className="px-2.5 py-1.5 text-[14px] text-night-ink/75 no-underline transition-colors hover:text-white"
      >
        Log in
      </Link>
      <Link href="/sign-up" className={pill("ghost", { size: "sm" })}>
        Create your site
      </Link>
    </>
  );
}
