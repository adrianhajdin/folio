/**
 * How Clerk's prebuilt components look, in Folio's tokens (app/theme.css).
 *
 * - `clerkAppearance` goes on <ClerkProvider>: our fonts, colors and corners for
 *   every Clerk component, including the UserButton menu.
 * - `clerkLocalization` also goes on <ClerkProvider>: our wording for headings.
 * - `authAppearance` is for <SignIn> and <SignUp>. They sit on the night sky
 *   (app/(auth)/layout.tsx) as a light card, like the prototype's light cards
 *   (index.html .cx, .help), with its pills (.pill.green, .pill.light).
 *
 * Clerk's styles go in the `clerk` CSS layer (declared in app/globals.css), so the
 * Tailwind classes in `elements` win over Clerk's defaults without `!`. Each
 * appearance sets `cssLayerName` itself, because a component's own appearance
 * must not depend on the provider's for that.
 */
import type { ComponentProps } from "react";
import type { ClerkProvider } from "@clerk/nextjs";

type ProviderProps = ComponentProps<typeof ClerkProvider>;
type Appearance = NonNullable<ProviderProps["appearance"]>;

const CSS_LAYER = "clerk";

export const clerkAppearance: Appearance = {
  cssLayerName: CSS_LAYER,
  variables: {
    fontFamily: "var(--font-geist), system-ui, sans-serif",
    fontFamilyButtons: "var(--font-geist), system-ui, sans-serif",
    fontSize: "14px",
    colorBackground: "#ffffff",
    colorForeground: "#0b1a12", // --color-ink
    colorMutedForeground: "#66776c", // --color-muted
    colorPrimary: "#1d7a42", // --color-green
    colorPrimaryForeground: "#ffffff",
    colorInput: "#ffffff",
    colorInputForeground: "#0b1a12",
    colorBorder: "#dce6db", // --color-line
    colorNeutral: "#0b1a12",
    colorRing: "rgba(29, 122, 66, 0.35)", // --color-green, softened
    colorDanger: "#c53b2c", // --color-danger-ink
    colorSuccess: "#1d7a42",
    borderRadius: "12px",
  },
};

export const authAppearance: Appearance = {
  cssLayerName: CSS_LAYER,
  options: {
    // The page shows our own logo above the card.
    logoPlacement: "none",
    socialButtonsVariant: "blockButton",
  },
  elements: {
    rootBox: "w-full",
    // .cx: white to mint, line border, 22px corners. A deeper shadow lifts it off the night sky.
    cardBox:
      "w-full max-w-[min(420px,100%)] min-w-0 mx-auto rounded-[22px] border border-line bg-[linear-gradient(180deg,#ffffff_0%,#f7faf6_100%)] shadow-[inset_0_1px_0_#fff,0_40px_90px_-30px_rgba(0,0,0,.8)]",
    card: "w-full max-w-none bg-transparent shadow-none border-0 px-5 pt-7 pb-6 gap-6 md:px-7",
    headerTitle: "font-serif text-[30px] leading-[1.05] font-normal tracking-[-.015em] text-ink md:text-[34px]",
    headerSubtitle: "text-[14.5px] text-muted",
    // .pill.light
    socialButtonsBlockButton:
      "rounded-full border border-line bg-white py-2.5 text-ink shadow-none hover:border-[#c5d6c4] hover:bg-white",
    socialButtonsBlockButtonText: "text-[14px] font-medium text-ink",
    lastAuthenticationStrategyBadge: "rounded-full border border-line bg-green-soft px-2 text-[11.5px] font-medium text-green",
    dividerLine: "bg-line",
    dividerText: "text-muted",
    formFieldLabel: "text-[13px] font-medium text-ink",
    formFieldInput:
      "rounded-xl border border-line bg-white px-[13px] py-[11px] text-[14px] text-ink shadow-none placeholder:text-muted/70 focus:border-green focus:ring-0",
    // .pill.green
    formButtonPrimary:
      "rounded-full border-0 bg-[linear-gradient(180deg,#24894c,#155f33)] py-[11px] text-[14.5px] font-semibold text-white normal-case shadow-[inset_0_1px_0_rgba(255,255,255,.2)] hover:brightness-105",
    formFieldAction: "text-green hover:text-green",
    formResendCodeLink: "text-green hover:text-green",
    otpCodeFieldInput: "rounded-xl border border-line bg-white text-ink",
    identityPreview: "rounded-full border border-line bg-white",
    identityPreviewEditButton: "text-green",
    alert: "rounded-xl border border-danger-ink/20 bg-danger-ink/5",
    footer: "bg-none bg-transparent border-t border-line [&>*]:bg-transparent",
    footerActionText: "text-muted",
    footerActionLink: "font-semibold text-green hover:text-green",
  },
};

/**
 * The team switcher in the app header (Clerk's <OrganizationSwitcher>), as a
 * light pill like the prototype's .pill.light, sized to sit beside the user menu.
 */
export const teamSwitcherAppearance: Appearance = {
  cssLayerName: CSS_LAYER,
  elements: {
    rootBox: "flex min-w-0",
    organizationSwitcherTrigger:
      "min-w-0 max-w-[220px] rounded-full border border-line bg-white py-1 pr-2.5 pl-1.5 text-[13.5px] text-ink shadow-none hover:border-[#c5d6c4] hover:bg-white focus-visible:ring-2 focus-visible:ring-green/35 max-sm:max-w-[150px]",
    organizationPreviewMainIdentifier: "truncate text-[13.5px] font-medium text-ink",
    userPreviewMainIdentifier: "truncate text-[13.5px] font-medium text-ink",
    organizationSwitcherTriggerIcon: "text-muted",
    organizationSwitcherPopoverCard: "rounded-[18px] border border-line shadow-[0_24px_60px_-28px_rgba(11,26,18,.45)]",
  },
};

/**
 * Our wording for Clerk's headings. Without it they use the Clerk application's
 * name, which is an internal label. The nav says "Log in", so Clerk does too.
 * Clerk Organizations are "teams" in Folio.
 */
export const clerkLocalization: ProviderProps["localization"] = {
  signIn: {
    start: {
      title: "Welcome back",
      titleCombined: "Welcome back",
      subtitle: "Log in to keep working on your site.",
      subtitleCombined: "Log in to keep working on your site.",
      actionLink: "Create an account",
    },
  },
  signUp: {
    start: {
      title: "Create your account",
      titleCombined: "Create your account",
      subtitle: "Free to start. Your site is a few minutes away.",
      subtitleCombined: "Free to start. Your site is a few minutes away.",
      actionLink: "Log in",
    },
  },
  organizationSwitcher: {
    personalWorkspace: "Personal account",
    notSelected: "No team selected",
    action__createOrganization: "Create a team",
    action__manageOrganization: "Manage team",
    membershipListLabel: "Your teams",
  },
  createOrganization: {
    title: "Create a team",
    formButtonSubmit: "Create team",
    invitePage: { formButtonReset: "Skip for now" },
  },
  organizationProfile: {
    navbar: { title: "Team", description: "Manage your team and who’s on it." },
  },
};
