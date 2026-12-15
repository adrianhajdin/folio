import { SignIn } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { authAppearance } from "@/lib/clerk-appearance";

export const metadata: Metadata = { title: "Log in · Folio" };

export default function SignInPage() {
  return (
    <Suspense>
      <SignIn appearance={authAppearance} />
    </Suspense>
  );
}
