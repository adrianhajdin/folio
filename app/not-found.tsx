import Link from "next/link";
import { Logo } from "@/components/logo";
import { pill } from "@/components/pill";
import { Sky, VortexDefs } from "@/components/landing/sky";

export default function NotFound() {
  return (
    <div className="bg-night relative flex min-h-dvh flex-col overflow-hidden text-[15px] leading-[1.55] text-night-ink">
      <VortexDefs />
      <Sky
        stars={50}
        vortexClassName="top-[-18%] -right-1/2 h-[120%] w-[140%] opacity-80 md:right-[-12%] md:w-[78%]"
        moonClassName="top-[86px] right-6 size-7 md:top-[128px] md:right-[21%] md:size-12"
      />
      <div className="relative z-2 mx-auto w-full max-w-[1140px] px-5 py-[22px] md:px-7">
        <Logo />
      </div>
      <main className="relative z-2 mx-auto flex w-full max-w-[1140px] flex-1 flex-col items-center justify-center px-5 pb-24 text-center md:px-7">
        <span className="text-[13px] font-semibold tracking-[.02em] text-lime">404</span>
        <h1 className="mx-auto mt-4 mb-[18px] max-w-[12em] font-serif text-[clamp(40px,5vw,64px)] leading-[1.02] font-normal tracking-[-.018em]">
          This page <em className="text-night-highlight italic">isn’t here.</em>
        </h1>
        <p className="m-0 mb-[30px] max-w-[30em] text-night-ink/75">
          The link may be old, or the page may have moved. Head back and start from the top.
        </p>
        <Link href="/" className={pill("lime")}>
          Back to Folio <span aria-hidden="true">→</span>
        </Link>
      </main>
    </div>
  );
}
