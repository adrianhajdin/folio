import { NO_SCROLLBAR, photo, type SiteTemplate } from "./template";

/**
 * Portfolio: Noor Haddad, product designer (docs/templates/noor-haddad-portfolio.html).
 * An editorial index: a masthead-sized name, hairline rules, outlined numerals
 * and one loud accent. Corners are sharp, so `rounded-theme` changes nothing
 * until someone picks softer corners in the Look tab.
 */

const WRAP = "mx-auto max-w-[1440px] px-5 md:px-10";
/** Keeps a section's heading clear of the sticky navigation when a menu link jumps to it. */
const ANCHOR = "scroll-mt-32 md:scroll-mt-24";
/** The small uppercase label used for facts, tags and captions. */
const LABEL = "font-body text-[12px] leading-[1.4] font-medium tracking-[0.12em] uppercase";
const TEXT_LINK =
  "border-b border-fg pb-1 text-[15px] font-medium transition-colors hover:border-accent hover:text-accent";
const OUTLINE_NUMERAL =
  "font-display text-[104px] leading-[0.8] tracking-[-0.04em] text-transparent [-webkit-text-stroke:1px_var(--site-fg)] md:text-[160px]";
const SECTION_TITLE = "font-display text-4xl leading-none md:text-6xl";

const NAV_LINKS = [
  ["#work", "Work"],
  ["#approach", "Approach"],
  ["#experience", "Experience"],
  ["#contact", "Contact"],
];

const NAVIGATION = `
<section id="top" aria-label="Site navigation" class="sticky top-0 z-50 border-b border-line bg-bg">
  <nav class="${WRAP} flex flex-col md:flex-row md:items-center md:justify-between">
    <a href="#top" class="self-start py-4 font-display text-2xl leading-none tracking-tight md:py-5">Noor Haddad</a>
    <div class="-mx-5 overflow-x-auto border-t border-line px-5 md:mx-0 md:border-t-0 md:px-0 ${NO_SCROLLBAR}">
      <ul class="flex items-center gap-7 py-3 whitespace-nowrap md:gap-9 md:py-5">
        ${NAV_LINKS.map(([href, text]) => `<li><a href="${href}" class="${LABEL} transition-colors hover:text-accent">${text}</a></li>`).join("\n        ")}
        <li class="flex items-center gap-2 border-l border-line pl-7 text-muted md:pl-9 ${LABEL}">
          <span class="block size-2 rounded-full bg-accent" aria-hidden="true"></span>
          Booking from March 2027
        </li>
      </ul>
    </div>
  </nav>
</section>`;

const HERO = `
<section id="hero" class="${ANCHOR}">
  <div class="${WRAP} pt-10 md:pt-16">
    <p class="mb-4 text-muted md:mb-6 ${LABEL}">Portfolio · Vol. 09 · 2026</p>
    <h1 class="-ml-[0.04em] font-display text-[15vw] leading-[0.82] tracking-[-0.035em] whitespace-nowrap lg:text-[14vw]">Noor <em>Haddad</em></h1>
  </div>

  <div class="${WRAP} mt-8 md:mt-12">
    <ul class="grid grid-cols-2 border-y border-line lg:grid-cols-4">
      <li class="border-b border-line py-4 pr-4 lg:border-b-0 ${LABEL}">Product designer</li>
      <li class="border-b border-l border-line py-4 pl-4 lg:border-b-0 ${LABEL}">Rotterdam, NL</li>
      <li class="border-line py-4 pr-4 lg:border-l lg:pl-4 ${LABEL}">9 years, 30+ shipped products</li>
      <li class="border-l border-line py-4 pl-4 ${LABEL}">Freelance since 2023</li>
    </ul>
  </div>

  <div class="${WRAP} grid items-end gap-10 py-12 md:py-20 lg:grid-cols-12 lg:gap-10">
    <div class="order-2 lg:order-1 lg:col-span-7">
      <p class="max-w-[30ch] font-display text-[24px] leading-[1.25] md:text-[28px]">I design apps people open without thinking about it — <em>booking, payments, getting from A to B.</em></p>
      <div class="mt-10 flex flex-wrap items-center gap-x-8 gap-y-5">
        <a href="#contact" class="inline-flex items-center gap-3 rounded-theme bg-accent px-7 py-4 text-[15px] font-medium text-on-accent transition-colors hover:bg-fg hover:text-bg">Book a call <span aria-hidden="true">→</span></a>
        <a href="#work" class="${TEXT_LINK}">See selected work ↓</a>
      </div>
    </div>
    <figure class="order-1 max-w-[420px] lg:order-2 lg:col-span-4 lg:col-start-9 lg:max-w-none">
      ${photo(
        "portfolio-portrait.webp",
        "Portrait of Noor Haddad, a woman with long brown hair in a striped shirt, photographed outdoors at dusk",
        "aspect-[4/5] w-full rounded-theme bg-surface object-cover grayscale-[15%]",
      )}
      <figcaption class="mt-3 flex justify-between text-muted ${LABEL}"><span>Noor Haddad</span><span>Rotterdam, 2026</span></figcaption>
    </figure>
  </div>
</section>`;

type Project = { kind: string; title: string; result: string; tags: string[]; image: string; alt: string };

const PROJECTS: Project[] = [
  {
    kind: "Bike-share app · 2024",
    title: "Kade",
    result: "Rebuilt the unlock-and-ride flow for 1.2 million riders. Unlock time went from 41 seconds to 9.",
    tags: ["iOS", "Android", "Research"],
    image: "portfolio-project-1.webp",
    alt: "Canal houses in Amsterdam at dusk, their lit windows reflected in the water",
  },
  {
    kind: "GP booking · 2023",
    title: "Polder Health",
    result: "Online appointments for 340 GP practices. No-shows dropped 23% in the first six months.",
    tags: ["Web app", "Accessibility"],
    image: "portfolio-project-2.webp",
    alt: "A bright clinic reception desk with white tiled walls",
  },
  {
    kind: "B2B invoicing · 2022–2025",
    title: "Tessel",
    result: "A design system of 140 components that let a team of 6 designers ship features 3× faster.",
    tags: ["Design system", "Figma", "React"],
    image: "portfolio-project-3.webp",
    alt: "A laptop showing an analytics dashboard with charts and tables",
  },
  {
    kind: "Side project · 2025",
    title: "Waterlijn",
    result: "A ferry timetable app for Rotterdam's water taxis. 18,000 monthly users, rated 4.8 on the App Store.",
    tags: ["Side project", "iOS"],
    image: "portfolio-project-4.webp",
    alt: "A close-up of ripe red strawberries",
  },
];

/** One row of the index. Odd rows put the image on the right on a desktop; on a phone the image is always first. */
const projectRow = (p: Project, i: number) => {
  const imageRight = i % 2 === 0;
  return `
    <div class="grid gap-8 border-t border-line py-10 md:py-16 lg:grid-cols-12 lg:gap-10">
      <figure class="lg:col-span-7${imageRight ? " lg:order-2" : ""}">
        ${photo(p.image, p.alt, "aspect-[16/10] w-full rounded-theme bg-surface object-cover")}
      </figure>
      <div class="flex flex-col lg:col-span-5${imageRight ? " lg:order-1" : ""}">
        <p class="${OUTLINE_NUMERAL}" aria-hidden="true">${String(i + 1).padStart(2, "0")}</p>
        <p class="mt-6 text-muted ${LABEL}">${p.kind}</p>
        <h3 class="mt-3 text-4xl leading-none md:text-5xl">${p.title}</h3>
        <p class="mt-5 max-w-[38ch] text-lg leading-relaxed">${p.result}</p>
        <ul class="mt-6 flex flex-wrap gap-2" aria-label="Disciplines">
          ${p.tags.map((t) => `<li class="rounded-theme border border-line px-3 py-1.5 ${LABEL}">${t}</li>`).join("\n          ")}
        </ul>
        <a href="#contact" class="mt-8 self-start lg:mt-auto lg:pt-8 ${TEXT_LINK}">Read case study <span aria-hidden="true">→</span><span class="sr-only"> about ${p.title}</span></a>
      </div>
    </div>`;
};

const WORK = `
<section id="work" class="${ANCHOR} border-t border-fg">
  <div class="${WRAP}">
    <header class="flex items-baseline justify-between py-6 md:py-8">
      <h2 class="${SECTION_TITLE}">Selected <em>work</em></h2>
      <p class="text-muted ${LABEL}">Index · 04 projects</p>
    </header>
${PROJECTS.map(projectRow).join("\n")}
  </div>
</section>`;

const STEPS = [
  {
    cell: "md:pr-8 border-b md:border-b-0",
    title: "Week 1 — <em>Listen</em>",
    text: "I interview 6–8 users and the team to find where the product actually hurts. It ends with a one-page brief everyone signs off on.",
  },
  {
    cell: "md:px-8 border-b md:border-b-0 md:border-l",
    title: "Weeks 2–5 — <em>Make</em>",
    text: "Prototypes in Figma and in code, tested every Friday with real users. Each week's findings shape the next week's work.",
  },
  {
    cell: "md:pl-8 md:border-l",
    title: "Week 6 — <em>Hand over</em>",
    text: "You get a documented design file and a recorded walkthrough. Then two weeks of support after launch, so nothing gets lost.",
  },
];

const APPROACH = `
<section id="approach" class="${ANCHOR} border-t border-fg bg-surface">
  <div class="${WRAP} py-16 md:py-24">
    <div class="mb-10 flex items-baseline justify-between md:mb-16">
      <h2 class="${SECTION_TITLE}">How a project <em>runs</em></h2>
      <p class="hidden md:block ${LABEL}">Approach</p>
    </div>

    <ol class="grid border-t border-fg/20 md:grid-cols-3">
      ${STEPS.map(
        (s, i) => `<li class="border-fg/20 py-8 md:py-10 ${s.cell}">
        <p class="font-display text-7xl leading-none text-accent md:text-8xl" aria-hidden="true">${i + 1}</p>
        <h3 class="mt-6 text-3xl leading-tight">${s.title}</h3>
        <p class="mt-4 max-w-[36ch] leading-relaxed">${s.text}</p>
      </li>`,
      ).join("\n      ")}
    </ol>

    <p class="mt-10 border-t border-fg/20 pt-6 text-[15px] text-fg/80 md:mt-14">Typical engagement: 6 weeks, from €14,500.</p>
  </div>
</section>`;

const ROLES = [
  ["2023–now", "Independent product designer", "Rotterdam"],
  ["2019–2023", "Lead product designer, Kade", "Amsterdam · Grew the design team from 1 to 7."],
  ["2017–2019", "Product designer, Tessel", "Utrecht"],
  ["2015–2017", "Interaction designer, Studio Veld", "Rotterdam"],
];

const CLIENTS = ["Kade", "Polder Health", "Tessel", "Gemeente Rotterdam", "Bolder Bank", "Veldwerk"];

const EXPERIENCE = `
<section id="experience" class="${ANCHOR} border-t border-fg">
  <div class="${WRAP} py-16 md:py-24">
    <div class="mb-10 flex items-baseline justify-between md:mb-16">
      <h2 class="${SECTION_TITLE}"><em>Experience</em></h2>
      <p class="hidden text-muted md:block ${LABEL}">2015 – now</p>
    </div>

    <div class="grid gap-14 lg:grid-cols-12 lg:gap-10">
      <ol class="border-t border-line lg:col-span-8">
        ${ROLES.map(
          ([years, role, place]) => `<li class="grid grid-cols-[88px_1fr] gap-4 border-b border-line py-6 md:grid-cols-[180px_1fr]">
          <p class="pt-1.5 text-muted ${LABEL}">${years}</p>
          <div>
            <h3 class="text-2xl leading-tight md:text-3xl">${role}</h3>
            <p class="mt-1 text-muted">${place}</p>
          </div>
        </li>`,
        ).join("\n        ")}
      </ol>

      <div class="grid content-start gap-12 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1">
        <div>
          <h3 class="border-b border-fg pb-3 ${LABEL}">Clients</h3>
          <ul class="mt-2">
            ${CLIENTS.map((c) => `<li class="border-b border-line py-2.5 font-display text-2xl">${c}</li>`).join("\n            ")}
          </ul>
        </div>
        <div>
          <h3 class="border-b border-fg pb-3 ${LABEL}">Talks</h3>
          <p class="mt-4 font-display text-2xl leading-snug"><em>“Designing for the 40-second user”</em></p>
          <p class="mt-2 text-muted">Design Matters Copenhagen, 2025</p>
        </div>
      </div>
    </div>
  </div>
</section>`;

const QUOTES = [
  {
    cell: "lg:pr-12",
    quote: "“Noor found the problem we'd been designing around for two years, in her first week.”",
    name: "Joris van Dijk",
    role: "CPO, Kade",
  },
  {
    cell: "border-line lg:border-l lg:pl-12",
    quote: "“The handover was the best I've seen. Our engineers still open her Figma file daily.”",
    name: "Amara Mensah",
    role: "Head of Engineering, Tessel",
  },
];

const TESTIMONIALS = `
<section id="testimonials" class="${ANCHOR} border-t border-fg" aria-labelledby="testimonials-heading">
  <div class="${WRAP} py-16 md:py-24">
    <h2 id="testimonials-heading" class="mb-10 text-muted md:mb-14 ${LABEL}">What clients say</h2>
    <div class="grid gap-14 lg:grid-cols-2 lg:gap-0">
      ${QUOTES.map(
        (q) => `<figure class="${q.cell}">
        <blockquote class="font-display text-[32px] leading-[1.1] tracking-[-0.01em] italic md:text-[44px]"><p>${q.quote}</p></blockquote>
        <figcaption class="mt-8 border-t border-line pt-4 text-[17px] tracking-[0.08em] [font-variant-caps:all-small-caps]">${q.name} <span class="text-muted">· ${q.role}</span></figcaption>
      </figure>`,
      ).join("\n      ")}
    </div>
  </div>
</section>`;

/** Links on the accent block: the focus ring switches to the on-accent color so it stays visible. */
const ON_ACCENT_LINK = "focus-visible:outline-on-accent hover:opacity-80";

const SOCIALS = [
  ["https://www.linkedin.com/", "LinkedIn"],
  ["https://dribbble.com/", "Dribbble"],
  ["https://read.cv/", "Read.cv"],
];

const CONTACT = `
<section id="contact" class="${ANCHOR} bg-accent text-on-accent">
  <div class="${WRAP} py-20 md:py-32">
    <p class="mb-8 ${LABEL}">Contact</p>
    <h2 class="max-w-[16ch] font-display text-[44px] leading-[1] tracking-[-0.02em] md:text-[72px]">Have a product people should find <em>easier?</em></h2>
    <a href="mailto:noor@noorhaddad.design" class="mt-12 inline-block border-b-2 border-on-accent pb-2 font-display text-[30px] leading-none break-all transition-opacity sm:text-5xl sm:break-normal md:mt-16 md:text-7xl ${ON_ACCENT_LINK}">noor@noorhaddad.design</a>
    <p class="mt-8 text-[15px] md:text-base">Booking projects from March 2027 · Replies within 1 working day</p>

    <ul class="mt-14 flex flex-wrap gap-x-10 gap-y-4 border-t border-on-accent/40 pt-6 md:mt-20">
      ${SOCIALS.map(([href, text]) => `<li><a href="${href}" target="_blank" class="${LABEL} ${ON_ACCENT_LINK}">${text} <span aria-hidden="true">↗</span></a></li>`).join("\n      ")}
    </ul>
  </div>
</section>`;

const FOOTER = `
<section id="footer" aria-label="Footer" class="bg-bg">
  <footer class="${WRAP} flex flex-col gap-3 py-6 text-[13px] text-muted sm:flex-row sm:items-center sm:justify-between">
    <p>© 2026 Noor Haddad · KvK 81234567 · Rotterdam</p>
    <a href="#top" class="text-fg hover:text-accent">Back to top ↑</a>
  </footer>
</section>`;

export const PORTFOLIO: SiteTemplate = {
  id: "portfolio",
  name: "Portfolio",
  description: "An editorial portfolio with a numbered index of your work, your process and a bold contact block.",
  style: `Editorial design magazine meets architect's portfolio: calm, precise, a bit dry, with one loud accent used sparingly.
- Width: content in mx-auto max-w-[1440px] px-5 md:px-10. Sections divided by a full-width border-t border-fg; content inside divided by 1px border-line rules, like a printed index.
- Type: headings in font-display, normal weight, often with one word in <em> (italic) for emphasis. The name in the hero is a masthead: text-[15vw] lg:text-[14vw] leading-[0.82] tracking-[-0.035em] whitespace-nowrap. Section titles text-4xl md:text-6xl leading-none.
- Labels: font-body text-[12px] font-medium tracking-[0.12em] uppercase, often text-muted. Used for facts, tags, captions and the nav.
- Big outlined numerals for lists of work: font-display text-[104px] md:text-[160px] leading-[0.8] text-transparent [-webkit-text-stroke:1px_var(--site-fg)].
- Buttons: a solid accent block (bg-accent text-on-accent px-7 py-4 text-[15px] font-medium, rounded-theme) or a text link with border-b border-fg pb-1 that turns accent on hover.
- Work rows alternate image left and right on desktop (lg:grid-cols-12, image lg:col-span-7, text lg:col-span-5) and stack on a phone.
- Contact is a full-width bg-accent text-on-accent block with a huge font-display heading and the email as a giant underlined link.`,
  page: {
    title: "Noor Haddad · Independent product designer, Rotterdam",
    description:
      "Noor Haddad is an independent product designer in Rotterdam. 9 years, 30+ shipped products. Booking projects from March 2027.",
  },
  theme: {
    mode: "light",
    accent: "#c9401c",
    colors: { bg: "#f2eee6", surface: "#e8e2d6", fg: "#191714", muted: "#6b655c", line: "#d6cfc2" },
    fonts: { display: "Instrument Serif", body: "Inter Tight" },
    corners: "sharp",
  },
  sections: [
    { name: "Navigation", html: NAVIGATION },
    { name: "Hero", html: HERO },
    { name: "Selected work", html: WORK },
    { name: "Approach", html: APPROACH },
    { name: "Experience", html: EXPERIENCE },
    { name: "Testimonials", html: TESTIMONIALS },
    { name: "Contact", html: CONTACT },
    { name: "Footer", html: FOOTER },
  ],
};
