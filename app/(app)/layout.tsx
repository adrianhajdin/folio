import { UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/logo";

/**
 * Signed-in screens: mint surface, logo and account menu.
 * Pages here call `requireAccount()` themselves; this layout doesn't check.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-mint text-[15px] leading-[1.55] text-ink">
      <header className="border-b border-line bg-white/60 backdrop-blur-[6px]">
        <div className="mx-auto flex h-16 max-w-[1140px] items-center px-5 md:px-7">
          <Logo size="sm" />
          <div className="ml-auto flex size-8 items-center justify-center">
            <UserButton />
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col px-5 md:px-7">{children}</main>
    </div>
  );
}
