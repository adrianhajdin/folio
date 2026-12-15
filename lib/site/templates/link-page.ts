import { NO_SCROLLBAR, photo, type SiteTemplate } from "./template";

/**
 * Link page: Bara Bakehouse, a sourdough microbakery (docs/templates/bara-bakehouse.html).
 * One phone-width column: a row of tabs, big link buttons, and this week's
 * bake as a price ticket torn from a pad.
 *
 * The design wraps the whole page in one card on a desktop. A site has no
 * wrapper around its sections, so every section is the column itself: each
 * draws the card's side lines, the first one its rounded top and the last one
 * its rounded bottom and shadow.
 */

const COLUMN = "mx-auto max-w-[28rem]";
/** The card's left and right edge, from 768px up. */
const SIDES = "md:shadow-[1px_0_var(--site-line),-1px_0_var(--site-line)]";
/** A section in the middle of the column. */
const BLOCK = `${COLUMN} scroll-mt-20 bg-bg px-4 sm:px-5 ${SIDES}`;
const PILL = "inline-flex items-center rounded-full border border-line bg-surface hover:border-fg";
const CARD = "rounded-theme border border-line bg-surface";
const TITLE = "text-[26px] leading-tight";

const TAB_LINKS = [
  ["#links", "Links"],
  ["#this-week", "This week"],
  ["#find-us", "Find us"],
  ["#classes", "Classes"],
];

const TABS = `
<section id="tabs" aria-label="Page sections" class="${COLUMN} sticky top-0 z-50 border-b border-line bg-bg/95 backdrop-blur md:mt-10 md:rounded-t-[28px] md:border-b-0 md:ring-1 md:ring-line">
  <nav class="overflow-x-auto ${NO_SCROLLBAR}">
    <ul class="mx-auto flex w-max gap-2 px-4 py-3">
      ${TAB_LINKS.map(([href, text]) => `<li><a href="${href}" class="${PILL} min-h-10 px-4 text-sm font-medium">${text}</a></li>`).join("\n      ")}
    </ul>
  </nav>
</section>`;

const HEADER = `
<section id="top" class="${BLOCK} pt-10 pb-8 text-center">
  ${photo(
    "link-page-avatar.webp",
    "A flour-dusted sourdough loaf with an ear of wheat laid across it",
    "mx-auto size-24 rounded-full bg-line object-cover ring-2 ring-accent ring-offset-4 ring-offset-bg",
  )}
  <h1 class="mt-6 text-[36px] leading-[1.05]">Bara Bakehouse</h1>
  <p class="mx-auto mt-3 max-w-[30ch] text-[17px] leading-snug">Sourdough, rye and cardamom buns, baked in a Leith garage since 2019.</p>
  <p class="mt-3 text-sm text-muted"><span aria-hidden="true">📍</span> Leith, Edinburgh · Fri &amp; Sat only</p>
</section>`;

const LINK_ROW = "flex min-h-16 items-center gap-4 rounded-full px-5 py-3";

const LINK_LIST = [
  ["#classes", "🧑‍🍳", "Book a sourdough class", "Sun 24 Jan · 2 places left"],
  ["mailto:hello@bara.example", "☕", "Wholesale for cafés", "Daily loaves for 9 cafés across Edinburgh"],
  ["https://bara.example/newsletter", "✉️", "Get the Monday bake list by email", "Goes out at 9am when preorders open"],
  ["https://bara.example/gift", "🎁", "Gift a Bake-day box", "£18, collect or local delivery"],
];

const blank = (href: string) => (href.startsWith("http") ? ` target="_blank"` : "");

const LINKS = `
<section id="links" class="${BLOCK} pb-10" aria-labelledby="links-heading">
  <h2 id="links-heading" class="sr-only">Links</h2>
  <ul class="grid gap-3">
    <li>
      <a href="https://bara.example/preorder" target="_blank" class="${LINK_ROW} bg-accent text-on-accent shadow-[0_8px_20px_-10px_rgb(0_0_0/0.4)] transition hover:brightness-95">
        <span class="shrink-0 text-xl" aria-hidden="true">🥖</span>
        <span class="min-w-0">
          <span class="block font-bold">Preorder this week's bake</span>
          <span class="block text-[13px] leading-snug">Closes Thursday 8pm · usually sells out by Wednesday</span>
        </span>
      </a>
    </li>
    ${LINK_LIST.map(
      ([href, icon, title, detail]) => `<li>
      <a href="${href}"${blank(href)} class="${LINK_ROW} border border-line bg-surface transition-colors hover:border-fg">
        <span class="shrink-0 text-xl" aria-hidden="true">${icon}</span>
        <span class="min-w-0">
          <span class="block font-bold">${title}</span>
          <span class="block text-[13px] leading-snug text-muted">${detail}</span>
        </span>
      </a>
    </li>`,
    ).join("\n    ")}
  </ul>
</section>`;

/** The dotted line between an item and its price. */
const LEADER = `<span class="min-w-6 flex-auto -translate-y-[0.3em] border-b-2 border-dotted border-line" aria-hidden="true"></span>`;
const PRICE = "font-bold tabular-nums";
/** The ticket's perforated top edge: a row of half circles in the page color. */
const TICKET_EDGE =
  "h-2.5 bg-[radial-gradient(circle_at_8px_-2px,var(--site-bg)_6px,transparent_6.5px)] bg-size-[16px_10px] bg-repeat-x";

const BAKE = [
  ["Country sourdough", "£5.50"],
  ["Seeded rye", "£6.00"],
  [`Cardamom buns <span class="text-sm text-muted">(pack of 4)</span>`, "£9.50"],
];

const THIS_WEEK = `
<section id="this-week" class="${BLOCK} pb-12">
  <div class="relative -rotate-[0.4deg] rounded-b-theme bg-surface shadow-[0_12px_30px_-18px_rgb(0_0_0/0.35)]">
    <div class="${TICKET_EDGE}" aria-hidden="true"></div>
    <div class="mx-4 border-t-2 border-dashed border-line"></div>

    <div class="px-5 pt-6 pb-7 sm:px-6">
      <p class="absolute top-5 right-4 -rotate-6 rounded-md border-2 border-accent px-2.5 py-1 font-body text-[13px] font-bold tracking-[0.12em] text-accent uppercase" aria-hidden="true">Bake No. 312</p>

      <h2 class="${TITLE} pr-28">This week's bake</h2>
      <p class="mt-1 text-sm text-muted">Bake No. 312 · 18–19 December</p>

      <ul class="mt-6 grid gap-3.5 text-[16px]">
        ${BAKE.map(([item, price]) => `<li class="flex items-baseline gap-2"><span>${item}</span>${LEADER}<span class="${PRICE}">${price}</span></li>`).join("\n        ")}
        <li class="flex items-baseline gap-2 text-muted">
          <span class="line-through decoration-muted">Brown butter cookies <span class="text-sm">(pack of 3)</span></span>
          ${LEADER}
          <span class="shrink-0 -rotate-3 rounded border border-muted px-1.5 text-[11px] font-bold tracking-[0.1em] uppercase no-underline">Sold out</span>
          <span class="line-through tabular-nums"><span class="sr-only">was </span>£6.00</span>
        </li>
        <li class="flex items-baseline gap-2 border-t border-line pt-3.5">
          <span><span class="font-bold">Bake-day box</span><span class="block text-sm leading-snug text-muted">A loaf, 4 buns and a jar of rhubarb jam</span></span>${LEADER}<span class="${PRICE}">£18.00</span>
        </li>
      </ul>

      <div class="mt-7 flex items-center justify-between gap-4 border-t-2 border-dashed border-line pt-5">
        <p class="text-sm leading-snug font-medium">Preorder by<br>Thursday 8pm</p>
        <a href="https://bara.example/preorder" target="_blank" class="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-accent px-6 font-bold text-on-accent transition hover:brightness-95">Preorder now</a>
      </div>
    </div>
  </div>

  ${photo(
    "link-page-loaves.webp",
    "Three crusty loaves, one covered in seeds, on a dark floured table with ears of wheat",
    "mt-6 aspect-[16/10] w-full rounded-theme bg-line object-cover",
  )}
</section>`;

const PLACES = [
  {
    day: "Friday",
    place: "Bakery door",
    address: "7 Coburg Lane, Leith EH6 6ET",
    hours: "4–7pm",
    map: "https://maps.google.com/?q=7+Coburg+Lane,+Leith,+Edinburgh+EH6+6ET",
    to: "the bakery",
  },
  {
    day: "Saturday",
    place: "Leith Market",
    address: "Dock Place, stall 14",
    hours: "10am–4pm",
    map: "https://maps.google.com/?q=Dock+Place,+Leith,+Edinburgh",
    to: "Leith Market",
  },
];

const FIND_US = `
<section id="find-us" class="${BLOCK} pb-12">
  <h2 class="${TITLE}">Find us</h2>
  <div class="mt-5 grid gap-3 min-[400px]:grid-cols-2">
    ${PLACES.map(
      (p) => `<div class="${CARD} flex flex-col p-5">
      <h3 class="text-lg leading-snug">${p.day}<span class="mt-0.5 block font-body text-sm font-bold text-muted">${p.place}</span></h3>
      <p class="mt-3 text-[15px] leading-snug">${p.address}</p>
      <p class="mt-1 text-[15px] font-bold">${p.hours}</p>
      <a href="${p.map}" target="_blank" class="mt-auto inline-flex min-h-12 items-center pt-4 font-bold text-accent underline decoration-2 underline-offset-4 hover:no-underline">Directions <span aria-hidden="true" class="ml-1">→</span><span class="sr-only"> to ${p.to}</span></a>
    </div>`,
    ).join("\n    ")}
  </div>
  <p class="mt-4 text-center text-sm text-muted">Card or cash. Bring a bag, we'll bring the bread.</p>
</section>`;

const CLASSES = `
<section id="classes" class="${BLOCK} pb-12">
  <div class="${CARD} overflow-hidden">
    ${photo("link-page-class.webp", "Two people cooking together at a wooden kitchen counter", "aspect-[3/2] w-full bg-line object-cover")}
    <div class="p-5 sm:p-6">
      <p class="inline-flex items-center rounded-full bg-accent px-3 py-1 text-[13px] font-bold text-on-accent">6 places · 2 left</p>
      <h2 class="mt-4 ${TITLE}">Sourdough from scratch</h2>
      <p class="mt-2 text-[15px] font-bold">Sun 24 January 2027 · 9am–1pm · £65</p>
      <p class="mt-3 text-[15px] leading-relaxed text-muted">Mix, shape and bake your own loaf, and take home a jar of Bara's 7-year-old starter, Morag.</p>
      <a href="https://bara.example/classes" target="_blank" class="mt-6 inline-flex min-h-12 w-full items-center justify-center rounded-full border-2 border-fg px-6 font-bold transition-colors hover:bg-fg hover:text-surface">Book a place</a>
    </div>
  </div>
</section>`;

const QUOTE = "font-display text-[19px] leading-snug italic";

const REVIEWS = `
<section id="reviews" class="${BLOCK} pb-12" aria-labelledby="reviews-heading">
  <h2 id="reviews-heading" class="sr-only">What people say</h2>
  <div class="grid gap-6 text-center">
    <figure>
      <blockquote class="${QUOTE}"><p>“The cardamom buns are the reason I get up on Saturdays.”</p></blockquote>
      <figcaption class="mt-2 text-sm text-muted">Fiona, Leith</figcaption>
    </figure>
    <div class="mx-auto w-10 border-t border-line" aria-hidden="true"></div>
    <figure>
      <blockquote class="${QUOTE}"><p>“Best rye in Edinburgh, and I'm Danish.”</p></blockquote>
      <figcaption class="mt-2 text-sm text-muted">Mads, Portobello</figcaption>
    </figure>
  </div>
</section>`;

const SOCIAL = `${PILL} min-h-12 gap-1.5 px-4 text-sm font-bold`;

const FOOTER = `
<section id="footer" aria-label="Footer" class="${COLUMN} border-t border-line bg-bg px-4 py-8 text-center md:mb-10 md:rounded-b-[28px] md:border-t-0 md:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.25)] md:ring-1 md:ring-line">
  <footer>
    <ul class="flex flex-wrap justify-center gap-2">
      <li><a href="https://www.instagram.com/barabakehouse/" target="_blank" class="${SOCIAL}"><span aria-hidden="true">📷</span> @barabakehouse</a></li>
      <li><a href="https://www.tiktok.com/" target="_blank" class="${SOCIAL}"><span aria-hidden="true">🎵</span> TikTok</a></li>
      <li><a href="mailto:hello@bara.example" class="${SOCIAL}"><span aria-hidden="true">✉️</span> Email</a></li>
    </ul>
    <p class="mt-6 text-sm leading-relaxed text-muted">Bara Bakehouse · 7 Coburg Lane, Leith · Baked by Ailsa Brodie</p>
    <p class="mt-1 text-sm text-muted">© 2026</p>
  </footer>
</section>`;

export const LINK_PAGE: SiteTemplate = {
  id: "link_page",
  name: "Link page",
  description: "A warm, phone-first page of links with this week's menu as a price ticket, hours and a class to book.",
  style: `A warm link-in-bio page that feels handmade but is neatly typeset. One phone-width column.
- Width: every section is the column itself: mx-auto max-w-[28rem] px-4 sm:px-5 bg-bg, with md:shadow-[1px_0_var(--site-line),-1px_0_var(--site-line)] for the card's side edges. The first section adds md:mt-10 md:rounded-t-[28px] md:ring-1 md:ring-line; the last adds md:mb-10 md:rounded-b-[28px] md:ring-1 md:ring-line and md:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.25)]. Sections end with pb-10 or pb-12.
- Type: headings in font-display, normal weight (h1 text-[36px] leading-[1.05], section headings text-[26px] leading-tight); body in font-body, details in text-[13px] or text-sm text-muted.
- Top: a sticky row of pill tabs (rounded-full border border-line bg-surface min-h-10 px-4 text-sm), then a centred header with a round photo or initials (size-24 rounded-full ring-2 ring-accent ring-offset-4 ring-offset-bg), the name and a one-line pitch.
- Links: full pills, min-h-16 px-5 py-3 rounded-full, each with a small emoji, a bold title and a one-line detail under it. The most important link is bg-accent text-on-accent with a soft shadow; the rest are border border-line bg-surface.
- Signature detail, a paper ticket: a bg-surface card, slightly rotated (-rotate-[0.4deg]), with a perforated top edge (h-2.5 bg-[radial-gradient(circle_at_8px_-2px,var(--site-bg)_6px,transparent_6.5px)] bg-size-[16px_10px] bg-repeat-x), dashed border-line dividers, a rotated accent stamp in the corner, and list rows with dotted leaders between the item and its value (a span with flex-auto border-b-2 border-dotted border-line).
- Cards: rounded-theme border border-line bg-surface p-5. Quotes are centred font-display italic. The footer has small pill links.`,
  page: {
    title: "Bara Bakehouse · Sourdough microbakery in Leith, Edinburgh",
    description:
      "Sourdough, rye and cardamom buns, baked in a Leith garage since 2019. Preorder this week's bake, collect Friday or Saturday.",
  },
  theme: {
    mode: "light",
    accent: "#c8452c",
    colors: { bg: "#f7f1e6", surface: "#fffdf8", fg: "#2e2119", muted: "#7a6a5c", line: "#e3d8c6" },
    fonts: { display: "Young Serif", body: "Karla" },
    corners: "soft",
  },
  sections: [
    { name: "Tabs", html: TABS },
    { name: "Header", html: HEADER },
    { name: "Links", html: LINKS },
    { name: "This week", html: THIS_WEEK },
    { name: "Find us", html: FIND_US },
    { name: "Classes", html: CLASSES },
    { name: "Reviews", html: REVIEWS },
    { name: "Footer", html: FOOTER },
  ],
};
