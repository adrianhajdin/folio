import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import type { Template } from "@/lib/analytics/events";
import { compileSiteCss } from "@/lib/site/css";
import { renderSiteDocument } from "@/lib/site/render";
import { sanitizeSectionHtml } from "@/lib/site/sanitize";
import { buildSampleSite, HOSTILE_SECTION_RAW, hostileReport } from "@/lib/site/sample";
import { buildTemplateSite, isTemplateId, SITE_TEMPLATES, TEMPLATE_LIST } from "@/lib/site/templates";
import type { Site } from "@/lib/site/types";

export const metadata: Metadata = {
  title: "Render check · Folio dev",
  robots: { index: false, follow: false },
};

/**
 * Dev-only check of the site format and safety layer: the hand-written sample
 * portfolio, or one of the templates (`?site=portfolio`), built through the
 * site functions, compiled and rendered exactly as a published page will be,
 * in a sandboxed iframe with scripts off.
 */
export default function RenderCheckPage({ searchParams }: PageProps<"/dev/render">) {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="min-h-dvh bg-studio-bg text-[13.5px] leading-[1.45] text-studio-ink">
      <header className="flex h-14 items-center gap-3 border-b border-studio-line bg-[linear-gradient(180deg,#030C06,#071A0E)] px-4">
        <Logo size="sm" />
        <span className="rounded-full bg-studio-soft px-2.5 py-0.5 text-[12px] font-medium text-glow">Dev</span>
        <span className="hidden text-studio-muted sm:inline">Sample site through the site functions, sanitizer and server Tailwind</span>
      </header>
      <Suspense fallback={<PreviewSkeleton />}>
        <Preview searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Preview({ searchParams }: Pick<PageProps<"/dev/render">, "searchParams">) {
  const params = await searchParams;
  const phone = params.w === "phone";
  const template = isTemplateId(params.site) ? params.site : null;
  const { doc, removed, sections, cssBytes } = await renderSite(template);
  const href = (site: string | null, width: "desktop" | "phone") => {
    const query = new URLSearchParams({ ...(site && { site }), ...(width === "phone" && { w: "phone" }) }).toString();
    return query ? `/dev/render?${query}` : "/dev/render";
  };

  return (
    <div className="grid gap-6 p-4 md:grid-cols-[1fr_340px] md:p-6">
      <section aria-label="Rendered sample site" className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <nav aria-label="Site" className="flex gap-0.5 rounded-[10px] border border-studio-line-2 bg-black/35 p-[3px]">
              <WidthLink href={href(null, phone ? "phone" : "desktop")} active={!template}>
                Sample
              </WidthLink>
              {TEMPLATE_LIST.map((t) => (
                <WidthLink key={t.id} href={href(t.id, phone ? "phone" : "desktop")} active={template === t.id}>
                  {t.name}
                </WidthLink>
              ))}
            </nav>
            <nav aria-label="Preview width" className="flex gap-0.5 rounded-[10px] border border-studio-line-2 bg-black/35 p-[3px]">
              <WidthLink href={href(template, "desktop")} active={!phone}>
                Desktop
              </WidthLink>
              <WidthLink href={href(template, "phone")} active={phone}>
                Phone
              </WidthLink>
            </nav>
          </div>
          <span className="text-[12px] text-studio-muted">
            {sections} sections · {Math.round(cssBytes / 1024)} KB CSS
          </span>
        </div>
        <div
          className={`mx-auto overflow-hidden rounded-[10px] bg-white shadow-[0_0_0_1px_rgba(255,255,255,.08),0_30px_70px_-30px_rgba(0,0,0,.85),0_0_90px_-30px_rgba(71,224,123,.45)] ${
            phone ? "w-[390px] max-w-full" : "w-full"
          }`}
        >
          {/* No allow-scripts: the page must work, and look right, with JavaScript off. */}
          <iframe
            title={template ? `${SITE_TEMPLATES[template].name} template` : "Sample site"}
            sandbox=""
            srcDoc={doc}
            className="block h-[78vh] w-full border-0"
          />
        </div>
      </section>

      {template ? (
        <TemplateNotes id={template} removed={removed} />
      ) : (
        <HostileNotes removed={removed} />
      )}
    </div>
  );
}

function TemplateNotes({ id, removed }: { id: Template; removed: string[] }) {
  const template = SITE_TEMPLATES[id];
  return (
    <aside className="flex flex-col gap-4">
      <div className="rounded-xl border border-studio-line-2 bg-studio-panel p-4">
        <h2 className="text-[14px] font-semibold">{template.name} template</h2>
        <p className="mt-1 text-studio-muted">{template.description}</p>
        <p className="mt-3 text-studio-muted">
          {template.theme.fonts.display} and {template.theme.fonts.body} · {template.theme.mode} · {template.theme.corners}{" "}
          corners
        </p>
        <ol className="mt-3 flex list-decimal flex-col gap-1 pl-5 text-studio-ink/90">
          {template.sections.map((s) => (
            <li key={s.name}>{s.name}</li>
          ))}
        </ol>
      </div>
      <div className="rounded-xl border border-studio-line-2 bg-studio-panel p-4">
        <h2 className="text-[14px] font-semibold">Cleaning</h2>
        {removed.length === 0 ? (
          <p className="mt-1 text-studio-muted">The sanitizer kept every tag, attribute and class of this template.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-1.5">
            {removed.map((item) => (
              <li key={item} className="font-mono text-[12px] break-all text-danger">
                {item}
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}

function HostileNotes({ removed }: { removed: string[] }) {
  return (
    <aside className="flex flex-col gap-4">
      <div className="rounded-xl border border-studio-line-2 bg-studio-panel p-4">
        <h2 className="text-[14px] font-semibold">Hostile section</h2>
        <p className="mt-1 text-studio-muted">
          The “Kind words” section was written with attacks in it. Everything below was removed before it was saved;
          only its text and two safe links reach the page.
        </p>
        <ul className="mt-3 flex flex-col gap-1.5">
          {removed.map((item) => (
            <li key={item} className="flex gap-2 font-mono text-[12px] text-studio-ink/90">
              <span aria-hidden="true" className="text-danger">
                ✕
              </span>
              <span className="break-all">{item}</span>
            </li>
          ))}
        </ul>
      </div>
      <details className="rounded-xl border border-studio-line-2 bg-studio-panel p-4">
        <summary className="cursor-pointer font-semibold">Raw HTML that was sent</summary>
        <pre className="mt-3 max-h-[50vh] overflow-auto font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-studio-muted">
          {HOSTILE_SECTION_RAW.trim()}
        </pre>
      </details>
    </aside>
  );
}

/**
 * Same work as publishing: build, compile CSS from the classes used, render.
 * Cached per site; it never changes per request.
 */
async function renderSite(template: Template | null) {
  "use cache";
  const site = template ? buildTemplate(template) : buildSampleSite();
  const css = await compileSiteCss(site.sections);
  const removed = template
    ? SITE_TEMPLATES[template].sections.flatMap((s) => sanitizeSectionHtml(s.html).removed)
    : hostileReport().removed;
  return {
    doc: renderSiteDocument(site, { css }),
    removed: [...new Set(removed)],
    sections: site.sections.length,
    cssBytes: css.length,
  };
}

function buildTemplate(template: Template): Site {
  const made = buildTemplateSite(template, { id: `template-${template}`, ownerId: "dev" });
  if (!made.ok) throw new Error(`Template ${template}: ${made.error.message}`);
  return made.site;
}

function WidthLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-[7px] px-3 py-1 text-[12.5px] font-medium ${
        active ? "bg-lime/15 text-lime" : "text-studio-muted hover:text-studio-ink"
      }`}
    >
      {children}
    </Link>
  );
}

function PreviewSkeleton() {
  return (
    <div className="p-4 md:p-6" aria-busy="true" aria-label="Rendering sample site">
      <div className="h-[78vh] animate-pulse rounded-[10px] bg-studio-panel" />
    </div>
  );
}
