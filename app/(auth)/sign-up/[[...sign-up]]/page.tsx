import { SignUp } from "@clerk/nextjs";
import type { Metadata } from "next";
import { Suspense } from "react";
import { authAppearance } from "@/lib/clerk-appearance";

export const metadata: Metadata = { title: "Create your account · Folio" };

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUp appearance={authAppearance} />
    </Suspense>
  );
}
