import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Editor } from "@/components/editor/editor";
import { requireAccount } from "@/lib/auth/account";
import { siteAccess } from "@/lib/auth/site-access";
import { editorUsage } from "@/lib/billing/usage";
import { loadSiteForEditor } from "@/lib/db/sites";
import { canvasCss } from "@/lib/site/canvas-css";
import { DEMO_SITE_ID, loadDemoSite } from "@/lib/site/demo";

export const metadata: Metadata = { title: "Editor · Folio" };

const SITE_ID = /^[\w-]{1,64}$/;

/**
 * The editor for a saved site, with its last versions as the undo stack.
 * /editor/demo opens the sample portfolio, kept in memory and never saved.
 * A team site opens for anyone on the team, whichever account they have
 * active; only admins get Publish (lib/auth/site-access.ts).
 */
export default async function EditorPage({ params }: PageProps<"/editor/[siteId]">) {
  const { userId, plan, actor } = await requireAccount();
  const { siteId } = await params;

  if (siteId === DEMO_SITE_ID) {
    const start = await loadDemoSite();
    return <Editor initialSite={start.site} initialCss={start.css} initialClasses={start.classes} demo />;
  }

  if (!SITE_ID.test(siteId)) notFound();
  const access = await siteAccess(siteId, actor);
  if (access.kind !== "allowed") notFound();
  const saved = await loadSiteForEditor(siteId, access.scope);
  if (!saved) notFound();

  const [{ css, classes }, usage] = await Promise.all([
    canvasCss(saved.site.sections.map((s) => s.html)),
    editorUsage(userId, plan),
  ]);
  return (
    <Editor
      initialSite={saved.site}
      initialCss={css}
      initialClasses={classes}
      saved={{ revision: saved.revision, versions: saved.versions }}
      publish={saved.publish}
      team={access.orgId !== null}
      account={access.orgId}
      canManage={access.canManage}
      // A site whose build never got a section in: let them describe it again.
      build={saved.site.sections.length === 0}
      usage={usage}
    />
  );
}
