import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { FinalCta } from "@/components/landing/final-cta";
import { Hero } from "@/components/landing/hero";
import { Pricing } from "@/components/landing/pricing";
import { VortexDefs } from "@/components/landing/sky";

export default function Home() {
  return (
    <div className="bg-mint text-[15px] leading-[1.55] text-ink">
      <VortexDefs />
      <Hero />
      <main>
        <Features />
        <Pricing />
        <Faq />
      </main>
      <FinalCta />
    </div>
  );
}
