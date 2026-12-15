import type { Metadata } from "next";
import { connection } from "next/server";
import { Editor } from "@/components/editor/editor";
import { requireAccount } from "@/lib/auth/account";
import { managesNewSite } from "@/lib/auth/site-access";
import { editorUsage } from "@/lib/billing/usage";
import { canvasCss } from "@/lib/site/canvas-css";
import { createSite } from "@/lib/site/ops";

export const metadata: Metadata = { title: "New site · Folio" };

/**
 * A new site, built by the AI from a prompt: the one waiting from the landing
 * page, or one typed in the chat. It is saved with its first change, and
 * the address then becomes /editor/[siteId], so nothing empty is stored for
 * a visit that never builds anything. It belongs to the account active now,
 * the person's or their team's, and is only saved while that one still is.
 */
export default async function NewSitePage() {
  const { userId, plan, actor } = await requireAccount();
  await connection(); // a fresh site id on every visit

  const made = createSite({ ownerId: userId });
  if (!made.ok) throw new Error(made.error.message);
  const [{ css, classes }, usage] = await Promise.all([canvasCss([]), editorUsage(userId, plan)]);
  return (
    <Editor
      initialSite={made.site}
      initialCss={css}
      initialClasses={classes}
      build
      fromLanding
      usage={usage}
      team={actor.orgId !== null}
      account={actor.orgId}
      canManage={managesNewSite(actor)}
    />
  );
}
