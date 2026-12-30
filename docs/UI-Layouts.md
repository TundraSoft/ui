# Layouts

A layout is a **frame**: the page chrome and its slots, never content. Eight ship, each defined at every viewport band
from phones to ultrawide screens. They live in their own cascade layer below components, so a component always wins
inside a slot.

---

## TL;DR

- Import from `@tundralibs/ui/layouts` (all) or `@tundralibs/ui/layouts/<name>`.
- Every layout is a function of typed `Html` slots and returns `Html`. The content slot always carries a stable id
  (`contentId`, default `main-content`) so the skip link and history push work.
- `asRapidLayout(body => Layout({ …, content: body }))` makes any of them a rAPId `ui.layout`.
- Sizes are tokens (`--layout-max-width`, `--layout-measure`, `--layout-sidebar-width`, `--layout-rail-width`,
  `--layout-aside-width`, `--layout-pane-width`, `--layout-gutter`, `--scroll-padding-top`) — retune the frame from a
  theme, never by editing layout CSS.
- No layout needs page-level CSS; what a page needs is a component or a theme partial.
- One breakpoint scale everywhere — tokens, utilities, the grid and the layouts: sm 576 · md 768 · lg 992 · xl 1200 ·
  xxl 1400. A maximum is written `.98px` below the next band, and every query is `screen and …`.

---

## The eight frames

| Layout          | Frame                                   | < 768 (phone)                                  | 768–991 (tablet)                  | 992–1399 (laptop)                          | ≥ 1400 (wide)                                                            |
| --------------- | --------------------------------------- | ---------------------------------------------- | --------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------ |
| `StackedLayout` | header → content → footer               | navbar collapses to a toggle                   | horizontal nav                    | —                                          | `width: "boxed"` caps at `--layout-max-width`; fluid grows the gutter    |
| `SidebarLayout` | header + sidebar + content (+ aside)    | off-canvas drawer with backdrop, or a `tabBar` | drawer                            | full sidebar, collapsible to icons, sticky | content capped when boxed                                                |
| `RailLayout`    | icon rail + content                     | bottom tab bar                                 | rail                              | rail                                       | rail                                                                     |
| `SplitLayout`   | master pane + detail                    | one pane at a time (`mobileView`)              | both, narrow list                 | both                                       | detail capped                                                            |
| `ArticleLayout` | reading column (+ aside)                | aside below                                    | aside below                       | aside beside                               | measure capped at `--layout-measure` (70ch); `measure: "wide"` for grids |
| `DocsLayout`    | nav · content · table of contents       | nav drawer, TOC disclosure                     | same                              | nav + content, TOC disclosure              | three columns from 1200                                                  |
| `AuthLayout`    | centred card (+ narrative with `split`) | card full width                                | centred                           | split panel                                | halves capped                                                            |
| `FocusLayout`   | one column, no chrome                   | full width                                     | centred at `--layout-focus-width` | —                                          | —                                                                        |

---

## Usage

```ts
import { SidebarLayout } from "@tundralibs/ui/layouts/sidebar";
import { Navbar } from "@tundralibs/ui/navbar";
import { Sidebar } from "@tundralibs/ui/sidebar";

const page = SidebarLayout({
  header: Navbar({ id: "top", brand: "Acme", actions: darkToggle }),
  sidebar: Sidebar({ id: "nav", items, collapsible: true }),
  sidebarId: "nav", // the layout renders the drawer toggle for it
  content: body,
  aside: activityCard, // optional third column
  footer,
  width: "boxed",
  stickyHeader: true,
});
```

Props per layout (see the [reference](./Reference.md#layouts) for types):

- **StackedLayout** — `header?`, `subheader?`, `content`, `footer?`, `width?: "fluid" | "boxed" | "bleed"`
  (`StackedLayoutWidth`), `headerWidth?: "full" | "boxed"` (`LayoutHeaderWidth`), `stickyHeader?`, `contentId?`,
  `attrs?`. `headerWidth: "boxed"` keeps the header's ground full width but lines its contents up with a boxed content
  column: a Navbar in it takes the content's gutter (`--layout-gutter`) at every width, so the brand starts where the
  page title does. Every child of the content column takes its full width, so the usual centred container (`max-width` +
  `margin-inline: auto`) fills up to its cap instead of shrinking to its content. From 1400px `fluid` pads the column to
  `--layout-max-width`; `bleed` drops the column's padding and gap altogether, for a marketing page of full-width bands
  that each set their own inner width. The footer loses its padding and top rule too, so a footer band (a `SiteFooter`
  with its own ground) spans the viewport. In any layout, `--layout-footer-padding` retunes the footer's padding alone.
- **SidebarLayout** — `header?`, `subheader?`, `sidebar`, `sidebarId`, `content`, `aside?`, `footer?`, `side?`, `width?`
  (`LayoutWidth`), `headerWidth?`, `stickyHeader?`, `drawerToggle?`, `tabBar?`, `contentId?`, `attrs?`. Renders a
  `SidebarToggle` (class-only, so the sidebar never gets `hidden` and survives a resize) and a backdrop; the root
  carries `data-layout-drawer="#<sidebarId>"`, and the page under an open drawer does not scroll. `side: "end"` puts the
  sidebar on the other side, and the drawer then slides in from there. `tabBar` puts the pages on a bar at the foot of a
  phone instead ([below](#a-phone-tab-bar)).
- **RailLayout** — `brand?`, `items: RailItem[]` (`href?`, `label`, `ariaLabel?`, `icon`, `active`, and `badge`, `alert`
  and `attrs` as in [a phone tab bar](#a-phone-tab-bar)), `end?`, `header?`, `subheader?`, `content`, `footer?`,
  `width?`, `stickyHeader?`, `contentId?`, `tabBar?`. A `footer` sits under the content beside the rail; on a phone it
  is what pads clear of the tab bar. On a phone the rail is a bottom tab bar, padded above the home indicator
  (`env(safe-area-inset-bottom)`: add `viewport-fit=cover` to the viewport meta, `createCoreTemplate`'s `viewport`).
  `tabBar: { showLabels: true }` puts each item's `label` under its icon there (the desktop rail stays icon-only); with
  more items than `tabBar.max` (5, More included) the first four stay and the rest open from a More tab in a bottom
  `Sheet` (`moreId`, default `rail-more`; More is marked current when the current page is in it; `more: false` keeps
  every item on a bar that scrolls sideways, which is also what a page without JS gets). The bar's height is
  `--layout-tabbar-height` on `.layout--rail` (0 above 767px; sized by the `--layout-tabbar-size` and
  `--layout-tabbar-size-labelled` tokens), and on `:root` as well while a rail page is on a phone, so anything pinned to
  the bottom — `Form({ saveBar })`, a toast region, a back-to-top button — offsets by
  `var(--layout-tabbar-height, 0px) + env(safe-area-inset-bottom)`.
- **SplitLayout** — `header?`, `subheader?`, `pane`, `paneId?`, `content`, `contentId?`,
  `mobileView?: "pane" | "detail"` (a route decision on phones), `footer?` (under both panes), `stickyHeader?`. Both
  panes sit in the one `<main>`, so whichever a phone shows is in it. A skip link aimed at `#<contentId>` lets a
  keyboard pass a long list; on a phone showing the list alone, it goes to the list.
- **ArticleLayout** — `header?`, `subheader?`, `content`, `aside?`, `asideSide?`, `footer?`,
  `measure?: "reading" | "wide"`, `stickyHeader?`, `contentId?`. `asideSide: "start"` swaps the grid columns, so in a
  right-to-left page the aside lands on the right and the text keeps its direction.
- **DocsLayout** — `header?`, `subheader?`, `nav`, `navId`, `content`, `toc?`, `footer?`, `stickyHeader?`, `contentId?`.
  The TOC is a disclosure below 1200; past its cap the column centres in the room beside the nav. The root carries
  `data-layout-drawer="#<navId>"`.
- **AuthLayout** — `brand?`, `content`, `narrative?`, `split?`, `contentId?`. The split narrative is on the inverse
  surface with the whole palette turned over (a `data-ground="inverse"` region, re-mapped in styles/base.css), so a
  heading, muted text, a link or a button in it reads as it would on the page. `sequence` (`AuthSequence`: an
  `UnlockSequence`'s props without `content` and `brand`) wraps the panel in the unlock sequence, the brand inside it:
  the card goes away while the server checks and the frame opens or refuses (see Components › UnlockSequence).
- **FocusLayout** — `header?`, `content`, `footer?`, `width?: "narrow" | "wide"`, `align?: "center"`, `contentId?`.
  `align: "center"` puts the column in the middle of the height left between the header and the footer (a sign-in, a
  short result); one taller than that starts at the top, as it does without it.

Every layout with a header takes `headerGround: "inverse"` (`LayoutHeaderGround`): the whole region goes on the inverse
surface, the row and the drawer button beside it, the `subheader`, the rule and the focus rings, and the core template's
skip link turns over with it. A Navbar inside needs no `ground` of its own, and what floats from it keeps the page's
palette.

`subheader` is a full-width second row under the header — an announcement or ticker strip, section tabs. Pass it instead
of putting a strip in `header` beside the navbar (the header row is a flex row: the two would sit side by side and
squeeze the navbar's links). Content wider than the screen scrolls inside the strip rather than widening the page, and a
`Dropdown` in it floats out of the strip.

### In rAPId

```ts
import { asRapidLayout } from "@tundralibs/ui/templates/layout";

const shell = asRapidLayout((body) => StackedLayout({ header: nav, width: "boxed", content: body, footer }));
app.get("/", { template: Home, layout: shell }, handler);
```

The frame's configuration is fixed at initialise time — it is a closure. Per page it receives the body, then `data` with
the route's `title` and (rAPId ≥ 0.9) its `layoutData` as `data.page`, then rAPId's `view`. Build whatever needs the
request inside the closure: a sidebar with an item that posts takes `csrfToken: view.csrfToken`. `PageCrumbs(data.page)`
draws `layoutData.crumbs` as a breadcrumb; other keys are yours to define:

```ts
import { asRapidLayout, PageCrumbs } from "@tundralibs/ui/templates/layout";

const shell = asRapidLayout((body, data) =>
  StackedLayout({ header: nav, width: "boxed", content: html`${PageCrumbs(data.page)}${body}`, footer })
);
app.get("/links/:id:", {
  template: {
    render: LinkView,
    title: (d) => (d as { link: Link }).link.display, // rAPId hands these the content untyped
    layoutData: (d) => ({
      crumbs: [{ label: "Links", href: "/links" }, { label: (d as { link: Link }).link.display }],
    }),
  },
  layout: shell,
}, handler);
```

A swap never renders the layout, so `layoutData` only matters on a full page.
`createLayoutTemplate({ brand, navLinks, navActions, sidebarItems })` is the config shortcut for a navbar (+ sidebar)
frame; its posting sidebar items carry the request's token (`csrfField` renames the field).

### Static pages

The class vocabulary is the template's output: `.layout.layout--stacked`, `.layout__header`, `.layout__content`,
`.layout__sidebar`, `.layout__aside`, `.layout__rail`, `.layout__pane`, `.layout__toc`, `.layout__footer`,
`.layout--boxed`, `.layout__backdrop`. Render any layout once with the template and copy the markup, or read the
[reference page](./Reference.md#layouts) for the full class list per layout.

### A phone tab bar

An app used on a phone wants its pages under the thumb, not behind a menu button. `SidebarLayout({ tabBar })` draws a
bar at the foot of the window below 768px; from 768 to 991px the drawer works as without it, and from 992px the sidebar
is in the page.

```ts
SidebarLayout({
  sidebarId: "nav",
  sidebar: Sidebar({ id: "nav", items: [{ label: "Home", href: "/" }] }),
  tabBar: {
    items: [
      { label: "Home", href: "/", icon: "home", active: true },
      { label: "Links", href: "/links", icon: "link" },
      { label: "Search", icon: "search", attrs: { "data-command-open": "#palette" } },
      { label: "Alerts", href: "/alerts", icon: "bell", badge: 3, badgeTone: "danger" },
      { label: "Billing", href: "/billing", icon: "creditCard" },
      { label: "Settings", href: "/settings", icon: "settings" },
    ],
    moreStart: Dropdown({ id: "workspace", trigger: "Acme Studio", items: [{ label: "Acme Shop", href: "/shop" }] }),
    moreEnd: html`<p>Free plan, 3 of 5 links used</p>`,
  },
  content,
});
```

- **List every page in `items`.** The drawer button is not shown on a phone with a tab bar, so a page that is only in
  the sidebar cannot be reached there. `menuButton: true` keeps the button for an app that wants both.
- Up to `max` (5) tabs fit, More included. The rest wait behind More, in a bottom `Sheet` (`moreId`, default
  `tab-bar-more`), with `moreStart` above the list and `moreEnd` under it. More is marked current when the current page
  is behind it. `more: false` keeps every item on the bar.
- A `Menu` of pages can go in `moreStart` or `moreEnd`; its rows line up with the list's. The bar cannot see into it, so
  say what it holds: `moreActive: true` when the current page is in there (More is marked current) and `moreAlert: true`
  when something in there needs attention (More gets the dot).
- An item without an `href` is a button that does what its `attrs` say. Behind More it closes the sheet first.
- `badge` is a count at the icon's corner (`badgeTone: "danger"` is solid red); a number above 99 reads "99+". `alert`
  is a dot. More carries the dot while an item behind it has a danger badge or an `alert`, and a screen reader hears
  "More, needs attention" (`labels.alert`). `alert: false` keeps a danger badge from doing that.
- Labels show under the icons; `showLabels: false` leaves the icons, whose names screen readers still hear.

`RailLayout`'s items and `tabBar` take the same `badge`, `alert`, `attrs`, `moreStart`, `moreEnd`, `moreActive` and
`moreAlert`. Both bars pad for the home indicator (add `viewport-fit=cover` to the viewport meta), publish
`--layout-tabbar-height` so a save bar, a toast or a consent banner stays clear of them, and are left off paper. Without
a script every item is on the bar, which scrolls sideways.

---

## Sticky headers and anchors

`--scroll-padding-top` (default 4.5rem) is both the `scroll-padding-top` on `html` — so a `#tab-…` deep link lands below
a sticky header — and the offset every sticky sidebar, aside and TOC sits under. With the script the first sticky
`.layout__header` is measured and its height written to the property on `<html>` (`shared/js/header-offset.js`), so a
`subheader` or a taller bar needs no tuning; a value you set on `<html>`'s own style is left alone. Without the script
the token stands, so a theme with another header height sets it. Under `stickyHeader: false` the columns stick to the
top of the window, and an anchor lands there too (where the layout is a direct child of `<body>`).

`--layout-header-room` is the other half: the room the header takes at the top of the page, sticky or not. It is
declared on `.layout`: `--scroll-padding-top` by default, the measured height under `stickyHeader: false`, 0 in a layout
without a header. A filled `Hero` and the error page subtract it, so they end at the window's foot in every case.

A `SidebarLayout`'s sidebar is sticky and one viewport tall, which is invisible in use but shows in a full-page capture:
a screenshot tool that stitches the page under a fixed viewport (Puppeteer's `fullPage`, Playwright's `fullPage`) draws
the sidebar once, then canvas beneath it. Print and PDF leave the sidebar off altogether, like the rest of the chrome
(see [Printing](./UI-Getting-Started.md#printing)). For a full-page screenshot that keeps it, size the viewport to the
page first (`setViewport({ height: document.documentElement.scrollHeight })`).

---

## Verification

`deno task test:layouts` loads every layout at 375, 667×375, 768, 1024, 1440 and 1920 and asserts: no horizontal
overflow, `#main-content` present and within the viewport, reading/boxed frames not full-bleed on wide screens,
navigation reachable (a visible nav, or a drawer toggle that actually opens the sidebar and closes on Escape), the rail
a full-width bottom bar on phones, exactly one split pane on phones, asides stacking vs. sitting beside at their
thresholds.
