import { NO_SCROLLBAR, photo, type SiteTemplate } from "./template";

/**
 * Landing page: the Tilde Scale, a coffee scale (docs/templates/tilde-scale.html).
 * A dark, warm product page built around the scale's own display: copper mono
 * readouts in glowing panels.
 *
 * Two things differ from the design because the site format has no such tags:
 * the spec table is a list of rows, and the FAQ shows every answer instead of
 * opening them one at a time (`<details>` is not allowed).
 */

const WRAP = "mx-auto max-w-[1280px] px-5 md:px-8";
/** Keeps a section's heading clear of the sticky navigation when a menu link jumps to it. */
const ANCHOR = "scroll-mt-32 md:scroll-mt-20";
/** The scale's display: a black panel with a faint copper glow from inside. */
const PANEL =
  "rounded-theme border border-line bg-black bg-radial-[120%_90%_at_50%_0%] from-accent/9 to-transparent to-60% inset-shadow-[0_0_60px_color-mix(in_oklab,var(--site-accent)_12%,transparent),0_1px_0_rgb(255_255_255/0.06)] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)]";
/** Glowing copper digits on a panel. */
const READOUT =
  "font-mono tracking-[-0.02em] text-accent tabular-nums text-shadow-[0_0_24px_color-mix(in_oklab,var(--site-accent)_45%,transparent)]";
const NUM = "font-mono tabular-nums";
const PANEL_CAPTION = `flex items-center justify-between text-[11px] tracking-[0.14em] text-muted uppercase sm:text-xs ${NUM}`;
const EYEBROW = "text-sm font-medium text-accent";
const TITLE = "mt-3 text-4xl leading-[1] font-bold tracking-[-0.04em] md:text-6xl";
const CARD = "rounded-theme border border-line bg-surface";
const BUTTON = "inline-flex items-center justify-center rounded-theme font-semibold transition-colors";
const PRIMARY = `${BUTTON} bg-accent text-on-accent hover:bg-fg hover:text-bg`;
const WORDMARK = `<a href="#hero" class="font-display text-2xl font-extrabold tracking-[-0.03em]"><span class="text-accent" aria-hidden="true">~</span> Tilde</a>`;

const NAV_LINKS = [
  ["#brew", "Brew"],
  ["#design", "Design"],
  ["#specs", "Specs"],
  ["#reviews", "Reviews"],
  ["#faq", "FAQ"],
];

const NAVIGATION = `
<section id="nav" aria-label="Site navigation" class="sticky top-0 z-50 border-b border-line bg-bg/95 backdrop-blur">
  <nav class="${WRAP}">
    <div class="flex h-16 items-center justify-between gap-4">
      ${WORDMARK}
      <ul class="hidden items-center gap-8 text-[15px] md:flex">
        ${NAV_LINKS.map(([href, text]) => `<li><a href="${href}" class="text-muted transition-colors hover:text-fg">${text}</a></li>`).join("\n        ")}
      </ul>
      <a href="#buy" class="${PRIMARY} px-4 py-2.5 text-[15px] whitespace-nowrap">Buy — <span class="ml-1 ${NUM}">A$189</span></a>
    </div>
    <div class="-mx-5 overflow-x-auto border-t border-line px-5 md:hidden ${NO_SCROLLBAR}">
      <ul class="flex h-11 items-center gap-6 text-[15px] whitespace-nowrap">
        ${NAV_LINKS.map(([href, text]) => `<li><a href="${href}" class="text-muted hover:text-fg">${text}</a></li>`).join("\n        ")}
      </ul>
    </div>
  </nav>
</section>`;

const HERO = `
<section id="hero" class="${ANCHOR}">
  <div class="${WRAP} pt-12 pb-16 md:pt-20 md:pb-24">
    <p class="inline-flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[13px] text-muted">
      <span class="size-1.5 rounded-full bg-accent" aria-hidden="true"></span>
      Batch 3 · Ships 12 January 2027
    </p>
    <h1 class="mt-6 max-w-[14ch] text-[44px] leading-[0.95] font-extrabold tracking-[-0.045em] sm:text-6xl lg:text-[88px]">Weigh the coffee. <span class="text-muted">Not the decision.</span></h1>
    <p class="mt-6 max-w-[52ch] text-lg leading-relaxed text-muted md:text-xl">A 0.1 g coffee scale with a timer that starts itself, 32 hours of battery and an aluminium top that lasts longer than your grinder.</p>

    <div class="mt-10 grid gap-6 md:mt-14 lg:grid-cols-12 lg:gap-8">
      <div class="flex flex-col lg:col-span-8">
        <div class="${PANEL} p-5 sm:p-8 md:p-10">
          <p class="sr-only">The scale's display mid-brew: 18.0 grams, 2 minutes 47 seconds.</p>
          <div class="${PANEL_CAPTION}" aria-hidden="true">
            <span>Pour-over · 1:16</span>
            <span class="flex items-center gap-2">Timer <span class="size-1.5 rounded-full bg-accent motion-safe:animate-pulse"></span></span>
          </div>
          <p class="${READOUT} mt-6 flex items-baseline justify-between gap-4 text-[clamp(2.75rem,14vw,7.5rem)] leading-none whitespace-nowrap md:mt-10 lg:text-[clamp(4rem,8.6vw,7.5rem)]" aria-hidden="true">
            <span>18.0<span class="ml-2 align-baseline text-[0.4em]">g</span></span>
            <span>2:47</span>
          </p>
          <div class="${PANEL_CAPTION} mt-6 md:mt-10" aria-hidden="true">
            <span>Target 288 g</span>
            <span>Batt 87%</span>
          </div>
        </div>

        <div class="mt-8 flex flex-col gap-3 sm:flex-row">
          <a href="#buy" class="${PRIMARY} px-6 py-4">Reserve yours — <span class="ml-1 ${NUM}">A$189</span></a>
          <a href="#specs" class="${BUTTON} border border-line px-6 py-4 text-fg hover:border-muted">See the specs</a>
        </div>
        <p class="mt-5 text-[15px] text-muted"><span class="text-accent" aria-hidden="true">★</span> <span class="${NUM}">4.9</span> from <span class="${NUM}">684</span> reviews · Free shipping in Australia</p>
      </div>

      <figure class="order-first lg:order-none lg:col-span-4">
        ${photo(
          "landing-page-hero.webp",
          "A glass of iced coffee with milk swirling through it, on a counter in warm light",
          "h-72 w-full rounded-theme border border-line bg-surface object-cover sm:h-96 lg:h-full",
        )}
      </figure>
    </div>
  </div>
</section>`;

const PROOF = [
  ["border-b border-line py-7 pr-4 lg:border-b-0", "0.1 g", "resolution"],
  ["border-b border-l border-line py-7 pl-5 lg:border-b-0", "20 ms", "response"],
  ["border-line py-7 pr-4 lg:border-l lg:pl-5", "32 h", "battery"],
  ["border-l border-line py-7 pl-5", "2,100", "scales brewing daily"],
];

const PROOF_STRIP = `
<section id="proof" aria-label="Key numbers" class="border-y border-line bg-surface">
  <ul class="${WRAP} grid grid-cols-2 lg:grid-cols-4">
    ${PROOF.map(
      ([cell, value, label]) => `<li class="${cell}">
      <p class="text-3xl text-accent md:text-4xl ${NUM}">${value}</p>
      <p class="mt-1 text-sm text-muted">${label}</p>
    </li>`,
    ).join("\n    ")}
  </ul>
</section>`;

const MODES = [
  {
    readout: "1:16",
    size: "text-5xl",
    name: "Pour-over",
    text: "Shows your ratio live as you pour. The timer starts at the first drop.",
  },
  {
    readout: "36.4 g · 0:28",
    size: "text-[34px] whitespace-nowrap sm:text-5xl md:text-[34px] lg:text-[44px]",
    name: "Espresso",
    text: "Starts on flow, stops when you lift the cup. Fits under any portafilter.",
  },
  { readout: "0.0 g", size: "text-5xl", name: "Free", text: "Just a scale. Tares in 20 ms, weighs up to 2 kg." },
];

const BREW = `
<section id="brew" class="${ANCHOR}">
  <div class="${WRAP} py-20 md:py-28">
    <p class="${EYEBROW}">Brew modes</p>
    <h2 class="${TITLE}">Three modes. No menus.</h2>

    <div class="mt-12 grid gap-5 md:grid-cols-3">
      ${MODES.map(
        (m) => `<div class="${CARD} flex flex-col p-5">
        <div class="${PANEL} px-5 py-7" aria-hidden="true">
          <p class="${READOUT} ${m.size} leading-none">${m.readout}</p>
        </div>
        <h3 class="mt-6 text-2xl font-bold tracking-[-0.03em]">${m.name}</h3>
        <p class="mt-2 leading-relaxed text-muted">${m.text}</p>
      </div>`,
      ).join("\n      ")}
    </div>
  </div>
</section>`;

const CALLOUT_LEFT = "border-t border-line pt-4 lg:border-t-0 lg:border-r lg:border-accent lg:pt-0 lg:pr-6";
const CALLOUT_RIGHT = "border-t border-line pt-4 lg:border-t-0 lg:border-l lg:border-accent lg:pt-0 lg:pl-6";
const CALLOUTS = "grid gap-4 sm:grid-cols-2 lg:row-span-2 lg:row-start-1 lg:grid-cols-1 lg:gap-16";
const callout = (cell: string, number: string, text: string) => `<li class="${cell}">
          <p class="text-sm text-accent ${NUM}">${number}</p>
          <p class="mt-1 font-medium">${text}</p>
        </li>`;

const DESIGN = `
<section id="design" class="${ANCHOR} border-t border-line">
  <div class="${WRAP} py-20 md:py-28">
    <p class="${EYEBROW}">Design</p>
    <h2 class="${TITLE} max-w-[18ch]">Built for a wet counter, not a showroom.</h2>

    <div class="mt-12 grid gap-8 lg:grid-cols-[1fr_minmax(0,1.6fr)_1fr] lg:items-center">
      <figure class="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        ${photo(
          "landing-page-design.webp",
          "Three hands bringing two flat whites and an iced black coffee together over a wooden table",
          "aspect-[4/3] w-full rounded-theme border border-line bg-surface object-cover",
        )}
      </figure>
      <ul class="${CALLOUTS} lg:col-start-1 lg:text-right">
        ${callout(CALLOUT_LEFT, "01", "Anodised aluminium top, wipes clean")}
        ${callout(CALLOUT_LEFT, "02", "Silicone heat pad, removable")}
      </ul>
      <ul class="${CALLOUTS} lg:col-start-3">
        ${callout(CALLOUT_RIGHT, "03", `<span class="${NUM}">14 mm</span> thin, slides under a drip tray`)}
        ${callout(CALLOUT_RIGHT, "04", `USB-C, charges in <span class="${NUM}">90</span> minutes`)}
      </ul>
    </div>

    <div class="mt-20 grid gap-8 md:mt-28 md:grid-cols-12 md:items-center">
      <figure class="md:col-span-4">
        ${photo(
          "landing-page-workshop.webp",
          "A cordless drill lying on a dusty workshop floor",
          "aspect-[4/3] w-full rounded-theme border border-line bg-surface object-cover",
        )}
      </figure>
      <div class="md:col-span-7 md:col-start-6">
        <p class="font-display text-2xl leading-[1.3] tracking-[-0.02em] md:text-[32px]">Mei Lin designed it after her third scale died of a spilled V60. Sam wrote the firmware on the train between Fitzroy and Footscray. Every unit is calibrated by hand in our studio before it ships.</p>
        <p class="mt-6 text-muted">— Mei Lin &amp; Sam, Tilde Instruments</p>
      </div>
    </div>
  </div>
</section>`;

const SPEC_PANELS = [
  ["Resolution", "0.1 g"],
  ["Capacity", "2 kg"],
  ["Response", "20 ms"],
  ["Battery", "32 h"],
  ["Square", "140 mm"],
  ["Thin", "14 mm"],
  ["Weight", "410 g"],
  ["Splash resistance", "IPX5"],
];

const SPEC_ROWS = [
  ["Materials", "Anodised 6061 aluminium, ABS base, silicone pad"],
  ["Charging", "USB-C, cable included"],
  ["Units", "g, oz, ml"],
  ["Calibration", `<span class="${NUM}">100 g</span> weight included`],
  ["Warranty", `<span class="${NUM}">2</span> years`],
];

const SPECS = `
<section id="specs" class="${ANCHOR} border-t border-line bg-surface">
  <div class="${WRAP} py-20 md:py-28">
    <p class="${EYEBROW}">Specs</p>
    <h2 class="${TITLE}">The numbers, all of them.</h2>

    <ul class="mt-12 grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
      ${SPEC_PANELS.map(
        ([label, value]) => `<li class="${PANEL} flex flex-col-reverse justify-end gap-3 p-5 md:p-7">
        <p class="text-sm text-muted">${label}</p>
        <p class="${READOUT} text-[32px] leading-none sm:text-5xl">${value}</p>
      </li>`,
      ).join("\n      ")}
    </ul>

    <div class="mt-14 max-w-3xl">
      <h3 class="text-xl font-bold tracking-[-0.02em]">Details</h3>
      <ul class="mt-4 border-b border-line text-[15px]">
        ${SPEC_ROWS.map(
          ([name, value]) => `<li class="grid grid-cols-3 border-t border-line py-4">
          <p class="pr-6 font-medium">${name}</p>
          <p class="col-span-2 text-muted">${value}</p>
        </li>`,
        ).join("\n        ")}
      </ul>
    </div>
  </div>
</section>`;

const REVIEW_LIST = [
  ["“Replaced a scale that cost twice as much. The auto-timer alone is worth it.”", "Dana K.", "Home barista, Brisbane"],
  [
    "“We put two on the bar at our café. They've survived eight months of spills.”",
    "Rafael Ortiz",
    "Owner, Small Batch Roasting, Wellington",
  ],
  ["“Ratio mode changed how I brew. I stopped guessing.”", "Hannah Lee", "Seoul"],
];

const REVIEWS = `
<section id="reviews" class="${ANCHOR} border-t border-line">
  <div class="${WRAP} py-20 md:py-28">
    <div class="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        <p class="${EYEBROW}">Reviews</p>
        <h2 class="${TITLE} max-w-[16ch]">From people who weigh everything.</h2>
      </div>
      <p class="text-muted"><span class="text-2xl text-fg ${NUM}">4.9</span> / 5 · <span class="${NUM}">684</span> reviews</p>
    </div>

    <div class="mt-12 grid gap-5 md:grid-cols-3">
      ${REVIEW_LIST.map(
        ([quote, name, detail]) => `<figure class="${CARD} flex flex-col p-7">
        <p class="tracking-[0.2em] text-accent" aria-hidden="true">★★★★★</p><p class="sr-only">Rated 5 out of 5</p>
        <blockquote class="mt-5 flex-1 text-lg leading-relaxed"><p>${quote}</p></blockquote>
        <figcaption class="mt-6 border-t border-line pt-5">
          <span class="font-semibold">${name}</span>
          <span class="mt-0.5 block text-sm text-muted">${detail}</span>
        </figcaption>
      </figure>`,
      ).join("\n      ")}
    </div>
  </div>
</section>`;

const BUY = `
<section id="buy" class="${ANCHOR}">
  <div class="${WRAP} pb-20 md:pb-28">
    <div class="${CARD} grid overflow-hidden lg:grid-cols-2">
      <figure class="bg-bg">
        ${photo(
          "landing-page-box.webp",
          "Red and black paper bags laid out on a dark surface",
          "h-72 w-full object-cover sm:h-96 lg:h-full",
        )}
      </figure>
      <div class="flex flex-col p-6 sm:p-10 lg:p-14">
        <h2 class="text-3xl font-bold tracking-[-0.03em] md:text-4xl">Tilde Scale</h2>
        <p class="mt-3 text-6xl tracking-[-0.03em] text-fg md:text-7xl ${NUM}">A$189</p>

        <div class="mt-8">
          <div class="flex justify-between text-sm">
            <p><span class="text-accent ${NUM}">742</span> of <span class="${NUM}">1,200</span> reserved</p>
            <p class="text-muted">Batch 3</p>
          </div>
          <div class="mt-3 h-2 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div class="h-full w-[62%] rounded-full bg-accent shadow-[0_0_16px_var(--site-accent)]"></div>
          </div>
        </div>

        <p class="mt-8 leading-relaxed"><span class="text-muted">In the box:</span> scale, heat pad, USB-C cable, <span class="${NUM}">100 g</span> calibration weight</p>
        <p class="mt-3 text-[15px] leading-relaxed text-muted">Free shipping in Australia · <span class="${NUM}">A$24</span> worldwide · 2-year warranty · 30-day returns</p>

        <a href="https://tilde.example/checkout" target="_blank" class="${PRIMARY} mt-10 w-full px-6 py-4 text-lg lg:mt-auto">Reserve from batch 3</a>
        <p class="mt-3 text-center text-sm text-muted">You're charged when your scale ships.</p>
      </div>
    </div>
  </div>
</section>`;

const QUESTIONS = [
  [
    "Does it work with espresso?",
    `Yes. At <span class="${NUM}">140 mm</span> square and <span class="${NUM}">14 mm</span> thin it fits under portafilters, and Espresso mode starts the timer on flow.`,
  ],
  [
    "How accurate is it?",
    `<span class="${NUM}">0.1 g</span> up to <span class="${NUM}">2 kg</span>. Each unit is checked against a <span class="${NUM}">100 g</span> reference weight before it ships.`,
  ],
  [
    "When will I get mine?",
    "Batch 3 ships on 12 January 2027. Australian orders arrive in 2–4 working days, international orders in 5–10.",
  ],
  ["Can I use it in ounces?", "Yes: grams, ounces and millilitres."],
  ["What if I don't like it?", "Send it back within 30 days for a full refund. We pay return shipping in Australia."],
];

const FAQ = `
<section id="faq" class="${ANCHOR} border-t border-line">
  <div class="${WRAP} grid gap-10 py-20 md:py-28 lg:grid-cols-12">
    <div class="lg:col-span-4">
      <p class="${EYEBROW}">FAQ</p>
      <h2 class="mt-3 text-4xl leading-[1] font-bold tracking-[-0.04em] md:text-5xl">Questions, answered.</h2>
    </div>
    <div class="border-t border-line lg:col-span-8">
      ${QUESTIONS.map(
        ([question, answer]) => `<div class="border-b border-line py-6">
        <h3 class="text-lg font-semibold tracking-[-0.02em] md:text-xl">${question}</h3>
        <p class="mt-4 max-w-[60ch] leading-relaxed text-muted">${answer}</p>
      </div>`,
      ).join("\n      ")}
    </div>
  </div>
</section>`;

const FOOTER = `
<section id="footer" aria-label="Footer" class="border-t border-line bg-surface">
  <footer class="${WRAP} grid gap-8 py-12 md:grid-cols-[auto_1fr_auto] md:items-center">
    ${WORDMARK}
    <p class="text-sm leading-relaxed text-muted md:text-center">Tilde Instruments Pty Ltd · 14 Kerr Street, Fitzroy VIC 3065 · ABN <span class="${NUM}">51 824 753 556</span></p>
    <ul class="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <li><a href="https://www.instagram.com/" target="_blank" class="hover:text-accent">Instagram</a></li>
      <li><a href="https://tilde.example/newsletter" target="_blank" class="hover:text-accent">Newsletter</a></li>
      <li><a href="mailto:hello@tilde.example" class="hover:text-accent">hello@tilde.example</a></li>
      <li class="text-muted">© 2026</li>
    </ul>
  </footer>
</section>`;

export const LANDING_PAGE: SiteTemplate = {
  id: "landing_page",
  name: "Landing page",
  description: "A dark product page with a big hero readout, spec panels, reviews, a buy card and an FAQ.",
  style: `A cult hardware product page: dark, warm, tactile and a little nerdy. Precise and calm, never shouty.
- Width: content in mx-auto max-w-[1280px] px-5 md:px-8. Sections py-20 md:py-28, separated by border-t border-line; alternate sections on bg-surface.
- Type: headings in font-display, bold or extrabold with tight tracking. Hero h1 text-[44px] sm:text-6xl lg:text-[88px] leading-[0.95] tracking-[-0.045em], with the second half of the sentence in text-muted. Section titles text-4xl md:text-6xl font-bold tracking-[-0.04em] leading-[1], under a small eyebrow (text-sm font-medium text-accent).
- Numbers (specs, prices, counts, times) always in font-mono tabular-nums.
- Signature detail, a glowing display panel: rounded-theme border border-line bg-black bg-radial-[120%_90%_at_50%_0%] from-accent/9 to-transparent to-60% inset-shadow-[0_0_60px_color-mix(in_oklab,var(--site-accent)_12%,transparent),0_1px_0_rgb(255_255_255/0.06)] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.8)], holding big readout digits in font-mono text-accent text-shadow-[0_0_24px_color-mix(in_oklab,var(--site-accent)_45%,transparent)]. The hero is built around one huge readout; key numbers repeat as a grid of smaller panels.
- Cards: rounded-theme border border-line bg-surface p-5 to p-7. Buttons: rounded-theme bg-accent text-on-accent font-semibold px-6 py-4, hover:bg-fg hover:text-bg; secondary buttons border border-line.
- A proof strip of four big mono numbers divided by vertical border-line rules, and a buy card split in two with a progress bar (h-2 rounded-full bg-line with an accent fill).`,
  page: {
    title: "Tilde Scale · A 0.1 g coffee scale from Fitzroy, Melbourne",
    description:
      "A 0.1 g coffee scale with a timer that starts itself, 32 hours of battery and an aluminium top. A$189. Batch 3 ships 12 January 2027.",
  },
  theme: {
    mode: "dark",
    accent: "#d9823b",
    colors: { bg: "#17120f", surface: "#221b16", fg: "#f1e7d8", muted: "#a8998a", line: "#3a2f27" },
    fonts: { display: "Bricolage Grotesque", body: "DM Sans" },
    corners: "soft",
  },
  sections: [
    { name: "Navigation", html: NAVIGATION },
    { name: "Hero", html: HERO },
    { name: "Key numbers", html: PROOF_STRIP },
    { name: "Brew modes", html: BREW },
    { name: "Design", html: DESIGN },
    { name: "Specs", html: SPECS },
    { name: "Reviews", html: REVIEWS },
    { name: "Buy", html: BUY },
    { name: "FAQ", html: FAQ },
    { name: "Footer", html: FOOTER },
  ],
};
