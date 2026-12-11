import { ClerkProvider } from "@clerk/nextjs";
import type { Metadata } from "next";
import { PostHogIdentify } from "@/components/posthog-identify";
import { clerkAppearance, clerkLocalization } from "@/lib/clerk-appearance";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "Folio: describe it, get a site people remember",
  description:
    "A portfolio, a landing page or a link page. Describe it in a few sentences and get a designed site in minutes, then share one link everywhere.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={fontVariables}>
      <body>
        <ClerkProvider appearance={clerkAppearance} localization={clerkLocalization}>
          <PostHogIdentify />
          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
