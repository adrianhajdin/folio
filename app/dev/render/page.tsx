import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { compileSiteCss } from "@/lib/site/css";
import { renderSiteDocument } from "@/lib/site/render";
import { buildSampleSite, HOSTILE_SECTION_RAW, hostileReport } from "@/lib/site/sample";

export const metadata: Metadata = {
  title: "Render check · Folio dev",
  robots: { index: false, follow: false },
};

/**
 * Dev-only check of the site format and safety layer: the hand-written sample
 * portfolio, built through the site functions, compiled and rendered exactly as
 * a published page will be, in a sandboxed iframe with scripts off.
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
  const { doc, removed, sections, cssBytes } = await renderSample();

  return (
    <div className="grid gap-6 p-4 md:grid-cols-[1fr_340px] md:p-6">
      <section aria-label="Rendered sample site" className="min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          <nav aria-label="Preview width" className="flex gap-0.5 rounded-[10px] border border-studio-line-2 bg-black/35 p-[3px]">
            <WidthLink href="/dev/render" active={!phone}>
              Desktop
            </WidthLink>
            <WidthLink href="/dev/render?w=phone" active={phone}>
              Phone
            </WidthLink>
          </nav>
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
          <iframe title="Sample site" sandbox="" srcDoc={doc} className="block h-[78vh] w-full border-0" />
        </div>
      </section>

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
    </div>
  );
}

/** Same work as publishing: build, compile CSS from the classes used, render. Cached; it never changes per request. */
async function renderSample() {
  "use cache";
  const site = buildSampleSite();
  const css = await compileSiteCss(site.sections);
  return {
    doc: renderSiteDocument(site, { css }),
    removed: hostileReport().removed,
    sections: site.sections.length,
    cssBytes: css.length,
  };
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
