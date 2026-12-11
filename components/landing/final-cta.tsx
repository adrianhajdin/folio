import Link from "next/link";
import { Logo } from "@/components/logo";
import { pill } from "@/components/pill";
import { BoltIcon, CodeIcon, DevicesIcon } from "./icons";
import { Sky } from "./sky";

const FOOTER_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#pricing", label: "Pricing" },
  { href: "#faq", label: "FAQ" },
  // TODO: real pages once the policies are written.
  { href: "#", label: "Privacy" },
  { href: "#", label: "Terms" },
];

export function FinalCta() {
  return (
    <footer className="bg-night relative overflow-hidden pt-[120px] text-center text-night-ink">
      <Sky
        stars={60}
        vortexClassName="top-[-10%] left-1/2 h-[130%] w-[120%] -translate-x-1/2 opacity-70"
        moonClassName="top-[90px] right-[24%] size-12"
      />
      <div className="mx-auto max-w-[1140px] px-5 md:px-7">
        <span className="flex items-center justify-center gap-3 text-[13px] font-semibold tracking-[.02em] text-lime before:h-px before:w-10 before:content-[''] before:bg-lime/40 after:h-px after:w-10 after:content-[''] after:bg-lime/40">
          Ready when you are
        </span>
        <h2 className="relative z-2 mx-auto mt-4 mb-[18px] max-w-[12em] font-serif text-[clamp(42px,6vw,78px)] leading-[1.02] font-normal tracking-[-.018em]">
          Someone’s about to <em className="text-night-highlight italic">look you up.</em>
        </h2>
        <p className="relative z-2 m-0 mb-[30px] text-night-ink/75">
          Give them something worth finding. It takes about five minutes.
        </p>
        <div className="relative z-2 flex flex-wrap justify-center gap-2.5">
          <Link href="/sign-up" className={pill("lime")}>
            Build my site <span aria-hidden="true">→</span>
          </Link>
          <a href="#features" className={pill("ghost")}>
            See how it works
          </a>
        </div>
        <div className="relative z-2 mt-[54px] flex flex-wrap justify-center gap-[34px] text-[14px] text-night-ink/80 [&_svg]:size-4 [&_svg]:text-lime">
          <span className="flex items-center gap-2">
            <BoltIcon />
            Live in minutes
          </span>
          <span className="flex items-center gap-2">
            <CodeIcon />
            No code needed
          </span>
          <span className="flex items-center gap-2">
            <DevicesIcon stand={false} />
            Great on every screen
          </span>
        </div>
        <div className="relative z-2 mt-[120px] flex flex-wrap items-center gap-5 border-t border-white/8 pt-6 pb-[30px] text-left text-[13px] text-night-ink/55">
          <Logo size="sm" className="text-night-ink" />
          <span>© 2026 Folio</span>
          <nav aria-label="Footer" className="ml-auto flex flex-wrap gap-4">
            {FOOTER_LINKS.map((link) => (
              <a key={link.label} href={link.href} className="no-underline transition-colors hover:text-night-ink">
                {link.label}
              </a>
            ))}
          </nav>
        </div>
      </div>
    </footer>
  );
}
