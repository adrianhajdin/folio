# Template design prompts

Three prompts for designing Folio's starting templates in Claude on the web: Portfolio, Landing page and Link page. Paste one prompt per conversation. Each prompt stands on its own.

Every prompt asks for the same build setup, so the results map straight onto Folio's site format:

- Tailwind v4 from the CDN, with the colors named the way Folio's themes name them (`bg`, `surface`, `fg`, `muted`, `line`, `accent`, `on-accent`) and two fonts (`display`, `body`). The fonts all come from Folio's font allowlist (`lib/site/fonts.ts`).
- Each section is one top-level `<section>` with an `id` and a name comment, so it can be split into Folio sections.
- No forms, since Folio strips them. Signups and orders are plain links.

---

## 1. Portfolio: Noor Haddad, product designer

```text
Design a one-page portfolio site for Noor Haddad, an independent product designer in Rotterdam. Make it look like it was art-directed by a top studio: confident typography, generous whitespace, nothing generic.

WHO IT'S FOR
Noor has 9 years of experience designing mobile apps and web products for Dutch and European companies. She went freelance in 2023 and is booking projects from March 2027. The people reading the site are heads of product and design leads at startups and scale-ups who want to see her process, results in numbers, and how to book her. They give it about 40 seconds.

VISUAL STYLE
- Mood: an editorial design magazine meets an architect's portfolio. Calm, precise and a bit dry, with one loud color used sparingly.
- Colors (use only these):
  bg #F2EEE6 (warm paper), surface #E8E2D6, fg #191714 (ink), muted #6B655C, line #D6CFC2, accent #C9401C (vermilion), on-accent #FFFFFF.
- Fonts: Instrument Serif for headings (use its italic for emphasis words), Inter Tight for body text and labels. Labels are 12px, uppercase, letter-spaced 0.12em.
- Corners: sharp everywhere (no rounding). Thin 1px rules in the line color divide content, like a printed index.
- Standout layout idea: the Selected Work section is a giant numbered index. Each project is a full-width row with an enormous outlined numeral (01, 02, 03, 04) in Instrument Serif at about 160px on desktop, the project title and one-line result beside it, and a wide 16:10 image. Rows alternate image right and image left on desktop and stack on a phone. The hero sets "Noor Haddad" across the full width of the page at around 14vw, like a magazine masthead, with a row of small facts underneath.

SECTIONS, IN ORDER
1. Navigation: "Noor Haddad" on the left. Links on the right: Work, Approach, Experience, Contact. A small vermilion dot with "Booking from March 2027" next to the links. Sticky, with a paper background and a bottom rule.
2. Hero: the huge name. Under it, a four-column fact row divided by vertical rules: "Product designer", "Rotterdam, NL", "9 years, 30+ shipped products", "Freelance since 2023". Then one sentence at 28px in Instrument Serif: "I design apps people open without thinking about it — booking, payments, getting from A to B." A vermilion button "Book a call" (links to #contact) and a text link "See selected work ↓" (links to #work). A portrait photo of a woman in her thirties in natural light, cropped tall, placed to the right of the sentence on desktop and above it on a phone.
3. Selected Work (id "work"): the numbered index described above, four projects:
   01 Kade, bike-share app, 2024. "Rebuilt the unlock-and-ride flow for 1.2 million riders. Unlock time went from 41 seconds to 9." Tags: iOS, Android, Research. Image: a person riding a city bike on a Dutch street.
   02 Polder Health, GP booking, 2023. "Online appointments for 340 GP practices. No-shows dropped 23% in the first six months." Tags: Web app, Accessibility. Image: a calm, bright clinic waiting room.
   03 Tessel, B2B invoicing, 2022–2025. "A design system of 140 components that let a team of 6 designers ship features 3× faster." Tags: Design system, Figma, React. Image: a laptop on a desk showing a dashboard.
   04 Waterlijn, side project, 2025. "A ferry timetable app for Rotterdam's water taxis. 18,000 monthly users, rated 4.8 on the App Store." Tags: Side project, iOS. Image: a water taxi on the Maas at dusk.
   Each row ends with "Read case study →" as a link to #contact.
4. Approach (id "approach"): heading "How a project runs". Three columns, each with a big vermilion step number, a title and two sentences:
   "Week 1 — Listen": interviews with 6–8 users and the team, then a one-page brief everyone signs off on.
   "Weeks 2–5 — Make": prototypes tested every Friday with real users, in Figma and in code.
   "Week 6 — Hand over": a documented design file, a recorded walkthrough and two weeks of support after launch.
   Below, a single line in muted text: "Typical engagement: 6 weeks, from €14,500."
5. Experience (id "experience"): a two-column timeline with years on the left and roles on the right, divided by rules:
   2023–now: Independent product designer, Rotterdam.
   2019–2023: Lead product designer, Kade, Amsterdam. Grew the design team from 1 to 7.
   2017–2019: Product designer, Tessel, Utrecht.
   2015–2017: Interaction designer, Studio Veld, Rotterdam.
   Next to it, a small block "Clients" listing: Kade, Polder Health, Tessel, Gemeente Rotterdam, Bolder Bank, Veldwerk.
   And a small block "Talks": "Designing for the 40-second user", Design Matters Copenhagen, 2025.
6. Testimonials: two large quotes in Instrument Serif italic, each with a name and role in small caps:
   "Noor found the problem we'd been designing around for two years, in her first week." — Joris van Dijk, CPO, Kade.
   "The handover was the best I've seen. Our engineers still open her Figma file daily." — Amara Mensah, Head of Engineering, Tessel.
7. Contact (id "contact"): a full-width vermilion block. Heading in white Instrument Serif at about 72px: "Have a product people should find easier?" Then "noor@noorhaddad.design" as a big mail link, "Booking projects from March 2027 · Replies within 1 working day", and links to LinkedIn, Dribbble and Read.cv as text with arrows.
8. Footer: "© 2026 Noor Haddad · KvK 81234567 · Rotterdam" on the left, "Back to top ↑" on the right (links to #top).

TECHNICAL REQUIREMENTS
- Deliver one complete HTML file.
- Tailwind v4 from the CDN: <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>. That is the only script tag allowed. No other JavaScript at all: no onclick, no toggles, no animation libraries.
- Define the theme in <style type="text/tailwindcss"> with @theme, using exactly these names: --color-bg, --color-surface, --color-fg, --color-muted, --color-line, --color-accent, --color-on-accent, --font-display, --font-body. Style everything with those classes (bg-bg, text-fg, border-line, font-display and so on). Don't use Tailwind's default palette (no gray-500, no blue-600) and no arbitrary hex values in classes. White and black are fine for overlays.
- Load the two fonts from Google Fonts with a <link> tag in the head.
- Each section is one top-level <section> with an id, preceded by an HTML comment naming it, like <!-- Section: Hero -->. The navigation and footer count as sections too.
- Menu links jump to sections on the same page with #id links. Add class "scroll-smooth" to <html>, and enough scroll-margin-top on sections that the sticky nav doesn't cover their headings.
- Photos: real Unsplash photos linked directly with images.unsplash.com URLs in this form: https://images.unsplash.com/photo-<id>?auto=format&fit=crop&w=1600&q=80. Pick real photos that match each description, set width and height attributes, use object-cover, and write a specific alt text for each.
- No forms or inputs. All contact actions are plain links (mailto: or https).
- It must work on a phone (375px wide) as well as on desktop. On a phone the nav links sit in a single horizontally scrollable row under the name (no hamburger, since there's no JavaScript), the numbered index stacks image above text, and no text overflows the screen. Use md: and lg: breakpoints for the larger layouts.
- Accessible: real heading order (one h1), visible focus styles in the accent color, and text contrast of at least 4.5:1.
```

---

## 2. Landing page: Tilde Scale, a coffee scale

```text
Design a one-page landing site for the Tilde Scale, a precision coffee scale made by a two-person studio in Melbourne. It should feel like the product page of a cult hardware brand: tactile, a little nerdy, and good enough that a coffee enthusiast screenshots it.

WHO IT'S FOR
Home baristas, aged 25–45, who brew pour-over or espresso every morning and already own a grinder that cost more than A$400. They care about 0.1 gram accuracy, battery life and how the thing looks on the counter. They're comparing it with scales from bigger brands, so the page has to prove the specs and make buying obvious.

THE PRODUCT AND COMPANY
- Tilde Instruments, a studio in Fitzroy, Melbourne, founded in 2022 by Mei Lin Zhou (industrial designer) and Sam Oduya (firmware engineer).
- The Tilde Scale costs A$189. Free shipping within Australia, A$24 to the rest of the world. 2-year warranty, 30-day returns.
- Batch 3 is 1,200 units and ships on 12 January 2027. Batches 1 and 2 (900 units in total) sold out.
- Specs: 0.1 g resolution up to 2 kg; 20 ms response time; a timer that starts on its own at the first drip; 32 hours of battery from one USB-C charge; 140 × 140 × 14 mm; 410 g; anodised aluminium top plate with a silicone heat pad; splash resistant (IPX5); three modes: Pour-over, Espresso and Free.
- Reviews: 4.9 out of 5 from 684 reviews.

VISUAL STYLE
- Mood: a dark, warm counter at 6 a.m. Espresso browns, crema-colored text, one copper accent that glows like the scale's display. Precise and calm, never shouty.
- Colors (use only these):
  bg #17120F (espresso), surface #221B16, fg #F1E7D8 (crema), muted #A8998A, line #3A2F27, accent #D9823B (copper), on-accent #17120F.
- Fonts: Bricolage Grotesque for headings, tight letter-spacing and bold weights at large sizes; DM Sans for body text. All numbers on the scale's display, specs and prices use Tailwind's font-mono with tabular figures.
- Corners: soft, 10px on cards and buttons.
- Standout layout idea: the hero is built around the scale's own display. A huge readout in copper mono type, "18.0 g   2:47", around 120px on desktop, sits inside a dark rounded panel with a faint inner glow, as if you're looking down at the scale mid-brew. The product photo sits beside it. The Specs section repeats this look: a grid of dark display panels, each with one big copper number and a small label underneath.

SECTIONS, IN ORDER
1. Navigation: a "~ Tilde" wordmark on the left. Links: Brew, Design, Specs, Reviews, FAQ. On the right, a copper button "Buy — A$189" that links to #buy. Sticky with a bottom rule.
2. Hero: small label "Batch 3 · Ships 12 January 2027". Heading: "Weigh the coffee. Not the decision." Subhead: "A 0.1 g coffee scale with a timer that starts itself, 32 hours of battery and an aluminium top that lasts longer than your grinder." The display readout panel. Two buttons: copper "Reserve yours — A$189" (#buy) and a ghost button "See the specs" (#specs). Under the buttons in muted text: "★ 4.9 from 684 reviews · Free shipping in Australia". Photo: a minimal coffee scale with a pour-over dripper on a dark counter.
3. Proof strip: four numbers in a row divided by vertical rules: "0.1 g resolution", "20 ms response", "32 h battery", "2,100 scales brewing daily".
4. Brew modes (id "brew"): heading "Three modes. No menus." Three cards, each with a small display-style readout at the top:
   Pour-over, readout "1:16": "Shows your ratio live as you pour. The timer starts at the first drop."
   Espresso, readout "36.4 g · 0:28": "Starts on flow, stops when you lift the cup. Fits under any portafilter."
   Free, readout "0.0 g": "Just a scale. Tares in 20 ms, weighs up to 2 kg."
5. Design (id "design"): a large photo of the scale on a counter next to a gooseneck kettle, with four callouts set around it on desktop and listed below it on a phone: "Anodised aluminium top, wipes clean", "Silicone heat pad, removable", "14 mm thin, slides under a drip tray", "USB-C, charges in 90 minutes". Then a short founder paragraph: "Mei Lin designed it after her third scale died of a spilled V60. Sam wrote the firmware on the train between Fitzroy and Footscray. Every unit is calibrated by hand in our studio before it ships." Sign-off: "— Mei Lin & Sam, Tilde Instruments". Small photo of a workshop bench with tools.
6. Specs (id "specs"): the grid of display panels: "0.1 g" resolution, "2 kg" capacity, "20 ms" response, "32 h" battery, "140 mm" square, "14 mm" thin, "410 g" weight, "IPX5" splash resistance. Under it, a simple two-column table: Materials (anodised 6061 aluminium, ABS base, silicone pad), Charging (USB-C, cable included), Units (g, oz, ml), Calibration (100 g weight included), Warranty (2 years).
7. Reviews (id "reviews"): heading "From people who weigh everything." Three review cards with five copper stars, the quote, then the name and a detail in muted text:
   "Replaced a scale that cost twice as much. The auto-timer alone is worth it." — Dana K., home barista, Brisbane.
   "We put two on the bar at our café. They've survived eight months of spills." — Rafael Ortiz, owner, Small Batch Roasting, Wellington.
   "Ratio mode changed how I brew. I stopped guessing." — Hannah Lee, Seoul.
8. Buy (id "buy"): a large surface-colored card split in two. On the left, a photo of the scale's box with the scale, cable and calibration weight laid out. On the right: "Tilde Scale", "A$189" in big mono, the batch progress line "742 of 1,200 reserved" with a progress bar at about 62% in copper, the list "In the box: scale, heat pad, USB-C cable, 100 g calibration weight", "Free shipping in Australia · A$24 worldwide · 2-year warranty · 30-day returns". A full-width copper button "Reserve from batch 3" that links to https://tilde.example/checkout, and under it in small muted text "You're charged when your scale ships."
9. FAQ (id "faq"): five questions and answers using <details> and <summary> (native HTML, no JavaScript), styled with a + that turns into a − when open:
   "Does it work with espresso?" Yes: it fits under portafilters, at 140 mm square and 14 mm thin, and Espresso mode starts the timer on flow.
   "How accurate is it?" 0.1 g up to 2 kg. Each unit is checked against a 100 g reference weight before it ships.
   "When will I get mine?" Batch 3 ships on 12 January 2027. Australian orders arrive in 2–4 working days, international orders in 5–10.
   "Can I use it in ounces?" Yes: grams, ounces and millilitres.
   "What if I don't like it?" Send it back within 30 days for a full refund. We pay return shipping in Australia.
10. Footer: the wordmark, "Tilde Instruments Pty Ltd · 14 Kerr Street, Fitzroy VIC 3065 · ABN 51 824 753 556", links to Instagram, the newsletter (https://tilde.example/newsletter) and hello@tilde.example, and "© 2026".

TECHNICAL REQUIREMENTS
- Deliver one complete HTML file.
- Tailwind v4 from the CDN: <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>. That is the only script tag allowed. No other JavaScript at all: no onclick, no toggles, no animation libraries. The FAQ uses native <details>.
- Define the theme in <style type="text/tailwindcss"> with @theme, using exactly these names: --color-bg, --color-surface, --color-fg, --color-muted, --color-line, --color-accent, --color-on-accent, --font-display, --font-body. Style everything with those classes (bg-bg, text-fg, border-line, font-display and so on). Don't use Tailwind's default palette (no gray-500, no blue-600) and no arbitrary hex values in classes. White and black are fine for overlays and glows.
- Load the two fonts from Google Fonts with a <link> tag in the head.
- Each section is one top-level <section> with an id, preceded by an HTML comment naming it, like <!-- Section: Hero -->. The navigation and footer count as sections too.
- Menu links jump to sections on the same page with #id links. Add class "scroll-smooth" to <html>, and enough scroll-margin-top on sections that the sticky nav doesn't cover their headings.
- Photos: real Unsplash photos linked directly with images.unsplash.com URLs in this form: https://images.unsplash.com/photo-<id>?auto=format&fit=crop&w=1600&q=80. Pick real photos that match each description, set width and height attributes, use object-cover, and write a specific alt text for each.
- No forms or inputs. Buying and the newsletter are plain links.
- It must work on a phone (375px wide) as well as on desktop. On a phone the nav shows the wordmark and the Buy button, with the section links in a single horizontally scrollable row below (no hamburger). The hero readout scales down so it never overflows, the spec grid becomes two columns, and the buy card stacks. Use md: and lg: breakpoints for the larger layouts.
- Accessible: real heading order (one h1), visible focus styles in the accent color, and text contrast of at least 4.5:1.
```

---

## 3. Link page: Bara Bakehouse, a sourdough microbakery

```text
Design a one-page link-in-bio site for Bara Bakehouse, a sourdough microbakery in Leith, Edinburgh. It's the page behind the link in their Instagram bio, so it should feel as warm and well made as their bread, and get people to preorder this week's bake in two taps.

WHO IT'S FOR
Locals in Leith and north Edinburgh, mostly on their phones, coming from Instagram (14.2k followers). They want to know what's baking this week, how to preorder before it sells out, and when and where to collect. Some are cafés looking for wholesale, and some want to book a sourdough class.

THE SHOP
- Bara Bakehouse is run by Ailsa Brodie, who started baking from her garage in 2019. The bakery is now a converted garage at 7 Coburg Lane, Leith, Edinburgh EH6 6ET.
- Preorders open Monday at 9am and close Thursday at 8pm, or when sold out (usually by Wednesday).
- Collection: Friday 4–7pm at the bakery, or Saturday 10am–4pm at the Leith Market stall on Dock Place.
- This week's bake and prices: Country sourdough £5.50, Seeded rye £6.00, Cardamom buns (pack of 4) £9.50, Brown butter cookies (pack of 3) £6.00, and the Bake-day box (a loaf, 4 buns and a jar of rhubarb jam) £18.00.
- Sourdough class: Sunday 24 January 2027, 9am–1pm, £65, 6 places, 2 left. You take home a starter and your own loaf.

VISUAL STYLE
- Mood: a bakery at dawn. Flour on a wooden counter, brown paper bags, a stamped price ticket. Warm and handmade, but neatly typeset, never rustic clip-art.
- Colors (use only these):
  bg #F7F1E6 (flour), surface #FFFDF8, fg #2E2119 (dark rye), muted #7A6A5C, line #E3D8C6, accent #C8452C (tomato red, like a bakery stamp), on-accent #FFF8F0.
- Fonts: Young Serif for headings and the shop name, Karla for everything else.
- Corners: round. 16px on cards and fully rounded pill buttons.
- Standout layout idea: "This week's bake" is designed like a paper order ticket torn from a pad. A surface-colored card with a dashed top edge, a red stamp-style badge rotated -6° that reads "BAKE No. 312", and each item on its own line with a dotted leader running from the name to a right-aligned price, like an old menu. The whole page is a single centered column, max 28rem wide, so on desktop it looks like a phone-sized card resting on a flour-colored table.

SECTIONS, IN ORDER
1. Tabs (sticky, at the very top): a row of small pill links: Links, This week, Find us, Classes. Each jumps to its section. On a phone the row scrolls sideways if it doesn't fit.
2. Header (id "top"): a round 96px photo of a sourdough loaf being scored, with a thin accent ring. "Bara Bakehouse" in Young Serif at about 36px. One line: "Sourdough, rye and cardamom buns, baked in a Leith garage since 2019." A small muted line: "📍 Leith, Edinburgh · Fri & Sat only".
3. Links (id "links"): stacked full-width pill buttons, each with a small emoji and a one-line subtitle:
   - Highlighted in the accent color: "Preorder this week's bake", subtitle "Closes Thursday 8pm · usually sells out by Wednesday" → https://bara.example/preorder
   - "Book a sourdough class", subtitle "Sun 24 Jan · 2 places left" → #classes
   - "Wholesale for cafés", subtitle "Daily loaves for 9 cafés across Edinburgh" → mailto:hello@bara.example
   - "Get the Monday bake list by email", subtitle "Goes out at 9am when preorders open" → https://bara.example/newsletter
   - "Gift a Bake-day box", subtitle "£18, collect or local delivery" → https://bara.example/gift
4. This week (id "this-week"): the order-ticket card described above. Header "This week's bake", subheading "Bake No. 312 · 18–19 December". Items with dotted leaders and prices (use the list above). A small "Sold out" stamp in muted text struck through on the Brown butter cookies line. Under the list: "Preorder by Thursday 8pm" and an accent pill button "Preorder now" → https://bara.example/preorder. Below the card, a wide photo of loaves cooling on a wire rack.
5. Find us (id "find-us"): two small cards side by side (stacked on narrow screens):
   "Friday · Bakery door": 7 Coburg Lane, Leith EH6 6ET, 4–7pm.
   "Saturday · Leith Market": Dock Place, stall 14, 10am–4pm.
   Each has a "Directions →" link to Google Maps (https://maps.google.com/?q= plus the address). A muted note under them: "Card or cash. Bring a bag, we'll bring the bread."
6. Classes (id "classes"): a card with a photo of hands kneading dough on a floured table, then "Sourdough from scratch", "Sun 24 January 2027 · 9am–1pm · £65", "6 places · 2 left" as a small accent badge, and "Mix, shape and bake your own loaf, and take home a jar of Bara's 7-year-old starter, Morag." An outline pill button "Book a place" → https://bara.example/classes.
7. Reviews: two short quotes in small italic Young Serif, each with a name:
   "The cardamom buns are the reason I get up on Saturdays." — Fiona, Leith.
   "Best rye in Edinburgh, and I'm Danish." — Mads, Portobello.
8. Footer: icon-style text links in a row (Instagram @barabakehouse, TikTok, Email), then "Bara Bakehouse · 7 Coburg Lane, Leith · Baked by Ailsa Brodie" and "© 2026" in muted text.

TECHNICAL REQUIREMENTS
- Deliver one complete HTML file.
- Tailwind v4 from the CDN: <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>. That is the only script tag allowed. No other JavaScript at all: no onclick, no toggles, no animation libraries.
- Define the theme in <style type="text/tailwindcss"> with @theme, using exactly these names: --color-bg, --color-surface, --color-fg, --color-muted, --color-line, --color-accent, --color-on-accent, --font-display, --font-body. Style everything with those classes (bg-bg, text-fg, border-line, font-display and so on). Don't use Tailwind's default palette (no gray-500, no blue-600) and no arbitrary hex values in classes. White and black are fine for overlays.
- Load the two fonts from Google Fonts with a <link> tag in the head.
- Each section is one top-level <section> with an id, preceded by an HTML comment naming it, like <!-- Section: Header -->. The tabs and footer count as sections too.
- The tab links jump to sections on the same page with #id links. Add class "scroll-smooth" to <html>, and enough scroll-margin-top on sections that the sticky tabs don't cover their headings.
- Photos: real Unsplash photos linked directly with images.unsplash.com URLs in this form: https://images.unsplash.com/photo-<id>?auto=format&fit=crop&w=1200&q=80. Pick real photos that match each description, set width and height attributes, use object-cover, and write a specific alt text for each.
- No forms or inputs. Preorders, the newsletter and bookings are plain links.
- It is designed phone-first, at 375px wide, and must look intentional on desktop too (the centered card on a flour-colored background, with a soft shadow). Buttons are at least 48px tall so they're easy to tap, and no text overflows the screen.
- Accessible: real heading order (one h1), visible focus styles in the accent color, and text contrast of at least 4.5:1. Emojis are decorative (aria-hidden="true").
```
