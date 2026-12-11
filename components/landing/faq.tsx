import { pill } from "@/components/pill";
import { ChevronDownIcon, HeadsetIcon } from "./icons";
import { SectionHeading } from "./section-heading";

const QUESTIONS = [
  {
    q: "Do I need to know how to code?",
    a: "No. You paste your resume, pick a template, and edit by clicking or by asking. Developers can still fine-tune every detail.",
  },
  {
    q: "Can I change the design later?",
    a: "Yes. Ask the AI to restyle it in a new direction, or change colors and fonts yourself. Your content stays.",
  },
  {
    q: "Will it look good on phones?",
    a: "Yes. Every template is built for mobile first, and you see the mobile version next to desktop while you edit.",
  },
  {
    q: "Can I use my LinkedIn profile?",
    a: "Yes. Copy the text from your LinkedIn profile and paste it in. We never log in to your account or scrape it.",
  },
  {
    q: "What does the AI actually change?",
    a: "It writes and rewrites the sections of your page. Every change is checked before it’s saved, and you can undo any of it.",
  },
  {
    q: "What happens when I run out of AI edits?",
    a: "Your site stays live and you can keep editing by hand. AI edits reset every month, or you can upgrade to Pro.",
  },
];

export function Faq() {
  return (
    <section id="faq" className="py-24">
      <div className="mx-auto grid max-w-[1140px] grid-cols-1 items-start gap-8 px-5 md:grid-cols-[minmax(0,.9fr)_minmax(0,1.1fr)] md:gap-14 md:px-7">
        <div>
          <SectionHeading
            eyebrow="FAQ"
            align="left"
            title="Questions people ask before they start"
            titleClassName="text-[clamp(32px,3.6vw,46px)]"
          />
          <p className="m-0 mb-7 max-w-[26em] text-ink-2">Short answers. If yours isn’t here, ask us.</p>
          <div className="max-w-[340px] rounded-[22px] border border-line bg-[linear-gradient(180deg,#fff,#F4F9F3)] p-6 shadow-[0_30px_60px_-44px_rgba(16,70,34,.6)]">
            <span className="mb-3.5 grid size-9 place-items-center rounded-[11px] bg-green-soft text-green">
              <HeadsetIcon className="size-[18px]" />
            </span>
            <h3 className="m-0 mb-1 font-serif text-[22px] font-medium">Still stuck?</h3>
            <p className="m-0 mb-[18px] text-[14px] text-muted">We answer every message, usually within a day.</p>
            {/* TODO: point at the real support address once there is one. */}
            <a className={pill("green")} href="#">
              Contact support
            </a>
          </div>
        </div>
        <div className="grid gap-2.5">
          {QUESTIONS.map((item, i) => (
            <details key={item.q} open={i === 0} className="group rounded-2xl border border-line bg-white/80 px-[18px]">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-serif text-[18px] [&::-webkit-details-marker]:hidden">
                {item.q}
                <span className="grid size-[26px] flex-none place-items-center rounded-full bg-green-soft text-green transition-transform duration-200 group-open:rotate-180">
                  <ChevronDownIcon className="size-3.5" />
                </span>
              </summary>
              <p className="m-0 mb-[18px] max-w-[38em] text-[14.5px] text-ink-2">{item.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
