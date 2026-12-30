# Components: Marketing & media

Part of [Components](./UI-Components.md#marketing--media), which lists every component and says what they have in
common.

The landing-page partials. Each is a bare section that sits inside a `StackedLayout` (`width: "bleed"` for full-width
bands) and is composed from the same tokens as the app components, so a marketing page and the product behind it read as
one thing.

---

## Sections

### [Hero](./reference/components-hero.md), [FeatureGrid](./reference/components-feature-grid.md), [PricingTable](./reference/components-pricing.md)

```ts
Hero({
  eyebrow: "Invoicing",
  title: "Invoices your customers pay on time",
  lead: "Send, chase and collect from one place.",
  actions: html`${Button({ label: "Start free", size: "lg" })}${Button({ label: "See pricing", variant: "outline", size: "lg", href: "#pricing" })}`,
  media: html`<img src="/img/app.png" width="1200" height="800" alt="The invoices screen">`,
  layout: "split",
  size: "lg",
  parallax: true,
});
Section({
  title: "Everything the finance team asked for",
  content: FeatureGrid({
    columns: "3",
    variant: "cards",
    items: [{ icon: Icon("invoice"), title: "Recurring invoices", text: "Set it once.", href: "/recurring" }, …],
  }),
});
PricingTable({
  toggle: { monthly: "Monthly", yearly: "Yearly", note: "Two months free" },
  plans: [{
    name: "Team",
    price: "$49",
    priceYearly: "$490",
    period: "/mo",
    features: ["10 seats", { label: "SSO", hint: "SAML and OIDC." }, { label: "Audit log", included: false }],
    action: Button({ label: "Choose Team", block: true }),
    recommended: true,
    badge: "Popular",
  }, …],
  recommendedFirst: true,
});
```

The hero's `ground` is a Section's vocabulary — `default`, `sunken`, an `accent` wash or `inverse` — and an inverse hero
re-maps every colour token through the same shared rule as an inverse Section (`styles/mixins.css`), so its buttons,
links and fields need no variant. Its title is an `h1` (`headingLevel` for a hero further down a page) and its sizes
stay above a Section's at every width. `mediaFrame: false` drops the media's radius, clip and shadow for a picture with
its own shape; a framed picture's shadow is no longer clipped by the hero. `parallax` lets the media drift on scroll —
only beside the text in a split layout from 992px, and only downwards (away from the actions) when stacked; the text
always paints above it. `fill` makes it the first screen (`100svh` minus `--hero-fill-offset`: by default the room the
layout's header takes, sticky or not), with a `footer` strip (facts, logos) inside it. `note` is a small muted line
under the buttons ("Free for 14 days. No card needed.").

A FeatureGrid has no heading of its own: put it in a Section, which titles it, and its items' titles are `h3`s
(`headingLevel` otherwise). A linked item is clickable as a whole; its title carries an arrow, underlines on hover and
the arrow nudges. Columns run one on a phone, two from 576px and `columns` from 992px.

A plan's name is the card's title (`--pricing-name-size`, default `--font-size-2xl`; an `h2` unless `headingLevel`).
`recommended` (the same name as CompareTable's) draws the plan raised with a badge — `labels.recommended`
("Recommended") unless `badge` says otherwise — and `recommendedFirst` puts it first on a phone. An excluded feature is
struck through and says "Not included" to a screen reader (`labels.excluded`); a feature's `hint` adds an `InfoTip`
beside it. A plan's `attrs` go on its own element (a `class` merges): an id to link to, or an effect such as
`attrs: effectAttrs({ beam: true })`, which quietens the recommended plan's frame and runs a light round it. Four plans
are two by two from 768px and four across from 992px, the recommended plan raised only when the row is one row. The
pricing toggle is the kit's `Segmented` (a real radio group, `.pricing__toggle` on its root) that `pricing.js` mirrors
onto `data-billing`; without the script both prices show. `toggle.value` is the period the page opens on (read the
submitted `name`, default `billing`, back into it after a round trip).

Give a plan a numeric `amount` (and `amountYearly`) instead of a `price` string and it prints as a `RollingNumber` in
the table's `currency` (ISO 4217, default `"USD"`; the server formats in `locale`, the script in `<html lang>`), so the
digits roll when the period changes. `toggle.save` adds a badge beside the switch that pops in while yearly is picked
and leaves through `uiMotion.exit`: its text, or `true` for `labels.save` ("Save {percent}%") with the saving worked out
from the recommended plan's amounts (else the largest). A plan's `seats`
(`{ id, name, min, max, step, value, label,
control: "slider" | "number", period }`) adds the kit's `Slider` or
`NumberInput` and a total — amount × seats, "per month" by default — that rolls as the count changes. The seat control
is a real named field: wrap the table in a `<form>` whose plan actions are submit buttons
(`attrs: { name: "plan", value: "team" }`) and the checkout route gets the count, the plan and the period.

```ts
html`<form method="post" action="/checkout">${
  PricingTable({
    toggle: {
      monthly: "Monthly",
      yearly: "Yearly",
      value: view.query.billing === "yearly" ? "yearly" : "monthly",
      save: true,
    },
    plans: [{
      name: "Team",
      amount: 24,
      amountYearly: 19,
      period: "per seat / month",
      seats: { id: "team-seats", name: "seats", max: 50, value: 8 },
      features: ["Unlimited invoices"],
      action: Button({ label: "Choose Team", type: "submit", attrs: { name: "plan", value: "team" } }),
    }],
  })
}</form>`;
```

Without the script both prices show, the seat field still posts and the per-seat price line stands in for the total,
which is hidden (`@media (scripting: none)`). Under reduced motion the digits change without rolling and the badge only
fades.

`amountYearly` is a monthly figure, so on Yearly a plan reads "$47 a month" and nothing yet says what the year costs.
`toggle.billedYearly: true` adds a line under each such plan's price, shown only while Yearly is picked: "$564 billed
yearly" (`labels.billedYearly`, `{amount}` is the figure), which is `amountYearly` × 12, times the seat count on a plan
with `seats` (kept current as the count changes), in the table's currency and locale. Without the script it shows under
the two prices.

Side by side, the plans share their rows (CSS subgrid): every price starts at the same height and every action sits on
the same line, however the names and descriptions wrap. Picking a period is announced politely ("Yearly prices shown",
`labels.periodShown`). A plan needs a price: `price`, or the numeric `amount`. A browser without subgrid stacks each
plan as a column; set `--pricing-head-min-height` there to give every head one height.

### [Section](./reference/components-section.md)

```ts
Section({
  id: "features",
  eyebrow: "Why teams switch",
  title: "Everything between the invoice and the money",
  lead: "Three things every finance team does by hand, done for you.",
  actions: Button({ label: "See every feature", variant: "outline", href: "/features" }),
  content: FeatureGrid({ items }),
});
Section({
  id: "start",
  title: "Send your first invoice today",
  actions: html`${Button({ label: "Start free", size: "lg" })}${
    Button({ label: "See a demo", variant: "outline", size: "lg" })
  }`,
  ground: "inverse",
  align: "center",
  spacing: "lg",
});
Section({
  title: "How reminders are timed",
  titleId: "reminders",
  headingLevel: 3,
  width: "narrow",
  ground: "sunken",
  content,
});
```

**Which word for the line under a title.** `lead` is the paragraph under a marketing heading (Hero, Section); `subtitle`
is the line under a compact title (Card, PageHeader); `description` is an item's longer copy (a pricing plan, a wizard
step, a form field). SiteFooter's `tagline` and Empty's `text` are their own things.

One band of a page: an optional header (eyebrow, title, lead, actions) over its content. `spacing` is the block padding
(`sm`, `md`, `lg`; fluid between a phone and a desktop), `width` the container (`default`, a `narrow` reading measure,
`wide`, or `bleed` — the content runs edge to edge and the header keeps the page column), `ground` what it paints
(`default` none, `sunken`, an `accent` wash, or `inverse`) and `divider` a hairline along its top. The `id` is the
anchor and names the title (`<id>-title`), which labels the `<section>`; `headingLevel` (1–6, default 2) picks the
heading and its size, a scale that keeps each level above the next and a level-2 title above any card or plan title set
inside it (`--section-title-size-1…4`). Inside an `inverse` section the text, surface, border, primary, accent and
focus-ring tokens are re-mapped (and the `-inverse` ones turned back), so a `Button`, a `Card`, an `Input`, a link or a
tooltip placed there needs no variant of its own; status colours are left alone. Anchors land under the sticky header
through the page's own `scroll-padding-top` — `--section-scroll-margin` adds to it where the scroller is not the page.

### [CompareTable](./reference/components-compare-table.md), [LogoCloud](./reference/components-logo-cloud.md)

```ts
CompareTable({
  id: "plans",
  caption: "What each plan includes",
  plans: [
    { name: "Free", price: "$0", action: Button({ label: "Start free", variant: "outline", href: "/signup" }) },
    { name: "Team", price: "$24", period: "per seat / month", action: Button({ label: "Start trial" }), recommended: true },
    { name: "Business", price: "$59", period: "per seat / month", action: Button({ label: "Talk to sales", variant: "outline" }) },
  ],
  groups: [{
    title: "Links",
    features: [
      { label: "Short links", values: ["50 a month", "Unlimited", "Unlimited"] },
      { label: "Custom domains", hint: "Your own domain in front of every link.", values: [false, "5", "Unlimited"] },
      { label: "Single sign-on", href: "/features/sso", values: [false, false, true] },
    ],
  }],
});
LogoCloud({
  id: "customers",
  title: "Trusted by finance teams at",
  headingLevel: 2,
  logos: [{ alt: "Northwind", src: "/img/logos/northwind.svg", width: 168, height: 40, href: "/customers/northwind" }, …],
  columns: "5",
});
LogoCloud({ id: "press", ariaLabel: "Our customers", logos, marquee: true, tone: "muted" });
```

A compare table is a real `<table>`: plan columns (`scope="col"`) with a name, a price and a call to action, feature
rows (`scope="row"`) under group headings (`scope="rowgroup"`, a `<tbody>` each), and cells that are a tick (`true`), a
cross (`false`) — different shapes, each with its words for a screen reader — text or markup. A feature's `hint` is a
`Tooltip` on a help button; the `recommended` plan gets a tinted column under a ribbon that says so. The plan header
pins under the sticky page header (`--compare-table-sticky-top`). More than two plans cannot fit a phone, and `narrow`
decides what happens below 768px (below 992px from five plans). The default, `"switch"`, shows one plan at a time behind
a row of plan tabs — radios and sibling selectors, so it works with no script — because a table scrolled sideways shows
a phone one and a bit plans, loses its pinned plan header (an overflow box captures `position: sticky`) and makes every
row a scrub; the tabs stay pinned instead, so a tap flips the rows in view to another plan. `"scroll"` keeps every
column and scrolls sideways with the feature column pinned, for a spec sheet whose plans must stay side by side. Sitting
on a ground of its own (a card), give the pinned cells that ground: `--compare-table-ground`. `headingLevel` makes each
group title a heading too (inside its row-group header), so a reader moving by headings finds the groups.

A table too long to read in one go can fold. `collapsible: true` makes every group title a button with the number of its
rows beside it, and a group that says `collapsed: true` starts folded:

```ts
CompareTable({
  id: "plans",
  caption: "What each plan includes",
  plans: [{ name: "Free" }, { name: "Team", recommended: true }],
  groups: [
    { title: "Links", features: [{ label: "Custom domains", values: [false, "5"] }] },
    { title: "Security", collapsed: true, features: [{ label: "Audit log", values: [false, true] }] },
  ],
  collapsible: true,
});
```

A folded group is folded in the first paint, before the script has run. Folding and the phone's plan tabs do not affect
each other, and nothing is stored: a reload shows the groups as the server rendered them. A group without a `title`
cannot fold. With scripting off, and on paper, every group is open. Each change fires `compare-table:group` on the
group's `<tbody>` (`detail: { group, collapsed }`, `group` counted from 0). A screen reader hears the count as "3
features"; the words are `labels.count` and `labels.countOne`.

A logo cloud draws every logo at one height (`--logo-cloud-height`), from an image (`src`, `alt`, and the artwork's own
`width` / `height`, so its box is reserved; `loading="lazy" decoding="async"`) or an inline `svg`, optionally linked. It
is a grid (`columns`: two on a phone, three from 576px, `columns` from 992px) or, with `marquee`, one endlessly
scrolling row in CSS alone: the list between two `aria-hidden` copies whose links leave the tab order, edges faded, held
still under the pointer and while focus is inside (the browser scrolls a focused logo into view), and a static wrapped
row under reduced motion. A pause button, the same one an autoplaying `Carousel` has (first in the tab order, drawn
after the row; its name is `labels.pause`, `aria-pressed` says whether it is paused), stops it until it is pressed
again, as WCAG 2.2.2 asks of anything that moves for more than five seconds. With scripting off, where the button could
not work, the row is static too. One pass takes `--logo-cloud-duration` (32s), a knob of its own rather than a multiple
of the UI motion tokens. `tone: "muted"` paints every logo one mid grey that reads on the light and the dark ground
(`--logo-cloud-muted-filter`) until it is hovered or focused; use artwork with a transparent ground. That grey flattens
everything, so a logo drawn as a filled badge (a word knocked out of a shape) becomes a grey block: `tone: "grayscale"`
drops the colour but keeps light and dark apart, faded a little (`--logo-cloud-grayscale-filter`,
`--logo-cloud-grayscale-opacity`). `rel` (a linked logo's `<a>`, e.g. `"nofollow"`) and `referrerPolicy` (an image
logo's `referrerpolicy`, e.g. `"no-referrer"` for a third-party host) can be set on the cloud for every logo, or on a
logo, which wins.

### [Testimonial](./reference/components-testimonial.md), [SiteFooter](./reference/components-site-footer.md)

```ts
TestimonialGrid({
  columns: "3",
  items: [{
    quote: "We got paid 11 days faster.",
    name: "Priya N.",
    role: "CFO, Northwind",
    rating: 4.6,
    source: "G2",
    href: "https://www.g2.com/…",
    date: "March 2026",
    avatar: Avatar({ initials: "PN" }),
  }, …],
});
SiteFooter({
  brand: html`<span class="sidebar__brand-mark">A</span> Acme`,
  tagline: "Invoicing for teams.",
  columns: [{ title: "Product", links: [{ label: "Pricing", href: "/pricing" }] }, { title: "Company", links }],
  social: [{ ariaLabel: "Acme on GitHub", href: "https://github.com/acme", icon: Icon("externalLink") }],
  bottom: html`© 2026 Acme`,
  ground: "inverse",
  tag: "div", // in a layout's footer slot, which is already a <footer>
});
```

A testimonial's `rating` is the kit's read-only `Rating`: a whole or half star is drawn as stars, any other fraction by
its liquid fill, and the name says the value as given ("4.6 out of 5 stars", `labels.rating`). The quote marks are
`labels.openQuote` / `labels.closeQuote` (French « », German „ “); a quote given as paragraphs (`Html`) hangs the page
language's own marks on its first and last paragraph. `source` and `href` say where it was published, `date` when. A
grid is one column on a phone, two from 576px and `columns` from 992px.

The footer's link columns are one navigation landmark (`labels.nav`, "Footer"), each column an `h3` (`headingLevel`)
directly followed by its list, which it labels; they fit as many across as there is room for
(`--site-footer-column-min`). A social link shows only its icon, so `ariaLabel` is required. `ground` is a Section's
vocabulary — `sunken`, or `inverse` with every colour token re-mapped, so a newsletter form inside follows.

---

## Media & motion

### [Carousel](./reference/components-carousel.md), [Lightbox](./reference/components-lightbox.md)

```ts
Carousel({
  id: "stories",
  ariaLabel: "Customer stories",
  items: cards,
  perView: "3",
  gap: "md",
  peek: true,
  autoplay: 6000,
});
Lightbox({
  id: "office",
  items: photos.map((p) => ({ src: p.src, srcset: p.srcset, sizes: "90vw", alt: p.alt, caption: p.caption })),
});
photos.map((p, i) =>
  LightboxLink({ controls: "office", index: i, href: p.src, content: html`<img src="${p.thumb}" alt="${p.alt}">` })
);
```

The carousel is a scroll-snap track: it scrolls by hand with nothing loaded, and the script adds prev/next, dots, keys
(arrows, Home and End, from the track or its own buttons), the active slide and autoplay that pauses on hover, focus and
off-screen. With `autoplay` a pause button leads the bar (`labels.pause`, `aria-pressed`; WCAG 2.2.2), the same one a
`LogoCloud` marquee has: a pause holds whatever the pointer does next, and pressed again the slides run until the
pointer or focus enters them. When every slide fits, the bar and the arrows are hidden. A slide change a person makes is
announced politely ("2 of 5", `labels.position`); one the autoplay makes is not. Dots are drawn in the control colour
(`--color-border-control`), at least 3:1 against the page. `controls: "sides"` puts 44px arrows at the slides' middle
edges (outside them where the viewport has room). `stack: "sm" | "md" | "lg"`, `stackReducedMotion` and `stackNoScript`
turn the track into a plain grid of the slides below that breakpoint, under reduced motion, or without the script.
`scroll: "page"` drives the track from the page: pinned under the header with the slides filling the frame, in a band of
that screen plus one per later slide; each slide holds for `hold` (default 0.8) of its screen and the outgoing one fades
through the brief move; buttons, dots and keys scroll the page. A slide taller than the frame stacks the carousel
instead of being clipped. `effect: "depth"` is the carousel depth: the slide in the middle faces you and its neighbours
turn away, and shrink as they leave it (`--carousel-depth-width`, `-turn`, `-shrink`; `-dim` fades them too, off by
default because faded text falls below 4.5:1); slides snap to the middle and the buttons centre the next one. Reduced
motion keeps a flat row. `effect: "coverflow"` snaps the same way but tucks the neighbours in behind the middle slide,
overlapping it, turned away, smaller and blurred the further they are; `coverflow` picks the look, `"tilt"` (that one,
the default), `"overlap"` (overlapping, flat) or `"side"` (side by side, no overlap). The knobs are
`--carousel-coverflow-pull`, `-turn`, `-shrink`, `-blur` and `-darken`. Blur rather than fading shows the distance, so
the middle slide keeps full contrast; under reduced motion the slides sit flat and side by side, still blurred. The
lightbox is a `<dialog>` opened by any `LightboxLink` (a plain link to the full image without the script): keys, swipe,
counter, caption, backdrop click, and focus back on the thumbnail. Arrows, Home and End move between images; a single
image shows neither arrows nor counter. It fires `lightbox:open` and `lightbox:close`. Each step is announced ("Image 2
of 6: …", `labels.announce`); an image still loading is veiled with a turning ring, one that fails says so
(`labels.error`); an item's `srcset` / `sizes` let the browser pick the file for the screen. The backdrop is denser than
the page's media scrim (`--lightbox-scrim`, 0.9 black) and the counter sits on a ground of its own.

### [BeforeAfter](./reference/components-before-after.md)

```ts
BeforeAfter({
  before: html`<img src="/img/before.jpg" width="1200" height="800" alt="The kitchen before" loading="lazy">`,
  after: html`<img src="/img/after.jpg" width="1200" height="800" alt="The kitchen after" loading="lazy">`,
  value: 50, // the divider's place from the start edge, 0–100
});
```

Two pictures of the same thing with a divider to drag between them. The control is a native range stretched invisibly
over both pictures: Tab reaches it, the arrow keys, Page Up/Down and Home/End move it, and a screen reader hears its
name ("Comparison") and "50% after" (`labels.value`). The after picture is uncovered with `clip-path` from
`--before-after-pos`. Pressing anywhere on the pictures moves the divider there and a drag follows; a finger starts only
once it moves along the divider, so a scroll across the picture still scrolls the page. `orientation: "vertical"` puts
the before picture on top; `ratio` fixes the shape (otherwise the before picture's own size sets it); `beforeLabel` /
`afterLabel` word the tags. Without script the two pictures show side by side (stacked when vertical or on a phone),
each with its tag, and paper gets the same layout. In a right-to-left page the before picture is on the right, where the
range starts.

### [Reveal, RevealGroup, Parallax, LazySection](./reference/components-reveal.md)

```ts
Reveal({ content: html`<h2>Why teams switch</h2>`, effect: "rise", tag: "section" });
RevealGroup({ items: cards, stagger: true }); // one after another
Parallax({ content: html`<img src="/img/texture.png" alt="">`, speed: "slow" });
Reveal({ content: html`<img src="/img/harbour.jpg" alt="The harbour at dawn">`, effect: "clip", from: "left" });
LazySection({ id: "customers", action: "/fragments/customers", placeholder: SkeletonCard() });
```

Scroll effects that cost nothing when they cannot run: a revealed block moves only under `html.js` and arrives by an
IntersectionObserver. `rise` and `scale` never make it transparent, so a heading a fast scroll passes is still read;
`hide: true` (and the `fade` / `blur` effects) start it invisible — for media, not text (already-visible blocks reveal
on load; `once: false` replays); the stagger is a `--reveal-index` set through the CSSOM; parallax is a rAF-throttled
transform, off under reduced motion and on coarse pointers. A lazy section calls `window.rapid.swap()` as it nears the
viewport when the runtime is present — on a plain page it simply shows what it carries.

`effect: "clip"` uncovers the block from an edge as it enters the viewport, once: a `clip-path: inset(…)` animation from
`from` — `"bottom"` (the default), `"top"`, `"left"`, `"right"` or `"center"`, physical sides — to the whole box, with
an image directly inside (or anything marked `data-reveal-media`) settling from a slight zoom over the same time
(`--reveal-clip-duration`, `--reveal-clip-zoom`, `--reveal-clip-radius`). The fill is `backwards` only, so nothing stays
clipped once it has played. While it waits the block is transparent rather than clipped (an element's own clip-path
hides it from the observer that reveals it), and a block the page jumps past is revealed like any other. Under reduced
motion and on paper it is simply there.

### [ScrollProgress, CountUp, ScrollSteps](./reference/components-reveal.md)

```ts
ScrollProgress({ position: "top" });
CountUp({ value: 48200, format: "currency:USD" });
ScrollSteps({ id: "story", steps: [{ content: step1, media: shot1 }, { content: step2, media: shot2 }] });
```

A reading-progress bar driven by `--scroll-progress` (pure CSS where scroll-driven animations exist, a rAF script
elsewhere). A count-up renders its final `Intl`-formatted value in the markup — what a screen reader, a search engine,
paper and a no-script page get — and with the script shows `from` at once (so the final value never flashes and snaps
back), keeps the final value's width reserved (the digits never shift the line) and counts up once when it first enters
the viewport, ending on the exact server text. `format` takes the Chart's names — `number`, `integer`, `compact`,
`percent`, `currency:XXX`, `unit:<intl unit>` or `{ intl, prefix, suffix }` — so one vocabulary formats a chart axis and
the figure above it. The decimals follow the value (4.8 stays 4.8, 0.42 as `percent` is 42%) unless `decimals` says
otherwise. Use CountUp for a figure that arrives once; `RollingNumber` for a value that changes while the page is open
(a price per period, a live count). Scroll steps pin a stage while the page scrolls through the steps' text,
cross-fading each step's media and marking the current one `aria-current` — the step whose text is nearest the
viewport's middle, so picture and text never disagree; a step's opening heading is drawn at `--scroll-steps-title-size`
(default `--font-size-3xl`, a `clamp()` works), and `dim: false` keeps every step at full text colour.
`transition: "fade-in"` hides the outgoing picture at once and fades only the new one in — for pictures of different
sizes, which a cross-fade (the default) shows through each other. On a phone the stage unpins and every step shows its
media in order. A reveal block the page jumps past (an anchor link, Home) is revealed as soon as it is above the
viewport, so a fade block is never left invisible.
