import { Sky, VortexDefs } from "@/components/landing/sky";
import { Logo } from "@/components/logo";

/** Sign-in and sign-up: the Clerk card on the same night sky as the landing hero. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="bg-night relative flex min-h-dvh flex-col overflow-hidden text-[15px] leading-[1.55] text-night-ink">
      <VortexDefs />
      <Sky
        stars={50}
        vortexClassName="top-[-18%] -right-1/2 h-[120%] w-[140%] opacity-50 md:right-[-12%] md:w-[78%]"
        moonClassName="top-[86px] right-6 size-7 md:top-[128px] md:right-[21%] md:size-12"
      />
      <div className="relative z-2 mx-auto w-full max-w-[1140px] px-5 py-[22px] md:px-7">
        <Logo />
      </div>
      <main className="relative z-2 flex flex-1 items-center justify-center px-4 pt-4 pb-20">{children}</main>
    </div>
  );
}
