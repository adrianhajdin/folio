import { Bricolage_Grotesque, Unbounded } from "next/font/google";
import type { ReactNode } from "react";
import { pill } from "@/components/pill";
import {
  ChatIcon,
  CursorIcon,
  DevicesIcon,
  DocIcon,
  GitHubIcon,
  InstagramIcon,
  LayoutIcon,
  LinkedInIcon,
  LinkIcon,
  PlusIcon,
} from "./icons";
import { SectionHeading } from "./section-heading";

// Display faces for the template thumbnails only; loaded on this page alone.
const bricolage = Bricolage_Grotesque({ subsets: ["latin"], weight: "800", display: "swap" });
const unbounded = Unbounded({ subsets: ["latin"], weight: "800", display: "swap" });

const artShadow = "shadow-[0_10px_24px_-18px_rgba(0,0,0,.3)]";

function Card({
  id,
  icon,
  title,
  body,
  children,
  artClassName = "",
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  body: string;
  children: ReactNode;
  artClassName?: string;
}) {
  return (
    <article
      id={id}
      className="relative flex min-h-[290px] scroll-mt-6 flex-col overflow-hidden rounded-[22px] border border-line bg-[linear-gradient(180deg,#FFFFFF_0%,#F7FAF6_100%)] p-[22px] shadow-[inset_0_1px_0_#fff,0_24px_50px_-38px_rgba(16,70,34,.45)]"
    >
      <div className="mb-2.5 flex items-center gap-3">
        <span className="grid size-8 flex-none place-items-center rounded-[10px] bg-green-soft text-green [&_svg]:size-[17px]">
          {icon}
        </span>
        <h3 className="m-0 font-serif text-[21px] leading-[1.2] font-medium tracking-[-.005em]">{title}</h3>
      </div>
      <p className="m-0 max-w-[25em] text-[14px] text-muted">{body}</p>
      <div className={`relative mt-auto pt-5 ${artClassName}`} aria-hidden="true">
        {children}
      </div>
    </article>
  );
}

function ImportArt() {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2.5">
      <div className={`grid gap-1.5 rounded-xl border border-line bg-white p-3 ${artShadow}`}>
        {["w-[70%] bg-[#CFE0D2]", "", "w-[85%]", "", "w-[60%]"].map((cls, i) => (
          <i key={i} className={`block h-1.5 rounded-[3px] bg-[#E3EAE3] ${cls}`} />
        ))}
      </div>
      <span className="text-[18px] text-green">→</span>
      <div className="flex flex-wrap gap-[5px]">
        {["Name", "3 roles", "8 skills", "4 repos", "Bio"].map((field) => (
          <span key={field} className="rounded-full bg-[#E8F4EA] px-[9px] py-[3px] text-[11.5px] font-medium text-green">
            {field}
          </span>
        ))}
      </div>
    </div>
  );
}

function ChatArt() {
  return (
    <div className="grid gap-2">
      <div className="justify-self-end rounded-[14px_14px_4px_14px] bg-ink px-3 py-2 text-[13px] text-white">
        Make my name bigger
      </div>
      <div className={`overflow-hidden rounded-xl border border-line bg-white text-[12.5px] ${artShadow}`}>
        <div className="flex justify-between bg-[#EAF5EC] px-[11px] py-[7px] font-medium">
          <span>1 change</span>
          <span className="text-green">Undo</span>
        </div>
        <div className="border-t border-line px-[11px] py-[7px]">Name: size 104 → 125</div>
      </div>
    </div>
  );
}

function HandEditArt() {
  return (
    <>
      <div className="bg-land relative grid h-[120px] place-items-center rounded-xl border border-line">
        <span className="relative z-1 rounded-[2px] bg-white/55 px-0.5 font-serif text-[30px] text-[#0B2A17] outline-2 outline-offset-4 outline-green outline-solid">
          Maya Okafor
        </span>
        <span className="absolute bottom-3.5 left-1/2 z-1 -translate-x-1/2 rounded bg-green px-1.5 py-px text-[10.5px] text-white">
          424 × 99
        </span>
      </div>
      <div className="absolute -top-3.5 -right-1.5 z-2 grid gap-1 rounded-[10px] border border-line bg-white px-2.5 py-2 text-[11.5px] shadow-[0_14px_30px_-18px_rgba(0,0,0,.35)]">
        <b className="text-[11px] font-medium text-muted">Typography</b>
        <span className="flex justify-between gap-4">
          Size <strong>104</strong>
        </span>
        <span className="flex justify-between gap-4">
          Weight <strong>400</strong>
        </span>
      </div>
    </>
  );
}

function TemplatesArt() {
  const tile = "flex aspect-[3/4] flex-col gap-[5px] overflow-hidden rounded-[10px] p-[9px] shadow-[0_10px_24px_-16px_rgba(0,0,0,.4)]";
  const bar = "block h-1 rounded-[2px] bg-current opacity-35";
  return (
    <div className="grid grid-cols-3 gap-2">
      <div className={`${tile} border border-line bg-[#FBFAF4] text-[#14261A]`}>
        <b className="font-serif text-[16px] leading-[.95] font-normal">Maya Okafor</b>
        <i className={bar} />
        <i className={`${bar} w-[70%]`} />
        <div className="mt-1 flex-1 rounded-[5px] bg-[#A9DDB2]" />
      </div>
      <div className={`${tile} border border-[#CBE3CF] bg-[#DDEFE0] text-[#0F3D22]`}>
        <b className={`${bricolage.className} text-[14px] leading-[.95] tracking-[-.03em]`}>Maya Okafor</b>
        <i className={bar} />
        <i className={`${bar} w-[60%]`} />
        <div className="mt-1 flex-1 rounded-[5px] bg-[#2E8A4E]" />
      </div>
      <div className={`${tile} bg-[#123A22] text-[#E5F3E8]`}>
        <b className={`${unbounded.className} text-[13px] leading-[.95] tracking-[-.04em]`}>
          Maya
          <br />
          Okafor
        </b>
        <i className={bar} />
        <div className="mt-1 flex-1 rounded-[5px] bg-[#4EAA68]" />
      </div>
    </div>
  );
}

function DevicesArt() {
  const frame = "bg-land border-[#18261D] shadow-[0_14px_30px_-18px_rgba(0,0,0,.5)]";
  return (
    <div className="flex items-end justify-center gap-2.5">
      <div className={`aspect-[16/10] w-[72%] rounded-[10px] border-[5px] ${frame}`} />
      <div className={`aspect-[9/18] w-[22%] rounded-xl border-4 ${frame}`} />
    </div>
  );
}

function ShareArt() {
  const chip = "grid size-[34px] place-items-center rounded-[10px] border border-line bg-white text-ink-2 shadow-[0_8px_18px_-14px_rgba(0,0,0,.35)] [&_svg]:size-4";
  return (
    <div className="grid justify-items-center gap-2.5">
      <div className={`flex items-center gap-2.5 rounded-full border border-line bg-white py-[7px] pr-2 pl-3.5 text-[13px] ${artShadow}`}>
        folio.site/maya
        <span className={pill("green", { size: "xs" })}>Publish</span>
      </div>
      <div className="flex flex-wrap justify-center gap-1.5">
        <span className={chip}>
          <LinkedInIcon />
        </span>
        <span className={chip}>
          <GitHubIcon />
        </span>
        <span className={chip}>
          <InstagramIcon dot={false} />
        </span>
        <span className={chip}>
          <PlusIcon />
        </span>
      </div>
    </div>
  );
}

export function Features() {
  return (
    <section id="features" className="py-24">
      <div className="mx-auto max-w-[1140px] px-5 md:px-7">
        <SectionHeading
          eyebrow="What you get"
          title={
            <>
              From a few sentences to a site <em>you’re proud of</em>
            </>
          }
          lead="The AI writes the first draft. You make it yours, by asking or by hand. Nothing ever looks broken, on any screen."
        />
        <div className="mt-[52px] grid grid-cols-1 gap-3.5 md:grid-cols-3">
          <Card
            icon={<DocIcon />}
            title="Start from a few sentences"
            body="Describe yourself or your product, or paste your resume. The AI picks the sections your site needs."
          >
            <ImportArt />
          </Card>
          <Card
            icon={<ChatIcon />}
            title="Change it by asking"
            body="“Make my name bigger.” “Center the intro.” The AI changes only what you asked, and you can undo it."
          >
            <ChatArt />
          </Card>
          <Card
            icon={<CursorIcon />}
            title="Or style anything by hand"
            body="Click any element to change its size, font, color, spacing or corners. Double-click to edit text."
          >
            <HandEditArt />
          </Card>
          <Card
            id="templates"
            icon={<LayoutIcon />}
            title="Designed around you"
            body="The AI designs every page for who it’s for, so a developer’s portfolio and a coffee app’s landing page don’t look alike."
          >
            <TemplatesArt />
          </Card>
          <Card
            icon={<DevicesIcon />}
            title="Right on every screen"
            body="Desktop and mobile side by side while you edit. Most visitors open your link on a phone."
          >
            <DevicesArt />
          </Card>
          <Card
            icon={<LinkIcon />}
            title="One link, everywhere"
            body="Publish in one click. Each share link is tagged, so you can see if views came from LinkedIn or GitHub."
          >
            <ShareArt />
          </Card>
        </div>
      </div>
    </section>
  );
}
