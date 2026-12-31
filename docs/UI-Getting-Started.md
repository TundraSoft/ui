# Getting started

`@tundralibs/ui` is an HTML + CSS + JS component and layout library that is also the first-class UI layer for
[rAPId](https://jsr.io/@tundralibs/rapid). Plain pages get a themeable, CSP-clean bundle with one `<link>` and one
`<script>`; a rAPId app gets typed, escaped-by-default templates for every component and layout, a document shell, and
error pages that plug straight into `Application.initialize`.

---

## TL;DR

- **Plain HTML**: load `ui.css` and `ui.js` from the versioned CDN (or self-host the same two files). Write the markup
  the components document; the behaviour script finds it by `data-*` attributes and ARIA roles.
- **rAPId**: `import { Card } from "@tundralibs/ui/card"` and render it inside your route templates. Hand
  `createCoreTemplate()` and `errorTemplates` to `Application.initialize({ ui })` and every page has the assets, a skip
  link and a toast region. See [rAPId integration](./UI-Rapid.md).
- **Themes are one stylesheet** loaded after the bundle that overrides tokens. Dark mode is built in. See
  [Theming](./UI-Theming.md).
- **No inline styles or scripts, ever** — a strict CSP needs no `'unsafe-inline'`. What it has to list depends on where
  the files come from: see [CSP](#csp).
- **Chrome/Edge 105, Firefox 108, Safari 16 and later** (late 2022); tested in Chrome, with a smoke suite in current
  WebKit and Firefox. High contrast, right to left and print are supported. See [Browsers](#browsers).

---

## Install

### Plain HTML (CDN)

<!-- x-release-please-start-version -->

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tundralibs/ui@0.46.0/dist/ui.css">
<script src="https://cdn.jsdelivr.net/npm/@tundralibs/ui@0.46.0/dist/ui.js" defer></script>
```

<!-- x-release-please-end -->

Pin the version. The package's `version.ts` carries the sha384 integrity hash of each file for the version it was built
with, if you want to add `integrity="…" crossorigin="anonymous"` (a rAPId app gets that for free).

### Self-hosted

```sh
npm install @tundralibs/ui      # dist/ui.css, dist/ui.js
```

Serve `node_modules/@tundralibs/ui/dist/` under any path and link the two files. Nothing else in the package is needed
at runtime.

### rAPId (JSR)

```sh
deno add jsr:@tundralibs/ui         # Deno
npx jsr add @tundralibs/ui          # Node / Bun
```

Every component is its own export (`@tundralibs/ui/card`, `@tundralibs/ui/data-table`, …), layouts are under
`@tundralibs/ui/layouts`, the shell and error pages under `@tundralibs/ui/templates/*`. See the
[Reference](./Reference.md) for the full list.

---

## A first page

<!-- x-release-please-start-version -->

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tundralibs/ui@0.46.0/dist/ui.css">
  </head>
  <body>
    <div class="layout layout--stacked layout--boxed">
      <header class="layout__header">
        <nav class="navbar" aria-label="Site">
          <a class="navbar__brand" href="/">Acme</a>
          <button
            type="button"
            class="navbar__toggle js-only"
            data-toggle="#site-links"
            data-toggle-class
            aria-expanded="false"
            aria-controls="site-links"
            aria-label="Open menu"
            data-label-open="Open menu"
            data-label-close="Close menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16"></path>
            </svg>
          </button>
          <div class="navbar__nav" id="site-links">
            <a class="navbar__link navbar__link--active" href="/" aria-current="page">Home</a>
            <a class="navbar__link" href="/docs">Docs</a>
          </div>
          <div class="navbar__spacer"></div>
          <div class="navbar__actions">
            <button type="button" class="theme-toggle btn btn--ghost js-only" data-theme-toggle="next">
              <span data-theme-when="light">Dark mode</span><span data-theme-when="dark">Light mode</span>
            </button>
          </div>
        </nav>
      </header>
      <main class="layout__content" id="main-content">
        <div class="card card--elevated">
          <div class="card__header">
            <h3 class="card__title">Hello</h3>
          </div>
          <div class="card__body">
            <p>The base, unthemed.</p>
          </div>
        </div>
      </main>
    </div>
    <script src="https://cdn.jsdelivr.net/npm/@tundralibs/ui@0.46.0/dist/ui.js" defer></script>
  </body>
</html>
```

<!-- x-release-please-end -->

Below 768px the links fold behind the menu button, which needs the `id` it names in `data-toggle`; the theme button
shows the words for the mode a click goes to. Both are `js-only`: hidden when there is no script to answer them.

The markup for every component is exactly what its template renders; the [catalogue](#see-everything) shows all of it,
and [Recipes](./UI-Recipes.md) walks through complete pages in both flavours.

---

## How the bundle is put together

`ui.css` declares its cascade layers up front and keeps everything inside them:

```css
@layer tokens, reset, base, layouts, components, utilities, print;
```

- **tokens** — every colour, size, radius, shadow, font and motion value as a custom property on `:root`, with the dark
  variants.
- **reset** — a modern reset (box-sizing, margins, `dialog` centring, list padding for class-carrying lists).
- **base** — typography, the shared motion keyframes and the page plumbing (`.container`, `.sr-only`, `.skip-link`,
  `.js-only`, text helpers: `.text-xl`, `.text-lg`, `.text-sm`, `.text-xs`, `.text-2xs`, `.text-muted`, `.text-subtle`,
  `.text-mono`, `.text-caps`, `.text-nums`). Paragraphs wrap with `text-wrap-style: pretty`, so none ends on a lone
  word.
- **layouts** — the eight page frames.
- **components** — every component's structural CSS, token-driven only.
- **utilities** — the ten layout helpers below; after the components, so a helper always beats a component's own rule.
- **print** — what reaches paper (see [Printing](#printing)); last, and only inside `@media print`.

Plus one small unlayered block: the page-level `html` / `body` rules (font, line height, text colour, canvas,
`color-scheme`), so a host page's own unlayered defaults cannot override them (see [Theming](./UI-Theming.md)).

Anything you write _outside_ a layer wins over all of it regardless of specificity, which is how
[themes](./UI-Theming.md) work with no `!important`.

`ui.js` is the concatenation of one small IIFE per component that needs behaviour, plus the shared ones under
`shared/js/` (`init` registers every script's setup, `enhance` adds `html.js` for progressive enhancement, `toggle`,
`dismiss`, `theme-toggle`, `collapse-sidebar`, `filter`, `view-switch`, `busy`, and the helpers the components call:
`motion`, `float`, `pointer`, `keys`, `focus`, `scroll-lock`, `layer`, `listbox`, `dialog`, `label-control`, `live`; the
full list is under [Custom builds](#custom-builds)). Events are delegated on `document` and keyed off `data-*`
attributes or ARIA roles, and per-element setup goes through `uiInit`, which watches the document: markup that arrives
later — a rAPId swap, a Repeater row, a cloned `<template>`, your own code — is set up as it arrives, with no re-wiring.

### The grid and the utilities

The grid is 12 columns. A cell's span is a number (`col-N`, applied from 768px; every cell is full width below that, or
two-up with `phoneColumns: "2"`) or a span per breakpoint, mobile first — `xs` at every width, `sm` from 576px, `md`
from 768px, `lg` from 992px, `xl` from 1200px, `xxl` from 1400px (the same scale as the `hide-*` helpers and the
layouts' bands):

```ts
Grid({
  gap: "sm", // "sm" | "md" | "lg"
  items: tiles.map((tile) => GridCol({ span: { xs: 6, md: 4, xl: 3 }, content: tile })),
});
// → <div class="grid grid--gap-sm"><div class="col-xs-6 col-md-4 col-xl-3">…

// No spans at all: as many columns as fit at a minimum item width (12 / 16 / 20rem).
Grid({ minItem: "md", items: tiles.map((tile) => GridCol({ content: tile })) });
```

`styles/utilities.css` holds ten helpers, each doing more than one thing:

| Class                             | What it does                                                              |
| --------------------------------- | ------------------------------------------------------------------------- |
| `stack`                           | A flex column with `--space-4` between its children.                      |
| `stack--sm` / `stack--lg`         | The same column with `--space-3` / `--space-6`, beside `stack`.           |
| `cluster`                         | A row that wraps, items centred, `--space-2` apart: chips, buttons, tags. |
| `text-truncate`                   | One line, cut with an ellipsis.                                           |
| `hide-sm` / `hide-md` / `hide-lg` | Hidden _below_ 576 / 768 / 992px.                                         |
| `hide-md-up` / `hide-lg-up`       | Hidden _from_ 768 / 992px: the phone-only twin of something.              |

For anything else (a margin, a gap, an alignment, a surface), write it in your own stylesheet with the tokens, under a
class named for what the thing is:

```css
.invoice-summary {
  margin-block-start: var(--space-6);
  padding: var(--space-4);
}
```

Page CSS written outside any layer wins over the kit, helpers included, with no `!important`.

---

## Custom builds

The published bundle carries every component. A site that uses a dozen can build its own `ui.css` / `ui.js` from the
sources. The JSR package ships them (`styles/`, `tokens/`, `components/`, `layouts/`, `shared/`; the npm package carries
only `dist/`, so install from JSR — `npx jsr add @tundralibs/ui` puts the files under `node_modules/@tundralibs/ui` — or
vendor the directories from the repository). Each component is one `components/<name>/<name>.css` plus, where it has
behaviour, one `components/<name>/<name>.js` IIFE with no imports between files.

**CSS.** Write an entry that imports the layers in the order `styles/index.css` uses and only the components you need,
then run it through PostCSS with `postcss-import`, `postcss-mixins` and `postcss-nesting` (the same three plugins
`scripts/build-css.ts` uses; the sources rely on native nesting, which the build downlevels for 2022 browsers):

```css
/* my-ui.css — a custom build of @tundralibs/ui */
@layer tokens, reset, base, layouts, components, utilities, print;

@import "@tundralibs/ui/styles/mixins.css";
@import "@tundralibs/ui/tokens/default.css" layer(tokens);
@import "@tundralibs/ui/styles/reset.css" layer(reset);
@import "@tundralibs/ui/styles/base.css" layer(base);
@import "@tundralibs/ui/styles/typography.css" layer(base);
@import "@tundralibs/ui/styles/motion.css" layer(base);
@import "@tundralibs/ui/styles/page.css";

@import "@tundralibs/ui/layouts/layout.css" layer(layouts);
@import "@tundralibs/ui/layouts/stacked/stacked.css" layer(layouts);

@import "@tundralibs/ui/styles/shared.css" layer(components);
@import "@tundralibs/ui/components/button/button.css" layer(components);
@import "@tundralibs/ui/components/card/card.css" layer(components);
@import "@tundralibs/ui/components/input/input.css" layer(components);
@import "@tundralibs/ui/components/form-field/form-field.css" layer(components);
@import "@tundralibs/ui/components/modal/modal.css" layer(components);

@import "@tundralibs/ui/styles/utilities.css" layer(utilities);
@import "@tundralibs/ui/styles/print.css" layer(print);
```

Keep `mixins.css` (first, and without a layer: it emits nothing, it defines the focus ring, control frame, panel surface
and close button the stylesheets expand with `@mixin`), `tokens`, `reset`, `base` (all three files), `page.css`,
`layouts/layout.css` and `styles/shared.css` (first in the components layer: the looks several components share — the
field frame and its focus and disabled states, the floating panel surface, the dialog shell, the close and clear buttons
— are defined there once, with every member in one selector list; members you did not import never match); everything
else is optional. A page with a `Chart` also imports `styles/chart-skin.css`, without a layer: it puts the engine's
tooltip and menus on the kit's tokens. Some components style their neighbours' hooks — `skeleton.css` paints the
`[data-busy]` veil every swap wears, `form-field` holds the error slot `input`, `select` and the pickers report into,
`combobox` is what `select` and `datepicker` render their lists with, `datepicker` is the trigger and panel
`monthpicker` builds on, `layouts/tab-bar.css` is the phone tab bar of `RailLayout` and `SidebarLayout`, and a
`ConsentBanner` with `purposes` draws a `switch` — so take a component's dependencies with it (its stylesheet's class
names say which). The `@supports` blocks around `color-mix()` and the `@layer` statement survive minification with
esbuild; other minifiers may not keep either, so check the output for both.

**JS.** Concatenate `shared/js/init.js` first — every component script registers its setup through `uiInit` and looks
markup selectors up with `uiFind` — then the helpers the components call: `motion` (`uiMotion`, every script that hides
something), `float` (`uiFloat`, positioned panels), `pointer` (`uiPointer`, "did a finger do this"), `keys` (`uiKeys`:
arrow keys that follow the reading direction, type-ahead), `focus` (`uiFocus`: what can take focus, and where it goes
when its place disappears), `scroll-lock` (`uiScrollLock`: the page held still behind a dialog or the drawer), `layer`
(`uiLayer`, outside click and Escape for Dropdown, Popover, the date, time and colour pickers and the context menu),
`listbox` (`uiListbox`: Combobox, Select, the command palette, the time picker, `Input({ action })`), `details`
(`uiDetails`, a `<details>` opened or closed at once: Collapsible, Form; the Breadcrumb's folded menu), `picker`
(`uiPicker`: the one open/close/placement shell of Select, Combobox, the date, month, time and colour pickers, Form),
`dialog` (`uiDialog`: Modal, Sheet, Lightbox), `unsaved` (`uiUnsaved`: what a guarded form or dialog counts as an edit),
`label-control` (a field label naming a DatePicker or MonthPicker), `live` (`uiLive`: `live-feed`, `presence`,
`load-more`), `net` (`uiNet`: the CSRF and swap headers of a script's own request — Editor, Combobox, Form, LockScreen),
`drag` (`uiDrag`: Kanban, Sortable), `form-reset` (`uiReset`: the date, month, time, date-time pickers, Slider and
Choice), `swipe` (`uiSwipe`: Sheet, Toast, swipe rows, the sidebar drawer), `files` (`uiFiles`: Dropzone, FileInput)
`requests` (`uiRequests`, following the request a click starts: Button, Form, Otp, Dropzone, Toast, LikeButton, Inbox,
the effects), `scroll` (`uiScroll`, "more this way" fades and scroll boxes: Tabs, Segmented, DataTable, Editor, the
command palette, `dialog`, `toggle`), `clip` (`uiClip`: Tabs and Segmented with `indicator: "clip"`), `suggest`
(`uiSuggest`: the Editor's `/`, `@` and `:` lists), `selection` (`uiSelection`: the ticked rows of a DataTable and cards
of a CardGrid), `card-number` (`uiCard`: Input and CardFields), `liquid` (`uiLiquid`: LiquidGauge) and `format`
(`uiFormat`: number formats, `{key}` filling of labels and URLs).

The rest of `shared/js/` is behaviour that markup asks for, with no component script behind it: `header-offset` (every
layout with a sticky header: it writes the header's real height to `--scroll-padding-top`), `toggle` and `dismiss`,
`theme-toggle`, `collapse-sidebar` (Sidebar), `busy` (the veil over a region being swapped), `filter`, `view-switch`,
`copy` (CopyButton, CodeBlock), `autosubmit` (`Form({ autosubmit })`), `show-when`, `print-page` and `swipe-actions`
(`SwipeRow({ actions })`).

The simplest correct build takes all of `shared/js/` with `init.js` first (about 28 KB gzipped once minified). Then add
each chosen component's `.js`, after every helper: some components take a helper when they load (Lightbox and Sheet
`uiDialog`, Combobox `uiListbox`, every picker `uiPicker`, DataTable and CardGrid `uiSelection`), so a component placed
before its helper fails to start. `ChoiceCardGroup({ min, max })` is checked by `choice.js`. Among the components order
does not matter, and setup runs in the order the scripts registered — the rules `scripts/build-js.ts` follows. Serve it
`defer`.

**rAPId apps** need no custom build to drop unused _templates_: those are tree-shaken by the import graph. A custom
build only trims the shipped CSS and JS, so do it when the ~85 KB gzipped of styles and ~165 KB of scripts the full
bundle costs matters for the page.

---

## Dark mode

`data-theme="dark"` on `<html>` forces dark, `data-theme="light"` forces light, nothing set follows the OS — or the
site's `data-theme-default` when it carries one (a dark-first site renders `data-theme-default="dark"`). Any element
with `data-theme-toggle` flips it and persists the choice in `localStorage`. Every token file ships both a
`prefers-color-scheme: dark` block and a `[data-theme="dark"]` block so an explicit choice always wins. Both are
screen-only: paper always gets the light palette (see [Printing](#printing)).

---

## Browsers

The floor is **Chrome and Edge 105, Firefox 108, Safari 16 (iOS 16)**, the browsers of late 2022. The minifier is held
to it (`BROWSER_TARGET` in `scripts/minify.ts`): syntax newer than the floor is rewritten or fails the build, so
`ui.css` and `ui.js` parse in every browser from there on, and each script starts inside its own error guard.

**What is tested:** every suite runs in Chrome. Every pull request also runs a smoke suite in Playwright's WebKit
(Safari's engine) and Firefox: each demo page at desktop and phone width, with no script errors, the bundle started, no
sideways overflow and dark mode applied, plus the behaviours most likely to differ between engines (the Select and
Combobox lists, the date picker, Otp, form validation, the native `<dialog>`, `<details>` rows, the Popover API tooltip,
the editor's `execCommand`, charts) and, in WebKit, a phone with touch. Those engines are current releases, so the floor
itself is only held by the build; a bug report from an older Safari or Firefox is welcome.

A few newer features are used where a browser in the range has them. Below their version a component loses an extra,
never its function:

| Feature                        | Arrived                                          | Older browsers in the range                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `:has()`                       | Chrome 105, Safari 15.4, Firefox 121             | Firefox 108–120: an Explorer in a narrow place on a wide screen keeps its folder panel instead of the folder picker; an open Select, Combobox or picker list is clipped at a modal's or sheet's edge (it still scrolls); a table row holding an open menu can paint under the next row; an Alert's action does not wrap under the text on a phone; the Pricing period toggle marks the chosen period by text colour alone and draws no focus ring; a TimePicker that fails a check in the browser shows its message without the red border; a compound field (Select, InputGroup, TimePicker, Editor, Transfer, Dropzone) draws its focus frame after a mouse click as well as after Tab. |
| Popover API                    | Chrome 114, Safari 17, Firefox 125               | Toasts stay under an open modal; a Tooltip inside a table can paint under a sticky cell or the next row.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Container queries              | Chrome 105, Safari 16, Firefox 110               | Firefox 108–109: a `Breadcrumb({ collapse })` never folds its middle crumbs.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Animating `grid-template-rows` | Chrome 107, Safari 16, Firefox 66                | Chrome and Edge 105–106: Collapsible and Accordion open and close without the slide.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `@media (scripting: none)`     | Chrome 120, Safari 17, Firefox 113               | Only with JavaScript turned off: Menubar and Navbar menus stay shut instead of showing in the page; a Kanban card's ⋮ opens nothing, so its Move form is out of reach; a LogoCloud marquee cannot be stopped.                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `color-mix()`, `svh`           | Chrome 111 (`svh` 108), Safari 16.2, Firefox 113 | Inside `@supports`: the plain token colour and `vh` are used instead.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

### High contrast

In forced-colours mode (a Windows contrast theme, or Firefox's own colour override on any system) the system replaces
the palette and drops every background and shadow. Where a component showed its state with a fill alone — a Switch's
position, the checked Segmented option, a pressed Toggle or editor tool, the current page in Pagination, the chosen
Pricing period, the current Carousel dot — it marks that state in the system's own `Highlight` / `HighlightText` colours
instead, a Modal and a Tooltip keep a border, and focus rings stay visible. `test-catalogue.ts` renders every component
in forced colours and fails when a state change or a control disappears.

### Right to left

Set `dir="rtl"` on `<html>` (or any ancestor). Layouts and components lay out with logical properties, directional icons
(Carousel, DatePicker, Lightbox and Tree arrows) mirror, a Switch's thumb travels left and an Avatar stack overlaps the
other way. `test-catalogue.ts` measures those on right-to-left copies of their pages.

---

## Printing

Paper gets its own small layer (`styles/print.css`, the last cascade layer):

- **The light palette.** Both dark token blocks are screen-only, so a page printed in dark mode reaches paper light —
  printers drop backgrounds, and dark-mode text used to print pale on white. Charts drawn in dark mode print their
  labels and grid lines in the light palette too. A theme's own dark blocks need the same condition (see
  [Theming](./UI-Theming.md#dark-mode)).
- **No chrome.** The sidebar, the navbar's links and actions, rails, the docs table of contents, the menubar, toasts,
  floating panels, back-to-top, FABs, the consent banner, loading and progress bars and tours are left off, so the
  content takes the page's width. A sticky header prints once, where it is.
- **Whole rows.** Table rows, cards, figures, alerts, code samples, timeline items and charts are kept on one page where
  they fit, and headings stay with what follows them.
- **No caps.** A capped scroll box (a DataTable with `maxHeight`, a ScrollArea, a code sample, a diff, a chat) grows to
  its content, since nothing can be scrolled to on paper. Reveal blocks print where they end up.

Anything else an app wants left off — its own toolbar, a page's action buttons — takes `data-print="hide"`:

```html
<div class="form-actions" data-print="hide">…</div>
```

In a template, pass it through `attrs`: `FormActions({ content, attrs: { "data-print": "hide" } })`.

---

## CSP

No component emits `style=`, `onclick=`, `<style>` or inline `<script>`. Values that must vary per element (a slider's
fill, a segmented control's thumb, a fixed-position dropdown) are written by the scripts as CSS custom properties or
CSSOM style sets, never as inline attributes in markup. The example app runs every page through an
inline-style/inline-script grep in its test.

The policy depends on where the bundle comes from:

| Setup                                                 | `script-src`                      | `style-src`                                    |
| ----------------------------------------------------- | --------------------------------- | ---------------------------------------------- |
| Self-hosted (`createCoreTemplate({ assets: "/ui" })`) | `'self'`                          | `'self'`                                       |
| CDN (the default of `createCoreTemplate()`)           | `'self' https://cdn.jsdelivr.net` | `'self' https://cdn.jsdelivr.net`              |
| Either, on a page with a chart                        | add `https://cdn.jsdelivr.net`    | add the two hashes in `APEXCHARTS.styleHashes` |

`'self'` stays in the CDN row for rAPId's runtime, which the app serves. The integrity hashes on the CDN files are
checked as well as the host, not instead of it. The chart engine is on jsDelivr whichever way the bundle is served, and
it adds `<style>` elements of its own: see [Charts](./UI-Charts.md#loading-the-engine).

---

## Translating the built-in text

Components print a little text of their own: a "Close" button, "No matches.", "3 rows selected", a chart legend's
"visible. Press Enter or Space to toggle.". Every such string can be replaced.

- **`labels`** — a component that prints text takes `labels?: Partial<XLabels>`. The exported `XLabels` type lists every
  string with its default; pass the ones you want to change.
- **`label` and `ariaLabel`** are not part of that: `label` is the visible label of a control, `ariaLabel` is its
  accessible name when nothing visible names it.
- **Scripts hold no wording.** Text a script shows later ("Upload failed", "Copied") travels in the markup as
  `data-label-*` attributes the template renders from `labels`, so a translation needs no script change. In plain HTML,
  write those attributes yourself; without them the script falls back to English.

```ts
import { DataTable } from "@tundralibs/ui/data-table";
import { Pagination } from "@tundralibs/ui/pagination";
import { withLabels } from "@tundralibs/ui/shared/labels";

// At one call site:
DataTable({ id: "invoices", columns, rows, rowKey: (r) => r.id, labels: { clearSelection: "Auswahl aufheben" } });

// Once per language: the same component with different defaults.
export const PaginationDe = withLabels(Pagination, { next: "Weiter", previous: "Zurück" });
```

`withLabels` returns a plain function with the component's own props; a label passed at a call site still wins. Keep one
wrapped set per language. Nothing is global, so two requests in different languages never meet. Counts and names are
placeholders in braces (`{n}`, `{name}`); a plural is two keys (`countOne`, `countOther`). A component with a type
parameter (`DataTable<T>`) loses it when wrapped, so pass `labels` at its call sites or wrap it in a function of your
own.

---

## Shared vocabulary

The same idea has the same name and the same values on every component. The types are in
`@tundralibs/ui/shared/vocabulary`, for an app's own components to use as well:

| Type           | Prop            | Values                                                                                          |
| -------------- | --------------- | ----------------------------------------------------------------------------------------------- |
| `Tone`         | `tone`          | `neutral`, `accent`, `success`, `warning`, `danger`, `info`: what something means, as a colour. |
| `ControlSize`  | `size`          | `sm`, `md` (default), `lg`: the three `--control-height-*` tokens.                              |
| `HeadingLevel` | `headingLevel`  | `2` to `6`, to fit the page's outline. `<h1>` is the page's own.                                |
| `IconSlot`     | `icon`, `lead`… | The name of a kit icon or a registered one, or any `Html`.                                      |

A `variant` is a look (outline, ghost), never a meaning. A component whose set is smaller says why on the prop.

---

## Icons

The library ships a small line-icon set (96 names, 24×24, `currentColor`, primitive shapes only). Three ways to use it:

```ts
import { Icon, iconNames, IconSprite } from "@tundralibs/ui/shared/icons";
Icon("search", { size: 16 }); // inline SVG, in any template — typed `IconName`
IconSprite(); // one hidden <svg> of <symbol id="icon-…">s, inline once per page
```

```html
<!-- plain HTML, after inlining IconSprite() or when self-hosting dist/icons.svg -->
<svg width="16" height="16" aria-hidden="true">
  <use href="#icon-search"></use>
</svg>
<svg width="16" height="16" aria-hidden="true">
  <use href="/ui/icons.svg#icon-search"></use>
</svg>
```

`dist/icons.svg` is part of the bundle (`copyUiAssets()` copies it; the version manifest carries its URL and hash).
Browsers refuse a cross-origin `<use>`, so from the CDN inline the sprite rather than referencing the file.

Every icon prop (`iconStart`, `icon`, `lead`, `brand`, …) accepts any `Html`, so a bigger set is a one-line helper away:

```ts
import { raw } from "@tundralibs/rapid/ui";
import { icons } from "lucide-static"; // or any set that gives you SVG strings
const lucide = (name: keyof typeof icons) => raw(icons[name]); // constant markup, never user data
Button({ label: "Print", iconStart: lucide("Printer") });
```

The built-in set is the library's own vocabulary, not a general icon library — that is a separate product, and the
recipe above is the intended way to bring one.

To use an icon of your own **by name** — a brand mark for a sign-in button, a product glyph — register it once at
startup. The value is the inner markup of a 24×24 `viewBox`, drawn like the set (`fill="none"`, `currentColor` strokes)
or with fills of its own. Afterwards `Icon("google")`, `Button({ iconStart: "google" })`, a `ListGroup` row's
`icon: "google"` and a `MenuItem`'s `icon: "google"` draw it, and `IconSprite()` includes it. The kit ships no brand
logos: they are trademarks, they are multicolour, and they change.

```ts
import { registerIcons } from "@tundralibs/ui/shared/icons";
registerIcons({ google: GOOGLE_G_SVG_INNER }); // constants from your own code, never request data

// For the type checker: names you registered.
declare module "@tundralibs/ui/shared/icons" {
  interface IconRegistry {
    google: true;
  }
}
```

A built-in name cannot be replaced, and `Icon()` throws on a name that is neither built in nor registered, so a typo
fails at render. `dist/icons.svg` holds the built-in set only.

---

## See everything

```sh
deno task build && deno task build:demos
open demo/index.html
```

`demo/` is a site built from the library, navigated by its collapsible sidebar alone. `demo/components/<name>.html` is
one page per component — every declared variant, size, tone and state (the test suite fails if a component or variant is
missing), the usage code, and the CSS and JS hooks. `demo/foundations/` covers tokens, typography, icons, the grid and
utilities, motion, themes and dark mode, and the theme builder. `demo/layouts/` previews the eight frames at three
widths, `demo/rapid/` the integration and the error pages, and `demo/admin/` is a complete admin example on a theme. The
header switches the theme, the density and light/dark for the whole site. `deno task app` serves the same components
from a real rAPId application with the server-driven pieces wired to routes.

The same tooling runs on Node (`npm run …`) and Bun (`bun run bun:…`), except formatting, linting, type-checking and the
reference generator, which need Deno.

---

## Next

- [Recipes](./UI-Recipes.md) — real pages, each as a rAPId route and as plain HTML: shell, sign-in, dashboard, invoices,
  uploads, search, notifications, an international contact form.
- [Components](./UI-Components.md) — every component in a line, and a page per group with usage;
  [validation](./UI-Components-Forms.md#validation) is on the forms page.
- [Layouts](./UI-Layouts.md) — the page frames and how they respond.
- [rAPId integration](./UI-Rapid.md) — the shell, swaps, forms, history.
- [Theming](./UI-Theming.md) — tokens, dark mode, custom partials.
- [Charts](./UI-Charts.md).
- [Upgrading](./UI-Upgrading.md) — what changed between versions, old name to new.
- [Reference](./Reference.md) — every export.
