# Components: Structure

Surfaces, page sections and long-form content. The frames around a whole page are [Layouts](./UI-Layouts.md). Part of
[Components](./UI-Components.md#structure), which lists every component and says what they have in common.

---

## Containers

### [Card](./reference/components-card.md)

```ts
Card({
  variant: "elevated",
  title: "Elevated",
  subtitle: "With a footer",
  body: html`<p>…</p>`,
  footer: Button({ label: "Action", size: "sm" }),
});
Card({ href: "/projects/1", media: { src, alt: "", ratio: "16x9" }, title: "Linked", body });
Card({
  tag: "button",
  interactive: true,
  selected: true,
  avatar: Avatar({ initials: "GH" }),
  title: "Grace",
  actions: kebab,
  body,
});
Card({ variant: "danger", title: "Delete workspace", body, footer: Button({ label: "Delete", variant: "danger" }) });
```

Variants outlined / elevated / flat / danger, vertical or horizontal, as a `div`, `a` or `button`, with media (the Ratio
names — `16x9`, the default, `4x3`, `1x1`, `21x9`, `3x4`, `9x16`; lazy by default, an overlay caption), header
avatar/actions, split footer. The title is a real heading, an `<h3>` unless `headingLevel` (2–6) fits the page's outline
better, so a screen-reader user can move card to card; a card that is itself a button (`tag: "button"`, or `interactive`
without a link) keeps a plain title, and a title passed as heading markup is used as it is. An `interactive` card that
is not a link answers Enter and Space like a button (card.js). On a narrow card the header's actions drop to a line of
their own instead of squeezing the title (the heading keeps at least `--card-heading-min-width`, 10rem, beside them),
and a long title or subtitle breaks rather than overflowing. The parts (`CardMedia`, `CardHeader`, `CardBody`,
`CardFooter`) are exported for custom compositions.

#### Card menus, status, selection and edit in place

```ts
Card({
  id: "group-spring",
  title: "spring-26",
  subtitle: "12 links",
  status: { tone: "success", label: "Live" }, // a coloured start edge + the state in words
  menu: {
    csrfToken: view.csrfToken,
    items: [
      { label: "Open", href: "/groups/spring" },
      { label: "Delete", danger: true, post: "/groups/spring/delete", confirm: "Its links stop working." },
    ],
  },
});
Card({ id: "org-acme", title: "Acme Inc.", body, edit: { href: "/orgs/acme/edit" } }); // the card…
CardEdit({ id: "org-acme", action: "/orgs/acme", cancelHref: "/orgs/acme/card", fields }); // …and its form
```

- **`menu`** puts the actions behind a ⋮ in the header — the same `RowActions` a table row uses (`display: "menu"`, the
  kit's Dropdown, or `"icons"`, an `ActionStrip`), so items link, POST (`post`, swapped with `target`) or are bare
  buttons and any may `confirm` first. A right-click on the card, or Shift+F10 / the menu key while focus is inside it,
  opens that same menu with focus on its first item — one menu, as an Explorer row has (card.js). A card whose icons are
  all on show leaves the browser its own menu. `collapse` (with `display: "icons"`) folds the icons behind a ⋮ that
  slides them out over the header (see [ActionStrip](./UI-Components-Actions.md#actionstrip)); a right-click expands it.
  Needs the card's `id`.
- **`status`** (`tone`: neutral / success / warning / danger / info) draws a `--card-status-width` edge at the card's
  start — the right in RTL, a thick system-colour border in forced colours — and says the state in words: a dotted badge
  in the header, or screen-reader text with `badge: false` when the card's own text already says it. Colour is never the
  only carrier.
- **`select`** puts a checkbox at the header's start (`value`, `name`, `form`, `checked`); a card that is no link is the
  box's label, so a click anywhere on it ticks it. `CardGrid` wires it to a bulk bar.
- **`edit`** adds an Edit link that swaps the card for its `CardEdit` form in place (`data-action` + an `outer` swap of
  `#<id>`); both carry `data-morph`, so the View Transition every rAPId swap runs grows the card into the form and back.
  Server-first: without the runtime Edit opens the form's page, Save posts (answer with a redirect, or the form again
  with its errors) and Cancel is a link. card.js moves focus into the first field and back to Edit, and Escape cancels.
  `CardEdit` is a `<form class="card">` (`tag: "form"`), so nothing inside it may post a form of its own.
- **`handle`** is a slot before everything in the header — a `SortableHandle`, which `CardGrid({ sortable })` renders.
- A tilting hover preview is `attrs: effectAttrs({ tilt: true })` on a linked card with `media`; the hover lift is a
  `translate`, so it composes with the tilt.

### [CardGrid](./reference/components-card-grid.md)

```ts
CardGrid({
  id: "links",
  ariaLabel: "Links",
  selectable: true,
  bulkAction: "/links/bulk", // posts `selected` (every ticked key) + the `op` of the button pressed
  bulkActions: html`<button type="submit" class="btn btn--outline btn--sm" name="op" value="archive">Archive</button>`,
  csrfToken: view.csrfToken,
  sortable: { form: "order-form" }, // a grip per card; the order posts as hidden `order` fields
  items: links.map((l) => ({ key: l.id, label: l.name, title: l.name, subtitle: l.url, menu: { items: actions(l) } })),
});
```

Cards that behave like rows. Selection is the DataTable's idiom: each card's checkbox joins `<id>-bulk` by its `form`
attribute (the cards are in no form, so a card's own posting menu item keeps one of its own), and the bar above the grid
— which keeps its room at rest, offering "Select N on this page" — turns to ink with the count, the operations and Clear
once a card is ticked. `selected` renders a selection (a reply that keeps one); `selectable: false` on an item leaves it
out. `sortable` makes every card a Sortable item (grid orientation): drag by the grip, or Space + the arrow keys, across
and between rows, or its two move buttons (`sortable: { moveButtons: false }` leaves them out). Shift+click, or
Shift+Space on a card's box, ticks (or clears) every card between it and the one toggled last, as a DataTable row range
does. Without the script the bar shows its operations and the boxes still post. `--card-grid-min` and `gap` (`sm`, `md`,
`lg` — Grid's scale) size the grid.

**Grid or CardGrid?** A `Grid` composes a page: a main column and an aside, a dashboard's tiles, spans you choose per
breakpoint (or `minItem` for as many columns as fit). A `CardGrid` is a collection of like cards a person acts on —
select, sort, a menu each — laid out as many as fit. Reach for CardGrid when the cards are records, Grid when they are
regions.

### [Grid](./reference/components-grid.md), [PageHeader](./reference/components-page-header.md), [Toolbar](./reference/components-toolbar.md)

```ts
Grid({ items: [GridCol({ span: 8, content }), GridCol({ span: 4, content: aside })] }); // 12 columns, 1 below md
Grid({ gap: "sm", items: tiles.map((tile) => GridCol({ span: { xs: 6, md: 4, xl: 3 }, content: tile })) }); // per breakpoint
PageHeader({
  title: "Projects",
  subtitle: "All of them.",
  breadcrumb: Breadcrumb({ items }),
  actions: Button({ label: "New" }),
});
Toolbar({ start: html`${searchInput}${statusSelect}`, end: html`${exportButton}${newButton}` });
Grid({ minItem: "md", items: tiles.map((tile) => GridCol({ content: tile })) }); // as many ≥ 16rem columns as fit
html`<div class="stack stack--lg">${PageHeader({ title: "Projects", headingLevel: 1 })}${Toolbar({ start })}</div>`;
```

A number span applies from 768px (`col-N`); an object is mobile first — `xs` at every width, `sm` from 576px, `md` from
768px, `lg` from 992px, `xl` from 1200px and `xxl` from 1400px (`col-xs-6 col-md-4 col-xl-3`). `gap` is `sm`, `md` or
`lg`. `minItem` (`sm` / `md` / `lg` = 12 / 16 / 20rem) needs no spans at all: the grid fits as many columns as hold an
item that wide. PageHeader, Toolbar and Separator carry **no outer margin**: the parent's gap (a `.stack`, a card body,
a layout column) or a margin in your own stylesheet spaces them, so they sit flush in a toolbar, a card or a dialog.
PageHeader's title is an `<h1>` unless `headingLevel` says otherwise (`2`–`6` also tighten it, for a section inside a
page). A search field in a Toolbar — with its clear button, an icon or a group — sizes like any other field (12–20rem).
For the ten layout helpers that go with it (`stack`, `cluster`, `text-truncate`, `hide-md` …), and how to write anything
else with the tokens, see [Getting Started](./UI-Getting-Started.md#the-grid-and-the-utilities).

### [Separator](./reference/components-separator.md), [Ratio](./reference/components-ratio.md), [Figure](./reference/components-figure.md)

```ts
Separator({ label: "or" });
Separator({ label: "Today", beam: true }); // a light crosses the rule and lights the label
Separator({ orientation: "vertical" }); // in a toolbar
html`<div class="stack">${form}${Separator({ label: html`<b>or</b>`, ariaLabel: "or" })}${socialButtons}</div>`;
Ratio({ ratio: "16x9", content: html`<iframe src="…" title="Talk"></iframe>` });
Figure({ media: html`<img src="…" alt="" />`, caption: "The old pier at dawn.", align: "wide" });
```

A separator is a rule with an optional centred label (`role="separator"` named by its label, or `ariaLabel` when the
label is markup; or decorative). It has no margin of its own: the parent's gap or a margin in your own stylesheet spaces
it. `beam: true` sends a soft light along a horizontal rule from the reading start every few seconds, and the label's
words light up as it passes (a masked, `aria-hidden` lit copy over the rule; `--separator-beam-color`,
`--separator-beam-text`, `--separator-beam-duration`); it is off under reduced motion, in forced colours and on paper. A
ratio box keeps an `<iframe>`, `<video>` or image at `16x9`, `4x3`, `1x1`, `21x9`, `3x4` or `9x16`; a figure is media
with a caption at `start`, `center`, `end` or `wide` (bleeds to the container) in three size steps, its media clipped to
a rounded box unless `clip: false` (media with its own radius, outline or shadow, like a device mockup). Keycaps for a
shortcut are [`ShortcutKeys`](./UI-Components-Navigation.md#shortcutsdialog-shortcutkeys).

### [ScrollArea](./reference/components-scroll-area.md), [SplitPane](./reference/components-split-pane.md)

```ts
ScrollArea({ content: changelog, maxHeight: "md", ariaLabel: "Changelog" });
SplitPane({ id: "editor", start: source, end: preview, initial: 40, min: 25, storageKey: "editor-split" });
```

A scroll area is a scroll box with themed thin scrollbars and edge shadows (`--scroll-shadow-color`, light on a dark
page). `maxHeight` is the kit's one height scale, `sm` / `md` / `lg` = 15 / 24 / 36rem (`--max-height-*`), shared with
CodeBlock and DiffView. Every scroll box follows one tab-stop rule (shared/js/scroll.js): while it overflows it is a tab
stop, so the keyboard can scroll content with no focusable children, and it has a name — `ariaLabel` (which also makes
it a `region`), else `labels.region`; while it fits it is no stop at all. A split pane is two panes and a
`role="separator"` grip: pointer drag, arrow keys (Shift for bigger steps), Home/End, double-click or Enter to reset,
the share remembered per `storageKey`; it stacks below 768px unless `keep`.

The first paint already has the `initial` share (a whole percent, which the stylesheet reads from `data-split-initial`),
and a page without the script keeps it. A share kept under a `storageKey` is only known to the script, so such a page
paints at `initial` first and then moves. Set `--split-min-start` on the split pane for a least width of the first pane
(its least height when vertical), such as `.my-split { --split-min-start: 14rem; }`: a drag and the keys stop there, and
the divider's `aria-valuenow` is the share the pane really has.

---

## Page sections

### [Tabs](./reference/components-tabs.md), [Collapsible](./reference/components-collapsible.md), [Wizard](./reference/components-wizard.md)

```ts
Tabs({
  id: "settings",
  active: "billing",
  items: [{ id: "general", label: "General", content }, { id: "billing", label: "Billing", content }],
});
Collapsible({ id: "faq-1", title: "What is this?", content, open: true });
Collapsible({ id: "filters", title: "Filters", meta: Badge({ label: "3" }), headingLevel: 4, content });
Accordion({ id: "faq", items: [{ title: "One", content }, { title: "Two", content }] });
Accordion({ id: "settings", multiple: true, items }); // rows open independently
Wizard({
  ariaLabel: "Checkout steps",
  steps: [
    { label: "Details", status: "done", href: "/checkout/details" }, // a settled step links back
    { label: "Shipping", status: "error", href: "/checkout/shipping", description: "Postcode missing" },
    { label: "Payment", status: "active" },
    { label: "Review" },
  ],
  content,
});
```

Tabs have roving tabindex, Home/End, and a `#tab-<id>` deep link that activates the tab on load (blurring it, so a
sidebar link does not paint a focus ring). A horizontal strip longer than its box scrolls sideways with no scrollbar,
and the end that hides more tabs fades out (`data-more-start` / `data-more-end` on `.tabs__list`), so a mouse user can
see there is more; `TabLinks` does the same, and a vertical list never fades. On a touch screen (`pointer: coarse`)
every tab is at least 44px tall. A collapsible row is a native `<details>` whose `<summary>` is the trigger, so it opens
and closes with no script at all; an accordion's rows share a `name` (the accordion's id), which browsers that support
it make exclusive natively. The script adds the height animation, animated exclusivity and deep links. The `<h3>` inside
the summary is for heading navigation only: the row reads in the surrounding text's type (an FAQ row, not a heading), so
set the size on the container if a row should be larger. A row's `id` is on its root, so `/faq#plans` lands on it (and
Chromium opens a closed row for a fragment inside it, even without the script); with the script, a hash naming a row (or
anything inside one) opens it on arrival — before first paint, with no transition — and on hashchange, closing the rest
of its accordion. A `Form({ validate })` that refuses a submit does the same for the field it takes the person to: every
closed row around it opens first (so does any plain `<details>`), and so for a link of its error summary. A field in a
tab that is not selected is checked and reached the same way: its tab is selected first. Panels that are alternatives
(pay by card or by invoice) hide their fields with `data-show-when` instead, which switches the other panel's fields
off; a tab only puts them out of sight. A row inside another row's content is not part of that row's accordion.
`headingLevel` (2–6, default 3; on an Accordion for every row) fits the row's heading to the page's outline without
changing its size, `meta` puts a count, a badge or a short value between the title and the mark, and
`Accordion({ multiple: true })` drops the shared name so any number of rows stay open.

A wizard marks the current step `aria-current="step"`, a done one with a check and an `error` one with a "!", each state
also in words for a screen reader. A done or error step with `href` is a link back to its page; the current and coming
steps never are. Labels that do not fit end in an ellipsis instead of widening the page, and where the strip is narrow
(a phone, a card) only the current step keeps its label on screen, under a "Step n of N" line (`labels.progress`) — the
other labels stay readable to assistive technology. `orientation: "vertical"` runs the steps down a side column, with
room for each step's `description`.

```ts
Tabs({
  id: "account",
  orientation: "vertical", // the list beside the panels from 768px
  variant: "pills", // a filled thumb instead of the underline
  ariaLabel: "Account",
  items: [{ id: "profile", label: "Profile", content }, { id: "sso", label: "SSO", content, disabled: true }],
});
TabLinks({
  ariaLabel: "Account",
  orientation: "vertical",
  items: [{ label: "Profile", href: "/account", active: true }],
});
Tabs({
  id: "inbox",
  size: "sm", // inside a card or a panel; "lg" for a page's top sections
  items: [{ id: "all", label: "All", icon: Icon("mail"), count: "1.2k", countTitle: "1,204", content }],
});
```

`orientation: "vertical"` puts the tab list beside the panels from 768px — below that it is the horizontal strip again —
and the arrow keys follow the layout (Up / Down when vertical, Left / Right otherwise; `aria-orientation` is kept in
step). The indicator then runs along the list's inline-end edge, which is the left in a right-to-left page.
`variant: "pills"` replaces the underline with a filled thumb that glides behind the selected tab, in either orientation
(`--tabs-pill-bg`, `--tabs-pill-color` and `--tabs-pill-radius` retune it). A `disabled` tab is shown (`aria-disabled`)
but skipped by the arrow keys and ignored by clicks and `#tab-<id>` links; if `active` names one, the first tab that can
be chosen is selected instead. A strip longer than its box scrolls sideways with no scrollbar drawn, and the script
scrolls the strip — never the page — to keep the selected tab in view. Choosing a tab dispatches `tabs:change`
(`detail: { tab, panel }`). `TabLinks`, the tabs that are links to pages, takes the same `orientation`, `variant` and
`size`, and its `<nav>` is named by `ariaLabel` (default `labels.nav`, "Sections"). A tab in either takes `icon`,
`count` (+ `countTitle` for the exact figure behind a rounded one) and `badge` (text or a number, drawn as a `Badge` in
`badgeTone`, or `Html`); `listAttrs` puts attributes on the strip.

A newly picked panel slides in from the side of the tab that was picked: from the end when the tab is further along the
strip, from the start when it is before the old one. It plays only when the selection changes, and never under reduced
motion.

`indicator: "clip"` (on `Tabs` and `TabLinks`; `"glide"` is the default) replaces the gliding bar or thumb with a copy
of the strip painted in the selected style — the underline's bar and colour, or the filled pill — clipped to the
selected tab with `clip-path: inset(…)`. The clip slides on a click (`--tabs-clip-duration`, `--ease-out`) and jumps on
the arrow keys, Home, End and a resize, so the text changes colour exactly at the indicator's edge instead of two
colours fading. The copy is cloned from the real tabs by tabs.js (shared/js/clip.js, which Segmented shares),
`aria-hidden`, inert and out of the pointer's way; it sits inside the strip, so a strip that scrolls carries it.
Vertical lists and right-to-left pages measure the same way. Forced colours hide the copy and keep the real selected
state; without the script the ordinary indicator shows.

---

## Content

### [Prose](./reference/components-prose.md)

```ts
Prose({ content: proseHtml(renderedMarkdown), size: "md", measure: true });
```

Styles for rendered Markdown — headings with rhythm, lists, quotes, code, tables, figures, `kbd` — on the library's
tokens. Headings scale from the body size (`--prose-h2-size` is 1.75× `--prose-size`, h3 1.35×, a step less below
576px), so a `size: "lg"` article keeps titles that read as titles; list items and table cells are body-sized.
`proseHtml()` wraps an HTML string the **server has already sanitised**; never hand it user input. A code block whose
lines run past the edge becomes a keyboard tab stop named by `labels.region` ("Code"), as every scroll box does.

### [CodeBlock](./reference/components-code.md), [DiffView](./reference/components-diff.md)

```ts
CodeBlock({ code: "deno add jsr:@tundralibs/ui", language: "bash", title: "Install", lineNumbers: true });
CodeBlock({ highlighted: codeHtml(shikiOutput), language: "ts", highlightLines: [3, 4], maxHeight: "md" });
DiffView({ title: "deno.json", view: "split", lines: diffLines(before, after) });
```

A code block renders every line as a `.code__line`, so line numbers (CSS counters) and highlighted rows never reach the
clipboard, with a header (title, language chip, an `aside` such as a status badge, copy button) and `wrap` or a
`maxHeight` that scrolls. Pass `code` (escaped) or `highlighted` (server-tokenised markup wrapped with `codeHtml()`):
the stylesheet colours the kit's own `.tok-*` classes and maps Prism's `.token.*` and highlight.js's `.hljs-*` names
onto the same tokens, so either library's server output is themed by the same custom properties. On a plain page
`code.js` runs a small regex tokeniser (json, bash, css, html, js/ts, python, php, java) over `<code data-highlight>`
blocks that carry no token markup. To mark a run inside a line, write it into `highlighted`: `<span class="tok-mark">`
emphasises it, `tok-quiet` quietens it, and `--code-mark` / `--code-quiet` retune both. The diff view takes `DiffLine`
rows (`add`, `remove`, `context`, `meta`) — `diffLines(before, after)` computes them for short texts — as a unified or
split table with number gutters, markers drawn by CSS and `+N −M` stats.
`diffLines(before, after, { granularity: "word" })` also pairs each changed line with its replacement and marks the
words that changed (`<del>` / `<ins>` with `.diff__word--remove` / `--add`, struck through and underlined so the change
does not rest on colour); `view: "inline"` draws each pair as one row. That is the way to compare two saved versions of
an editor's text: diff them on the server and render the result. `diffWords(before, after)` returns the runs on their
own for a layout of your own.

`view: "auto"` is the choice for a page a phone also opens: side by side while the view is at least 40rem wide, and
below that (a container query on the view itself, not the viewport) each old line stacks above its new one in a single
column. Both a code block and a diff view cap at the kit's one height scale, `maxHeight: "sm" | "md" | "lg"` (15 / 24 /
36rem, `--max-height-*`). A capped or unwrapped one is a keyboard tab stop only while it actually overflows, named by
its `title` or `labels.region` ("Code" / "Changes") — the same rule [ScrollArea](#scrollarea-splitpane) follows.
