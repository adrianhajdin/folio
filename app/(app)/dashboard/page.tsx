import type { Metadata } from "next";
import { SiteComing } from "@/components/app/site-coming";
import { requireAccount } from "@/lib/auth/account";

export const metadata: Metadata = { title: "Your site · Folio" };

/** Placeholder dashboard: shows the landing prompt until the AI build (step 6) uses it. */
export default async function DashboardPage() {
  await requireAccount();
  return <SiteComing />;
}
