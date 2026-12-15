import { OrganizationSwitcher, UserButton } from "@clerk/nextjs";
import { Logo } from "@/components/logo";
import { teamSwitcherAppearance } from "@/lib/clerk-appearance";

/**
 * Signed-in screens: mint surface, logo, team switcher and account menu.
 * Pages here call `requireAccount()` themselves; this layout doesn't check.
 *
 * The switcher picks the active account, personal or a team (a Clerk
 * organization). New sites belong to it and the dashboard lists its sites.
 * Creating a team and inviting people happen in Clerk's own dialogs, opened
 * from the switcher; every change of account lands back on the dashboard.
 */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-col bg-mint text-[15px] leading-[1.55] text-ink">
      <header className="border-b border-line bg-white/60 backdrop-blur-[6px]">
        <div className="mx-auto flex h-16 max-w-[1140px] items-center gap-3 px-5 md:px-7">
          <Logo size="sm" />
          <div className="ml-auto flex min-w-0 items-center gap-3">
            <OrganizationSwitcher
              appearance={teamSwitcherAppearance}
              afterCreateOrganizationUrl="/dashboard"
              afterSelectOrganizationUrl="/dashboard"
              afterSelectPersonalUrl="/dashboard"
              afterLeaveOrganizationUrl="/dashboard"
            />
            <div className="flex size-8 shrink-0 items-center justify-center">
              <UserButton />
            </div>
          </div>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-[1140px] flex-1 flex-col px-5 md:px-7">{children}</main>
    </div>
  );
}
