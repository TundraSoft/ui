<!--
Frozen on 2026-12-27. This is the agent guide (CLAUDE.md) as it stood before it was cut down to rules: the project's
history, round by round, kept for the reasons behind a decision. No agent loads it and nothing is added to it. Names in
it may have been renamed since; the code and docs/UI-Upgrading.md are the truth, and the rules in force are in CLAUDE.md.
Everything below the next line is the old file; the name of a downstream app and local paths were taken out.
-->

# theming — agent guide

## What this project is

A standalone HTML + CSS + JS component library (cards, grids, forms, modals, notifications, navigation, typography, …)
that is a **first-class UI layer for [rAPId](https://jsr.io/@tundralibs/rapid)** — usable as plain CSS/JS by anyone, but
built so a rAPId app can drop it in as `ui.core` / `ui.layout` and get every component working with rAPId's
swap/live/history runtime with zero glue code.

This file is the spec for rAPId's UI contract — what a component _must_, _must not_, and _may_ do to work seamlessly
with rAPId — followed by the project's history, round by round. A dated section records what was true when it was
written: where a later section contradicts an earlier one, the later one holds. "Styling approach", "CSS rules" and
"Tooling and distribution" are standing rules. The contract below was verified against rAPId's source
(`packages/rapid/ui/*.ts` and `packages/rapid/docs/Rapid-UI.md` in the TundraLibs monorepo) at rAPId 0.4.0;
`examples/tests/test-contract.ts` now holds every hook this library depends on against the installed version (the pin is
in `deno.json`), so check there before relying on a claim here.

## The one rule that makes everything else possible

**rAPId's runtime imposes no CSS classes, no ARIA roles, and no DOM structure on you.** Its entire client-side contract
is a small set of `data-*` attributes (below) plus one optional class (`rapid-error`, on its _own_ fallback error page,
easily overridden). Grepping rAPId's UI runtime source for `class=`/`aria-`/`role=` turns up nothing else. That means
this library owns its whole class/ARIA vocabulary — the only job is to not collide with rAPId's `data-*` names and to
correctly participate in the integration points below.

## Compatibility contract (verified against `packages/rapid/ui/*.ts`)

### 1. Markup is `Html`, never a raw string

rAPId's `html` tagged template (`@tundralibs/rapid/ui`) escapes every interpolated value by default; the only way to
embed pre-rendered markup is `raw()` or composing another `Html` value (an `Html` value is branded with a module-private
symbol specifically so untrusted JSON-shaped data can never impersonate trusted markup by accident).

Any component this library ships as a **TS template function** (as opposed to a plain `.css`/`.js` asset) must:

- Build its markup with `html`/`template()` from `@tundralibs/rapid/ui`, never string concatenation.
- Accept typed props and interpolate them normally — they get escaped for free.
- Only use `raw()` when composing a value that is _already_ `Html` (e.g., a Grid composing already-rendered Card
  fragments) — never on a caller-supplied string.

This mirrors rAPId's own security model exactly and means a component built this way is safe by construction, the same
way `Card` is in rAPId's own scaffold example.

### 2. Interactivity is `data-*` attributes, not custom JS wiring

rAPId's swap runtime (served at `ui.runtimePath`, default `/__rapid/ui.js`) reads these attributes directly off elements
— a component that wants server-driven behavior (fetch a fragment, swap it in) declares them instead of writing its own
fetch/DOM code:

| Attribute     | Meaning                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------- |
| `data-action` | URL to fetch.                                                                                           |
| `data-method` | HTTP method — default `get`, or `post` if the element is a `<form>`.                                    |
| `data-target` | CSS selector for what gets updated — defaults to the triggering element itself.                         |
| `data-swap`   | `outer` \| `append` \| `prepend` \| (default: replace the target's `innerHTML`).                        |
| `data-load`   | Lazy-load marker — fetches on mount, GET only.                                                          |
| `data-push`   | Opt into history push for this action (needs `history` — see below); value may override the pushed URL. |

Config overrides live as `data-*` on `<body>`, read once at runtime start: `data-csrf-cookie` (default `csrf`),
`data-csrf-header` (default `x-csrf-token`), `data-swap-header` (default `rapid-swap`), `data-redirect-header` (default
`rapid-redirect`), `data-live-path` (default `/ws`). Components should never hardcode these header/cookie names — if a
component's own script needs them, read the same `<body
data-*>` values the runtime does, don't assume the defaults.

The runtime dispatches bubbling `CustomEvent`s a component can listen for instead of polling: `rapid:swapped`
(`detail: { status, url, method,
swap, title? }`) and `rapid:error` (`detail: { status, body }`). It exposes
`window.rapid.swap(url, target, opts)` and `window.rapid.refresh(target)` as the only public JS API surface for
triggering a fetch+swap programmatically; with the history module loaded it adds
`window.rapid.history.push(url, target, opts?)` (a swap that also pushes the URL — GET only, the region needs an `id`).

### 3. Swap fragments must be self-contained

Any server route can return just _one region's_ fragment (a swap), with no document wrapper, no layout, no core — the
three tiers (`core` / `layout` / route template) are skipped entirely on a swap. Every component must therefore render
correctly as a **bare, standalone fragment**: no assumption that a parent's wrapper class/attribute is present, no
dependency on sibling markup existing. A Card, a Grid item, a notification, a modal's body — each must be a complete,
valid fragment on its own.

### 4. A region that supports back/forward navigation needs a stable `id`

rAPId's history module (`ui.history: true`, served at `/__rapid/history.js`) pushes a browser history entry keyed to a
CSS selector built from the swapped element's `id` (`'#' + CSS.escape(region.id)`) — **it refuses to push if the region
has no `id`**, logging a console warning instead. Any component meant to be a pushable page region (a main content area,
a paginated list) must render with a stable, predictable `id`. Only `GET` swaps are pushable; a `POST` form swap is
refused for push the same way.

On restore (`popstate`), history re-fetches via `window.rapid.swap()` with **no DOM cache** — a restored region is a
fresh server round-trip, not a client-side snapshot. Design accordingly: don't assume component JS state survives a
back-navigation; re-initialize from the fresh markup.

### 5. Realtime components subscribe to `rapid:push`, never open their own socket

rAPId's live module (`ui.live: true`, served at `/__rapid/live.js`) owns the one websocket connection (default path
`/ws`, overridable via `data-live-path`) and channel subscriptions (`window.rapid.live.connect(channel)`). A component
that wants live updates (a live notification feed, a presence indicator) listens for the `rapid:push` `CustomEvent`
(`detail: { channel, data }`) on `document` — it must **never** open its own `WebSocket`. Connection state is observable
via the `rapid:live` event (`detail: { connected }`).

### 6. Forms render around rAPId's validation-error shape

Server-side validation failures surface through `formState()` as `RapidFormError`:
`{ state: 'error', message, fields, values }` — where `fields` is per-field messages and `values` is the re-fillable
subset of the submission (`keptValues()` deliberately strips out nested objects/arrays/file uploads — **a file input is
never echoed back into re-rendered markup**). Form components (inputs, field-error text, form-level error banners)
should be designed to render directly from this shape, so a rAPId app's form handler can pass it straight through with
no translation layer.

### 7. Pagination / "load more" is built on `withQuery()`'s merge semantics

`withQuery(path, base, patch)` merges a base query (typically the current `view.query`) with a patch object — a patch
value of `undefined` deletes that key, everything else overwrites. A pagination/"load more" component's generated links
should assume this exact merge behavior (so a page that already has `?sort=name` keeps it when adding `?page=2`), not
invent its own query-string logic.

### 8. Assets are served through `view.asset()` — don't self-version

`view.asset(path)` appends `?v=<djb2-hash-of-file-contents>` for cache-busting (served with
`Cache-Control: public, max-age=31536000,
immutable`); rAPId owns this hashing when `server.static`'s
`fingerprint: true`. This library's build output should therefore be a **small, stable set of file paths** (e.g. one CSS
bundle, one JS bundle, maybe a few more) that `view.asset()` can version — it must not _also_ hash its own output
filenames, or the two versioning schemes fight each other and cache-busting breaks.

### 9. No inline styles or scripts — CSP is a first-class target

rAPId's own built-in fallback (`DefaultErrorPage`) uses inline `style=` attributes and says outright that it is **not**
compatible with a strict CSP (`style-src`/`script-src` without `unsafe-inline`) — that's a known, accepted gap in
rAPId's minimal fallback, not a pattern to copy. This library should do better: no inline `style=`/`onclick=`-style
attributes anywhere, so a rAPId app adopting it can run a strict CSP. Provide a richer, CSP-clean error-page template
set (covering rAPId's `ErrorData`: `status, code, message, requestId, mode, details, debug`) as a drop-in replacement
for `DefaultErrorPage` via `ui.errorTemplates`.

## What "seamless" means concretely

Ship, eventually:

1. **Plain CSS + JS assets** — framework-agnostic, servable by anything (not just rAPId) via a `<link>`/`<script>` tag,
   versioned the way §8 describes.
2. **TS component templates** built on `@tundralibs/rapid/ui`'s `html`/ `template()` (§1), so a rAPId app gets typed,
   escaped-by-default components — e.g. the equivalent of rAPId's own scaffold's `Card`, but production-grade and
   matched to this library's CSS.
3. **A `core` template** (`RapidTemplate<RapidCoreData>`: `{ body,
   title?, meta? }`) — the document shell
   (head/meta/viewport, this library's own asset links) — that plugs straight into
   `Application.initialize({ ui: { core } })`.
4. **A `layout` template** (`RapidTemplate<{ body, title? }>`) — the page frame (nav/header/content-slot/footer) — same
   plug-in shape, for `ui: { layout }`.
5. **Error templates** matching `ui.errorTemplates`, per §9.

A rAPId app should be able to depend on this library, hand its `core` and `layout` straight to `Application.initialize`,
and use its component templates in routes — no adapter code in between.

## Component inventory (built)

Each lives under `components/<name>/` as `<name>.css` (+ `<name>.ts`, + `<name>.js` where it needs behavior), wired into
`styles/index.css`'s `components` layer and exported from `deno.json`.

**The list is not kept here** (a hand-kept one had drifted to 75 of 119 folders): `examples/pages/site/nav.ts`
(`COMPONENTS`, one line per component, grouped by `COMPONENT_TREE`) is the inventory, and the demo build fails when a
catalogued component is missing from it. `test-templates.ts` fails on a component without a `deno.json` export or a
stylesheet `styles/index.css` does not import. The dated sections below say when each batch arrived and why.

**v2 additions (2026-09-14, migrated from a design-agent revamp):** data-table (dense, sticky header, selection + bulk
bar, pinned/numeric/ mono columns), combobox (single/multi, server-swapped listbox, keyboard nav), datepicker
(single/range, month nav + day picks are `data-push` links), command (palette, `⌘K` opens a non-inline one), dropzone
(native `<input type=file>` covers the area; upload rows are server state, never echoed form values), slider (native
range + painted track), segmented (a real radiogroup — never `<button>`s), popover, timeline, empty (card/inline/page,
error tone with request id), skeleton (+ `SkeletonTable`/`SkeletonCard`, pairs with `data-load`), and (2026-09-15)
**otp** — one-time code entry: N cells that auto-advance, spread a paste/SMS-autofill across cells, walk back on
Backspace, and fire `otp:complete` (`autoSubmit` calls `form.requestSubmit()`). Progressive by construction: the
markup's single `autocomplete="one-time-code"` input (`.otp__value`) is what the form submits and what a no-JS user
sees; otp.js hides it and syncs it from the cells. `mode: "numeric" |
"alphanumeric"`, `groups` for separators,
`value`/`error` for a re-render after a failed attempt (§6). The same revamp re-valued the CSS of
button/input/alert/badge/table/toast/switch and the v1 TS templates now expose the new hooks as props: `Button`
`variant: "subtle" | "accent"` + `ButtonGroup`, `Badge` `dot`/`accent`/ `code`, `Chip` `static`, `Toast`
`variant: "ink"` + `icon`/`meta`/`action`, `Switch` `hint`, `Alert` `fields` (per-field name+message, what
`FormErrorAlert` now uses) + default status icons, `InputIcon`. (The v1 `Table` was retired into `DataTable` on
2026-09-16 — see the catalogue review round.)

**v2 tokens** (`tokens/default.css`): `--color-primary` is now _ink_ (near-black, inverts to near-white in dark) and a
single `--color-accent{,-strong,-contrast,-inverse}` carries the hue; new `--color-canvas` (page ground — `body` paints
it; `--color-surface` is card ground), `--color-surface-sunken`, `--color-border-subtle`, `--color-text-subtle` (the
lightest legal text colour, ≥4.5:1), `--shadow-color` RGB triplet feeding two-layer shadows, `--font-family-display`
(headings), `--font-size-2xs`, `--letter-spacing-*`, fixed `--control-height-{sm,md,lg}` (30/36/44 — padding-derived
heights never aligned an input to a button), and `--ring-*` (`--focus-ring-*` kept as aliases). Base font stack names
"Instrument Sans"/"JetBrains Mono" with system fallbacks — the fonts are _not_ bundled; a page that wants them adds the
Google Fonts link (no demo does; the fallback stack is what you see). New tokens were first consumed as
`var(--color-accent, var(--color-primary))`; those fallbacks could never fire and are gone (2026-12-02). Every shipped
theme sets the full set — otherwise the base's warm neutrals bleed into a cool palette.

**CSP fixes made during the migration** (the design-agent originals used inline `style=`, which §9 forbids): the
slider's `--slider-pct` is set only by `slider.js` (the painted track is hidden under `html:not(.js)` so a no-JS page
shows the native range instead of a 0%-fill lie), ticks are flex-spaced not per-tick positioned; the dropzone progress
bar is a native `<progress>` like `components/
progress`; skeleton widths are a step scale (`.skeleton--w-xs…full`,
`SkeletonWidth` type); `DataTable` `maxHeight` is `"sm" | "md" | "lg"` mapped to `.data-table__scroll--*` (themes retune
via `--data-table-max-height`). `styles/base.css` gained `.mt-1..4` and `typography.css` `.text-medium/semibold/bold` so
demo pages never need an inline style either — `examples/tests/test-catalogue.ts` and `test-app.ts` grep the generated
HTML for `style="` and fail on any.

**Behavior scripts** for the v2 components follow the existing convention — one `components/<name>/<name>.js` IIFE each
(slider, combobox, command, popover, datepicker, data-table, dropzone), picked up automatically by
`scripts/build-js.ts`, delegated from `document`, keyed off `data-*`/ARIA roles, with per-element setup registered
through `uiInit(selector, setup)` (`shared/js/init.js`, since section 5: it runs for what is in the document and for
every element that arrives later, so a script no longer keeps its own `initAll()` + `rapid:swapped` pair). Do not
reintroduce a single "behaviors" file — it was split on purpose.

**`examples/themes/{console,ledger,portal}.css`** came with the revamp (`sunset.css` is the older test theme; all four
are on every catalogue page's switcher): Console is dark-first (since section 4: the light palette on plain `:root`, the
dark one in `@media screen { :root:not([data-theme="light"]) }`, which outranks it on screen — so its first toggle from
unset→dark is a legitimate no-op, which `test-catalogue.ts` accounts for, and paper is light), Ledger swaps
`--font-family-display` to a serif and squares every radius, Portal raises `--control-height-*` and radii. Each ships
custom partials (`.console-rail*`, `.ledger-masthead*`, `.portal-split*`) outside any layer, the §"custom partials"
pattern in practice.

The v2 components are catalogued like everything else (see "The catalogue"); `deno task test:catalogue` drives their
behaviour (slider sync, combobox keyboard, inline date picker, OTP, dropzone, data-table selection/bulk bar, command
palette, popover) and each theme's computed body background light and dark. `design-template/` was the design agent's
hand-off; the migration is complete and the folder is gone.

**The admin demo is composed from v2 components** (second pass, same day): the navbar search is a `[data-command-open]`
trigger for a page-level `Command` palette (`⌘K` also opens it; overlay click or Escape closes); the dashboard uses
`Timeline` (activity), `Segmented` (chart range / period), `DataTable` (orders) and a `data-load` region holding
`SkeletonTable`; Tables has two selectable `DataTable`s with bulk bars, a `Segmented` status filter wired to `filter.js`
via `inputAttrs: { "data-table-filter": "" }`, a `[data-filter-empty]` inline `Empty` that `filter.js` reveals on zero
matches, a range `DatePicker` in the toolbar, a card-level `Empty` and a lazy skeleton; Forms is every field type in one
`Form` (`InputIcon`, `InputGroup`, single + multi `Combobox`, `DatePicker` with `min`, `Segmented`, `Slider` plain +
stepped, `Dropzone` with progress/done/error rows) under a `FormErrorAlert` fed a mock `RapidFormError`; Team cards
carry a `Popover`; Profile has a selectable sessions `DataTable`; Invoice uses `Table` `numeric`/`framed`, a status
`Timeline`, `ButtonGroup`, a client `Popover` and an ink Undo `Toast`; Settings adds a multi `Combobox`, `Slider`,
billing `DataTable`, webhooks inline `Empty` and a danger-zone `Modal`. `examples/tests/test-admin.ts` drives every one
of these (palette open/focus/Escape, bulk select/all/clear, radio filter counts, empty-state show/hide, combobox pick,
token removal, slider output + `--slider-pct`, datepicker min-date disabling, dropzone `<progress>` + row removal,
popover open/outside-close, modal) — 0 issues.

**Static-demo behaviours (user feedback round):** `combobox.js` and `command.js` filter the _rendered_ options
client-side whenever the input has no `data-action` (with it, rAPId re-fetches per keystroke and they stay out of the
way); multi comboboxes add a token + hidden input on pick (name comes from `data-combobox-name` on the root; Backspace
on an empty input pops the last token). `toast.js` accepts `[data-toast-open="#template"]` (clones a `<template>` into
`#toast-region` / `data-toast-region`) — the admin pages keep their toasts in a `<template id="page-toasts">` and "Show
toast" plays them. `shared/js/view-switch.js`: a radio with `data-view-target="#el"` writes its value to `data-view` on
the target (projects grid ↔ list is pure CSS off that attribute). `Dropdown` takes `triggerClass` so it can be the caret
half of a `ButtonGroup` split button; `.dropdown__panel` is `width: max-content` so it never shrink-fits to a tiny
trigger. `DatePicker` panels now **float** (absolute, `--z-popover`) with `align: "end"` to hug a right edge and
`inline: true` to stay in flow (the gallery uses inline; a toolbar must not reflow when it opens — `test-admin.ts`
asserts the toolbar height is unchanged). The dark sidebar in light mode is intentional (admin signature look, see
`examples/themes/admin.css`) — drop the `.sidebar { --color-… }` block there to make it follow the page theme.

**Reset regressions the v2 hand-off introduced** (both caught only by a human clicking around, then pinned with
assertions in `test-admin.ts`): the v2 `reset.css` zeroes all margins, which wipes the UA's `dialog { margin: auto }` —
modals opened top-left until it was restored; and it dropped the list padding reset, so every class-carrying `<ul>`
(menu, sidebar rail, dropdown panel) inherited the UA's 40px `padding-inline-start` — sidebar links indented, collapsed
icons shoved off the rail, split-button menu labels wrapping. The reset now does
`ul[class], ol[class] { list-style: none; padding: 0 }` (prose lists keep bullets). When a reset file is replaced
wholesale, diff it against the old one for _removed_ rules, not just added ones.

**Sidebar sections + tab deep links:** `MenuItem.expanded` renders a parent open; the admin `withActive()` expands a
parent whose children live on the current page file. `components/menu/menu.js` then marks the child whose `href` equals
the _full_ URL (path + hash) `aria-current` and opens its sublist — only the browser knows which hash was followed.
`tabs.js` blurs a deep-linked tab after activating it: fragment navigation focuses the target `<button>`, and because
that isn't a pointer interaction it paints `:focus-visible` — a stray border to the person who just clicked a sidebar
link.

**Adversarial review round (2026-09-15)** — two review agents (JS/ security/rAPId-contract, CSS/a11y/responsive) plus a
Puppeteer perf audit (`deno task perf`, `examples/tests/perf-audit.ts`: bundle + gzip sizes, request count/bytes,
FCP/DCL/load, CSS/JS coverage, running animations). What changed, and the rules that fell out of it:

- **No `raw()` with a prop in it, ever.** Six components did `raw(\`
  data-x="${props.y}"\`)`— an XSS path. Every conditional
  attribute now goes through`renderAttrs({...})`(undefined = omitted),
  and`renderAttrs`validates attribute *names* against a regex since
  those are the one thing that must stay raw.`classAttrs(base,
  attrs,
  ...extra)`merges a caller's`attrs.class`into the component's own
  class (a second`class`attribute is silently dropped by the parser —`Card`
  had the merge, nothing else did); use it on every root element.
- **rAPId only reacts to click/submit on `[data-action]`** (verified in `packages/rapid/ui/ui.ts`). So: an input's
  per-keystroke fetch is done by the component script via `window.rapid.swap(url, target)` — combobox/command carry
  `data-combobox-action`/`data-command-action` (NOT `data-action`, which would make a click on the input swap the list)
  and fall back to client-side filtering without the runtime; `data-load` is a marker and the URL goes in `data-action`
  (`Popover.loadFrom`, the admin lazy regions); sort/day/preset/page links carry `data-action` + `data-target="#<id>"` +
  `data-swap="outer"`
  - `data-push`, otherwise they are full navigations; a radio can never carry `data-action` (the runtime's
    `preventDefault` cancels the check — `Segmented.action` was removed; wrap in a `<form data-action>`); a destructive
    "remove" is a `<form method="post" data-action>`, never a GET link (`DropzoneFile.removeHref`).
- **Fragment partials for every swap target**: `ComboboxList`, `CommandList`, `DatePickerPanel` are exported (§3).
- **Deterministic ids**: `Menu` takes `id` and derives sublist ids from the index path; the admin demo derives row-menu
  ids from row keys. A module-level counter drifts across server renders and breaks `aria-controls`/`data-toggle` after
  a swap.
- **Values vs labels**: single `Combobox` submits `data-value` through a hidden input, the visible text input is
  unnamed; `DataTable` checkboxes are `name=selectName` (default `selected`).
- **Escape discipline**: a component only claims Escape (preventDefault
  - stopPropagation) when it actually closed something, so the `<dialog>`/popover around it still gets it;
    popover/dropdown scope Escape to the one containing focus; focus returns to the trigger. `command.js` restores focus
    to its opener and traps Tab (aria-modal).
- **DatePicker has a client mode**: with no `build*Href`, datepicker.js runs month nav/picking/range itself (state in
  `data-datepicker-*` attributes, hidden inputs `[data-datepicker-start|end]`, label in `[data-datepicker-label]`). Day
  buttons carry full `aria-label`s, `aria-current="date"`, `aria-pressed`.
- **Mobile**: the admin navbar renders `SidebarToggle` (class-only toggle via `data-toggle-class`, so the sidebar never
  gets `hidden` and survives a resize to desktop); the closed drawer is `visibility:
  hidden` (out of the tab order);
  Escape closes it. `.navbar__actions` is `flex-shrink: 0` — the brand ellipsizes instead. Scroll wrappers are
  `position: relative` so an `.sr-only` inside a wide table cannot push the page width. `test-admin.ts` now runs a 375px
  pass.
- **Floating panels** are clamped to `calc(100vw - 2*space-4)`; `dropdown.js` switches a panel to `position: fixed`
  (CSSOM, not an attribute — CSP-clean) when the dropdown sits inside
  `.table-scroll`/`.data-table__scroll`/`[data-dropdown-clip]`, and `.data-table` dropped its `overflow: hidden`
  (corners rounded on first/last child). Any scroll/resize closes a fixed panel.
- **Contrast tokens**: `--color-border-control` (≥3:1 form-control outline; every theme sets it),
  `--color-secondary-strong` (secondary hover — hovering to `--color-text` was 1.1:1 in dark),
  `--color-media-scrim`/`--color-on-media` (fixed dark/light for text on images; primary-contrast flips in dark and
  vanished), base warning `#9a6200`. Themes: admin's dark sidebar re-maps `--color-primary` to `#a5b4fc` (active link
  was 2.45:1); sunset's brand orange is `#c2410c` for text/fill roles; blog/admin/sunset muted text darkened one step;
  portal/ledger/sunset dark blocks now set status/secondary/disabled/ overlay; console defines the full status +
  contrast set in both blocks (it otherwise inherited OS-dependent values).
- **Touch targets** ≥24px on every icon-only control (close/remove/sort/ dropdown trigger/date nav/presets) via
  min-size + negative margin so the visual stays compact; `.hide-sm` utility hides non-essential labels below 576px.
- **Reset**: `scroll-behavior: smooth` only under `html:focus-within` and
  `scroll-padding-top: var(--scroll-padding-top)` so a `#tab-…` deep link lands instantly and below the sticky navbar;
  reduced-motion keeps spinners turning slowly (a frozen ring is not a loading state); `<dialog>` keeps a viewport
  margin.
- **Perf**: ApexCharts is pinned (with SRI), `defer`red and loaded only by the page with a chart (was an unpinned
  render-blocking script on all ten admin pages: dashboard FCP ~1.4s → ~120ms; other pages make zero external requests);
  `chart.js` retries on `load` so a deferred library still initialises; skeleton shimmer is a translated `::after`
  (compositor), not an animated `background-position`; `CardMedia` defaults to `loading="lazy" decoding="async"`
  (`loading: "eager"` for a hero). Bundle (minified since 0.1.1): ~14.6 KB gz CSS, ~11.3 KB gz JS.
- **Known, deliberately not fixed**: toasts render under an open `<dialog>` (top layer beats any z-index — needs the
  Popover API, not 2022-baseline); `theme-toggle.js` runs after first paint so a stored dark preference flashes light
  for a frame (the CSP-clean fix is a server-set `data-theme` from a cookie, which is a rAPId app's job); RTL is
  converted for sidebar/menu/select/tables/dropdown but not every v1 file (section 4 measured and fixed the rest that
  showed); no print stylesheet (section 4 added one); demo pages keep a `<style>` block for harness-only layout.

Library changes that pass forced: `.card` no longer sets `overflow: hidden` (it clipped any popover/date picker/combobox
list near a card edge — the media/first-child corners are rounded individually instead); `Card` merges `attrs.class`
into its own class list (a second `class` attribute is silently ignored by browsers, which is how the danger-zone border
went missing the first time); `Segmented` has `inputAttrs`; `filter.js` honours radio/checkbox `[data-table-filter]`
(only the checked one counts, empty value = all) and toggles `[data-filter-empty]`; `command.js` handles
`[data-command-open="#id"]` and overlay clicks; a `Slider` inside a `FormField` should carry its own `label` (that's
what renders the live `<output>`), not the field's.

`templates/core.ts` and `templates/layout.ts` are the §"what seamless means" deliverables
(`RapidTemplate<RapidCoreData>` / `RapidTemplate<{body, title?}>`); `templates/errors.ts` is the CSP-clean
`DefaultErrorPage` replacement (§9). `shared/attrs.ts` (safe attribute spreading), `shared/classnames.ts` (`cx()`), and
`shared/js/` (the `.js`-only-opt-in enhance script; generic `[data-toggle]`/`[data-dismiss]` behavior;
`collapse-sidebar.js` for the mini-sidebar; `theme-toggle.js` for dark mode) are the cross-cutting pieces every
component builds on — reuse them in custom partials too rather than re-solving the same problems.

**Dark mode** is a token-level capability, not a separate theme: every token file's `:root` is the light palette;
`tokens/default.css` adds a `prefers-color-scheme: dark` block (guarded by `:not([data-theme="light"])`) plus a
`[data-theme="dark"]` block (identical values, intentionally duplicated) so an explicit choice always wins over the
system preference in either direction. `shared/js/theme-toggle.js` flips `document.documentElement.dataset.theme` on a
`[data-theme-toggle]` click and persists it to `localStorage`. Any custom theme's override file should add its own two
dark blocks the same way if it wants dark mode — copying just the light `:root` isn't enough.

**Charts (2026-09-16): ApexCharts, one engine, pinned.** The Chart.js wrapper is gone — "both behind one API" would have
been a translation layer over two divergent option models, and the value a UI library adds to a chart is the
integration, which is engine-specific work best done once. `components/chart/chart.ts` exports `APEXCHARTS`
(`{ version, src, integrity }` — the ONLY place the version lives; bump it there and recompute the sha384 of the file at
that URL), `ChartScript()` (the pinned `<script>` for a static page; a rAPId app passes `APEXCHARTS` in
`createCoreTemplate({ scripts })`, whose object form carries the integrity hash), `chartTypes` / `ChartType` (all 28
`chart.type`s ApexCharts 7 renders, incl. histogram, violin, raincloud, waterfall, dumbbell, streamgraph, treemap,
sunburst, unit, waffle, funnel, pyramid, gauge — the default CDN bundle includes the stats feature they need), and
`Chart({ type, series, categories?, labels?, height?, title?, stacked?, horizontal?, sparkline?, toolbar?, options?
})`
where `options` is verbatim ApexCharts config deep-merged over the props (`chartOptions(props)` exposes the result).
Theming is ApexCharts 7's own `--apx-*` design tokens: `chart.css` maps `--apx-accent/fore/grid/surface/series-1..6`
onto the library's tokens on `:root`, the engine re-reads them on every render, and `chart.js` sets `theme.mode` from
`data-theme` / `prefers-color-scheme`, calls `refreshTokens()` + `updateOptions()` when either changes, injects
`--font-family-base`, and destroys instances whose element leaves the DOM. Never pass `colors` to a chart — a theme that
overrides `--apx-series-*` (or `--color-accent`) restyles every chart at once. `examples/shared/charts.ts` holds one
sample per type (`chartSamples`, `chartsGallery()`), rendered on `demo/charts.html`, on the app's `/components/charts`,
and asserted by `test-app.ts` (28 canvases drawn, text fill on our tokens, re-render on the theme toggle). The engine is
~270 KB gzipped, which is the price of that catalogue; it is still never bundled.

**Catalogue review round (2026-09-16)** — the user walked `demo/catalogue.html` and found what the suites had not:

- `Dropdown` with a **string trigger** now renders a real `btn btn--outline` with a chevron (it was an unstyled text
  button that looked like a label); a custom `Html` trigger (icon, split-button half) still styles itself via
  `triggerClass`. Every catalogue control must _do_ something when clicked — a dead caret in a `ButtonGroup` is a bug
  report waiting to happen, so the split button lives under dropdown, wired.
- `Select` draws the same chevron icon as the combobox (`.select__caret`, an `Icon`, no CSS-drawn arrow) so native
  selects and comboboxes read as one family; a `Select` inside an `InputGroup` loses its own frame
  (`.input-group > .select > .select__control`).
- **`Input({ type: "date" })` renders the `DatePicker`** (client mode) instead of the native control — same look in
  every browser, keyboard nav, min/max from `attrs`, tokens; its hidden input carries `name` + ISO value so the form
  posts the same field. It needs a stable `id` or `name`. `DatePicker` gained `disabled`.
- Combobox: the list anchors to a `.combobox__anchor` around the field (not the root), so a `hint` below stays in flow
  and is hidden (`visibility`) while the list is open — previously the list rendered _below_ the hint, leaving the
  field's squared corners hanging over a text line ("the border looks broken").
- Toast `.toast__close` is `align-self: center` for every variant (only ink had it). `.table__empty > .empty` is centred
  (an inline `Empty` inside a `DataTable` hugged the left).
- Charts: a sunburst **branch needs its own `y`** (the sum) or the ring is empty; `chart.type: "raincloud"` draws
  nothing in the CDN bundle, so `chartOptions()` maps it to `violin` + the raincloud preset (`side`, `box`, `points` in
  their own lane) — the public `ChartType` keeps "raincloud".
- A `<details>`-based `Collapsible` in a flex row shrink-fits when closed and fills when open; in a catalogue, stack
  them. The catalogue's own harness classes are the first suspect when a component "looks broken" there.

**`Table` retired, `DataTable` is the one table (2026-09-16).** Two overlapping components invited the wrong choice.
`DataTable` gained `emptyMessage` (plain-text alternative to `empty`) and now owns `.data-table__sort` /
`.data-table__empty` (moved from the deleted `components/table/`); `id` is required (§4). The projects table in the v1
gallery, the admin invoice line items and the catalogue all use it. Nothing named `.table*` exists any more —
`dropdown.js` clips only inside `.data-table__scroll` / `[data-dropdown-clip]`.

**rAPId is a caret range, and upload progress is handled ahead of its release (2026-09-18).** `deno.json` imports
`jsr:@tundralibs/rapid@^0.2.0` (was an exact `0.2.0`; `package.json` already had `^0.2.0`), so the lock resolves the
newest 0.2.x — 0.2.1 at the time. Bumped to `^0.4.0` the same day (0.4.0 is the release that carries the runtime changes
below), in `deno.json` and `package.json` with all three lockfiles regenerated. Deno's default 24-hour
minimum-dependency-age policy blocked the 20-minute-old release, locally and in CI alike, so `deno.json` sets
`minimumDependencyAge: { age: "P1D", exclude: [jsr/npm @tundralibs/rapid and compat] }` — the window stays for
third-party packages, our own first-party packages are exempt (the CLI flag `--minimum-dependency-age 0` is the one-off
escape). The user then asked for "rAPId ≥ the version specified": `package.json` carries
`npm:@jsr/tundralibs__rapid@>=0.4.0` (npm ranges are free-form), but `deno.json` has to stay `^0.4.0` — Deno's `jsr:`
specifier grammar accepts only `^`, `~`, an exact version or `*`, and rejects `>=0.4.0`, `>=0.4`, `>=0.4.0 <2` and
`0.4.0 - 9` as "Invalid specifier version requirement" (verified with `deno info`). `*` would parse but means any
version, not a floor. The user then chose the caret in `package.json` too, and asked instead for the pin to _follow_
rAPId automatically. **`.github/workflows/rapid-bump.yml`** (daily 06:17 UTC + manual): `scripts/bump-rapid.ts` compares
the `deno.json` pin with JSR's `latest` and, when newer, rewrites both manifests to `^X.Y.Z`; the job regenerates the
lock, runs `deno task test` (the whole thing, Chrome and all) against it, and only when that passes commits to
`deps/rapid-<version>`, opens a `feat(deps): require rAPId ^X.Y.Z` PR with auto-merge (the repo allows auto-merge; the
PAT makes CI run on it; release-please then releases). A failing suite means **no bump**: the run fails, screenshots
upload, and a `ci-health` issue ("rAPId X breaks the suite — pin not bumped", deduplicated) is opened or commented.
**`examples/tests/test-contract.ts`** (`deno task test:contract`, first in `test`): rAPId exports its client scripts as
source strings (`UI_RUNTIME`, `UI_HISTORY`, `UI_LIVE`), so the 24 hooks this library depends on —
`dataset.action/target/swap/method`, `data-load`, the `<body data-*>` config names, `rapid:swapped/error/progress`,
`FormData(form, submitter)`, `window.rapid`/`refresh`, `outer`/`append`, `dataset.push`, `CSS.escape`, `popstate`,
`rapid:push/live`, `livePath` — are asserted to still exist, each naming the file that uses it; a rename fails there in
seconds, not as a browser timeout. The weekly canary in `health.yml` stays as a second net. First real exercise
(2026-09-19, rAPId 0.5.0): the workflow correctly refused to bump — not because 0.5.0 broke anything, but because it
depends on `@tundralibs/ambient` 0.2.9, published the same day, and the age-policy exemption only named rapid and
compat; transitive first-party packages were blocked (issue #13). The rule is now scope-wide: `bump-rapid.ts` fetches
the @tundralibs package list from `api.jsr.io` on every run and rewrites `minimumDependencyAge.exclude` (jsr +
npm-bridge names, sorted) so a new first-party dependency of a future rAPId can never block a bump; the exclude entries
do apply transitively and to package.json-derived npm deps (verified in scratch projects). Lesson from the debugging:
deno.json has THREE `exclude` arrays (`publish`, `fmt`, `minimumDependencyAge`) — edit it by parsing the JSON, never
with a regex on `"exclude"`; a regex replaced `publish.exclude` twice before the real cause showed. rAPId's `main`
(unreleased then) adds `rapid:progress` (`{ url, loaded, total }`, emitted on the swap target while a multipart body
streams over `XMLHttpRequest`; `total` is `0` when unknown), `rapid:request`, its own `aria-busy` on the target and a
one-request-per-target guard. `dropzone.js` handles it now: on `submit` of a `form[data-action]` holding a dropzone with
picked files it renders a `.dropzone__file--pending` row per file (same classes as `DropzoneFile`, indeterminate
`<progress>`), keyed by the form's `data-action` URL; `rapid:progress` with that `url` fills the bars; `rapid:swapped`
drops the memory (the reply replaced the rows); `rapid:error` marks them `--error` with "Upload failed". The catalogue's
`#cat-dz-1` sits in `#cat-dz-form` posting to `routes.upload` (`/fragments/upload` in the app — `ctx.payload.files` is
`{ name, path, type, size }` per file — answering with the `Dropzone` re-rendered; the app declares
`uploads.allowedExtensions`, because rAPId refuses every upload until told otherwise). `test-catalogue.ts` drives the
client side with dispatched events; `test-app.ts` does a real upload (`uploadFile` + submit → done row).
`docs/UI-Recipes.md` is the worked-examples guide (2026-09-18): seven real pages, each as a rAPId route/template and as
the plain HTML it renders — its TypeScript lives in `examples/docs/recipes.ts` (covered by `deno task check`; run it to
render every recipe's HTML), and the guide's HTML blocks are that render, trimmed — keep the two in step when a
component's markup changes. The generated reference pages gained a **Usage** section the same day:
`examples/docs/usage.ts` holds one to three real call sites per component and layout (`render: () => Html`),
`scripts/build-docs.ts` cuts each snippet from that file's own text (`Function.toString()` would give Deno's re-emitted
JavaScript) and prints the render through `examples/docs/pretty-html.ts`; the generator throws when a module has no
entry, so a new component fails `deno task docs` (and the CI drift check) until it has a usage example. Usage examples
must render the same bytes every day: a `DatePicker` without `today` marks the real date as today, and the reference
drifted the morning after it was generated (caught by the first automated rAPId bump PR, #16). Fix a date in every
example that would otherwise read the clock.

**Client-side validation + `PasswordInput` (2026-09-22).** Until now validation was server-only (`RapidFormError` →
`Form({ error })` / `FormField({ error })` / `Input({ invalid })`). `Input`/`Textarea` gained typed constraint props
(`minLength`, `maxLength`, `pattern`, `min`, `max`, `step`, `autocomplete`), `match: "#other"` (a confirm field) and
`messages` (per-rule text → `data-msg-<rule>`, `messageAttrs()`); `Form({ validate: true })` → `data-validate`, handled
by `components/form/form.js`: native-first — the browser's Constraint Validation API is the rule engine (`novalidate` is
set by the script so the bubble never shows), the message goes into the field's `.form-field__error` slot (created if
absent, `aria-invalid` + `aria-describedby` wired, help hidden while an error shows), on first blur then live, and on
submit. The submit veto is a **capture-phase** listener with `stopImmediatePropagation`: rAPId's runtime registers its
bubbling submit listener before ui.js loads, so bubbling would be too late; capture at `document` runs first and stops
the event from ever reaching the runtime, busy.js or dropzone.js. `data-match` is checked with `setCustomValidity`, and
a confirm field is re-checked when the field it matches changes. Hidden controls are skipped — except a proxied one
(`data-validate-proxy`, 2026-10-16: see "Long lists and default search"). `components/password/` (`PasswordInput`) wraps
`Input({ type: "password" })` with a Show/Hide button (`.js-only`, text labels — the icon set has no eye), an optional
four-segment strength bar (`data-strength-level` 0–4 on the root; password.js scores length vs `minlength`, character
classes, repeats, sequences and a 30-entry common list) and `strengthMin`, which password.js enforces through
`setCustomValidity` so form.js reports it like any rule; password.js listens to `input` in the **capture** phase so the
validity is fresh when form.js reads it on the same keystroke. The server must enforce every rule too — the client layer
is feedback, never the gate (docs say so). Same day: **`Input({ type: "password" })` delegates to `PasswordInput`** the
way `type: "date"` delegates to `DatePicker` — the toggle by default; `strength`/`strengthMin`/`reveal` are
password-only props on `Input`; `reveal: false` is the bare control (and what `PasswordInput` itself passes when it
calls `Input`, which is how the two modules import each other without recursing). Every existing `type: "password"` call
site gained the toggle with no other change; the docs and usage examples teach the `Input` form, the separate
`PasswordInput` export lasted one release (0.7.0): the user asked whether it was still needed, and it was not —
`components/password/` is gone, the template is `PasswordField()` inside `input.ts`, its CSS is in `input.css` (class
names `.password*` kept) and its script is `input.js`; `PasswordStrength`/`PasswordLabels` (`passwordLabels` prop) are
exported from `input`.

**The forms batch (2026-09-22, same day, one PR).** Everything below is progressive (native attributes and plain fields
first, script on top) and lives in `components/input/input.{ts,css,js}` unless said otherwise. `Input` is now a
dispatcher over one `nativeInput()`; every `type` still renders natively, and some carry sugar: `type: "email"` +
`domains` → local part + fixed `@` + a `Select` (or fixed text) named `<name>-domain`; `type: "tel"` + `countries` →
country-code `Select` (`<name>-country`) + number; `type: "url"` + `scheme` → fixed scheme addon + hidden
`<name>-scheme`. Each posts **two fields** — the deliberate choice over a script-composed hidden field, so no-JS and JS
submit the same thing — and `shared/compose.ts` (`emailFrom`/`telFrom`/`urlFrom`, `@tundralibs/ui/shared/compose`) joins
them in a handler, passing a whole value through untouched. `prefix`/`suffix` render an `InputGroup`; `counter` (+
`maxLength`) renders `Counter()` after the control (`[data-counter-for]`, input.js keeps it current, warning from 90%);
`type: "search"` gets a clear button by default (`[data-input-clear-button]`, fires `input` so `filter.js` follows;
`clearable: false`); `validateAction` → `data-validate-action`, form.js POSTs `name=value` urlencoded with the CSRF
header from `<body data-*>` on blur once native rules pass, shows a non-empty text reply and pins it with
`setCustomValidity` until the value changes (aborts a stale request, `aria-busy` while pending). `Textarea` gained
`counter`, `autosize` (`field-sizing: content`, scrollHeight fallback via CSSOM) and `validateAction`. `Form({ guard })`
→ `data-guard`: form.js marks `data-dirty` on input/change, `beforeunload` asks while a dirty guarded form exists, a
valid submit or reset clears it. Password: the toggle is now the `eye`/`eyeOff` icon with sr-only text
(`[data-icon-show]` / `[data-icon-hide]`), and a Caps Lock notice (`[data-password-caps]`, `getModifierState` on
keydown/keyup) shows while it is on. **`CardFields`** (`components/card-fields/`): four linked `FormField`s
(`<name>-number/-expiry/-name/
-cvc`, `autocomplete="cc-*"`, `inputmode="numeric"`), `fields` picks the parts (number
always), `required` boolean or per part; card-fields.js groups the number (4-4-4-4, Amex 4-6-5), writes `data-brand` on
the root and the brand label in the addon, sets the CVC to 3/4 digits, inserts the expiry slash and refuses an
out-of-range month or a past date, and with `data-luhn` refuses a complete number that fails the checksum — custom
validities, so form.js reports them; the number and CVC are never echoed (`values` takes name/expiry only). The docs
state the PCI consequence plainly. Icons: 27 primitive-shape icons added (`eye`, `eyeOff`, `lock`, `creditCard`,
`globe`, `phone`, `xCircle`, `checkCircle`, `chevronCircle`, `clock`, `trash`, `copy`, `download`, `externalLink`,
`home`, `logout`, `refresh`, `star`, `minus`, `menu`, `image`, `file`, `send`, `help`, `shield`, `tag`, `lockOpen`) —
arcs are fine, cubic curves are not; the `Collapsible` marker is now `chevronDown` in a circled `.collapsible__icon`
instead of a text triangle. **Collapsed sidebar flyouts** (`shared/js/collapse-sidebar.js`): in the icon rail a parent's
sublist opened by toggle.js is shown as a fixed panel beside the rail (`.menu__sublist--flyout`, titled with the
parent's label, positioned via CSSOM after toggle.js ran — toggle.js registers later, so the handler defers one tick),
closed on outside click, Escape, scroll, resize or expanding the sidebar; before this, clicking a parent in the rail
showed nothing. Static demo: the catalogue's "Show toast" now uses `data-toast-open` with a `<template>` when routes are
inert (the app keeps the server route) — it had been a dead `data-action="#"` button. Two things the user caught by
looking: a grouped control (`.input-group > .input`) had `height: auto`, so every composite field measured 27px against
a plain input's 36 — it is now `calc(var(--control-height-<size>) - 2 * var(--border-width))`, the group's own border
making up the difference; and `type="search"` showed two clear buttons, ours and the browser's, so
`::-webkit-search-cancel-button` is suppressed inside `.input-clear`. Also learned here: the `v` flag is strict inside a
character class — `(`, `)` and `/` need escaping as well as `-` (two patterns shipped broken and only the app suite's
console-error capture caught them), and form.js's async check must send the swap header (`rapid-swap`) or rAPId answers
with the whole document, and must take `textContent` of the fragment rather than its markup. Flags, asked for next: the
library **ships no flag artwork** and should not — multicolour detail against an icon set of single-colour primitives,
hundreds of kilobytes against a ~150 KB bundle, emoji flags render as two letters on Windows (and emoji were removed
from this project once already), and flags change and are disputed, which is a data product's job. What ships is the
hook: `SelectOption.lead` (an `Html` slot the Combobox already had and `Select` was dropping) renders before the label
in the list and, cloned by select.js on every change, beside the value in the closed field; `CountryCode.flag` maps to
it. `examples/shared/flags.ts` draws five flags by hand from rects and a circle to demo the documented `raw()` recipe —
examples are not published, so that stays out of the library. `docs/UI-Recipes.md` §8 "An international contact form" is
the worked example for the whole composite-field family (email domains, tel countries + flags, url scheme, a `Select`
with flag leads, the handler joining the parts with `*From`), code in `examples/docs/recipes.ts` like every other
recipe.

**TimePicker, DateTimePicker, and the stuck Select tick (2026-09-30, asked for by the downstream console).**
`components/timepicker/` (`TimePicker`): two typeable `role="spinbutton"` segments (hours carries `id`, minutes
`<id>-minute`) plus a slot listbox (`<id>-list`, every `step` minutes, default 15, inside `min`–`max`) and an optional
`zone` chip (text only). Progressive like `Otp`: the markup's value input is a native `<input type="time">` with `name`,
`min`, `max`, `required` (what no-JS shows and posts); timepicker.js flips it to `type="hidden"` — a `display: none`
control with constraints would block a submit with no visible message — and moves the constraints to a custom validity
on the **hours** segment (`data-msg-required|incomplete|min|max`). Two form.js hooks came with it: `data-validate-skip`
(the minutes segment: form.js clears a field's one error slot whenever _any_ control in it re-checks valid, so one
composite control needs one reporting part) and `[data-validate-group]` (focus moving between a control's parts is not a
blur; the picker reports its own blur by dispatching `change` on the hours segment). The segment `input` listener is
capture-phase, like password.js, so validity is fresh before form.js reads it. Keyboard: digits fill and jump,
`:`/`.`/space/→ go to minutes, ↑/↓ step, PageUp/PageDown by `step`, Home/End, Backspace on empty minutes walks back,
paste `9:30`/`0930`; Alt+↓ or F4 opens the list with focus _in_ the listbox (`aria-activedescendant`), typed digits jump
(`9` → 09:00, `14` → 14:00), Enter/Space pick, Escape returns focus. `Input({ type: "time" })` now delegates to it (the
native `step` in seconds becomes minutes). `components/datetimepicker/` (`DateTimePicker`): a client-mode `DatePicker`
(`<id>-date`, `<name>-date`) beside a `TimePicker` (`<id>-time`, `<name>-time`), plus a `data-datetime-value` hidden
input named `name` that is rendered **disabled** and enabled by the script, so a no-JS post never carries a stale whole
value. datetimepicker.js writes `YYYY-MM-DDTHH:MM:00Z` on every part `change`, moves the time's bounds on the first/last
allowed day, and reports a missing half via `data-timepicker-error` (wrapper message first). `local: true` converts the
UTC-rendered value/bounds into the browser's zone on init and names it in the chip (`data-datetimepicker-zone="auto"`,
`Intl` short name). Presets are server-computed instants (`dateTimePresets(now)`); `dateTimeFrom(body, name)` in
`shared/compose` reads the whole value or joins the no-JS parts as UTC. Wrapper hooks: `timepicker:refresh` and
`datepicker:refresh` (both take an optional `detail.value`); datepicker.js gained `retarget()` so a refresh that jumps
months keeps its nav buttons right. datetimepicker.js inits in a `queueMicrotask` because its file sorts _before_
datepicker/timepicker in the bundle and their listeners must exist first. **The Select bug**: `ComboboxList` rendered
the `.combobox__check` icon only into the option selected at render time, and combobox.js moved `aria-selected` but not
the icon — so after a pick the tick stayed on the first option (Select and single/multi Combobox alike). Every option
now carries the tick and CSS shows it off `[aria-selected="true"]` (since 2026-12-02 an empty `.combobox__check` /
`.timepicker__check` span whose `::before` draws it — see "Section 3"). **Floating panels in a modal**: `dialog:modal`
has UA `overflow: auto`, which clipped the time list / date panel / select list at the dialog's edge;
`.modal:has(.combobox--open, .datepicker--open, .timepicker--open) { overflow: visible }` lets an open panel spill out
(no `:has()` → the old clip, not a break). Also learned: a selector list containing `:has()` is dropped whole by a
browser that lacks it — give `:has()` its own rule. **No-JS date half (0.10.1, same day, from the console):** a
client-mode `DatePicker` (every `Input({ type: "date" })` and the DateTimePicker's date) rendered its value as
`type="hidden"`, so a no-JS page could not change it. Client mode now renders native
`<input type="date" class="input datepicker__native">` fields (`min`/`max`/`disabled` carried) that datepicker.js flips
to hidden on init and after swaps, and `html:not(.js) .datepicker--client` hides the trigger and calendar; server mode
keeps its hidden inputs (its links work without JS). The catalogue's modal group has a "form in a modal" case (Select +
DateTimePicker) and `test-catalogue.ts` drives all of it, including a no-JS pass and an `Asia/Kolkata` local-mode pass.

**Data-table actions review (2026-09-18)** — a probe that clicked every table control found that selection and the
row-menu dropdowns worked but nothing else did: every bulk button was a `type="button"` outside any form (the checkboxes
carried `name="selected"` with nothing to submit through), the shared invoices kebab and the billing "PDF" were dead
buttons, the catalogue's toolbar search boxes filtered nothing, and a sort swap silently dropped the selection. Fixes:
`DataTable.bulkAction` wraps the bulk bar and rows (not the toolbar/footer — Enter in a search box must never submit) in
a `<form method="post" data-action data-target="#id" data-swap="outer">`; bulk buttons are submits with
`name="op" value="…"` (rAPId posts the submitter, `FormData(form, submitter)`); the app's `/components/data/invoices`
route applies `op=assign|delete` to per-process state, re-renders the fragment on a swap and redirects (PRG) without JS;
`data-table.js` remembers the checked keys per table id and re-applies them after a GET swap (sort, page, back), while a
POST reply's own selection wins; `dropdown.js` re-places a fixed panel on scroll while its trigger is still inside its
clipper instead of closing on any scroll (the reset's `html:focus-within` smooth scroll was still running when a
keyboard user's Enter opened the menu, and the next scroll frame closed it). Static pages post to an inert `?bulk` like
their sort links. Same day, the user noticed the bulk bar pushed the rows down when it appeared: it is now a
**contextual action bar** — inside `.data-table__scroll`, `position: sticky; top: 0`, the header row's height with a
matching negative `margin-block-end` so it takes no flow space, `z-index` above the sticky `th`s;
`th.data-table__select` is sticky at the inline start and stacked above the bar so select-all stays usable,
`td.data-table__select` is sticky too (rows stay selectable after a horizontal scroll) and a pinned column offsets by
`--data-table-select-width`. `--data-table-header-height` / `--data-table-select-width` are the two tokens that keep
bar, header and column aligned; `test-catalogue.ts` asserts the first row's top does not move when a row is selected.
Consequence, accepted: while rows are selected the sort links are under the bar (clear the selection to sort by pointer;
a link still works from the keyboard), which is why `test-app.ts` activates the sort link with a DOM `click()` when it
checks that a selection survives a sort swap — a pointer click at those coordinates hits the bar. `test-catalogue.ts`,
`test-app.ts` and `test-admin.ts` pin all of it — the lesson is that a suite which asserts a bar appears is not a suite
which asserts the buttons in it do anything.

**`RowActions` — row actions as an in-row strip (2026-09-18, prototype for comparison).** The user asked for an
alternative to a floating dropdown per row: `RowActions({ id, label, items })` renders the kebab plus a hidden
`.data-table__row-actions` strip — absolutely positioned inside the (now sticky-at-end) actions cell, the row's own
height, anchored at the row's end and growing leftwards over the row's values, labelled buttons, danger item last after
a separator, a close button. `data-table.js` opens one at a time, moves focus in, closes on Escape / close / outside
click with focus back on the kebab, and caps the strip's `max-width` to the scroll box's `clientWidth` minus the sticky
selection/pinned cells through the CSSOM (at 375px it otherwise ran past the box's start, or hid its first buttons under
the pinned id). `td.data-table__select` and the pinned cell are `z-index: 2` so the row's identity stays readable under
an open strip. Same idiom as the bulk bar: one row → row strip, many rows → header strip. Adopted the same day: the
per-row `Dropdown` menus are gone from every data table (shared invoices, catalogue, admin `rowKebab`, the docs snippet)
and `RowActions` is the row-actions idiom. The dropdown had also started to disappear behind the next rows once
`td.data-table__actions` became sticky with a `z-index` (a stacking context traps a fixed panel inside it); the cell now
has no `z-index`, so a custom `rowActions` Html that floats still works. The strip slides in from the row's end
(`@keyframes` on `clip-path: inset(0 0 0 100%) → inset(0)`, `--transition-base`; a `transform` would grow the scroll
box's scrollable overflow for the length of the animation) and out again (`.is-closing`, hidden on `animationend`; when
reduced motion turns the animation off the script hides it at once, since `animationend` never comes) — tests wait for
the strip to be hidden rather than sleeping past the animation.

**Loading state is automatic for swaps (`shared/js/busy.js`, 2026-09-16).** On a `[data-action]` click or a
`form[data-action]` submit, the region the swap will replace gets `data-busy` once the runtime's `rapid:request` says a
request really started (section 5: before, a click the app cancelled or a page without the runtime got a veil too; the
runtime sets and clears `aria-busy` itself); `skeleton.css` paints a translucent veil with the skeleton shimmer over
`[data-busy]` and turns pointer events off (no double submits); `rapid:swapped` / `rapid:error` clear it, and so does
the runtime dropping its `aria-busy` (a superseded request ends with no event), with a 15 s safety timeout. `data-load`
regions are left alone — they carry their own server-rendered `Skeleton*` until the fragment lands, which stays the
right pattern for _content-shaped_ loading because only the server knows the shape. Images (`.card__media`, `.avatar`)
already sit on a sunken ground that reads as a placeholder until they paint. `test-app.ts` asserts the projects table
wore the veil during its sort swap and shed it after. The script only listens to the same delegated events the runtime
does and never calls `rapid.*`; it does not know whether the runtime is present, which is fine — without it the click is
a plain navigation and the veil goes with the page.

**Catalogue review round 2 (2026-09-17)** — findings from the user walking `demo/forms.html` and `data.html`:

- **`Select` is now the Combobox's UI with a read-only input** (same field, caret, list, keyboard navigation, type-ahead
  on the letters) backed by a native `<select>` that carries `name` and submits. Enhanced pages hide the native control
  (`display: none` still submits); no-JS pages show it and hide the UI. `select.js` mirrors picks into the native
  control (firing `change`, so `filter.js` and friends see a normal select) and native changes back into the UI. `id`
  goes on the visible input (a label's `for` reaches it); the native control is `<id>-native`, the list `<id>-list`.
  With no value and no placeholder the first enabled option is the selection, like a native select.
  `ComboboxOption.disabled` exists for this (`aria-disabled`, skipped on click). Inside an `InputGroup` (the addon wraps
  it, so the rules are descendant, not child, selectors) the field loses its frame, the read-only input is `5ch` wide
  and the list is `max-content` wide with a minimum, so a "+1" country-code select does not squeeze its options into a
  5ch column. `combobox.js` dispatches `combobox:pick` on a single pick — that is the wrapper hook. (2026-10-02) A click
  on the read-only input, or its `<label for>`, **toggles** the list like a native select (it was open-only, so the
  caret was the one way to close it); a Select does not open on focus (a dialog's autofocus would unfold it and turn the
  first click into a close); a searchable combobox still opens on focus and stays open on a click into its input. Focus
  moving to another focusable element closes a combobox list or a floating date picker — but not focus moving to nothing
  or to a focusable _ancestor_ (a `<dialog>`): a press on a non-focusable option does exactly that, and closing there
  would hide the list before the click lands.
- **Open combobox = one box**: while open, field and list share a 2px accent frame (border + 1px `box-shadow` spread)
  instead of an outline around the field alone; the list's top edge is open. `.chip` pads symmetrically;
  `.chip--removable` pads less on the button side.
- **Date picker: year navigation** (`data-nav="prev-year|prev|next|next-year"`, double-chevron icons
  `chevronsLeft/
  Right`; the client script retargets all four after a month change) and a stacking fix that is worth
  remembering: a **flex item with a `z-index` stacks like a positioned element even when `position: static`**, so the
  inline picker's panel (static, but `z-index` inherited from the base rule) outranked a sibling's floating panel.
  Inline panels are `z-index: auto`; an open floating picker's root gets `.datepicker--open` →
  `z-index: var(--z-popover)`.
- **Segmented control has a sliding thumb**: `segmented.js` measures the checked label and writes `--segmented-x` /
  `--segmented-w` on the root (CSSOM custom properties), `::before` is the surface that glides (transition on
  `transform`/`width`, off under reduced motion). The radios and labels are unchanged, so it still submits and works
  without JS (`data-segmented-ready` gates the thumb; the checked label keeps its own background until then).
- **`Editor`** (`components/editor`, 2026-09-17): `mode: "markdown"` is a textarea plus a toolbar — bold, italic,
  strikethrough, heading, quote, code, link, image, lists, rule, clear — where every command **toggles** (wraps unwrap,
  line prefixes come off again, clear strips the syntax from the selected lines; Ctrl/Cmd+B/I/K) and a **Preview view
  the server renders** — `previewAction` receives `text` (urlencoded POST) and answers with an HTML fragment that the
  runtime swaps into the panel (the example app's `/fragments/preview` is a deliberately small, escaped renderer; this
  library ships no Markdown parser, and rendering user text is the server's job). `mode: "html"` is a `contenteditable`
  surface driven by `execCommand` (same toolbar plus underline; block formats toggle back to a paragraph, buttons
  reflect the selection via `queryCommandState`/`formatBlock`, new lines are `<p>`s) whose HTML is mirrored into the
  hidden textarea that submits; the initial value is HTML the server already sanitised (the script sets it via
  `innerHTML` — same trust as the markup). Without JS the toolbar and surface are hidden and the textarea stands alone.
  Union `EditorMode` is catalogued like every other.
- Harness lessons: a radio that is visually hidden under its label is "not clickable" to Puppeteer — use a DOM click;
  after adding nav buttons, select them by `data-nav`, not by index.

**Console gaps round (2026-10-04)** — a review of the downstream console (the library's main downstream app) found
workarounds that were really missing props; each became library surface, catalogued and asserted in `test-catalogue.ts`
(`consoleGaps()`):

- **DataTable**: `DataTableColumn.headAttrs` / `cellAttrs` (fixed or `(row) => Attrs`, `class` merges — the hook for a
  CSS-only card layout on a phone, which the console had done by regex-rewriting the rendered table);
  `rowSelectable(row)` (an opted-out row keeps an empty cell; no selectable row → no column, no bar); `selectAll`
  (`{ total, fields, … }` → hidden `all=1` + the filter, "Select all N" / "Clear selection" in the bar, dropped again
  when a row is unticked); `countLabels` (`{n}`). `RowAction.post` (+ `fields`, `target` for a swap, `confirm`) renders
  its own one-button POST form with the CSRF field (`RowActionsProps.csrfToken`); a destructive row action is never a
  GET.
- **Confirmation**: `ConfirmModal()` (in `modal.ts`; the core template renders one per page unless
  `confirmDialog: false`) and a kit-wide `[data-confirm]` in `modal.js`: a capture-phase click listener stops the click
  before the runtime / busy.js / form scripts, asks, and on Confirm replays `trigger.click()` — same submitter, same
  swap. Danger tone from `btn--danger` or `data-confirm-tone`, OK label from `data-confirm-label`. A submit in an
  invalid `form[data-validate]` is not asked about (form.js reports first). Two `data-confirm-dialog`s on a page is a
  bug: the first wins (the catalogue keeps its sample in a `<template>`).
- **`Modal({ open })`** → `data-modal-autoopen`, opened on load and after `rapid:swapped` (once per element).
- **Select's visible control is a `<button role="combobox">`** (APG select-only), not a read-only `<input>`: a read-only
  text input still counts as a field that blocks implicit submission, so a search box beside a Select never submitted on
  Enter. combobox.js keys off `[role=combobox]` and `selectOnly(el)` (a button or a read-only input: no open on focus,
  click toggles, Space picks while open); the label lives in `[data-select-text]`; `aria-label` from `attrs` names the
  button too. Tests read `textContent`, not `.value`.
- **`Combobox({ hints: false })`** → `.combobox--no-hints` (CSS-hidden, so a swapped `ComboboxList` needs no flag).
- **Core template**: rAPId's `htmlDocument` has no hook for `<html>`/`<body>` attributes or the viewport, so
  `createCoreTemplate` now writes the document itself (same escaping, same `canonical`/`og:`/meta rules) and takes
  `viewport`, `htmlAttrs`, `bodyAttrs` (fixed or `(data, view) => Attrs`). A server-set `data-theme` on `<html>` now
  **wins** over the browser's stored choice in `theme-toggle.js` (and is stored), and a toggle dispatches `theme:change`
  (`detail.theme`) for the app to save — the console had a `<meta>` + localStorage dance for this.
- **Form**: `csrfToken` / `csrfField` (default `_csrf`, what rAPId's `csrf()` reads without the header) and
  `CsrfField()` for hand-built forms; `autosubmit` → `shared/js/autosubmit.js` (a choice submits via `requestSubmit()`,
  typing never does; a searchable Combobox submits on `combobox:pick`).
- **Copy**: `CopyButton()` + `shared/js/copy.js` (`[data-copy]` / `[data-copy-target]`, `data-copied` for 2 s, label
  swap in CSS, announced via the toast region).
- **Smaller slots**: `Segmented` option `label` may be `Html`, plus `count` / `alert`; `Empty.icon` takes `Html`;
  `PageHeader({ level: 2, badge })`; `TabLinks()` (link tabs, `aria-current`, `icon`/`count`/`badge`; tabs.js ignores
  `a.tabs__tab`); `Wizard` without `content` (`.wizard--steps-only`); `Alert({ actions })`; `Timeline` items `icon` /
  `tone` (`TimelineTone`) / `text`; `Breadcrumb({ collapse })` (container query on the nav at 480px folds the middle
  crumbs into a `<details>` "…" menu — no script); `DateTimePicker({ clearable })`; a `more` (horizontal dots) icon.
- **Bug fixed on the way, then properly (second pass, same day)**: a component that built
  `{ ...props.attrs, own: maybe }` let any own value that was `undefined` erase what the caller passed in `attrs` —
  `attrs.id` with no `id` prop first, then the console found `RowAction.attrs["data-confirm"]` dropped when `confirm`
  was unset. `mergeAttrs(base, own)` (`shared/attrs.ts`) is the fix: own values win only when defined. Every component
  and layout uses it; **never spread `attrs` into an object that also sets keys a prop may leave undefined** — call
  `mergeAttrs` instead.
- **Follow-up asks from the console (second pass)**: Segmented / TabLinks `count` takes `Html` plus `countTitle` (the
  exact figure behind a compact one); `Empty` `text` takes `Html` and a `details` slot sits between text and actions;
  `Wizard` marks the active step `aria-current="step"`, reads done steps as "Done: …" (`doneLabel`), names the list
  (`label`) and takes `listAttrs`; `Timeline` and each `TimelineItem` take `attrs`; `CopyButton({ label: false })` is
  icon-only (`ariaLabel` names it). `TabLinks({ listAttrs })` (attributes on the `.tabs__list` strip — the console's
  sideways-scroll class) followed once the console had adopted the rest. `Alert({ role })` came the same way: the role
  now defaults by variant — `alert` (interrupts) for warning/danger, `status` (polite) for neutral/success/info — and
  `"none"` drops it; a "Saved." notice used to interrupt a screen reader. Its cleanup batches then surfaced: **a second
  `class` attribute** wherever a component wrote `class="…" ${renderAttrs(attrs)}` (Avatar, AvatarGroup, Breadcrumb,
  ButtonGroup, Collapsible/Accordion, Choice, InputGroup, Form, Navbar, Progress/Spinner, Pagination links, Select's
  native control, Textarea, Toast action) — the parser drops the caller's class; all now use `classAttrs`, and
  `test-catalogue.ts` fails any page with a tag carrying two `class` attributes. Plus `Alert({ role: "note" })`,
  `Avatar` `initials` as Html, `Combobox({ loadOnFocus })` (first focus fetches once with an empty query), segmented.js
  re-measures through a `ResizeObserver` (a control in a dialog closed at load measured 0 wide), and `DataTable`
  `rowAttrs` + `rowGroup` (full-width `.data-table__group` heading rows — a `<th>`, so it undoes the sticky header-cell
  styling). Not taken: a measuring `Breadcrumb` (the console folds only when the trail is actually cut, at any width;
  the library's `collapse` is a 480px container query — different behaviour, the console keeps its own).

**rAPId 0.9 `layoutData` (2026-10-05).** rAPId used to hand a layout only `{ body, title }`, which is why the console
regex-read its own rendered page for the breadcrumb and phone bar. The theming side drafted the request, TundraLibs
shipped it (#778, rapid 0.9.0): a route's object `template` takes `layoutData` (a record or a function of the content),
and the module layout receives it as `page` (`RapidLayoutData`; never the core, never on a swap). `asRapidLayout<P>` now
types the frame's `data` as `LayoutData<P>` (`page?: P`, default `LayoutPage`) and returns
`RapidTemplate<RapidLayoutData>`; `PageCrumbs(page)` draws `page.crumbs` (a collapsing `Breadcrumb` in
`.layout__crumbs`); `createLayoutTemplate` and the example app's shell use it, and `test-app.ts` checks the record and
function forms, a route without it, and that a swap carries none.

**rAPId compose support + Alert slots (2026-10-05).** rAPId 0.9's `compose` renders a deferred part as an EMPTY
`<div data-part data-status="202" data-load data-compose aria-busy="true">` (utils/composer.ts `wrap`), fetched in one
`?parts=a,b` request whose `[data-part]` elements replace the placeholders by name; a denied/failed part is the app's
error template inside that wrapper. The library styles both without markup of its own: skeleton.css draws the empty
placeholder as a shimmer block of `--part-min-height` (token, 6rem) and dims a retrying (504) one; error-page.css
compacts `[data-part] > .error-page`; `ErrorTemplate` renders a compact inline `Empty` when the payload carries `part`
(asked of TundraLibs — rapid passes no part name yet, so until then the CSS does the work and the `<h1>` stays).
`test-contract.ts` asserts the runtime's `dataset.compose` / `[data-part="` / `aria-busy`; `examples/app/parts.ts` is a
decorated `RapidModule` (TC39 decorators run under Deno, Node via tsx and Bun) mounted with `app.modules()`, and
`test-app.ts` checks first paint, the single batched fetch, the settled parts and the compact error. Same day, `Alert`
gained `aside` (beside the body: a badge, a link), `bodyAttrs` and `textTag: "p"` — the shapes the console's last
hand-written alerts needed.

**Inline components render tight (0.16.1).** `deno fmt` reflows a long
`html\`…\``onto new lines, so a component
whose template starts on a new line emits a leading`\n `and trailing`\n
`— a visible gap wherever it sits
inline (avatars in a stack, an icon in a label, a button beside text; the console's`bareAvatar`trimmed it by hand).
Inline components return through`inline()`(`shared/inline.ts`:`raw(render(markup).trim())`, already-rendered Html
only): Avatar, AvatarGroup, Button (+ CopyButton), ButtonGroup, Tooltip, Progress, Spinner, Switch, Icon.`test-catalogue.ts`renders each and fails on surrounding whitespace — add a new inline component to that list.
Tooltip also merged its class the old way (second`class`attribute); fixed. On a phone (< 576px) an`Alert`aside that
holds an action (`a`,`button`,`form`) wraps under the text, the close button staying on the first line (`:has()`,
in rules of its own). 0.17.1 fixed that rule: the body kept its`auto`basis, so a long message
wrapped onto its own line under the icon; there the body is`flex:
1 1
0`and the aside is indented by`--alert-aside-indent`(0.18.1: set to`--alert-icon-size`+ gap only on an alert with an`.alert__icon`element; a
theme drawing a`::before`icon with`icon:
false` sets the indent on its variants — 0.18.0 tied the indent to the icon element, so the token did nothing there) so
the action lines up with the text (the console found it at 390; the catalogue now checks a long message).

**Long lists and default search (2026-10-16).** A Select with 418 options opened a 14,840px list and a 40-item Dropdown
a 1,714px panel — nothing capped either. `--dropdown-max-height` (`min(20rem, 60vh)`, tokens/default.css) now caps
`.combobox__list` (which scrolls, its hints bar sticky at the bottom) and `.dropdown__panel` (a flex column whose
`.dropdown__body` scrolls). The user then asked that **dropdowns be searchable by default**: `Select({ searchable })`
and `Dropdown({ searchable })` default to true (`searchPlaceholder`, `searchLabel`, `emptyText` word them). A Select's
popup is now `#<id>-list.combobox__list--popup` (what opens/closes — the id tests and the console use is unchanged)
holding a `.combobox__search` box and `#<id>-listbox.combobox__options[role=listbox]` (the button's `aria-controls`);
combobox.js filters locally off `[data-combobox-search]`, opens a select on its pick (highlighted, scrolled into view),
moves focus into the box (not on a touch tap — the phone keyboard would cover the list), highlights the first match as
you type so Enter takes it, mirrors `aria-activedescendant` onto the box, and returns focus to the button on close;
select.js sends a printable key on the button into the box (native type-ahead stays for `searchable: false`). Dropdown
renders `.dropdown__search` + `.dropdown__body` + `[data-dropdown-empty]`; dropdown.js filters `[data-dropdown-item]`s
else the body's `<li>`s by their own label (a parent stays while a child matches and its sublist opens for the search,
restored after), hides the box when there is nothing to filter, ↓/↑ walk the visible items, Enter in the box takes the
first non-toggle match, close clears it. Both boxes carry `form="<id>-search-scope"` (no such form): no form owner, so
the box is not a field that blocks implicit submission — the autosubmit "Enter beside a Select submits" check proves it.
The admin notifications Dropdown passes `searchable: false` (a feed, not choices). Asked next: a required Select with
nothing picked was broken in both kinds of form — the user found it by asking what a no-match search does in a required
dropdown. The native `<select>` is `display: none`, so a plain form's browser check failed to focus it and blocked the
submit with only a console error ("not focusable"), and form.js skipped hidden controls, so `Form({ validate })` posted
it empty. Now the native control carries `data-validate-proxy="#<button id>"` and the `.select` wrapper is a
`[data-validate-group]`: form.js checks a proxied control even though hidden, reports on the stand-in
(aria-invalid/describedby/focus on the button, `.combobox--invalid` on the UI root, the error slot in the control's own
field), treats focus leaving the group as its blur, and in a plain form takes over the control's `invalid` event
(preventDefault, render, focus it when it is the form's first problem — the submit stays blocked) and re-checks it on
`change`. `Select({ requiredMessage })` → `data-msg-required`. The search boxes are `data-validate-skip` (otherwise
form.js "validated" them valid and wiped the Select's error slot). The user asked to check multi select too: `Combobox`
had no `required` at all — it has `required` + `requiredMessage` now (single: a pick, typed text alone never counts;
multi: at least one token); combobox.js holds the message in `data-combobox-required` and keeps it as a custom validity
on the input, updated on pick / token add / remove / an un-picking keystroke and announced with `change`, so a plain
form gets the browser's bubble and form.js reports it like any rule. A press on an open list's option blurs the field
before the pick lands, so form.js skips the blur check then (`picking`). Harness lesson: two more catalogue cases above
a test lengthened a `scrollIntoView` enough that the `html:focus-within` smooth scroll was still running at the click —
scroll with `behavior: "instant"` before a click.

**Combobox for large sets (2026-10-27).** A multi list is `aria-multiselectable`. `hideSelected` (multi default):
combobox.js tucks picked options away (`data-combobox-tucked`, CSS `display: none` — kept apart from `hidden`, which is
the search filter's) on each open and each search, never on the pick itself, so the rows under the pointer do not move;
a search finding only picks shows the `[data-combobox-note]` "Already selected." Re-picking a ticked row stays a no-op
(the token's × removes). `openOn: "type"` + `minChars` (default 1): shut on focus/click/arrows until enough is typed,
with an action the list opens only once the fragment landed (`rapid.swap` resolves `false` when a newer keystroke
aborted it — skip then), a pick clears the text and shuts it; `caret` defaults to `false` there. After every server swap
the picks are re-applied to the new rows (`markPicks` — the route only saw `q`, so ticks used to vanish).
`ComboboxList({ total, moreText })` ends a capped page with `.combobox__more` and pins the hints count
(`data-combobox-total`, which `refresh()` leaves alone); `selectedOptions` labels picks the page does not hold.
Scroll-to-load-more pages were discussed and deferred until a screen needs browsing rather than searching.

**Outsmart rebuild + downstream asks (2026-10-19, issues #63–#72, one PR).** Found rebuilding the Outsmart Markets
design on 0.19.0 and re-checked against 0.20.0 (none had been fixed). What changed, and the rules that fell out of it:

- **Page-level rules are unlayered** (`styles/page.css`, imported without `layer()`):
  `html { font-family; line-height }`,
  `body { margin; min-height; font-family: inherit; font-size; line-height; color; background }`. A host that injects
  unlayered page defaults (claude.ai artifacts wrap pages in `body{font:14px …;color:#000;
  background:#fff}`) beat
  every layered rule — black text on dark cards. Plain `html`/`body` selectors on purpose: equal specificity with the
  host, so the later sheet wins, and a theme's `body {…}` still overrides. Do not move them back into a layer, and do
  not raise their specificity (a theme would lose). `color-scheme` follows the palette: the light default and the
  system-preference case are `:where()` (zero specificity, so a light-only theme's `:root { color-scheme: light }` and a
  host's win), an explicit `data-theme` / `data-theme-default` outranks both.
- **`data-theme-default` on `<html>`** is the site's default for someone who has not chosen: it replaces the system
  preference, below an explicit `data-theme`. The tokens' two dark blocks carry it
  (`:root:not([data-theme="light"])
  :not([data-theme-default="light"])` in the media block;
  `:root[data-theme="dark"],
  :root[data-theme-default="dark"]:not([data-theme="light"])`), so do page.css's
  `color-scheme`, theme-toggle.js (current = theme ‖ default ‖ system; the default is never stored) and chart.js's
  `mode()`. The four light-default example themes use the same selectors; Console sets `color-scheme` itself. A theme's
  dark blocks must copy them.
- **InputIcon + search**: `.input-icon__glyph` has `z-index: 1` — a later positioned sibling (`.input-clear`) painted
  over it — and `.input-icon > .input-clear` fills the row. InputIcon merges `attrs.class` (it wrote a second `class`).
- **Segmented** is `width: max-content; max-width: 100%; overflow-x: auto` (no visible scrollbar): as wide as its
  options, never wider than its container. The thumb is absolutely positioned inside the scroll box, so segmented.js
  adds `scrollLeft` to its measurement (RTL: scrollLeft runs negative) and scrolls the checked option into view on load
  and change — by setting `scrollLeft`, never `scrollIntoView`, which would move the page. `--block` fills again.
- **StackedLayout**: every content child is `inline-size: 100%` (a flex column does not stretch a child with auto inline
  margins, so `max-width + margin-inline: auto` shrank to its content); `width: "bleed"` drops the column's padding and
  gap (and the ≥1400 cap). **`subheader`** on every layout with a header except Focus, through `layouts/header.ts`
  `frameHeader()` (internal, not exported): `.layout__header--sub` wraps, the navbar takes a 0 basis so it is never the
  item that wraps, `.layout__subheader` is `flex: 1 0 100%; min-width: 0; overflow-x: auto` with `data-dropdown-clip`.
  Without a subheader the header markup is unchanged. `.navbar__link` is `nowrap` while the bar is horizontal.
- **Collapsible**: `.collapsible__heading` resets `font`, `letter-spacing`, `color` to inherit — the global `h3` rules
  reached the trigger through its `font: inherit`.
- **Chart options are JSON**, so functions are dropped: `Chart` warns once per id+path on the server. `format`/`xFormat`
  (`ChartFormat`: `number`, `integer`, `compact`, `percent`, `currency:XXX`, `unit:<intl unit>`, or
  `{ intl, prefix, suffix }`) go out as `data-chart-format` and chart.js builds `Intl.NumberFormat` formatters
  (`<html
  lang>`); non-numbers pass through (a horizontal bar's category axis). Value format → y labels (x on
  horizontal bars), tooltip, data labels; circular charts → tooltip + donut value only. The value axis always formats as
  `number` (the engine printed `16000.0000000000`). Line/area/rangeArea with more categories than fit get `tickAmount` +
  `rotate: 0` (computed from the element's width); `trim` turned labels into dots and bars ignore `tickAmount`, so
  neither is used.
- **Slider `showValue`** renders the `<output>` without a label (for a FormField); **Navbar `menuActions`** go into the
  phone menu (hidden ≥ 768) and pair with **`.hide-md`** (< 768) on the twin in `actions`; the menu toggle renders for
  `menuActions` alone. **SidebarLayout** printed its sidebar static, full height (superseded in section 4: print leaves
  the sidebar off); full-page screenshots are a docs note.
- **`Switch({ labels: { on, off } })`**: both words rendered, `.switch__input:checked ~ * .switch__state--off` /
  `:not(:checked) ~ * …--on` hide the other — no script. Alone the word is the label; beside `label` it is an
  `aria-hidden` echo.
- **`ConsentBanner`** (`components/consent/`, `createCoreTemplate({ consent })`): rendered `hidden`; consent.js shows it
  with no stored choice (`data-consent-key`, default `ui-consent`, values `granted`/`denied`, in-memory fallback without
  storage), appends `data-consent-loaders` in order on Accept and on later visits (attrs copied, `on*` refused; the
  page's nonce is **not** copied since section 5 — the loaders' `src` comes from markup, so a nonce would let injected
  markup load a trusted script; under a nonce policy `'strict-dynamic'` trusts what the bundle inserts, otherwise list
  the trackers' origins), and on Reject calls gtag/clarity consent and expires `data-consent-cookies` on the host and
  each parent domain. `[data-consent-open]` reopens with focus on the first button and returns focus after; Escape
  closes only a reopened banner. Same button for Accept and Reject; `z-index: var(--z-toast)` and rendered after the
  toast region so no toast covers Reject. `consent:change` on every choice. Catalogue case id is `cat-consent-banner` —
  **`cat-<component>` is the catalogue's own section id**, so a case element named that collides (the first probe
  "found" a banner that would not hide; it was the section). Cookie expiry is asserted in `test-app.ts` (file:// has no
  cookies); the loader is `consentSampleScript` (`demo/consent-sample.js`, app route `/consent-sample.js`,
  `DemoRoutes.consentLoader`).

`test-catalogue.ts` `outsmartFixes()` pins all of it (host defaults injected ahead of the bundle, data-theme-default in
CSS and on the toggle's first click, glyph hit-test, Segmented at 375 incl. thumb alignment after scrolling picks,
accordion type, every chart format's rendered labels and no float tails anywhere, menuActions at 375/1280, switch words,
the consent lifecycle across seeded storage); `test-layouts.ts` checks the stacked subheader row, a centred probe
wrapper and `bleed` at every band; each was verified to fail with its fix removed from `dist/ui.css`.

The console's regex rewrites and scripts read kit names directly (`data-table__row`, `data-row-key`, `data-select-row`,
`page-header__title`): grep it before renaming one. (It no longer names `--segmented-x/-w` outside its vendored copy of
the kit; checked 2026-12-21.)

**The demo site (2026-10-29) — rebuilt from scratch; the sidebar is the only navigation.** The user asked for the demo
pages to be redone: every capability covered, navigation by a collapsible sidebar alone, grouped into sub-menus. The old
builders (`build-catalogue.ts`, `build-layouts.ts`, `build-theme-builder.ts`, one page per catalogue group with a
navbar, breadcrumbs, an "On this page" dropdown, an inline link index and a ⌘K jump palette, plus a separate layouts
index with its own navbar) are gone. `examples/pages/build-demo.ts` (`deno task build:site`, first half of
`build:demos`) writes one site:

- **Map** — `examples/pages/site/nav.ts` is the whole information architecture: `COMPONENTS` (label, icon, one-line
  blurb per component) and `COMPONENT_TREE` (eight groups → sections → components: Forms › Fields / Choices / Pickers /
  Form layout, Data › Tables / Display / Loading & empty, Charts (a one-component group renders as a plain link),
  Structure, Navigation, Actions, Feedback, Marketing & media), plus `FOUNDATIONS`, `LAYOUT_INFO`, `RAPID_PAGES`,
  `ADMIN_PAGES`. `siteMenu(path, base)` renders it with the current leaf `aria-current` and every group above it open.
  The build throws when a catalogued component is missing from the tree, listed twice, or unknown — a new component
  needs a line here as well as its catalogue entry.
- **Chrome** — `site/chrome.ts` `sitePage(meta, content)`: a `SidebarLayout` whose collapsible `Sidebar` (rail + flyouts
  on desktop, drawer on phones) is the navigation; the header holds **no links** — a plain-text context line ("Forms ·
  Choices"), a theme `Select` (Base / Console / Ledger / Portal / Sunset — swaps `#theme-css`), a density `Select` (sets
  `data-density` on `<html>`), and the dark toggle. Theme and density persist in `localStorage` (`site-theme`,
  `site-density`); every page carries `ToastRegion` + `ConfirmModal`; ApexCharts loads only where a page draws a chart.
- **Pages** — `index.html` (overview: stats, quick start, what the sidebar holds, principles);
  `foundations/{tokens,typography,icons,utilities,motion,theming,theme-builder}.html` (`site/foundations.ts` — the token
  pages parse `tokens/default.css`, `styles/typography.css`, `styles/utilities.css` and `styles/motion.css` at build
  time; swatches paint through generated `.tk-<token>` classes in site.css, values are read back live by site.js so a
  theme/dark/density switch updates them; the motion page replays every shared keyframe); one `components/<name>.html`
  per catalogue entry (`site/component-page.ts`: import line, the catalogued cases in
  `section#cat-<name>[data-catalogue]` — the hooks `test-catalogue.ts` drives —, the usage examples as TypeScript +
  rendered HTML in `Tabs` of `CodeBlock`s (snippets cut by `examples/docs/snippets.ts`, shared with
  `scripts/build-docs.ts`), and an API list: exported functions with their JSDoc, CSS hooks, script attributes, events);
  `layouts/<name>.html` (`site/pages.ts`: an iframe of `frames/<name>.html` at phone/tablet/desktop widths — a
  `Segmented` writes `data-view` via view-switch.js, site.js scales a frame wider than its column — plus the bands and
  the `--layout-*` tokens it reads); `rapid/{integration,errors}.html` (the data-* contract and events as `DataTable`s,
  template snippets, and `ErrorTemplate` rendered as frames for 404/403/500-dev plus the compact part).
- **Frames** — `demo/frames/*.html` are standalone documents (the eight layout samples, the error pages) loading
  `frames/frame.js`, which applies the theme/density/mode the parent page posts (`postMessage` — `file://` pages are
  opaque origins, so `contentDocument` is off limits). `test-layouts.ts` drives them directly.
- **`demo/pages.json`** lists every page (`site`, `frames`, `admin`); `test-all-pages.ts` and `test-visual.ts` read it
  instead of hand-kept lists. `test-all-pages.ts` also holds the navigation rule on every site page: one current link,
  every group above it open, no header links, no breadcrumb or `.cat-nav` in the chrome, sub-groups present, every site
  page linked from the sidebar exactly once and every link resolving; and drives the chrome once (collapse to the rail
  and back, persisted; a rail flyout; theme and density switches; the phone drawer and Escape).
- **`test-catalogue.ts` on per-component pages** — one tab; the render/axe/dark checks loop over every component page;
  the behaviour blocks stay grouped and call `go(page, "<component>")` before each step (a no-op when already there, so
  consecutive steps keep the page's state). Two lessons: a guarded form left dirty asks `beforeunload` before the tab
  moves on — the tab accepts dialogs; and `about:blank` has no `localStorage`, so the new-document clear is guarded.
- `menu.js` now marks every parent above the current link `menu__link--current-parent` (it did so only for a hash
  match), so the collapsed rail shows which group the current page is in.

Not rebuilt: the admin example app's content (its sidebar gained Profile and the link back; breadcrumbs went), the
`examples/shared/` case library, themes and layout samples — they are the content the site presents, and the regression
suites are written against them.

**Collapsible is `<details>` again (0.25.3, 2026-10-29).** Asked for by Website FE moving the downstream app's FAQ off
native `<details>`: 0.25.2 gave a row its `id` on the root and opened the row a hash names, but a closed row still
needed script to open at all (a `<button data-toggle>` + `hidden` panel). Now the root is
`<details class="collapsible">`, the trigger `<summary class="collapsible__trigger">` holding
`<h3 class="collapsible__heading">` + the icon, and the panel `.collapsible__panel > .collapsible__inner` as before —
every class keeps its role, because the downstream app's website and console style `.collapsible*` directly. An
`Accordion` passes its id as the rows' `name` (native exclusivity, no script). collapsible.js takes over a summary click
(preventDefault) to animate the grid row and removes `open` only once a closing row has finished (`.is-closing` on the
row, which also un-turns the icon); it moves `name` into `data-collapsible-name` on init and after `rapid:swapped` so
the row an accordion closes can animate too, and a capture-phase `toggle` listener keeps the group exclusive when the
browser opens a row itself (find-in-page, a fragment). `test-catalogue.ts` drives it with JS off as well.

**Sidebar slots (2026-10-29, asked for by the downstream console).** The console hand-wrote `<aside class="sidebar">`
because `SidebarProps` held only `brand`, `items`, `collapsible`. Now: `head` (`.sidebar__head`, after the brand),
`sections` (`{ label?, items }[]` → `.sidebar__section[role=group]` with a `.sidebar__section-label`, each its own
`Menu` `<id>-menu-<n>`, all inside the one nav), `foot` (`.sidebar__foot`, `margin-top: auto`), `navLabel`, and
`collapsible: { position: "edge" }` (`.sidebar--toggle-edge` + `.sidebar__collapse-toggle--edge`, rendered right after
the brand). On the rail `.sidebar__label` (the convention for head control text — `Button` has no label span), section
labels and the foot hide; collapse-sidebar.js titles a control from its `.sidebar__label` (marked `data-sidebar-title`
so a title of its own survives). Head and foot carry `data-dropdown-clip` (a switcher dropdown goes `position: fixed`
instead of being clipped by the sidebar's `overflow-y: auto`). The edge button straddles the border, so in edge mode the
sidebar is `overflow: visible` and the nav scrolls; the sidebar gets `position: relative` only where a layout does not
already make it sticky — a components-layer rule beats the layouts layer whatever its specificity, so it is scoped with
`:not(.layout__body > .sidebar)` and kept inside the ≥992 query (`.js .sidebar` is fixed below it).

**Stat links and nameless comboboxes (2026-10-29, asked by Console FE).** `Stat({ href, note })`: `note` sits in its own
grid row under the value (`.stat--with-note` adds the row, so a stat without a note keeps its height); `href` makes the
label an `a.stat__link` whose `::after` is stretched — over the tile (`.stat--link` is positioned), or over the whole
Card when the stat is `.card__body`'s child (the stat goes static and the card is the containing block). The link is
named by the label alone; the sparkline sits above the stretch so its point tips still work.
`Combobox({ ariaLabel,
labelledBy })` names a combobox with no visible label (a toolbar filter); the same name goes on
the listbox, and a visible `label` now has an id (`<id>-label`) that names the listbox too.

**Menu badges, chart height, Select size (2026-10-30, asked by a downstream design session moving to 0.27.0).**
`MenuItem.badge` (`string | number` → a `Badge` in `badgeVariant`, or `Html`) renders `.menu__badge` after
`.menu__link-label` (before a parent's caret) — outside the label, because collapse-sidebar.js titles rail links and
flyouts from the label's text and a count inside it read "Link setup2". The rail hides badges; `.menu__link--alert`
(`alert`, default on for a `danger` badge) draws a dot on the icon (`--sidebar-alert-dot-size`); a flyout shows them
again. `Chart` renders a zero-width floated `<svg class="chart__reserve" height=…>` inside a `display: flow-root` box:
an SVG `height` attribute is the one CSP-clean way to size an element before script runs (no `style=`, and a custom
property needs one). The value is `height + parentHeightOffset` (15 by default) because ApexCharts sets exactly that
`min-height` on the element when it mounts — reserving `height` alone still grew the box 15px. A `%` height reserves
nothing. `Select({ size })` (the `InputSize` union, `.select--sm|lg`; the email-domain and tel-country selects take the
Input's size) and `Input({ inputmode })` (wins over a variant's own keyboard, then `attrs.inputmode`).
`test-catalogue.ts` `designAsks()` pins all four.

**Titles that read as titles, text that is never hidden (2026-10-30, the downstream playbook's review of the website).**
Prose headings scale from `--prose-size` (`--prose-h1..h4-size`: 2.25 / 1.75 / 1.35 / 1.15×, a step less below 576),
because fixed `--font-size-2xl` h2s left an 18px article with 24px section titles; `li` and the table are body-sized.
`.pricing__name` is a display-family title at `--pricing-name-size` (default `--font-size-2xl`). **Reveal no longer
hides text by default**: `rise`/`scale` only move; `hide: true` (`data-reveal-hide`) or the `fade`/`blur` effects start
transparent — a fast scroll passed staggered headings before they appeared. **ScrollSteps picks the step whose
`.scroll-steps__text` is nearest the viewport's middle** (scroll + rAF while the section is in view), not the step band
crossing a 40–60% IntersectionObserver band: the band trigger left the previous step's picture beside text that was
wholly on screen; the test samples every 20px and fails on the old trigger. A step's first heading is
`--scroll-steps-title-size` (3xl). `Hero({ fill, footer })`: `min-height: 100svh - --hero-fill-offset` (vh fallback,
offset defaults to `--scroll-padding-top`), auto margins centre the inner block and drop the footer to the bottom. Not
kit work, said so to the site: the compare table's group eyebrows, the FAQ's 18px triggers and /features' h2 < h3 are
the site's own CSS; the kit's base scale is already ordered (h2 3xl > h3 2xl > h4 xl). `playbookAsks()` in
`test-catalogue.ts` pins it.

**Carousel sides / stack / page scroll, ScrollSteps `dim` (2026-10-30, asked by Console v4 for the website's tour).**
`controls: "sides"` wraps the track in `.carousel__frame` with 44px round `.carousel__side--prev|next` at the middle
edges; carousel.js measures the room beside the frame on each side (viewport edge, not "the page is centred" — a
`(100vw - 100%) / 2` outset ran past the viewport beside the catalogue's sidebar) and writes
`--carousel-side-outset-start|end`: fully outside with room, as far out as fits, at most `--space-2` inside; a disabled
end fades out. `stack` (sm/md/lg breakpoints), `stackReducedMotion`, `stackNoScript` share one
`@define-mixin
carousel-stacked` (grid of slides, bar and arrows gone, no pin) — postcss-mixins expands CSS-defined
mixins, this is the first one; carousel.js treats a grid track as stacked (no keys, no autoplay, goTo is a no-op), and
the option rules also set `--carousel-stacked: 1` so the script can tell the page's stack from its own "unfit" one.
`scroll: "page"` renders a `[data-carousel-pin]` around frame + bar; while it applies (JS, > 1 slide, no reduced motion,
not stacked, and the tallest slide fits — measured as a plain row under `.carousel--measuring`, never painted; too tall
→ `data-carousel-unfit`, the stacked mixin) the root gets `data-carousel-pinned` + `--carousel-page-count` (CSSOM) →
`(100svh − header) + (n − 1) × 100svh` tall (the pin leaves the moment the last slide's place passes — `n × 100svh` left
a trailing screen), the pin one screen under `--scroll-padding-top` with track and slides filling it, the track
`overflow-x: hidden` with snap off; scroll + rAF set `scrollLeft`: each segment holds `hold/2` (default 0.8) on the
outgoing slide, moves, holds `hold/2` on the next (first and last slides get half a hold at the ends), the outgoing
slide's `opacity` = 1 − t through the move; the IntersectionObserver stands aside, and goTo scrolls the PAGE to
`start + i/(n-1) × length` — buttons, dots and keys all go through goTo, so nothing needs a capture-phase override.
`.carousel__slide` is `position: relative`: an absolutely placed child (an `.sr-only` caption) otherwise sat against
`.carousel`, outside the track's clip, and a slide far along the row widened the page (/trust measured 3,315px at 1440;
the catalogue's page-scroll case carries such a caption, 3,535px without the fix). `ScrollSteps({ dim: false })` →
`.scroll-steps--no-dim`. All pinned in `playbookAsks()`.

**CodeBlock for every downstream sample (2026-10-30, asked by the downstream playbook and Console v4).** A blank line
kept no height: `.code__line` is `display: block` with nothing in it. The filler is
`.code__line::after { content: "\200b" }` on every line — not `::before` (the line number lives there) and not `:empty`
(a highlighter splitting a multi-line comment leaves an empty span on the blank line). `aside` (`Html`, `.code__aside`)
sits between title and copy. code.js colours `python`/`py`, `php` and `java`; what stays open across lines is now
`BLOCKS` (`[opener, closer, class]`, so a Python docstring or a Java text block continues as a string), checked at each
position inside the scan so an opener inside a string or a line comment never counts. `tok-mark` / `tok-quiet`
(`--code-mark`, `--code-quiet`) mark a run inside a line in `highlighted` markup; `highlighted` turns the tokenizer off,
so that markup carries any other colours itself.

**ScrollSteps' two copies, optional Carousel id (2026-10-30, asked by Console FE and Console v4).** `step.media` renders
twice (in the step, on the stage) and only one is displayed at any width, because a single copy moved by script would
shift the first paint. The stage copy gets `<id>-stage-` on every id it declares and on references to them
(`withIdPrefix` in reveal.ts: ID-reference attributes, and `#id` in any other attribute) — a prefix, because scripts
derive ids from a root's (`<id>-list`). The stage is no longer `aria-hidden` (it hid focusable controls); a faded
picture is `visibility: hidden`, flipping after the fade. A field in media would post twice, so forms do not belong
there. `Carousel.id` is optional; carousel.js never used it. `playbookAsks()` pins it at 375 and 1280, axe included.

**DataTable `pinEnd` (2026-10-30, asked by Console FE for the owner).** From 768px the last column (the row actions, or
the last of `columns` without them) and its header stay at the scroll box's end; the rules hang off
`.data-table--pin-end` with `:last-child`, so cells need no class of their own. They sit in a `min-width: 768px` query
so a phone layout, the kit's cards or an app's own through `cellAttrs`, never meets them. The cell's ground follows
hover and selected, and the body cell has no z-index, like `td.data-table__actions`. The box renders `tabindex="0"` and
a name (`scrollLabel`); data-table.js `fitPinned` drops the tab stop while nothing overflows and writes
`--data-table-pin-end-width` for `scroll-padding-inline-end`, so a link focused by Tab comes clear of the pinned cell.
Height counts as overflow only on a capped box (rows animating in poke past an uncapped one) and the table is observed
as well as the box; `data-pin-fits` drops the pinned edge while the table fits, and without the script the edge stays.
`playbookAsks()` pins it, keyboard and axe included.

**Tooltip top layer, long row strips, Dropdown in a cell (2026-10-31, asked by the downstream playbook).** A fixed
element escapes overflow but not its stacking context, and in a table there are two: a sticky cell, and every row,
because data-table.js names rows for view transitions (`view-transition-name` makes a stacking context). So tooltip.js
shows the bubble through the Popover API (`popover="manual"`, set by the script) and a `:has()` rule lifts the row and
the cell holding an open Dropdown. Select, Combobox, DatePicker, TimePicker and Popover panels are absolute, so a scroll
box clips them: `uiFloat.escape(anchor, panel, { onLeave })` (shared/js/float.js) makes one fixed and following its
anchor while it is open, only inside `.data-table__scroll` / `[data-dropdown-clip]`, and closes it when the anchor
scrolls out of the box. `RowActions` items scroll in `.data-table__row-actions-items` beside Close, which stays in view;
data-table.js marks `data-more-start|end` on the view, which shows a fade with a chevron. A chevron is a `<span>`,
`aria-hidden`, because Tab already walks the items and the console's phone sheet copies every `a, button` in the strip.
It steps one control at a time, so no width skips an action, and focus scrolls a control clear of the fades. Under
`MIN_STRIP` (240px) of free room the strip covers the sticky cells instead, capped to the row so a card holds it.

**ScrollSteps focus, SiteFooter `tag` (2026-10-30).** A faded picture cannot hold focus, so `activate()` in reveal.js
moves focus inside a stage picture to the control at the same place in the new one, or to the step (`tabindex="-1"`)
when that picture has no controls, always with `preventScroll`. The place is remembered while focus is being carried, so
a picture with fewer controls does not lose it for the way back. Focus elsewhere is never touched.
`SiteFooter({ tag: "div" })` is for a layout's `footer` slot, which is already a `<footer>`; a `<footer>` may not hold
another.

**Downstream UI audit (2026-11-30, a downstream issue, eight asks, one PR).** `ScrollSteps({ transition:
"fade-in" })`
(`ScrollStepsTransition`, default `"crossfade"`): `.scroll-steps--fade-in` drops the outgoing picture's transition, so
it goes at once and only the new one fades in. Reveal: a jump (anchor, Home, a scrollbar drag) can carry a block from
below the viewport to above it without it ever intersecting, so the observer never fired; reveal.js keeps the
not-yet-revealed blocks in `pending` and reveals any whose top is above the viewport on every observer callback, on a
settled scroll (100ms after the last) and on `hashchange`, and init reveals blocks already above the viewport (a page
opened at an anchor). `Figure({ clip: false })` → `.figure--unclipped` (no clip, radius or ground).
`RowActions({
display: "menu" })` (`RowActionsDisplay`, default `"strip"`) is the kit's `Dropdown` (`<id>-menu`, panel
`<id>-menu-panel` with `role="group"` + the label + `data-row-actions-menu`); the kebab keeps
`data-row-actions="#<panel>"` because the downstream app's list script reads a row's items from whatever that attribute
names (its phone action sheet clones the `a, button`s, skipping `[data-row-actions-close]`), and data-table.js steps
aside for a menu panel. Items keep `btn btn--sm` (+ `btn--danger`) plus `btn--ghost data-table__row-menu-item`; the
danger one is text-coloured in the menu. Dropdown gained `triggerAttrs`, `panelAttrs` (appended after its own, which
they cannot replace; `class` merges — the markup is byte-identical without them) and `focusFirst`
(`data-dropdown-focus-first`: opened from the keyboard, `event.detail === 0`, focus goes to the first item). Charts:
ApexCharts 7.4.0 already names legend toggles ("Team, visible. …") and the reported nameless label did not reproduce in
the catalogue; chart.js now rewrites every toggle to "<name> — visible|hidden. Press Enter or Space to toggle." and an
observer keeps it after the engine rewrites it. `format: "integer"` on line/area/bar/scatter/histogram sets
`decimalsInFloat: 0` and, unless `options` sets the axis's `min`/`max`/`stepSize`/`tickAmount`, a nice whole `stepSize`
(1, 2, 5, 10…) with `min`/`max`/`tickAmount` on it — from 0 for bars and for a line near 0, else its own range (stacks
summed; a multi-axis config gets the decimals only); before, labels rounded on fractional ticks (0, 0.5, 1). Sidebar
drawer: the resting (closed) state has **no transition** — it used to slide the desktop sidebar out over the content
when a window narrowed past 992; toggle.js puts `.is-closing` on a class-only target while its close transition runs
(cleared on `transitionend`, or after the longest declared duration + delay when nothing transitions) and sidebar.css
animates only `.is-open` / `.is-closing`. `Sidebar` with an `id` renders `.sidebar__close` (`closeButton`, `closeLabel`;
a `[data-toggle-close]`, shown only for the drawer, at the top end beside the brand, in flow without one); toggle.js
returns focus to the opener when a `data-toggle-close` inside its own target closes it. `test-catalogue.ts`
`auditAsks()` pins all eight (each verified to fail against the old bundle).

**Review round (2026-12-02): the bugs a full read of the library found.** Three reviewers read every template, script
and stylesheet; the findings below were each reproduced before they were fixed, and `examples/tests/test-templates.ts`
(`deno task test:templates`, second in `test:suites`, no browser) plus `reviewFixes()` in `test-catalogue.ts` pin them.
The rules that fell out:

- **No regex lookbehind in a script.** Safari before 16.4 cannot parse one, and the bundle is one file, so one literal
  took every component down there. `code.js` writes "what must come before" as a guard function beside the rule
  (`after(/…$/)`, `notAfter(/…/)`); the bundle check greps for `(?<=` / `(?<!`.
- **No form inside a form, ever.** The parser drops the inner `<form>` start tag and its `</form>` then closes the outer
  one. `DataTable`'s bulk form (`<id>-bulk`, `display: contents`) now holds only the bar and the row checkboxes join it
  through `form="<id>-bulk"`, so the rows are in no form and a posting `RowAction` keeps its own (before, row 1's action
  submitted the bulk form and its hidden fields rode along on every bulk submit). `DataTable` takes `csrfToken` /
  `csrfField` for the bulk form. A `Dropzone` row's Remove is a **submit button**, not a form: with the runtime its
  `data-action` + `data-method="post"` makes the swap (the runtime handles a click on any `[data-action]` that is not a
  form), without it `formaction` / `formmethod` / `formenctype="application/x-www-form-urlencoded"` / `formnovalidate`
  post the surrounding upload form's fields (so its CSRF field arrives, and no file is uploaded) to the remove route.
  form.js honours a submitter's `formnovalidate`. `test-templates.ts` scans every generated demo page for a form opened
  inside a form — the recipe in `docs/UI-Recipes.md` had shown the broken markup itself.
- **`mergeAttrs` in `Input` too.** `nativeInput()` spread `attrs` under a dozen own keys, so
  `attrs: { placeholder,
  required, id, autocomplete, min, "aria-invalid" }` were erased unless the matching prop was
  set.
- **`Input({ type: "date" | "time" })` carries the field's state.** `DatePicker` gained `required` / `requiredMessage` /
  `incompleteMessage` / `invalid` / `describedBy`; `TimePicker` gained `describedBy`. A required client-mode picker's
  reporting field (`<id>-value`, `[data-validate-proxy="#<id>-trigger"]`) stays a CSS-hidden `type="date"` input so the
  browser still checks it, and form.js reports on the trigger exactly as it does for a Select
  (`.datepicker__trigger--invalid`); a required range with a start and no end is a custom validity. The root is a
  `[data-validate-group]`, and form.js's `picking()` covers an open calendar (a press on a day blurs to nothing first
  where buttons take no focus). `Input`'s native `step` (seconds) becomes the slot spacing only from five minutes up,
  and a `TimePicker` list is never finer than five minutes (`step: 60` rendered 1,440 options, 700 KB); `data-step`
  keeps the given value for PageUp/PageDown.
- **A code already in an `Otp` is never submitted by the script.** `initAll()` ran on load and after every swap and
  called `requestSubmit()` for a full prefilled code, so the wrong code the server re-rendered (§6) was posted again in
  a loop. Init is once per element and quiet; `data-otp-completed` holds the last reported code, so overtyping one digit
  reports again. `requestSubmit` is feature-detected (Safari 15).
- **A `rapid:swapped` listener must not re-apply page-level state.** tabs.js re-activated the `#tab-…` hash's tab after
  every swap, undoing the tab the person had picked since; it now follows the hash after a swap only for a tab inside
  the swapped node. Re-init belongs to what arrived, not to the document.
- **`rapid:error` carries `{ status, body }` and no url**, dispatched on the swap target. dropzone.js keyed its failed
  state on a url that never came; it now finds the upload by where the event fired. (The suite's simulated event had
  carried a url, which is how the test passed for months — simulate what the runtime really sends.)
- **A filter value matches whole words** (`filter.js`): "Active" kept "Inactive" rows, and row text joined across cells
  ("Acme Co" + "Active"). The search box still matches anywhere.
- **Never read `event.pointerType` in a `click` handler.** Chrome's click is a PointerEvent; Safari's (and Firefox's
  before 129) is a MouseEvent without it, so "not a touch" was true for every tap: an iPhone Select raised the keyboard
  and tooltips never showed on a tap. `shared/js/pointer.js` (`uiPointer.type(event)` / `.touch(event)`) remembers the
  last pointerdown/pointerup; a custom build concatenates it with enhance/motion/float.
- **CSS that could not win.** A variant's `:hover` tied with `.btn:disabled` and came later, so disabled ghost, accent
  and danger buttons answered the pointer: every hover is `:hover:where(:not(:disabled, [aria-disabled="true"]))` (no
  added specificity). `[dir="rtl"] .js .sidebar` could never match (`.js` is on `<html>`): it is
  `.js[dir="rtl"] .sidebar, .js [dir="rtl"] .sidebar`. The Menubar's no-script rule lost to the reset's
  `[hidden] { display: none !important }` — and an `!important` in a later layer can never beat one in an earlier layer
  (for important declarations layer order is reversed), so the exception lives in `reset.css` itself:
  `@media (scripting: none) { [hidden][data-noscript-open] { display: block !important } }`. It is keyed off the
  `scripting` media feature, not `html:not(.js)`: the `.js` class arrives with the deferred bundle, and a rule waiting
  for it would flash every menu open on each load. Prefer `@media (scripting: none)` for any new no-script fallback that
  would otherwise show something before the script hides it.
- **`::backdrop` inherits custom properties only since early 2024** (Chrome 122, Firefox 120, Safari 17.4), so
  `dialog::backdrop { background: var(--color-overlay, rgb(0 0 0 / 0.5)) }` carries a literal fallback (the reset's one
  literal colour; modal and sheet no longer repeat the rule, the lightbox has its own).
- Smaller: `Switch` wrote a second `class` attribute; `SiteFooter` printed `0` for `social: []` (`x?.length &&` in a
  template renders the number); a `Lightbox` caption passed as `Html` became "[object Object]" (it travels as
  `captionHtml`, parsed with `DOMParser`); `FormField` without an `id` wrote `for=""` and `id="-error"`; a search
  `Input` with neither id nor name invented `id="search"` (twice on a page); a `Sidebar` without an id gave every
  section's `Menu` the same base.
- `.claude/` is excluded from `deno fmt` / `deno lint`: agent worktrees live in `.claude/worktrees/` and a root-level
  run was reading (and formatting) them.

**Additions round (2026-12-02): fifteen components, the translatable-text contract, the last dead code.** Asked for
after the review. Each new component is `components/<name>/`, catalogued, with usage and assertions; the suites passed
on the combined branch (96 components, 631 catalogue cases, 135 pages).

- **rAPId's realtime and swap events finally have components** (§5): `live-status` (LiveStatus: a bar or an inline dot
  from `rapid:live`, after a grace delay; also the browser's `offline`/`online`), `live-feed` (a list fed by
  `rapid:push` on one channel, either by a server-rendered fragment through `rapid.swap` or by cloning a `<template>`
  and filling text; manual mode collects behind "Show N new"), `presence` (an avatar stack kept current from a push
  payload), `loading-bar` (starts on `rapid:request`, `createCoreTemplate({ loadingBar })`, off by default) and
  `load-more` (a real link carrying `data-action` + `data-swap="outer"` on itself: the reply is the next items followed
  by the next LoadMore; `auto` loads near the viewport, `autoLimit` then hands back to the button). `shared/js/live.js`
  (`uiLive`) is their shared helper: channel subscription, text-only template fill, one polite announcer. Learned from
  the runtime: an `outer` swap accepts a multi-node fragment and fires `rapid:swapped` on the first new element; a
  superseded or redirected request ends with **no** event, so the bar tracks requests per target instead of counting;
  `rapid:live { connected: false }` repeats on every failed retry. Since rAPId 0.17,
  `rapid.live.connect(channels, { pauseHidden })` closes a hidden tab's socket on purpose and says
  `{ connected: false, paused: true }`; LiveStatus ignores that event (a pause is not an outage, and the reopen is not
  "Back online"), and `test-contract.ts` checks `paused: true` is still in `UI_LIVE`. The example app runs with
  `ui.live` on and `test-app.ts` drives all five over the real socket; `test-contract.ts` checks 35 hooks.
- **Forms**: `repeater` (rows named `<name>-<index>-<field>` plus `<name>-count` / `<name>-op`, because rAPId keeps form
  keys flat and `keptValues()` returns only top-level primitives; `rowsFrom` / `rowOpFrom` / `applyRowOp` in
  `shared/compose`; Add and Remove are real submit buttons without the script), `file-input` (the one-line file field,
  with image and avatar preview), `choice-card` (+ `ChoiceCardGroup`; sibling CSS, no script), `monthpicker`
  (`MonthPicker`, `YearPicker`). `Choice` gained `hint` / `error` / `indeterminate` and a select-all parent
  (`choice.js`); `Slider({ range: true })` is two native ranges over one track (`name` + `<name>_end`), which replaced
  the unused range rules; `Combobox({ creatable })` and `TagInput` (`<name>` carries every pick, `<name>-new` repeats
  the created ones; `tagsFrom` / `picksFrom` in `shared/compose`); `DatePicker({ week: true })` posts `YYYY-Www`;
  `Input({ type: "month" | "week" })` delegates like `type: "date"`. The DatePicker now returns focus to the same day
  after a repaint.
- **Data**: `sortable` (pointer events, not HTML5 drag and drop; keyboard lift/move/drop from the handle; the order is
  hidden inputs in DOM order; `sortableAttrs()` / `sortableItemAttrs()` for table rows), `inline-edit` (a small real
  form without the script; validation is form.js's), `chat` (`ChatList`, `ChatMessage`, `ChatTyping`, `ChatComposer`;
  the script never builds a message, it clones a server-rendered `<template>` in `mode: "event"`). `Progress` gained
  tone, size, label, value text, indeterminate and striped; `ProgressRing` and `Meter` are new. `DataTable` gained
  `rowDetail` / `rowDetailAction` / `expanded` (details are simply shown without the script; `data-load` only on rows
  the server renders open, a first open goes through `rapid.swap`), `columnToggle` (cells carry `data-col`; the choice
  is kept per table id and re-applied after swaps) and column filters (`filterAction` for the server, `filter.js` scoped
  to a column for the client). A table that uses none of them renders byte-identical markup, pinned by a hash in
  `test-templates.ts`.
- **Navigation and marketing**: `Navbar` links take `items` / `mega` / `featured` (disclosure navigation, not
  `role="menu"`; `navbar.js`; in-flow under `@media (scripting: none)`), `Tabs` take `orientation: "vertical"`,
  `variant: "pills"` and disabled items; `section` (the page-section wrapper; it sets **no** scroll margin, the reset's
  `scroll-padding-top` already offsets anchors and the two added up), `compare-table` (a real table; on a phone a
  no-script plan switcher is the default, sideways scroll the option), `logo-cloud` (the marquee renders the list three
  times: with two, a logo focused by keyboard could not be brought into view).
- **Built-in text is one contract** (`shared/labels.ts`): a component that prints words takes
  `labels?: Partial<XLabels>` and exports `XLabels` + `X_LABELS`; `resolveLabels(defaults, props.labels, { oneOff })`
  resolves them; text a script shows travels as `data-label-*` (`labelAttrs`), so scripts hold English only as the
  fallback for hand-written markup; `withLabels(Component, labels)` gives a component other defaults (one wrapped set
  per language, nothing global). **`label` is visible text, `ariaLabel` is the accessible name**; the older spellings
  (an invisible `label`, `navLabel`, `scrollLabel`, `closeLabel`, `searchLabel`, `emptyText`, …) stay as deprecated
  aliases that win over `labels`. `Chart` uses `text` (its `labels` are data). `Input` forwards `pickerLabels` and
  `selectLabels`, `DateTimePicker` `dateLabels` and `timeLabels`, `Select` to its list. Month names are one list in
  `shared/labels.ts`; a script uses `Intl` only when the names are the untouched defaults and the page declares another
  language. `test-templates.ts` `translated()` renders each component with every label replaced by a marker and fails on
  a key that is declared and never rendered, a default still printed, or a `data-label-*` no script reads. Still fixed
  in English: digit grouping, the " – " joins, the browser's own validation wording.
- **Drawn once**: the Dropzone's upload row, a Combobox token and a DatePicker day cell are `<template>`s the template
  renders and the script clones. A script that rebuilds markup by hand is a second source of truth.
- **No fallback on a base token**: `var(--color-accent, var(--color-primary))` could never fire, because
  `tokens/default.css` always declares the first name; 162 such fallbacks went. The older advice in this file to consume
  new tokens that way is void. Keep a fallback only for a component's own knob (`--pricing-name-size`) and on
  `::backdrop`.
- **What it cost the bundle**: 51.7 KB gzip of CSS and 87 KB of JS, from 38.5 and 56. A split was measured (a core of 38
  everyday components at ~52 KB against 139 KB for everything; all parts loaded separately ~8 KB heavier than the one
  file) and **the user decided to keep one bundle** (2026-12-02): every page loads `ui.css` + `ui.js`. Do not propose a
  split again unless the user raises it; protect the one file instead (see "The build, hardened").
- **Open then, closed since**: a Repeater row cloned in the browser was not initialised by scripts that set up on load
  (DatePicker, TimePicker, Slider), and a `FormField` label could not reach a picker's trigger — both fixed in section 5
  (`uiInit`, `label-control.js`); the additions now run in WebKit and Firefox through `test:engines`.
- **How it was built, and what that taught**: twelve builder agents in git worktrees under `.claude/worktrees/`, merged
  one by one. (1) A root `deno fmt` reads those worktrees unless `.claude/` is excluded. (2) Additive registries
  (`catalogue.ts`, `usage.ts`, `nav.ts`, `styles/index.css`, the test suites) conflict on every merge: use
  `merge.conflictStyle=diff3` and keep both sides of a region whose base part is empty; a region with a non-empty base
  means both sides edited the same line and must be read. Never `merge=union`: it interleaves two inserted blocks
  wherever they share a line and produced a file that did not parse. (3) After a squash merge to `main`, merging `main`
  back into a branch that already contains the same tree needs `-s ours`. (4) A builder's suite changes only make sense
  against a bundle rebuilt after its merge. (5) Tell the user the expected cost before fanning out: this round used
  about 6.7 million tokens in the builders alone.

**Issues #121–#125 (2026-12-02, one PR on top of the additions).** Five asks from the downstream app, each checked
before it was built:

- **`APEXCHARTS.styleHashes`** (#121). Confirmed in Chrome: ApexCharts 7.4.0 injects a `<style>` into `<head>` and one
  inside every chart (39 on the charts page, two distinct contents), and a `style-src` without `'unsafe-inline'` drops
  them — charts draw, tooltips lose their layout. The two sha256 hashes are in the pin, quoted for a source list.
  **Bumping ApexCharts now means three values**: `src`, `integrity` and `styleHashes`; `issueAsks()` in
  `test-catalogue.ts` hashes every `<style>` on the charts page and fails on one that is not listed or a listed one that
  is gone. (Everything else the engine styles is CSSOM, which a style policy allows.)
- **`data-confirm-title`** (#122): the page's one `ConfirmModal` takes its heading from the trigger; the dialog's own
  title is remembered the first time (`data-confirm-title-default`) and put back for a trigger without one.
  `RowAction.confirmTitle` renders it.
- **`Modal({ resetOnClose })`** (#123) → `data-modal-reset-on-close`: modal.js calls `form.reset()` on every form inside
  when the dialog closes (`close` does not bubble: capture). That only helps if a reset is followed, so **every kit
  control now follows a form `reset`**: form.js drops touched marks, messages and `aria-invalid` (for every control
  inside the form, not only `form.elements` — a Select's search box belongs to no form yet a submit marks it), select.js
  mirrors the native control again, the date, time, month and date-time pickers restore the value they rendered with
  (`data-initial`: the browser does not reset a hidden input, whose value is its attribute; a DateTimePicker restores
  both halves itself and its parts stand aside), otp.js re-reads its carrier quietly, input.js refreshes counter, clear
  button and strength bar, editor.js reloads its html surface. Each handler waits a tick (`setTimeout 0`): the `reset`
  event fires before the browser puts the values back. A new control that keeps state outside a native field needs its
  own reset handler.
- **Editor source view** (#124): `Editor({ mode: "html", sourceView })` adds a Visual / HTML switch; the HTML view is
  the editor's own textarea shown as source (tools disabled, no Markdown shortcuts there, `sync()` never overwrites it).
  Going back, hand-written source never becomes live markup as typed: `sanitizeAction` posts it as `html` (urlencoded,
  CSRF and swap headers from `<body data-*>`, `redirect: "error"`) and the reply is what the surface shows, trusted as
  the initial value is; without a route the editor's own paste whitelist cleans it; a failed request keeps the HTML view
  with a message. The example app's `/fragments/sanitize` escapes everything and lets a fixed list of bare tags back — a
  demonstration of the contract, not a sanitiser. Fixed on the way: editor.js's cookie reader cut a CSRF token at its
  second `=`.
- **`Select({ searchable: 12 })`** (#125): a number is a threshold on the option count; booleans behave as before.

**Every dropdown is the kit's `Select` (2026-12-10, the user's rule).** The Editor's block-style picker and its code
block's language were the last native `<select>`s anyone saw; both are `Select({ searchable: false, size: "sm" })` now,
their words travelling as `Editor({ selectLabels })` like `Input`'s. The native control behind each still carries the
hook (`data-editor-level`, `data-editor-field="lang"`) and fires `change` on a pick, so editor.js reads it as before;
what changed is writing to it: a script that sets a Select's native `value` or `disabled` itself dispatches
**`select:refresh`** on it and select.js repaints the button (no `change`, because nothing was picked). Focus goes to
the Select's button, not its hidden control. `.editor` carries `data-dropdown-clip` (it is `overflow: hidden`, which
clipped an absolute list), and editor.js leaves Enter and Escape alone when an open list already took them.
`test-all-pages.ts` fails any page with a native `<select>` on show once the bundle ran (the hidden one behind a Select
or Transfer, and the no-JS fallback, are fine).

**`Form({ layout: false })` (#140, 2026-12-10, asked by the downstream app).** `Form` always wrote `class="form"`, a
flex column, so a filter bar laid out by its own class turned into a column (an app class that sets `display: flex` but
not `flex-direction` keeps the column) and a one-button POST's button stretched to the form's width. `layout: false`
renders no class of the kit's own; the CSRF field, error banner and `data-validate|guard|dirty|autosubmit` hooks are
unchanged, and the default is unchanged. Chosen over a `variant` union because there is one layout to opt out of; a
second one would come as `attrs.class`. `test-templates.ts` checks the markup, `issueAsks()` that the bar stays one row
and the inline button keeps its width.

**`uiFloat` and the containing block (#142, 2026-12-10, asked by the downstream app).** `place()` wrote `left`/`top` in
viewport coordinates, but a `position: fixed` panel counts from its containing block, which an ancestor's `transform`,
`filter`, `perspective`, layout or paint containment or `will-change` of those moves off the viewport: a list floated
out of a bar that slides in with a transform landed offset by the bar's position (345px in the check). `place()` now
measures the block's origin with an empty fixed probe inserted beside the panel (so the panel's own transform, its enter
animation or a `translate`, never enters the sum) and subtracts it; a panel in the top layer (`:popover-open`, `:modal`)
always counts from the viewport. Measuring beats inferring from styles: whether `container-type` makes a containing
block has changed between spec drafts. `follow()` also re-places when the panel or the anchor changes size (a
`ResizeObserver`, writing one frame later so a moved shrink-to-fit panel cannot loop) and on any `transitionend` /
`animationend` (the bar came to rest). `issueAsks()` checks a panel under a transformed `[data-dropdown-clip]` bar,
above its anchor after shrinking, and after the bar drops its transform.

**Combobox Enter takes the match typing left (#143, 2026-12-10, asked by the downstream app).** Typing filtered the list
and highlighted nothing, so Enter picked nothing while one match sat in the list under its "↵ select" hint, and a form
around the field submitted. `leadWithMatch()` (combobox.js, after every local filter and every server reply) is the
APG's automatic selection: the option whose label is the text, else the first pickable one; a visible "Create …" row
beside matches leaves nothing highlighted (two choices: Enter creates, as before), the create row alone is highlighted.
The Select's search box goes through the same rule now (it had its own first-match line). `tokenFields()` in
`test-catalogue.ts` checks one match, two matches plus ArrowDown, and an emptied text.

**`Explorer` (2026-12-10, a file explorer mock that the downstream app's Links explorer reviewed).** The user asked for
a file / folder explorer; the first mock was an admin demo page, and the downstream session ("New session") said the
shape fit its Links explorer but needed a generic, server-driven kit component. `components/explorer/` is that:
`Explorer<T extends ExplorerItem>` where a row is
`{ kind: "folder" | "item", id, label, href?, sheet?, icon?, tone?,
sub?, marks? }` plus whatever the caller's columns
read. **The listing is one `DataTable` in both views**: grid (`data-view="grid"` on the root) re-lays the same rows out
as tiles in CSS, so selection, the bulk bar, sorting, the ⋮ menu and right-click behave the same in each; a column
marked `tile` shows under the name on a tile. Its grid rules carry `.data-table` in the selector because the table's
phone card rules (same layer, specificity 0,4,1) otherwise win inside a tile. Everything around the listing is optional:
`tree` (a `SplitPane` + `Tree` + a `footer` slot; below 768 a folder picker instead, see below), `path` (a collapsing
`Breadcrumb` in the table's toolbar), `search` (`true` = filter.js on the page, the root becomes the
`data-filter-scope`; an object = a GET form with `data-method="get"` that rAPId swaps `#<id>` with and pushes), the
switch (`viewHref` makes it links that swap the explorer, otherwise `[data-explorer-view]` buttons that are `js-only`),
`toolbar` and `above` slots, `pagination`. `actions(row)` returns `{ quick, menu }`: quick actions are icon buttons on
the row (list view from 768px) **and** the top of the ⋮ menu, so a tile, a phone and the right-click menu still have
them; explorer.js opens the row's own `[data-row-actions]` menu on `contextmenu` or Shift+F10 / the menu key — one menu,
not a second `ContextMenu` to keep in step. `Tree` nodes gained `badge` (a count, a lock). Two DataTable card-layout
fixes fell out: a number's label is start-aligned with the others (it followed the value right), and an element value (a
badge) keeps its width instead of stretching across the card. The admin demo's Files page is three Explorers in tabs
(everything; no tree or search, opening in grid; no tree or breadcrumb); the catalogue adds a server-driven links case
shaped like the downstream app's. The phone picker (`tree.phone: "picker"`, the default; asked for by the owner through
the downstream app's Issue solver session for five-level folders) is a `<details>` of links, not a `<select>`: a select
needs script to navigate, a link list does not. Every node is listed in document order, indented by depth
(`.explorer__pick--l0..l5`, deeper stays at five), the selected node `aria-current="page"`, a node without `href` a
muted group heading; explorer.js only closes it on an outside click or Escape. Not taken from the review: a `bulkAllMax`
cap (the caller passes the capped total and label to `selectAll`), drag-and-drop moving (not wanted).

**Explorer swaps the explorer (2026-12-11, asked by the downstream app's Issue solver moving the Links list in).** The
inner `DataTable` (`<id>-table`) aimed its own sort links, bulk form and filter form at itself, while the server, which
cannot tell which target asked (the runtime sends only `rapid-swap: 1`), answers with the whole explorer, so a sort
nested an explorer inside the table. `DataTable.swapTarget` (default `#<id>`, byte-identical markup without it) names
the region those swaps replace, and the Explorer passes `#<id>`. `ExplorerProps.csrfToken`/`csrfField` reach the bulk
form and every row menu `post` item (`selection.csrfToken` is a deprecated alias that wins), and
`selection.rowSelectable` passes through (folders without checkboxes). A component that wraps another one which swaps
itself must hand down the outer swap target. `actionsDisplay: "strip"` (the user's ask, same round) renders the
`RowActions` strip beside the menu in each row (`.explorer__strip` / `.explorer__menu`, both `display: contents`): CSS
shows the strip in a list from 768px and the menu on a tile or a phone card, and explorer.js's right-click opens
whichever kebab is shown. `ExplorerItem.labelHtml` (asked by the downstream app's Code re-builder for short links) draws
the name in place of `label`, which stays the plain text every accessible name uses; it is not `name` because callers
extend `ExplorerItem` with their own fields and `name: string` would clash. `wrap: "word"` (`.explorer--wrap-word`,
`overflow-wrap: break-word`) breaks a name only at spaces, hyphens and `<wbr>`s, at the cost of a longer word widening
the column.

**The build, hardened (2026-12-02, section 2 of the review).** With one bundle kept on purpose, the work went into
making that one file hard to break and the same on every runtime:

- **Every script runs in its own error guard.** `scripts/join-scripts.ts` (`joinScripts`, used by `build-js.ts`) wraps
  each of the bundle's scripts in `try { … } catch` that logs `@tundralibs/ui: <path> failed to start`, so a script that
  throws while it starts no longer stops every script after it (690 bytes gzipped for 74 scripts). `test-templates.ts`
  runs a three-script join with a throwing middle one, and counts one guard per script in `dist/ui.js`. A guard cannot
  catch a parse error; the target below does.
- **The minifier has a browser floor**, `BROWSER_TARGET` in `scripts/minify.ts`: Chrome/Edge 105, Firefox 108, Safari 16
  (all late 2022), for CSS and JS. It added six `-webkit-user-select` and one `-webkit-hyphens` (1 byte gzipped) and
  turns syntax newer than the floor into a build error or a rewrite — a regex lookbehind becomes a `new RegExp()` that
  fails at run time inside its guard instead of a parse error that kills the bundle. The README's browser statement must
  name the same versions.
- **Node and Bun install from committed lockfiles.** `package-lock.json` and `bun.lock` are no longer gitignored, and
  Bun is pinned (`1.4.5`) wherever a lockfile is written. **Node and Bun left the pull request CI the same day** (the
  user's call: the browser sees the same pages whatever runtime built them, and three full runs only tripled the chance
  of a flake): they run the full suite every Monday in `health.yml` (Deno stable/canary, Bun latest, Node
  22/24/current), which also checks `git diff --exit-code -- version.ts` after each runtime's build — `version.ts` holds
  each built file's sha384, so that is the byte-identical claim. A Node- or Bun-only break now surfaces in the weekly
  issue, not before merging. The health run keeps unlocked installs and the latest Bun on purpose (it is the drift
  probe). `rapid-bump.yml` regenerates both lockfiles with full installs and commits them with `deno.lock`. **Never
  write them with `npm install --package-lock-only` or `bun install
  --lockfile-only`**: both skip the JSR packages'
  manifests, so the lockfile gets guessed `npm.jsr.io/@jsr/x/-/x.tgz` URLs (404; the real ones are
  `npm.jsr.io/~/11/@jsr/x/<v>.tgz`) and no integrity hashes — the first frozen install in CI failed on exactly that.
  `test-templates.ts` checks both lockfiles for it. release-please updates `package-lock.json`'s root version itself
  (release-type node).
- **Registration is checked.** `test-templates.ts` fails when a `components/<name>/<name>.ts` or
  `layouts/<name>/<name>.ts` has no `deno.json` export, a `.css` is not imported by `styles/index.css`, or an export
  points at a missing file. The catalogue, usage examples and site navigation already failed loudly; these two shipped
  silently.
- Deliberately not done: generating the registries (a check is cheaper than the machinery), per-component bundles, and
  reordering the alphabetical script load (section 5's shared "markup arrived" hook is the real fix for order).

**The flaky data-table visual check (2026-12-02).** The visual baseline failed intermittently on the data-table page at
375 (light one run, dark the next, identical cell counts each time), on pull requests that did not touch the table.
Reproduced in a local Linux container with CI's Chrome (`docker build` from a `denoland/deno:debian` image plus
`google-chrome-stable`, the repo mounted at `/repo`, `CHROME_PATH=/usr/bin/google-chrome CI=1 HERMETIC=1`; the full
visual suite matched the Linux baseline there, so it is a faithful copy of CI). Logging every write of
`--data-table-view-width` during `page.screenshot({ fullPage: true })` showed the cause: **Chrome shrinks the page to
1×1 while it takes a full-page screenshot**, the detail rows' ResizeObserver measured the scroll box at 0 and wrote
`0px` (then `24px`), and a frame painted before the observer caught up after the restore showed every open detail one
word per line. The failing screenshot kept the unsqueezed page height, which is what pointed at the capture itself.
`fitDetails` now ignores a box narrower than 64px (`MIN_DETAIL_WIDTH`): a passing state, not a size to fit. Container
units (`100cqi` on the wrap, the box an inline-size container) were tried first and did not help: Chrome still resolved
the wrap to 0 in the first frame after the restore. `detailWidthAfterShrink()` in `test-catalogue.ts` shrinks the page
to 1×1, restores it, and reads the open details in the first animation frame, before any observer has run; it fails with
the guard removed. **Any script that writes a measured size through the CSSOM has the same exposure**: a 1×1 measurement
during a capture, or while a container collapses, must not be written. The same moment later failed release PR #119 on
`components/chat.html` at 375 (`.chat` is capped at `80vh`, which is 0 at that instant — nothing a component can guard),
so the visual suite now takes up to three more screenshots of a drifting page before it reloads it; a capture fault
injected once is absorbed, the same fault on every capture still fails.

**Section 3 of the review: performance (2026-12-02).** Re-measured in Chrome on the then-current `main`; three findings
fixed, four dropped because they cost nothing measurable (the toast and chart document-wide `MutationObserver`s: adding
2,000 elements took 0.30 ms with the bundle and without; editor keystrokes on a 127 KB document 1.1 ms markdown / 2.5 ms
html; the sidebar's `width` animation dropped no frame at 4× CPU throttle; the per-row view-transition names).

- **A floating panel restarted its fade on every scroll event.** float.js's `measure()` switched `animation-name` off
  and on to read the panel's box, which restarts the animation — and `follow()` measures on every scroll event, so an
  open tooltip read opacity 0 while the page scrolled (menubar panels and every panel `uiFloat.escape` lifts out of a
  table the same). `place()` needs only `offsetWidth`/`offsetHeight`, which no transform changes; `fit()` (position too)
  seeks a running animation to its end with WAAPI and back in the same task, so it neither restarts nor ends early
  (`getAnimations`, 2020 in every engine). **Never toggle `animation-name` to measure**; navbar.js's guard against "fit
  replays the animation" is now only an economy.
- **Every list option carried an SVG tick** (three elements, ~300 bytes) for the one tick that shows: a 418-option
  Select was 206 KB and 2,530 elements, a time input 47 KB. The `.combobox__check` / `.timepicker__check` spans stay
  (the class hooks and the layout slot) but are empty; `::before` draws the tick from two borders of a box turned 45°
  (`--combobox-check-size` / `--timepicker-check-size`, `--border-width-thick`). Not a CSS `mask` with a `data:` SVG: a
  strict CSP's `img-src` governs it. The 418-option Select is now 120 KB and 1,694 elements, a time input 27 KB.
  Transfer keeps its icon (a visible box per item, short lists).
- **A revealed block kept `will-change: opacity, transform`** for the life of the page: a compositor layer per block
  and, because `will-change: transform` makes an element the containing block of its fixed descendants, a dropdown,
  menubar or context menu inside one opened far from its trigger (a fixed probe at 0,0 measured 316,−11503). It is now
  set only on `:not(.is-revealed)`. Parallax keeps it: reveal.js writes a transform there anyway.

`perfFixes()` in `test-catalogue.ts` pins all three (tooltip opacity per scroll step, no restart or early end from a
mid-fade `fit()`, no element inside any tick, will-change released and a fixed probe at 0,0); each fails against the
previous bundle.

**Section 4 of the review: browsers, high contrast, right to left, paper (2026-12-03).** Measured in Chrome with forced
colours emulated, `dir="rtl"` set on every component page, and A4 PDFs; what came out of it:

- **The browser statement** lives in README "Browsers" and Getting Started "Browsers": the floor (`BROWSER_TARGET`), a
  table of the newer features used and what a browser in the range without them loses (`:has()` in Firefox 108–120, the
  Popover API, container queries, `grid-template-rows` animation, `@media (scripting)`, `color-mix()`/`svh`), and what
  is tested (Chrome, plus the WebKit/Firefox smoke suite below). Keep the table in step with the floor and with any new
  `:has()` rule.
- **Forced colours** (a Windows contrast theme) drop every background and shadow and force borders to one colour, so a
  state drawn with a fill alone disappeared: Switch (track and thumb gone), Segmented's checked option, a pressed Toggle
  or editor tool, Pagination's current page, the Pricing period, Carousel dots, Color picker presets, the avatar status
  dot, the dropzone bar, skeletons, the reading-progress bar, a Modal's and a Tooltip's edge. Each component now ends
  with an `@media (forced-colors: active)` block in system colours (`Canvas`, `CanvasText`, `Highlight`,
  `HighlightText`, `ButtonText`, `GrayText`); a selected fill takes `forced-color-adjust: none` so its text gets no
  Canvas plate behind it. Outlines survive forced colours and box-shadows do not: **a focus ring is an outline**, never
  a shadow. `forcedColours()` in `test-catalogue.ts` runs on every component page: it flips each stateful element
  (`aria-current|selected|pressed|checked`, checked inputs) and compares screenshots normal and forced, fails anything
  that paints in normal colours and is one flat colour forced, and fails a focus ring drawn normally but not forced.
  Harness lessons: Puppeteer's `clip` is in page coordinates (add `scrollX`/`scrollY`); `captureBeyondViewport: true`
  drops the `forced-colors` emulation, so clip inside the viewport; a side-by-side lane is a background tab and needs
  CDP `Emulation.setFocusEmulationEnabled` before `:focus-visible` matches (`focus({ focusVisible: true })` after a key
  press); a control inside an InputGroup shows focus as the group's ring, so the focus clip takes the group.
- **Right to left**: the library writes `[dir="rtl"] .x` (not `:dir()`, which needs Chrome 120 and Safari 16.4), mirrors
  a directional SVG with `transform: scaleX(-1)` (text glyphs like ‹ › mirror by themselves), uses logical properties
  (`inset-inline-end`, `margin-inline-start`, `padding-inline`, `text-align: start`) and gives a shadow, which has no
  logical form, its own `[dir="rtl"]` rule. Fixed: Switch thumb travel, Carousel, DatePicker (and MonthPicker), Lightbox
  and Tree arrows, avatar status dot and AvatarGroup overlap, the bulk bar's room for the select column, the Command
  item's text, the active ListGroup edge, the required mark's gap. `rtlFixes()` measures each on its page with
  `dir="rtl"` set after load.
- **Paper**: both dark token blocks (and page.css's dark `color-scheme`) are inside `@media screen`, so a page printed
  in dark mode gets the light palette (printers drop backgrounds: dark mode printed pale grey text). **A theme's dark
  blocks need the same condition** — its unlayered CSS outranks anything the base could do in print; the sample themes,
  the theme builder's export and the Theming guide all carry it. `styles/print.css` is a new last cascade layer,
  `print`: chrome off (sidebar, navbar links/actions/toggle, rail, docs TOC, menubar, toasts, floating panels,
  back-to-top, FAB, consent, loading/progress bars, tour), sticky header static, `break-inside: avoid` on rows, cards,
  figures, alerts, code, charts…, headings `break-after: avoid`, capped scroll boxes uncapped, reveal blocks shown;
  `[data-print="hide"]` (with `!important`, so a utility's display cannot bring it back) for anything else. Charts keep
  the colours they read when they drew (the engine writes SVG attributes), so `chart.css` restates the axis, title and
  donut label fills, grid strokes and the legend colour in print — a CSS fill outranks a presentation attribute, an
  inline style only `!important` does. The SidebarLayout's own print rule (static, full-height sidebar) went: the
  sidebar is off paper now. The admin invoice marks its action buttons `data-print="hide"`. `printLayer()` checks a dark
  page's text and `color-scheme` on paper, the sidebar gone and content full width, the hook beating `.d-flex`, a capped
  table uncapped, dark-drawn chart labels in the light text colour, and every sample theme printing dark text.
- **Not taken** (the user's call): the focus that is invisible in both modes on the FAB, the Stat label link and the
  Breadcrumb's folded-menu links — not a forced-colours problem; the forced-colours check only fails what normal colours
  show and forced colours lose.

**WebKit and Firefox smoke suite (2026-12-03, the user approved the download).** `examples/tests/test-engines.ts`
(`deno task test:engines`, `ENGINES=webkit,firefox` by default) drives Playwright's builds (`playwright-core`, pinned
**exactly** in the Deno import, the npm devDependency and the `engines:install` task — `test-templates.ts` fails when
the three disagree, because the browser builds belong to one version): every page in `demo/pages.json` at 1280 and,
except the frames, 390 — no page error, no console error, `.js` on `<html>`, no sideways overflow, the canvas changes in
dark mode — then one pass through the behaviours most likely to differ between engines (Select, Combobox, the client
date picker, Otp, Slider, Segmented, form validation, Modal + Escape, Dropdown search, Tabs, `<details>` rows, the
Popover API tooltip, Toast, DataTable selection, the command palette, Popover, the html Editor's `execCommand`, every
chart drawn, the theme toggle) and, in WebKit only (Firefox has no mobile emulation), a phone context with touch. It is
not in `deno task test` (it needs `deno task engines:install`, ~250 MB); CI runs it as its own job, "Browser engines
(webkit, firefox)", with `--with-deps`, and the required `Browser suites (deno)` summary waits for it. What it found on
its first run in WebKit:

- **A tap's click is a PointerEvent with `pointerType: "mouse"` in WebKit**, though its pointerdown and pointerup say
  "touch" — so `uiPointer`, which trusted the click's own type first, called every tap a mouse click and a Select raised
  the phone keyboard again (the section-1 Safari fix only covered a click with no pointerType). `uiPointer.type` now
  answers from the pointerdown/up of the last second first, the click's own type only when no pointer went down.
- **WebKit sized an `auto` grid column by a file input's intrinsic width** despite `width: 0; min-width: 100%` (the
  avatar FileInput's column was 276px, the page 47px too wide at 390); `contain: inline-size` gives the control no
  intrinsic width in any engine. Chrome's columns were unchanged.
- WebKit reports "ResizeObserver loop completed with undelivered notifications" as a page error (Chrome does not surface
  it): the demo site's frame scaler wrote the scale inside its observer callback; it now writes one frame later and only
  on a change. A library observer that writes a size its own box depends on must do the same.

Its first CI run (Linux): Firefox clean; WebKit (GTK, which focuses a button on press as Chrome does) showed **no
tooltip on a first tap** — focusin showed the bubble before the click and the click's toggle hid it again. Chrome on a
phone had the same bug; the catalogue's tap check had dispatched synthetic events with no focus. tooltip.js now toggles
from the state the pointerdown found, and `reviewFixes()` taps for real (Puppeteer `tap()` with `hasTouch`). On CI the
suite takes about 130 s in WebKit and 155 s in Firefox, plus the install.

Playwright's Firefox does not start on macOS 27 ("Could not find profile folder", even run by hand with any profile
path; WebKit is fine), so locally run `ENGINES=webkit` (the local Firefox download was deleted, 2026-12-03); Firefox is
checked on CI's Linux runner. These are current engine releases, not the floor: the suite finds engine differences, the
minifier's `BROWSER_TARGET` holds the floor.

**Section 5 of the review: one way to do each shared thing (2026-12-03).** Scripts had each solved setup, closing,
dialogs and list keyboard handling on their own, and disagreed. Five shared pieces now, all in `shared/js/` (the bundle
loads `init.js` first, then the rest of `shared/js` alphabetically, then components) and one stylesheet:

- **`uiInit(selector, setup)`** (`init.js`) — the one "markup arrived" hook: setup runs once per matching element, for
  what the document holds and for everything inserted later (a MutationObserver, plus `rapid:swapped` in the capture
  phase, scanning the swapped node's parent, so a swap's markup is ready before any script's own swap listener).
  `uiInit.ready(fn)`, `uiInit.scan(root)` for a script about to use markup it just inserted. About 45 scripts moved onto
  it, and the Repeater's cloned rows are now set up (their pickers and sliders were inert). The observer tests one
  combined selector of every registration before trying each, and skips a node whose ancestor was added in the same
  batch: on the charts page the theme toggle redraws 28 charts, thousands of SVG nodes, and the observer's share of that
  went from about 65 ms to 6 ms (the other ~300 ms is the charts redrawing). **`uiFind(selector)`** returns `null` for
  an empty or invalid selector instead of throwing; every lookup of a selector read from markup (`data-toggle`,
  `data-target`, `data-lightbox`, `data-tour-start`, `data-row-actions`, `data-scroll-progress`, …) goes through it —
  `reveal.js` threw on every frame of its progress loop for a bad one.
- **`uiLayer`** (`layer.js`) — open floating panels on one stack: `open(panel, { close, trigger, inside, dismiss })`,
  `closed(panel)`. A click outside closes a layer unless it landed in a layer above it (a colour picker inside a popover
  keeps the popover). Escape closes one layer — the topmost holding focus, or a layer opened from inside that one, else
  the top — from a `window` listener after every document listener (a combobox list inside a popover closes first),
  consumes the key so a `<dialog>` around it stays open, and returns focus to the trigger when it was lost or inside.
  Dropdown, Popover, the date, time and colour pickers and the context menu use it (Popover used to close every popover
  on one Escape); a panel the server rendered open (Popover, a floating DatePicker, a server-mode month link that swaps
  the picker back in open) joins the stack through `uiInit`. While a modal `<dialog>` is open only the layers inside it
  count (2026-12-13, the downstream app's Code re-builder: a Dropdown left open behind Quick Create took the dialog's
  Escape): Escape with none of them open is left to the dialog's native cancel, a click in the dialog is not outside a
  layer behind it, and those layers wait until it closes. Left on their own handling, on purpose: Menubar (hover
  switching), Combobox (focus-out, nested lists), the command palette (a modal with its own trap), the editor's
  popovers, the row-actions strip, the rail flyouts, Tooltip.
- **`uiDialog`** (`dialog.js`) — Modal, Sheet and Lightbox share open (opener remembered, a pending exit cancelled),
  close (exit animation, focus back) and `manage()` (backdrop click only when the press began on the backdrop, Escape
  through the exit). `uiMotion.exit` now counts the animations the closing class starts on descendants and
  pseudo-elements too (`getAnimations({ subtree: true })`, endless ones ignored): a Sheet's exit is on its panel and a
  Lightbox's on its figure, so both had closed at once since they were written.
- **`uiListbox`** (`listbox.js`) — the active option (`data-active`, `aria-activedescendant` on every owner, scrolled
  clear of a sticky hints bar) and the debounced server search (`rapid.swap(action?q=…)`, `done(ok)`, `cancel(key)`) for
  Combobox/Select/TagInput, the command palette and the time picker. Transfer keeps its own (two native selects).
- **`uiKeys.swallowSpaceUp()`** (`keys.js`) — Firefox activates a button on Space's keyup even when the keydown was
  prevented, so a Space that picked an option re-opened the list; the next Space keyup is cancelled.
  **`uiPointer.pressedIn(el)`** — Safari does not focus a pressed button and its focus-out has no `relatedTarget`, so
  "focus left the picker" is checked against where the last press landed (700 ms).
- **`label-control.js`** — a `FormField` label naming a DatePicker or MonthPicker root (a `<div>`, unlabelable) now
  names and focuses the control marked `[data-field-control]` (`aria-labelledby="<label> <control>"`). Not
  `data-label-*`: that prefix is reserved for translatable text and `test-templates.ts` rejects it.
- **`styles/mixins.css`** — imported first, unlayered, emits nothing: `@mixin focus-ring <offset>` (all 99 focus rings;
  eight read the `--focus-ring-*` aliases, so a section's ring colour reached some controls and not others — every ring
  reads `--ring-*` now, and the aliases are read-only), `control-frame` (14 control borders), `float-surface` (nine
  panels; six lacked the `--shadow-inset-top` hairline that lifts a panel off a dark page), `close-button` (the 24px
  target — the Modal's × had none). base.css adds a zero-specificity default ring,
  `:where(a[href], button, input, select, textarea, summary, [tabindex]):where(:focus-visible)`. A custom build imports
  `mixins.css` first, and concatenates every `shared/js` helper before any component (Lightbox, Sheet, Modal, Combobox
  and the command palette take a helper when they load).

Pinned in `sectionFiveFixes()` (`test-catalogue.ts`): `uiMotion.exit` waits only for what the closing class starts (a
hover transition neither ends nor stands in for it), and a Sheet plays its exit; a guarded `Form` rendered with an error
starts dirty, a `rapid:error` reply puts the mark back, a save the runtime never sent (it drops a second POST to a busy
target; checked by `rapid:request` in the same task) keeps it, and anything that sets `data-dirty` (a Repeater row
change) arms `beforeunload`, which is registered only while a guarded form is dirty (bfcache); autosubmit follows a date
pick, and a time typed into a TimePicker submits once focus leaves the picker, not per keystroke; a colour picker drag
fires `input` per move and `change` once; a Dropdown reopened by its trigger starts with a fresh search; Escape in one
of two open popovers closes that one; a DatePicker rendered open closes on an outside click; uiKeys swallows exactly one
keyup; autosize sizes a box that was hidden when it shows (the write deferred a frame — resizing inside its own
ResizeObserver callback is WebKit's "loop" page error); CardFields keeps the caret by digit count; a TimePicker press
that leaves focus nowhere keeps it open; parallax subtracts its own offset. In `test-templates.ts`: a `SplitLayout` with
only a subheader is not `layout--no-header`. In `test-app.ts`: a click the app cancels gets no busy veil.

Fixed without a dedicated assertion (each read against the code; add one when touching it): Ctrl/Cmd+K leaves an editor
alone and refocuses an open palette; two images dropped into the editor settle on their own placeholders; a paste
uploads its files unless it also carries formatted text (a spreadsheet's html/rtf) — a file copied in the Finder carries
only its name as plain text and still uploads; a malformed `data-chart` logs instead of throwing; a tour whose step left
the DOM stops; a number field the browser rejects stays a number field; a revealed password is hidden again on a real
submit; toasts pause while hovered or focused (resume with ≥ 1.5 s) and re-read that state whenever a toast comes or
goes (Firefox and WebKit fire no focusout when the focused toast is removed, which left later toasts paused); masks and
OTP wait for IME composition to end; busy.js resets a region's timer and observer when it is marked again; the page-pin
carousel fits against `svh`; the consent loaders no longer get the page's nonce; the lightbox fills the viewport by
`inset: 0` and a sideways swipe changes the image (`touch-action: pan-y pinch-zoom`) except while the page is
pinch-zoomed (`lightbox--zoomed`: the drag pans the photo); `Pricing` draws the selected plan without `:has()` too.

**Focus frames follow `:focus-visible` (2026-12-13, the downstream app's owner's polish spec via Code re-builder).** A
wrapper that draws the focus frame for a control inside it (`.combobox__field`, `.input-group`, `.number-input`,
`.editor`, `.timepicker__field`, `.transfer__list`, `.dropzone__area`) used `:focus-within`, which matches after a mouse
click, so clicking a Select left a ring. Each is now `:has(:focus-visible)` with `@supports not selector(:has(*))`
keeping `:focus-within` (its own rule: a selector list holding `:has()` is dropped whole where it is unsupported); the
OTP cell is `:focus-visible`. A wrapper around a text field still rings on a click: browsers match `:focus-visible` on
any field that takes typing, whatever focused it. `sectionFiveFixes()` checks it on the Select (none after a click, the
ring after Tab). The Data Grid "filter chips" in the same ask are the downstream app's own markup, not kit markup.

**Motion round (2026-12-16, one PR): micro-interactions as library surface.** The user walked a local demo of 28 effects
and asked for all of them in the kit, plus more Rating options. What changed, and the rules that fell out:

- **Forms**: the Switch thumb squashes wider while pressed (`--switch-thumb-press-width`); checkbox and radio are drawn
  (`appearance: none`) and the checkbox tick/dash is an SVG `.choice__mark` that draws in (`stroke-dashoffset`); a
  floating label moves by `transform` (`--input-float-lift` / `--input-float-scale`) and turns the danger colour on an
  invalid field; a vetoed submit **shakes** the first invalid control (`uiMotion.shake(control)` shakes the control's
  frame, `uiMotion.beat(el, class)` replays any one-off class); `NumberInput({ scrub })` — drag its label or unit
  sideways (Shift ×10, never on touch); `Input({ type: "search", expand: true })` rests as a button
  (`InputLabels.expand`).
- **Actions**: `Button({ hold })` (`data-hold-confirm` ms; a capture-phase click listener stops every click a hold did
  not earn, except one from assistive technology — no pointer or key went down; `ButtonLabels.hold` is the hidden hint);
  `Button({ progress })` fills along its bottom edge from `rapid:progress` — **only once `rapid:request` says the
  request left**, so a page without the runtime never fills; CopyButton keeps one width (label and tick share a grid
  cell). `shared/js/requests.js` (`uiRequests.watch(trigger, form?)` → `start/progress/done`) is the shared way to
  follow the request a click starts; match by URL path, else by the swap target (an `outer` swap's new element by id).
- **`components/effects/`** (`effectAttrs({ ripple, magnetic, tilt, spotlight, burst, focusGlide, morph })`): ripple,
  magnetic pull, velocity tilt with a shine (`--effect-shine-color`), a spotlight across a group (border glow under
  `@supports (mask-composite: exclude)`), confetti on click or on a swap's success, one **gliding focus ring** for a
  form (it follows floating labels and turns red on `aria-invalid`), and `morph` (a `view-transition-name` +
  `view-transition-class: morph`, so a rAPId swap grows one element into the next). `<body data-ripple>` covers every
  button, clickable card and list item. `uiEffects.{ripple, burst}` for scripts.
- **Menus**: a Dropdown panel flips above its trigger when there is no room (`dropdown__panel--above`, also for the
  fixed panel) and scales from the trigger (`--dropdown-origin`); Tabs panels slide in from the side of the tab that was
  picked (`--tabs-dir`); `.popover` is `width: fit-content` (a flex column stretched it, and the panel centred on the
  stretched root).
- **Feedback**: `Toast({ countdown })` (a bar over `--toast-duration`, paused with the clock), `ToastRegion({ stack })`
  (one grid cell, offsets `--toast-y/--toast-scale/--toast-z` written by toast.js, fanned out while hovered or focused;
  content behind the front toast is hidden), **swipe to dismiss** (`shared/js/swipe.js`, any `.toast[data-dismissible]`
  or `[data-swipe-dismiss]`: 4px sideways threshold so a click still clicks, axis lock, resistance past a third of the
  width, fly-off then a click on the element's own `[data-dismiss]`). New: `RollingNumber` (digit columns that roll;
  screen readers read the plain text), `NotificationBell` (rings and rolls on a rise; renames itself "…, N unread"),
  `StatusIsland` (a fixed pill morphing between `idle | busy | done | error`; every state's icon is in the markup and
  CSS picks one, so the script never builds markup; pushed `detail` lines are `textContent`).
- **Loading**: the skeleton ground is `--color-border` (the subtle border vanished on the page canvas); a `data-load`
  region or a compose part whose fragment lands plays `is-arriving` (children sharpen in, staggered — skeleton.js);
  `StreamingText` appends pushed words as spans that sharpen in, `aria-busy` until `done`, then collapses them back to
  one text node.
- **Rating** `effect: "pop" | "sweep" | "spark" | "liquid"` and `shape: "star" | "heart"` (a heart takes
  `--color-danger`; `--rating-color` is the knob). One-off animations hang off classes rating.js puts on the pick's
  labels (`is-filling` on each newly filled star, `is-picked` on the picked one) and transitions off `data-rating-live`:
  **an animation keyed to `:checked ~` with a gate attribute replays on every already-filled star the moment the gate
  appears** — that was the first version's bug. The stagger is `--rating-delay`, written in the `change` handler (before
  the next style recalc). Read-only liquid draws fractions (4.3 = a third of the fifth star).
- **The liquid** (`shared/liquid.ts` `Liquid({ id, shape, fraction })`, shapes star/heart/circle/jug/drop; drawing rules
  and keyframes in `styles/motion.css`, base layer, so a custom build has them): the level group's `transform` attribute
  carries the server-rendered level, CSS (a filled state, `--liquid-empty/full` per shape) or `uiLiquid.level()`
  (`--liquid-y`) take over — a presentation attribute loses to any CSS `transform`. Used by Rating, `LikeButton`
  (`effect: "liquid" | "pop" | "burst"`, `shape`, a submit button posting the change it asks for, value flipped a tick
  after the click so the form takes this press's value) and `LiquidGauge` (`role="meter"`, pours or drains on
  `data-value` / `uiGauge.set` / a push / a swap keeping its id).
- **Catalogue demos drive the live components through the harness's `data-demo-event="rapid:push"`** (the static site
  and the app share it): the bell, rolling number, island, stream and gauge cases each follow a `cat-*` channel.
  `motionEffects()` in `test-catalogue.ts` pins the behaviour; the new inline components are in the inline-whitespace
  list and the new labels in `translated()`.
- Learned: a custom property that names itself after a find-and-replace (`--rating-color: var(--rating-color)`) is a
  cycle — invalid at computed time, so `color` silently falls back to inheritance and everything "works" in grey.

**Downstream asks and the motion review (2026-12-16, a branch on top of the motion round).** Four asks from the
downstream app, then the twelve findings of a motion review (Emil Kowalski's design-engineering rules):

- **`ActionStrip`** (`components/action-strip/`): icon buttons with `data-tip` tips from 768px; below that one kebab
  opens the page's single **`ActionSheet`** (`createCoreTemplate({ actionSheet: true })`, off by default), filled from
  the strip's items through a `<template>` and named for the strip. A pick closes the sheet and clicks the real item
  **at once**, not on the sheet's `close` event: a background tab never fires it. Without a sheet the kebab expands the
  strip in place. `RowActions({ display: "icons" })` renders one in a row; `confirmAttrs()` is the one mapping of
  `confirm` / `confirmTitle` / `confirmLabel` / `confirmType` / `confirmHold` to `data-confirm-*`.
- **Confirm dialog**: the OK label is the trigger's own words (visible text, else `aria-label` or sr-only text, ≤ 40
  characters) unless `data-confirm-label` says otherwise — the catalogue's plain confirm now reads "Archive invoice",
  not "Confirm"; an empty question hides the text; `data-confirm-type="word"` keeps OK off until it is typed;
  `data-confirm-hold` makes OK a hold button. Each ask resets what the last trigger set.
- **Tips**: `InfoTip` (a 24px (i) button), `tipAttrs()` → `[data-tip]`, one shared bubble `#ui-tip` the script makes
  once, and a **warm window** for every tooltip: within 400ms of a tip starting to hide, the next shows at once with no
  fade (`.is-instant`). `[data-tip-adopt]` turns `title`s and SVG `<title>`s inside into tips and keeps the words for
  assistive technology. A popover without `trigger` opens from `PopoverTrigger({ detached: true })` anywhere and floats
  beside whichever trigger asked.
- **Combobox create form**: `createForm` (caller's fields, a `data-combobox-create-text` one prefilled) in a sibling
  panel `#<id>-create` whose fieldset is disabled while shut; `createAction` answers `ComboboxCreated()` (200) or the
  fields with an error (422 — a rAPId handler returns `{ status, content }`; `ctx.status` is read-only); without a route
  the cancelable `combobox:creating` event takes `done()` / `fail()`; `tokenLead` puts the option's lead on its token.
  The created option joins the list (a removed token offers it again) and the fields reset after a save, dispatching
  `select:refresh` for a kit Select among them.
- **DataTable `density: "compact"`** (28px rows; row controls get a 24px `--control-height-sm` on the `td`, the touch
  floor) and **`Card({ flush: true })`** (no body padding; a table directly inside loses its frame, corners follow the
  header/footer).
- **Motion**: every exit runs on **`--ease-exit`** (default `--ease-out`; `--ease-in` is kept for themes, the kit uses
  it nowhere — an ease-in close lingers at its start). The command palette has no open/close animation (a ⌘K tool).
  Reduced motion keeps fades: `motion.css` redefines the shared `ui-*-in|out` keyframes as opacity alone, `reset.css`
  gives the surfaces it lists a 150ms duration back, and `uiMotion.exit` no longer short-cuts under reduced motion
  (anything zeroed still finishes at once). `test-templates.ts` fails a rule that plays a shared enter/exit keyframe on
  a surface missing from that list. The checkbox pop is `.is-popping`, added by choice.js on a person's check (it played
  on every box rendered checked). Tab panels slide 200ms on a click and not at all on arrow keys; the floating label is
  200ms ease-out (was a 320ms spring); the focus glide follows Tab in 200ms ease-out. Hover lifts sit under
  `@media (hover: hover) and (pointer: fine)`. Kept on purpose and commented: the native `<progress>` bar animates width
  (a transform would scale its rounded end), the status island morphs width (scale would stretch its text).
  `downstreamAsks()` in `test-catalogue.ts` pins the asks plus a reduced-motion dropdown and the checkbox pop;
  `test-app.ts` posts the create form for real (its `open()` takes the statuses a test provokes, since Chrome logs every
  4xx).
- **Second motion review (same day), seven more**: `swipe.js` decides a flick by speed over the last 100ms (> 0.11px/ms,
  `uiSwipe.{FLICK, speed, track}`, shared with sheet.js) instead of the whole drag's average above 0.6; a bottom sheet
  drags down by its handle/header (`translate` through the CSSOM, composing with the slide keyframes, up resists, closes
  past a quarter or on a flick, reset on `close` and before each open) and slides in on `--ease-drawer`; the hold fill
  snaps back in 200ms; the toast stack and the expanding search lost their overshoot (`--duration-settle` /
  `--ease-settle` for the stack); `@mixin press <scale>` (styles/mixins.css, inside `close-button` too) gives small
  controls an `:active` scale; a context menu grows from the click point (`--context-menu-origin`, measured from
  `offsetLeft/Top` after placing). Kept: the segmented thumb and tabs underline animate width (scaleX would stretch
  their rounded ends) and the ripple grows from `scale(0)` (a ripple starts at a point).

**The ideas round (2026-12-17, seven builder agents, branch `feat/mock-ideas`).** The user asked for everything the two
local mocks (`demo/effects`, `demo/ideas`) showed and the kit did not have, built by subagents, plus rAPId `^0.20.0`.
What landed, and the rules that fell out:

- **Pricing**: `PricingPlan.amount`/`amountYearly` roll through the kit's `RollingNumber` on a period change;
  `PricingToggle.save` pops a "Save N%" badge (`true` computes it); `PricingPlan.seats` (Slider or NumberInput, a real
  named field) rolls a price × seats total, `Intl`-formatted from `<html lang>`. Without the script both prices show
  under `@media (scripting: none)` (only monthly did before). RollingNumber's columns are `direction: ltr` in RTL.
- **Cards**: `Card({ menu })` (the same `RowActions` a row uses; right-click / Shift+F10 / the menu key open it,
  card.js), `status` (an edge plus words), `select`, `edit` + `CardEdit()` (a server swap with `data-morph`), `handle`;
  new `CardGrid` (bulk form `<id>-bulk` joined by `form=`, select all, `sortable`). A plain Card renders byte-identical
  markup (hash in test-templates.ts). The clickable card's hover lift is a `translate` so the tilt effect composes.
- **Data grid** (`DataTable` opt-ins, byte-identical without them): `groups` (collapsible headings with `aria-expanded`,
  remembered per table id, `sticky`, `count`, `subtotal` rows, `data-filter-skip` so filter.js ignores them),
  `column.chart` (SVG bars sized by attributes, the value as text), `column.edit` (an `InlineEdit` per cell that swaps
  itself, F2 opens it; never inside the bulk form), `live` (a `rapid:push` channel → the server renders the row with
  `DataTableRows`, fetched through `rapid.swap`; arriving rows glow for `--data-table-glow-duration`).
- **Editor, two builders on one component**: `preview: "split"` (one scroll box, panes aligned heading by heading,
  re-rendered by its own debounced fetch — not `rapid.swap`, whose View Transition would freeze the page per keystroke),
  `bubble` (Alt+F10 reaches it), XHR uploads with an in-place `<progress>` placeholder, `autosave` (status + Retry,
  `editor:saved`), `cursors` (presence only, via `uiLive`); `slash`, `mentions` / `mentionAction` (`EditorMentionList`),
  `emoji` (24 by default, the caller's set otherwise) through one helper, `shared/js/suggest.js` (`uiSuggest`,
  cancelable `suggest:pick`). A mention is `[@Name](mention:<id>)` in markdown and a non-editable
  `a.mention[data-mention-id]` chip (no href) in html. `DiffView` gained `diffWords()`,
  `diffLines(…, { granularity: "word" })` and `view: "inline"`.
- **Effects finished**: `Button({ progress })` ends in a Done / Failed face (`uiButton.state`),
  `Input({ type: "search",
  expand: { key: "/" } })`, the CopyButton tick draws itself (icon-only markup lost
  `.btn__copy-done`), `SwipeRow` + `ListGroup({ dismissible })` (a layer that turns danger past the threshold, × on
  hover, Delete key, `uiMotion.fold`), `Toast({ countdown: "ring" })` + `UndoToast` / `undoAttrs` (deferred send: the
  delete posts when the countdown ends, a beacon on `pagehide`; Undo restores the folded row).
- **Docs and demos**: the motion round finally has guide sections in docs/UI-Components.md; the demo harness's stand-in
  runtime posts forms (method: `data-method`, else the form's, else POST), fills `[data-demo-field]`s from the posted
  data, runs `data-demo-transition` swaps in a View Transition, sends stepped `rapid:progress` for `data-demo-progress`
  templates, and answers components' own `fetch`/XHR for template URLs (`data-demo-render="markdown"` is the static
  preview).
- **What the round taught**: the builders' worktrees branched from `origin/main`, not the session's branch tip, so they
  missed a PR merged minutes earlier — check the worktree base before briefing, or merge the PR first. Two builders on
  one component (Editor) worked because each kept its code in separate sections; four conflicts still needed reading.
  Two builders independently built the same harness feature (`data-demo-progress`): name shared infrastructure in the
  briefs and give it to one builder. The reduced-motion fade list in reset.css is one line every builder appends to —
  merge it as a set union, never by picking a side.

**downstream theme asks for 0.38 (2026-12-17, on #165's branch with the floating-label glide fix).** Three, each checked
against 0.37 first. **Card**: `Card({ title, subtitle, actions })` already existed; the header now wraps (`flex-wrap`,
the heading's basis `--card-heading-min-width`, 10rem), so a narrow card drops its actions to a line of their own
instead of squeezing the title, and title/subtitle use `overflow-wrap: break-word` (not `anywhere`, which would make the
heading's min-content one letter). **RailLayout `tabBar`**: `{ labels, max (5, More included), more,
moreId }`.
`RailItem.label` is visible text again (under the icon on the phone bar, in the sheet) and no longer deprecated;
`ariaLabel` still names the link, falling back to `label`. Overflow items stay in the rail markup as
`.layout__rail-link--overflow` (shown on desktop, hidden on a phone) and are listed again in a bottom `Sheet`
(`layout__rail-sheet`) the More `<button data-sheet-open>` opens — no script of its own. Under
`@media (scripting: none)` the bar shows every item and scrolls sideways. The phone bar pads by
`env(safe-area-inset-bottom)` and publishes its height as `--layout-tabbar-height` on `.layout--rail` (tokens
`--layout-tabbar-size` / `-labelled`; unset, i.e. 0, above 767px). **`Form({ saveBar })`**: turns `guard` on, suppressed
by `autosubmit`; `.form-savebar` (region, polite live text, Discard = `type="reset"`, Save = `[data-form-savebar-save]`
submit) is the form's last child, sticky at
`bottom: calc(var(--layout-tabbar-height, 0px) + env(safe-area-inset-bottom) + space-3)`, in flow even while hidden so
showing it moves nothing. CSS shows it off `form[data-dirty]` / `form[data-saving]`; form.js announces it once and,
through `uiRequests.watch` in the capture phase (the runtime's bubbling submit listener starts the request first), keeps
it up with Save loading while the request runs. Without JS it is always up, buttons only. `asks038()` in
`test-catalogue.ts`, the rail block in `test-layouts.ts` and the 0.38 block in `test-templates.ts` pin them.

**Five more downstream asks for 0.38 (2026-12-17, same branch).** `PricingTable` marks each plan `data-spotlight-item`,
so the spotlight effect lights only the plans and never the period toggle. A `Collapsible` trigger's radius is the row's
radius minus one border width (`--collapsible-inner-radius`). In an `Accordion`, only the first row's top corners and
the closed last row's bottom corners are rounded; there is no `overflow: hidden`, which would clip popovers. **Toasts
need no script API** (the owner's call: if markup is enough, the kit adds no `uiToast`). `data-toast-body` /
`data-toast-meta` on a `data-toast-open` trigger fill a `ToastTemplate`'s `[data-toast-text]` / `[data-toast-meta]`.
`ToastTemplate({ on, from })` → `<template data-toast-on="copy:done …" data-toast-from>` shows on those events: the text
comes from the nearest `[data-toast-body]` around the event's target, else `detail.message`, else the template's own.
copy.js now fires `copy:done`. App logic dispatches an event; it does not call a function. **`Resend`**
(`components/resend/`, a `Button`) has `data-resend-wait` seconds and a clock-based countdown into `[data-resend-label]`
(`labels.wait`, `{s}`). It waits from render unless `waiting: false`. A capture-phase click stops a press during the
wait, and each press restarts it. `action` is a submit button carrying
`formaction`/`formmethod`/`formenctype`/`formnovalidate` plus `data-action`/`data-method="post"`, like the Dropzone's
Remove (never a form inside the OTP's form). `Otp({ resend })` renders one in `.otp__resend`. **`UptimeBar`**
(`components/uptime-bar/`) is an `ol` of `li.uptime__day--<tone>`, each with an sr-only label. There is one roving Tab
stop (←/→/Home/End). The detail line is aria-hidden and follows hover and focus (`data-uptime-text`, back to
`data-uptime-idle`), or `detail: "tip"` uses `tipAttrs`. The older half is `.uptime__day--older` and hidden below 576px,
with a `phoneStart` caption. The entrance runs only for a list that starts off-screen (`.uptime--rise` + `--i` via the
CSSOM, `.is-in` from an IntersectionObserver): a scaleY rise from 0.2, never 0, then incident rings. A list that is
already visible stays put. `asks038()` and the 0.38 block in `test-templates.ts` pin all five.

**Motion round 3 (2026-12-17, branch `feat/motion-round3`): nine mocked effects made library surface.** Each is an
option on an existing component except one. **Dark mode wipe**: `data-theme-transition="wipe"` on a toggle or `<html>`;
theme-toggle.js runs `apply()` inside `document.startViewTransition` and animates `::view-transition-new(root)`'s
`clip-path` circle from the toggle (`html.theme-wiping` turns off the default cross-fade), and falls back to the old
cross-fade without View Transitions, under reduced motion or during a swap's transition
(`document.activeViewTransition`). **Odometer**: `RollingNumber({ effect: "odometer" })` — 90-digit strips (`MID` 40 +
digit), each place travels `floor(b/place) − floor(a/place)` steps, capped at four laps _while keeping the last digit_
(a plain clamp landed the ones wheel on 0 and snapped), then every strip snaps back to `MID + digit` with no transition.
**Decode** and **fold** are `effectAttrs` options: decode swaps the children for a visually hidden copy plus an
`aria-hidden` scramble and puts the original nodes back; fold uses `uiRequests.watch` (start → `uiMotion.fold`, error →
`unfold` + `beat("is-shaking")` 260ms later, not `uiMotion.shake`, which shakes a control's frame). **Drag lift**:
`Sortable({ lift })` — the item hangs from where it is held: `transform-origin` is the grip (`--sortable-origin`), the
lean is `(vy·nx − vx·ny)·5` clamped to 3° (nx/ny = the grip's place on the item, −1…1), so the held end leads and the
far end trails, and a static 3D pitch of up to 2° tips the held end towards the viewer (`--sortable-pitch-x/-y`, on
`transform`, which composes after the individual `translate`/`rotate`/`scale`). **Avatar fanout**:
`AvatarGroup({ fanout, names, ariaLabel })` (now a props type; plain markup unchanged), CSS spread on
hover/focus/`.is-open`, avatar.js toggles on a tap. **Swipe actions**:
`SwipeRow({ actions: { start, end }, fullSwipe })` → `shared/js/swipe-actions.js` (axis lock, resistance, flick by
`uiSwipe`, full swipe past half the row — the outer action runs a tick after release, because the click that ends the
drag is swallowed). **Checkmark draw**: the new `StatusMark` component (`tone: success | danger | warning`,
`pathLength="1"` strokes, drawn on first view, `uiMarks.draw`). **Coverflow**: `Carousel({ effect: "coverflow" })`
renders `carousel--depth carousel--coverflow` (same layout and script; the script reaches ±3 slides and adds
`--carousel-a`, up to 2) and pulls each neighbour in by 50% of its width per step, turns and blurs it — blur, not
opacity, so the middle slide keeps its contrast (axe flagged the faded depth, whose dim is now opt-in). **Carousel
depth**: `Carousel({ effect: "depth" })` — slides `flex: 0 0 var(--carousel-depth-width)`, the track padded by
`(100% − width)/2` so the first and last can centre; the width is `min(18rem, 72cqi)` on a `container-type: inline-size`
root, because a `%` resolved against the track for the slide and the carousel for the padding, and the first slide sat
off centre. carousel.js writes `--carousel-p` per slide and picks the active slide itself (the IntersectionObserver
stands aside). The static demo harness gained `[data-demo-call="<global>.<fn>"]` + `data-demo-target` (+
`data-demo-add`). `motionRound3()` in `test-catalogue.ts` and the round-3 block in `test-templates.ts` pin it.

**LogoCloud links and a grayscale tone (2026-12-17, asked by the downstream app).** `LogoCloudLogo.rel` goes on the
logo's `<a>` (`"nofollow"`, `"sponsored"`), `referrerPolicy` (`LogoCloudReferrerPolicy`) on its `<img>`; both can be set
on the cloud for every logo, and a logo's own wins. `tone: "grayscale"` (`--logo-cloud-grayscale-filter` / `-opacity`,
0.7) drops the colour but keeps light and dark apart: `muted`'s `contrast(0)` turns a filled badge (a word knocked out
of a shape) into one grey block. A logo is exempt from text contrast, so the fade only quiets it. `muted` is unchanged.

**Otp result states, Select in narrow cells (2026-12-17, after 0.38.0, asked by the downstream app).** `Otp({ state })`
/ `data-otp-state` = `checking | ok | bad` (`OtpState`). The template always renders `.otp__done` (a check icon) and a
polite `[data-otp-live]` region, and the words travel as `data-label-checking|ok|bad`. otp.js applies a state however it
arrives: a MutationObserver on the attribute, the `otp:checking|ok|bad` events, or `uiRequests.watch` on the surrounding
`form[data-action]` submit (capture phase, after form.js's veto). That sets checking on `rapid:request`; ok/bad when the
request answers while the Otp is still in place. `checking` locks the cells (readOnly) and bobs them in turn via `--i`.
`ok` writes each cell's `--otp-shift` to the group centre, so they close in on the tick; `.otp__cells` is
`align-self: flex-start`, otherwise the centre is the middle of the row. `bad` holds the danger colour for its
`ui-shake` (duration read from the computed style), then clears the cells and the carrier, drops the state and focuses
cell 1. Under reduced motion it clears at once. A server reply rendered with `state: "bad"` plays the refusal on init.
The Select keeps its 12rem floor (`min-width: var(--select-min-width, 12rem)`), and the knob is no longer declared on
`.select` itself, so any ancestor can set it. `Select({ fit: true })` → `.select--fit { min-width: 0 }` is for a narrow
cell. A `min(12rem, 100%)` cap was tried first and dropped: in a table header or a shrink-to-fit toolbar, 100% resolves
against a box sized by the Select itself, and the data-table column filters and an admin toolbar Select shrank by
10–20%. The app suite's editor split-preview check fails locally on `main` too (pre-existing, intermittent on CI).

**Round 4 (2026-12-18, seven builder agents, branch `feat/round4`).** The twelve ideas from the round-4 mock
(`demo/round4/`, local only), a navbar/sidebar review, the collapsible action strip and two downstream asks. Every new
option defaults off with byte-identical markup (pinned by hashes in `test-templates.ts`), except where noted. What
landed, and the rules that fell out:

- **Navbar / Sidebar.** Bugs fixed:
  - The phone menu is class-only (`data-toggle-class`). A plain `data-toggle` set `hidden`, so after closing it on a
    narrow window the desktop links stayed gone.
  - The phone menu closes on Escape, an outside press and a link pick (`uiToggle.close`). So does the sidebar drawer.
  - Current links carry `aria-current="page"`. A current-section parent link gets `aria-current="true"`; a parent button
    gets sr-only text instead.
  - The collapse toggle keeps `aria-expanded` and its name in step, including on restore.
  - The rail flyout opens from the correct side in RTL.

  New options:
  - Navbar `scroll: "shadow" | "hide"`, `indicator` (a gliding current-link bar), `overflow: "more"`.
  - Sidebar `collapsed` (server-rendered) plus a `sidebar:collapse` event, so an app can store the choice in a cookie,
    like `data-theme`, and avoid the load-time snap. Also `collapsible: { shortcut: "[" }`, `resizable`
    (`sidebar:resize`), drawer swipe-to-close, and rail labels as kit tooltips (`data-tip`) instead of `title`.

  **Deliberate markup changes:** both phone toggles draw the `menu` icon, which turns into `x`, instead of the ☰ glyph.
  The collapse key is per sidebar id (`ui-sidebar-collapsed:<id>`); the old page-wide key is read once.
- **New components:**
  - `Kanban`. Moves: pointer, a 300ms long press on touch, or keyboard (lift, move, drop, Escape). A move POSTs `card` /
    `from` / `column` / `index` from a sibling form; the reply swaps the whole board, because rAPId swaps one target per
    reply. Without the script there is a per-card Move menu of POST buttons. WIP limits are marked by words as well as
    colour.
  - `PullRefresh`. Calls `rapid.swap(action)` else `rapid.refresh` (which only re-fetches a region it swapped itself,
    hence the fallback event); never reloads the page.
  - `CardStack`. One POST form per card; a swipe clicks the matching button.
  - `Inbox` / `InboxItem`. Composes NotificationBell, LiveFeed, ListGroup and Popover; mark read is a POST beside the
    row link, never inside it. LiveFeed fix: a feed that is not drawn takes pushes at once instead of holding them
    behind "Show N new".
  - `BeforeAfter`. A native range over two layers; side by side without the script.
  - `ActivityHeatmap`. Server-rendered levels, roving keys, a detail line, starts at the newest week via a reversed flex
    row (no script).
  - `ShortcutsDialog` + `ShortcutKeys` + `shortcutAttrs()`, behind `createCoreTemplate({ shortcutsDialog })`. `?` opens
    it with no animation, since it is a keyboard action.
- **Effects:**
  - Tabs, TabLinks and Segmented `indicator: "clip"`. A script-cloned, inert copy of the strip is clipped to the
    selection (`shared/js/clip.js`, `uiClip`). It slides on a click and jumps on keys and resize.
  - `effectAttrs({ shimmer, beam, dock })`. The beam turns only where `CSS.registerProperty` and `mask-composite` exist;
    an unregistered angle animates in one jump, so elsewhere the border is plain accent.
  - `Reveal({ effect: "clip", from })`. The waiting state is transparent, not clipped: Chrome counts an element's own
    `clip-path` against its intersection, so a fully clipped block never revealed.
- **ActionStrip `collapse`** (`true` or `{ start: "collapsed" | "expanded", open: "click" | "hover" }`). From 768px the
  icons fold behind a vertical ⋮ and swipe out over the row on an overlay with its own background, so nothing moves.
  Below 768px the same kebab opens the ActionSheet. Threaded through `RowActions`, `Card({ menu })` (and so CardGrid)
  and `Explorer({ actionsDisplay: "icons", actionsCollapse })`.
- **Select:**
  - `select:refresh` rebuilds the list from refilled native options (value, label, disabled, optgroup headings), by
    cloning a `<template data-select-option>` that every Select now renders. That is a deliberate markup change, so the
    Editor's two hashes moved.
  - An end-of-group Select in an `InputGroup` opens its list from the group's end. It used to hang about 45px past the
    field.
- **The builders' open ends, closed** (`round4Gaps()` in `test-catalogue.ts`):
  - Kanban Home/End move a lifted card to its column's top and bottom.
  - `Kanban({ live: { channel, action } })`: a push re-fetches the board, held while a card is in hand.
  - An Inbox push carrying `unread: n` sets the count; without an `id` it adds no row.
  - Heatmap weekday labels are sticky at the start edge (`--heatmap-ground`).
  - BeforeAfter prints both pictures, with its no-script layout.
  - The card stack keeps towards the line's end, so in RTL the keys and stamps mirror.
  - A folded action-strip overlay is capped to the room before the clipping box and scrolls, fading the fuller edge
    (`data-more-left|right`, physical sides).
- **Real touch is tested now**: a sequence of CDP `Input.dispatchTouchEvent` calls is a genuine touch pan (touch-action,
  passive listeners and pointercancel all play), unlike DOM-dispatched events. `Input.synthesizeScrollGesture` does the
  same on a Mac and **nothing** in Linux headless Chrome, so CI cannot use it. The first run found that a Kanban
  column's `overscroll-behavior-y: contain` stopped a swipe over a short column from scrolling the page on a phone; it
  is gone. A pull-to-refresh viewport keeps its `contain` on purpose (the pull is its own).
- **CI's Chrome has a mouse now.** Linux headless Chrome reports `(hover: none)` and `(pointer: none)`, so every
  hover-gated behaviour (the dock, hover-opened strips, `@media (hover: hover)` rules) passed on a Mac and was never
  exercised on CI. `examples/tests/browser.ts` launches with
  `--blink-settings=primaryHoverType=2,
  availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4`; a page
  that emulates touch still reports `(pointer: coarse)`. `Emulation.setEmulatedMedia` cannot emulate `hover`/`pointer`.
- **A demo that fetches from another host is a visual flake.** The carousel samples used picsum photos. `HERMETIC`
  blocks the host, and whether Chrome paints a broken image's alt text in a full-page capture varies run to run: the
  release PR's baseline flipped on the coverflow cases with no code change. The samples are drawn SVGs now. Use local or
  drawn pictures in any demo case the baseline covers.
- **Test flake fixed:** `test-app.ts`'s editor Split check clicked during the @-mention search's View Transition. A
  click during a swap's transition is swallowed, which was the intermittent "Split preview was not rendered by the
  server" on CI.
- **Merging lessons:**
  - The builders' worktrees branched from 0.38.0, so three PRs merged to main meanwhile, and `effects.js`, the effects
    docs and `nav.ts` needed hand merges. Both sides were additions each time.
  - `test-templates.ts` finds the reduced-motion fade list by its first entry (`.back-to-top`). When unioning that line,
    keep `.back-to-top` first.

**The UI review round (2026-12-18, branch `feat/ui-review`, eight builders plus a cleanup pass).** The user ran
`/impeccable` over every component: review first (eight read-only reviewers, about 144 findings), then fix all of it,
with consistency, missing items and duplicates included. What changed, and the rules that fell out:

- **Delete, don't deprecate.** The user's call this round: every old prop, value and class a rename replaced is gone,
  with no alias. Every in-repo call site is migrated, and the old → new table goes to the downstream app after the
  merge. The earlier "deprecated aliases that win over `labels`" in the translatable-text contract are gone too: `label`
  is visible text, `ariaLabel` the accessible name, built-in words are `labels`. `test-templates.ts` dropped its alias
  checks.
- **One vocabulary per concept.**
  - Tones are `neutral | accent | success | warning | danger | info`. Badge, Stat, Empty, UptimeBar and Menu/Navbar
    `badgeTone` use them; there is no `variant` on Badge and no `primary` tone.
  - `headingLevel` (2–6) on every component with a heading: Card, Section, PageHeader, Collapsible, Hero, FeatureGrid,
    PricingTable, CompareTable, SiteFooter, Modal, Sheet.
  - `size` is `sm | md | lg` from `--control-height-*`, on every control and picker.
  - The `maxHeight` scale is `sm | md | lg` = 15 / 24 / 36rem.
  - `Count` (badge.ts, `.count`) is the one count pill; component-specific classes stay on it as hooks.
  - `ShortcutKeys` replaced `Kbd`.
  - One `MenuItem` model serves Menu, Dropdown, ContextMenu and Menubar: buttons, POST, disabled, danger, separators,
    checkbox and radio items, shortcut hints.
  - Combobox `{ multi, creatable, tags }` replaced `TagInput`, and its tokens are Chip markup.
  - `Segmented` replaced ToggleGroup `exclusive` and the pricing toggle's own strip.
  - Testimonial's stars are the kit's `Rating`.
- **One picker shell** (`shared/js/picker.js`, `uiPicker`): Select, Combobox and the date, month, time, colour and
  date-time pickers open through it. Every panel flips when there is no room below, shifts back into view, escapes a
  clipping box, sits at `--z-popover` and closes through `uiLayer`. A modal or sheet spills an open panel through
  `[data-picker-open]`.
- **One breakpoint scale**: 576 / 768 / 992 / 1200 / 1400. Grid `xl` and `d-xl-*` are 1200 now, and `xxl` is 1400. Every
  maximum is written `.98px`, and `test-templates.ts` fails an integer `@media max-width` in the bundle.
- **Field contract**: `invalid`, `describedBy`, `required` + `requiredMessage` and `messages` mean the same on every
  field, picker and choice. `FormFieldset`, horizontal and optional `FormField`, and an error summary whose rows are
  links (`Form({ fieldLabels, fieldIds })`).
- **Shared pieces the cleanup pass extracted**, so reach for them instead of re-solving:
  - JS: `shared/js/scroll.js` ("more to scroll" sides and edge fades), `shared/js/dismiss.js` (alert and banner
    dismissal and memory), `shared/js/format.js` (Chart's and CountUp's `Intl` format names).
  - Mixins: `visually-hidden`, `nav-current` (one current-page look for Menu, Tree, ListGroup, Sidebar, Navbar), the
    scroll shadows, `edge-fade`, `panel-above`, `fixed-corner` (bottom-fixed things clear `--layout-tabbar-height` and
    the safe area) and `field-clear`.
  - One `ui-spin` keyframe.
  - One inverse-ground rule, `[data-ground="inverse"]`, rendered by Hero, Section, SiteFooter and the auth narrative:
    hand-written inverse markup must carry the attribute. Two builders had written the same mixin under two names; the
    merge caught it.
- **Announcements inside a modal**: each open dialog gets its own polite and assertive `uiLive` regions, so toasts, the
  status island and LiveStatus are heard while a modal is open. LiveStatus and StatusIsland no longer carry
  `role="status"`.
- **The downstream app's asks**:
  - The combobox drops uncommitted text on blur and on create-form cancel.
  - An option takes `tone`, a dot plus `data-tone`.
  - NumberInput steps from the current value, clamped to min/max; `snap: true` brings back the grid counted from `min`.
  - RollingNumber renders `data-locale`, so a price keeps its locale in the browser, and PricingTable takes
    `currencyDisplay`.
- **Process lessons**:
  - Builders skipped the Chrome suites, and the lead ran them once after merging. That was faster overall: failures came
    back to the builder who owned them, as a short list.
  - About a third of the failures were tests that still encoded behaviour a review fix had replaced: a group's width, a
    hard-coded count of palette commands, a check that read `aria-label` where the name became sr-only text, a check
    that read before `uiInit` ran. Check whether the test or the code is wrong before fixing either.
  - The alias-check blocks in `test-templates.ts` conflicted on every merge, with each side deleting different rows.
    Resolve to base minus both sides' deletions, then look for a dangling `has(` left behind.
  - A read-only review of the merged CSS and JS diff found about 2.5 KB gzipped of duplication and dead code that no
    single builder could see. Budget that pass for any fan-out round.

**The CSS round (2026-12-21, branch `feat/trim-utilities`): one definition per look, utilities cut to ten, 23 CSS
bugs.** The owner asked whether the same look had been written twice under two names. An audit (eight read-only
reviewers) found that it had, in many places, and that the copies had drifted apart into bugs. The standing rules are in
"CSS rules: one definition, add-ons, no utilities" below; this entry is what was done and what it taught.

- **Utilities**: 231 classes became ten (rule 4). The demo pages' own layout moved into the harness stylesheets
  (`site-`, `cat-`, `app-`, the admin theme); the published examples use kit classes only. This is a breaking change for
  anyone who used `mt-3`, `d-flex` and the like.
- **`styles/shared.css`** (rules 6 and 7) holds the field frame with its focus, shadow and disabled states, the floating
  panel surface, `.float-escaped`, the dialog shell, the close and clear buttons and the ink-bar buttons.
  `@mixin focus-ring` uses in components and layouts went from 148 to 41. The bundle went from 574,904 to 549,220 bytes
  (gzip 84,984 to 82,774). The saving is small on purpose: only merges that change nothing a browser computes were
  taken, and about a third of the planned ones turned out not to be loss-free.
- **Bugs fixed**, each pinned by `cssRound()` in `test-catalogue.ts` or a check in `test-templates.ts`:
  - `.js-only` controls showed with scripting off;
  - ten selector lists mixed `:has()` with plain selectors;
  - buttons on an ink bar: a disabled one looked enabled, a danger one lost its fill on hover;
  - `.badge--mono` wiped a tone's text colour;
  - the action strip's sweep jumped, the row strip swept from the wrong side right to left, and both ignored reduced
    motion right to left;
  - spinners froze under reduced motion;
  - the dropzone's pending bar never moved (its native track covered the travelling segment);
  - right to left: the status island's progress origin and the stat link's arrow;
  - a phone cards table hid "Select all" when it also had filters, and kept its frame (a box of cards inside a box).
    Below 768px a table that draws its own frame now drops it: the cards line up with the column and the toolbar and
    footer are plain rows. A flush table, a table in a flush Card body and a table in an Explorer keep their inset,
    because there something else is the frame;
  - a selected row's sticky cells stayed white;
  - four different disabled looks on fields;
  - a compose placeholder paler than a skeleton;
  - card and empty-state actions did not wrap;
  - a numeric header was not end-aligned;
  - a secondary button on an inverse ground kept the page's colour;
  - a collapsed rail squeezed a head button's icon and restyled a Dropdown panel opened from the head;
  - uptime and heatmap days could print invisible.
- **How it was proven.** A computed-style checker written for the round (a scratch tool, not in the repo): every element
  and pseudo-element on all 155 demo pages, read in six conditions (light, dark, phone, right to left, reduced motion,
  forced colours) and four forced states (rest, hover, focus, active, by rewriting the pseudo-classes to classes),
  compared with the same read of `main`, plus four in-between widths. It was first shown to catch eleven planted changes
  and to be silent on an unchanged bundle. Every difference in the final run is one of the fixes above. Its blind spots:
  states no demo shows (an open panel, `.is-closing`, `<template>` content), a pointer that cannot hover, print,
  scripting off, and themes other than the admin one. Those were measured by hand.
- **What it taught:**
  - "Dead" is a claim about the cascade, proven per element. The tooltip's second copy really was dead. The checkbox's
    `control-frame` was called dead and was its only border. A focus ring that repeats the default is not dead where the
    element sets `outline` in forced colours, sets `outline: none` on `:focus`, or has no `tabindex` in its markup.
  - A shared rule sets every property for every member, so members gain what their own copy lacked, and inherited ones
    (`color`, `cursor`) reach their descendants: the disabled editor's toolbar text changed with its frame.
  - Rule 10, the ink bar: lifted into `shared.css`, its rest rule lost the tie with `.btn:hover` that file order used to
    win, and the first fix covered only a pointer that can hover.
  - To keep rail rules out of a Dropdown panel in the sidebar's head, exclude with `:where(:not(.dropdown__panel *))` on
    the subject. Scoping the rules by a `.sidebar__nav` ancestor raised their weight and stopped a Menu placed directly
    in the head from folding.
  - The reference pages and the demo site's component pages list a module's class hooks from its own stylesheet, so
    classes whose rules moved lost their entry. `examples/docs/css-hooks.ts` (`cssHooks`, `sharedHooks`, used by
    `scripts/build-docs.ts` and `examples/pages/site/component-page.ts`) credits a class in `shared.css` to the
    component whose name is the longest prefix of the class's block.
  - The checker forces focus on every element, so removing a ring from an element that cannot take focus shows as a
    difference. Those rings were kept: cheaper than arguing each one.
- **How it ran**: an audit, a planner, a checker builder, one builder for the shared file, then five builders in git
  worktrees (fields, data, overlays, navigation, display), each judged by a second diff against a snapshot of the
  shared-file step alone. Builders made no commits; the lead collected each `git diff`. About 6 million tokens in
  subagents.
- **Not taken**: shared tone and size add-ons across components, tint and composite motion tokens, merging the four
  sliding indicators (their variable names are read downstream), and having templates emit shared classes.

**Round 5: the downstream app's open list and two new components (2026-12-21, same branch).** the downstream app
reported 41 rows against 0.40.0; the CSS round had fixed UI-02, 07–11, 13 and 31, and the owner asked for the rest, plus
a decision on the two component requests. Four Opus builders in worktrees carrying the uncommitted CSS round; the lead
collected each builder's own changes with two temporary indexes (base tree vs worktree tree) and merged the additive
test and docs regions by keeping both sides.

- **Forms and behaviours**: a single Combobox reverts (or takes an exact label) on blur, a multi one empties (UI-05);
  `FormField` gives its label `id="<id>-label"` and passes `labelId`, so every no-script native field (Select,
  TimePicker, DatePicker, MonthPicker, DateTimePicker, ColorPicker) is named (UI-12); `describedBy` on Select, Combobox,
  DateTimePicker and ColorPicker (UI-34); `saveBar: { cancelHref }` (UI-24); `[data-filter-group]` hides an emptied
  group (UI-26); `shared/js/show-when.js` (`data-show-when` + `data-show-value`; a hidden panel's controls are
  **disabled**, so neither validated nor posted) (UI-27); `shared/js/print-page.js` (`[data-print-page]`, distinct from
  the print-stylesheet hook `data-print="hide"`) (UI-28); Pricing `toggle.billedYearly` (`amountYearly` is per month,
  the line is ×12×seats) and subgrid plan rows from 768px (UI-37, UI-22).
- **Navigation, layouts, theme**: tab strips fade the side with more tabs (`uiScroll.edges`) (UI-04);
  `Navbar({ toggle: "start" | "end" | false })` and `DocsLayout({ drawerIcon })` (UI-16/17; `list` and `menu` icons are
  identical SVGs, so the docs suggest `columns`); `--layout-footer-padding`, zeroed by `bleed` (UI-18);
  `.sidebar--panel-open` while a head/foot dropdown is open (UI-32); toggle.js's Escape listens on `window`, after every
  layer, so a panel in the drawer takes the first Escape (UI-33); theme-toggle.js keeps `data-theme-current` (and
  `aria-pressed` on a plain button: pressed = dark) on every toggle, `[data-theme-when]` children, new `ThemeToggle`
  component (UI-21); `[data-theme-fade]` / `.theme-fade` join the cross-fade (UI-06).
- **Display and tokens**: `entrance: false` on UptimeBar and ActivityHeatmap (UI-11); `DataTableColumn.fill` (UI-14);
  `--data-table-shadow` (UI-15); `--color-{success,warning,danger,info}-on-inverse`, which the `inverse-remap` mixin
  points the status colours at, so status text, fills and borders inside an inverse band change (UI-19; console.css got
  the dark values too); icons `circle`, `smartphone`, `qrCode`, `key`, `passkey` and `registerIcons()` / `IconRegistry`
  (an `interface` because declaration merging needs one) — `Icon()` now throws on an unknown name, brand logos never
  ship (UI-20); `Empty({ headingLevel })` (UI-23); `ListGroupItem.actions` on a stretched-link row (UI-25);
  `--alert-edge-width` (UI-29); `.text-lg`, `.text-xl` in typography.css (UI-30); `p { text-wrap-style: pretty }`, the
  longhand so a nowrap parent keeps its mode (UI-39); `--hero-backdrop`, `--section-backdrop` (UI-40);
  `--compare-table-mark-ground`, `--timeline-marker-ground` (UI-41).
- **Touch (UI-38)**: under `@media (pointer: coarse)` `--control-height-md-base` takes the lg base (44px, density still
  applies), close buttons, chip removes and the code copy button get a 44px `::before` target in shared.css, and the
  navbar/sidebar toggles, tabs, menu rows, breadcrumb, pagination and footer links get 44px targets.
- **New components (UI-35, UI-36), decided to belong in the kit as general surface**: `UnlockSequence`
  (`components/unlock/`, also `AuthLayout({ sequence })`): `data-unlock` = `locked | verifying | open | error`,
  `UnlockEffect` = `doors | vanish | disintegrate | fold` (disintegrate clones the card into `aria-hidden`, `inert`
  tiles clipped through the CSSOM, ids and names stripped). A rAPId redirect calls `location.assign` with no event, so
  the contract is: the form carries `data-swap-status="422"` (`unlockFormAttrs`), a 200 reply is `UnlockOpen({ next })`
  and the script plays the opening and then loads `next` (same origin), a 422 re-renders the form and plays the refusal.
  `LockScreen` (`components/lock-screen/`, `createCoreTemplate({ lockScreen })`): a modal dialog no Escape, backdrop or
  close request dismisses; locks after `idle` minutes, on `[data-lock-now]`, or server-rendered; a fresh form from a
  `<template>` each time; unlocks in place so the page and its unsaved edits survive; optional `sync` across tabs. The
  demo harness can answer by posted field (`data-demo-match`) and status (`data-demo-status`), and swaps a non-2xx only
  when the form lists it in `data-swap-status`.
- `CSS_BUNDLE_CEILING` 565,248; `FOCUS_RING_MIXINS` 42 (the stretched ListGroup link's ring on `::after`).

**The JS rewrite (2026-12-23, branch `feat/js-rewrite`, twelve builders).** The owner asked for every behaviour script
to be rewritten smaller without changing behaviour. Each batch was checked by a before/after Puppeteer probe (DOM, ARIA,
focus, events with `detail`) on top of the suites. New shared helpers: **`uiNet`** (`shared/js/net.js`: CSRF cookie and
swap/CSRF header names read from `<body data-*>` exactly as the runtime reads them — URI-decoded with a raw fallback, an
empty token sends no header; `uiNet.post(url, body, opts)`); never read `document.cookie` for the token or build those
headers by hand again. **`uiDrag`** (`shared/js/drag.js`: press-to-drag, long press, edge scroll, FLIP — Kanban and
Sortable). **`uiReset(selector, restore)`** (`shared/js/form-reset.js`: one tick after an uncancelled form reset, once
per root holding a form control). **`uiSwipe.swallow(el)`**: the click that ends a drag. **`uiFiles`**
(`shared/js/files.js`: size wording and `accept`/size/count validity for Dropzone and FileInput) and
**`uiFormat.fill(text, values)`** (every `{key}` label filler: own keys only, an unknown `{key}` stays). The bundle went
from 165,116 to 160,419 B gzip (−2.8%). Optional chaining on the kit's own `ui*` helpers is gone (they are always in the
bundle); it stays on `window.rapid`. What it taught:

- **Only the bundle's gzip counts.** A file's own gzip misleads: gzip already compresses repetition across the whole
  bundle, so a rewrite that shrinks a file by 4% saved 0.1–0.3% of the bundle and some made it bigger. Removing real
  duplication (a shared helper) is what pays. Measure a change in `dist/ui.js`, never alone.
- **Event names and `data-*` names stay literal in the source.** The reference docs list them by reading the script
  text, so `` `${kind}:refresh` `` silently dropped `datepicker:refresh` from the reference. Run `deno task docs` after
  a script change and read `git diff --stat docs`.
- Real bugs fell out: a collapsible row could not close under reduced motion (a `const` read before its line ran), a
  cancelled form reset still repainted the slider, and a malformed CSRF cookie threw in the editor and combobox.
- A sanitiser's whitelist lookup must be `Object.hasOwn`, not `in`: `<constructor title>` passed `tag in ALLOWED` and
  crashed the editor's paste.

**Review round 3 (2026-12-25, branch `feat/review-consistency`): the whole kit reviewed, its contradictions fixed.** The
owner asked for a review of the entire repository, for the inconsistencies to be fixed and for usability issues to be
named. Eleven read-only reviewers (seven by component slice, four across: props, CSS, scripts, docs) filed 290 findings,
most reproduced in Chrome. The fix round ran in four waves of builders in git worktrees, none committing: wave 0
(kit-wide renames, the field contract, shared helpers, a CSS sweep), wave 1 (seven slices), wave 2 (docs, plus four
reviewers of the merged change), wave 3 (two fix-up builders for what those reviewers found). Renames delete the old
name, no alias (the owner's call again); **`docs/UI-Upgrading.md` is the old → new table** and must gain a row with
every later rename. What is not fixed is in the review report (usability decisions, naming breaks, repo size). The rules
that fell out:

- **The field contract.** Every field control (27 of them, and each `Input` type) takes `invalid`, `describedBy`,
  `labelledBy`, `required`, `requiredMessage`, `disabled` and, where it applies, `readonly`, and is named by its
  `FormField` label (a part reads "Label Part"). `disabled` disables every part, so the field posts nothing.
  `requiredMessage` is the text an empty required field shows (`messages.required` is gone). `test-templates.ts`
  (`review3Fields`) holds a table with one row per field component: an exported field with no row fails.
- **One vocabulary** (`shared/vocabulary.ts`): `Tone`, `IconSlot` (an icon name or `Html`, drawn through `iconOf()`),
  `ControlSize`, `HeadingLevel`. A tone union that leaves values out says why in its JSDoc. Alert, Banner and Toast take
  `tone` (was `variant`); `value` / `valueEnd` on the date and month pickers; `open` (was `defaultOpen`).
- **Shared script helpers** (all `shared/js/`; reach for them, do not re-solve):
  - `uiKeys.step / edge / move / typeahead / modified / rtl`: arrow keys follow the reading direction, Home and End go
    through `edge`, a space joins a running type-ahead. A held key (`event.repeat`) never confirms or submits.
  - `uiFocus` (`focus.js`): `list`, `first`, `to`, `leave`, `remember`, `isolate`. After a component removes, hides or
    disables what had focus, focus goes somewhere sensible; it never falls to `<body>`.
  - `uiScrollLock` (`scroll-lock.js`): the page behind a modal, sheet, lightbox, tour, lock screen or command palette
    does not scroll.
  - `uiLayer.transient(el, close, { trigger })`: something small that is open without being a panel (a tip, a swipe
    row's actions, an avatar fan-out, a folded action strip). **Escape closes one thing**: the tip, then the strip, then
    the popover, then the dialog. So a focused icon in an open strip takes two Escapes to fold it (the first hides its
    tip); tests press twice.
  - **`uiLive.announce` is the only way to speak.** The private status regions are gone (Combobox, Repeater, Sortable,
    Kanban, Carousel, Lightbox, PullRefresh, CardStack). Two messages inside one beat are read as two sentences, and the
    region empties after five seconds, so a test compares with `endsWith`, never `===`.
  - **`validate:check`**: a composite control whose script knows when it was left (TimePicker, DateTimePicker) fires
    this on its reporting control, and form.js marks it touched and checks it. Never a `change`: nothing was edited, and
    a guarded form counts `change` as an edit.
  - `uiReset` (`form-reset.js`): every control that keeps state outside a native field restores what it rendered with on
    a form `reset`, and does nothing when the reset was cancelled. The catalogue's reset contract (`resetContract` in
    `review3A`) changes every control on a page, resets, and compares what the form shows, reads and posts with the
    first render. A new stateful control joins that list or says why its page cannot be walked.
  - `uiFormat.fill / url / clamp / pad` in scripts, `fillLabel` in templates: no private `.replace("{n}", …)`.
  - `header-offset.js` writes the measured header height to `--scroll-padding-top` on `<html>`, so a subheader or a
    wrapped navbar no longer covers anchors and sticky columns. `--layout-header-room` is the room the header takes at
    the top of the page (what a full-height hero and the error page subtract); a static header zeroes the first for the
    content beside it and leaves the second.
- **Wording.** Nothing found: "No matches." An empty list: "Nothing to show." A failure: "Could not <do the thing>. Try
  again." The retry button: "Try again". Loading: "Loading…". A sentence ends with a full stop, a label or a status word
  does not. A counted message has a `…One` key beside the plural.
- **Behaviour that changed on purpose** (each is in the upgrade page): a Combobox opens for a press or Tab, not for a
  script's focus; `combobox:change` fires for single fields too; six change events fire once per change; a destructive
  row or menu action in every sample is a POST behind a confirm; ActivityHeatmap weeks start on Monday; a Modal without
  a title still has its ×; the danger icon is `xCircle`; `ToastRegion({ notices })` toasts rAPId's `rapid:notice`; the
  phone menu's toggle says "Open menu", the drawer's "Open navigation".
- **New files a custom build must know**: `styles/chart-skin.css` (unlayered, beside `page.css`: the chart engine's own
  classes), `shared/js/focus.js`, `scroll-lock.js`, `header-offset.js`.
- **Docs are checked.** `deno task check` also runs `scripts/check-doc-snippets.ts`: every fenced `ts` block of the
  guides and the README compiles against the library (155 today; `<!-- snippet: skip, why -->` opts one out).
  `review3Docs` in `test-templates.ts` holds the reference tables, the recipes' HTML against a fresh render, and the
  `@event` lines in script headers against what the scripts dispatch.
- **Test infrastructure.** `CATALOGUE_BLOCK=<name>` runs any named block of `test-catalogue.ts` alone, old or new
  (`CATALOGUE_GROUPS` narrows the pages). The admin suite's `deadControls()` walks every page panel by panel: what is on
  show is pressed, then what that brought on show, until a pass presses nothing, then the next tab. Two of a kind per
  container stand for the rest (a kind is the button's classes and attribute names), because a calendar draws new days
  for every month it is sent to. The walk runs in the page by itself and the suite asks how far it got: one protocol
  call cannot hold a page with three hundred buttons. It waits only on animations that end within the second (a chart or
  a countdown is not "on its way out"), and skips `aria-disabled` buttons. Each page prints what was pressed.
- **The accessibility pass also runs with a panel open** (`review3B`: a floating calendar on three pages, the time
  list). Its first run found the time list was a scroll box no key could reach by Tab; it is `tabindex="0"` now. Select
  and Combobox lists pass because their combobox names them with `aria-controls`. Other panels (dropdown, popover,
  modal) are not yet scanned open.
- **What the round taught:**
  - Builders edited existing checks "by reading" and skipped the Chrome suites. The first full run after the merge had
    about thirty failing checks; all but one family (the Combobox did not follow a form reset) were stale expectations,
    each a behaviour another builder had changed on purpose. Read the check and the change before touching either.
  - Reviewing the merged change found 26 more defects (2 high) that no builder's own block could see: a theme switch
    that turned a chart's month labels into 1, 2, 3, and a full-height hero one header too tall under a static header,
    because one custom property had two meanings. Budget that pass, and a reviewer for the tests themselves: a new check
    that pressed 10 of 44 buttons had passed.
  - A probe run with `deno run` or `deno info` inside a worktree writes `deno.lock`. Use `--no-lock`.
  - A builder removed `_archive/` from the ignore lists because the folder is not in the repository. It exists in the
    owner's checkout, ignored. Ask before dropping an ignore rule.
  - `uiInit` runs after a suite's first read: a check that reads a script-set attribute waits for it.
  - A check that passes when nothing happened is not a check: three new ones did (an unlock that was never refused, a
    lightbox that never opened, an anchor that was measured and never asserted). Assert the precondition too.

## Layouts (`layouts/`, 2026-09-15)

A layout is a **frame**: the page chrome and its slots, never content. Eight ship, each
`layouts/<name>/<name>.{css,ts}`, all exported from `layouts/mod.ts` and individually (`./layouts/sidebar` …), in their
own cascade layer (the order is `tokens, reset, base, layouts, components, utilities, print`, declared in
`styles/index.css` — a component always wins inside a slot):

| Layout          | Frame                                   | mobile < 768                                                                                       | tablet 768–991                    | laptop 992–1399                        | wide ≥ 1400                                                              |
| --------------- | --------------------------------------- | -------------------------------------------------------------------------------------------------- | --------------------------------- | -------------------------------------- | ------------------------------------------------------------------------ |
| `StackedLayout` | header → content → footer               | navbar collapses                                                                                   | horizontal nav                    | —                                      | `boxed` caps at `--layout-max-width`; fluid grows the gutter             |
| `SidebarLayout` | header + `Sidebar` + content (+ aside)  | off-canvas drawer (toggle rendered by the layout, Escape/backdrop close, `visibility:hidden` shut) | drawer                            | full sidebar, collapsible rail; sticky | content capped when boxed                                                |
| `RailLayout`    | icon rail + content                     | bottom tab bar                                                                                     | rail                              | rail                                   | rail                                                                     |
| `SplitLayout`   | master pane + detail                    | one pane (`mobileView`, a route decision)                                                          | both, narrow list                 | both                                   | detail capped                                                            |
| `ArticleLayout` | reading column (+ aside)                | aside below                                                                                        | aside below                       | aside beside                           | measure capped at `--layout-measure` (70ch); `measure: "wide"` for grids |
| `DocsLayout`    | nav · content · TOC                     | nav drawer, TOC disclosure                                                                         | same                              | nav + content, TOC disclosure          | three columns ≥ 1200                                                     |
| `AuthLayout`    | centred card (+ narrative with `split`) | card full width                                                                                    | centred                           | split panel                            | halves capped                                                            |
| `FocusLayout`   | one column, no chrome                   | full width                                                                                         | centred at `--layout-focus-width` | —                                      | —                                                                        |

Rules that make them frames and keep them device-compatible:

- Slots are typed `Html`; the content region always carries a stable id (`contentId`, default `main-content`) so §4
  history push works by default. `asRapidLayout(body => SomeLayout({... content: body}))` (`templates/layout.ts`) is the
  `ui.layout` adapter.
- Sizes are the `--layout-*` tokens (max-width, measure, sidebar/rail/ aside/pane widths, gutter); a theme retunes the
  frame there, never in layout CSS. `--scroll-padding-top` doubles as the sticky-header offset every sticky
  sidebar/aside/TOC sits under.
- **No page CSS in demos.** The admin demo's `HEAD_EXTRA` `<style>` block is gone: what was generic became components
  (`PageHeader`, `Stat`, `Toolbar`, `.card--danger`, `.command__trigger`, the `.stack` utility); what was theme-specific
  moved into `examples/themes/admin.css` as custom partials; the demo site's harness CSS/JS is written to
  `demo/site.css|js` by its builder (`examples/pages/site/assets.ts`). `test-catalogue.ts`/`test-all-pages.ts` would
  flag any inline `style=`, and the demo build prints nothing if none exist.
- `examples/tests/test-layouts.ts` (`deno task test:layouts`) loads every layout at 375, 667×375, 768, 1024, 1440 and
  1920 and asserts: no horizontal overflow, `#main-content` present and within the viewport, reading/boxed frames not
  full-bleed on wide screens, navigation reachable (visible nav, or a drawer toggle that actually opens the sidebar
  on-screen and closes on Escape), rail is a full-width bottom bar on phones, split shows exactly one pane on phones,
  article/docs asides stack vs. sit beside at their thresholds. Add a layout → add it to `LAYOUT_INFO` (site/nav.ts),
  the bands table in site/pages.ts, and this list.
- **SidebarLayout 992–1199 is a grid, not a wrapping flex row (fixed 2026-10-05).** The range used `flex-wrap: wrap` so
  the aside could drop below the content, but the content's `auto` basis (its own width; 100% when boxed) wrapped the
  content itself onto a second line under the sticky sidebar, and a wrapped aside started at the row's edge, under the
  sidebar too — open since 2026-09-18 because `test-layouts.ts` only checked "within the viewport". The body is now
  `grid-template-columns: auto minmax(0, 1fr)` there (sidebar spans both rows; the column follows the full sidebar, the
  collapsed rail, or nothing for the fixed drawer), and the suite asserts that `#main-content` and any aside start at
  the sidebar's edge whenever an in-flow sidebar is visible.
- `app-shell` and `auth-layout` were components in name only; they are now `layouts/sidebar` and `layouts/auth`
  (breaking rename, pre-publish).

**Repo layout — library vs. `examples/` (2026-09-15).** The published surface is exactly `components/`, `layouts/`,
`shared/`, `styles/`, `tokens/`, `templates/` plus the two build scripts in `scripts/` (`deno.json` `exports` lists
every component, `publish.exclude` drops everything else). Everything that _exercises_ the library lives under
`examples/` and is never published:

- `examples/themes/` — the five hand-authored sample themes (admin, console, ledger, portal, sunset). A theme is a
  downstream consumer, not a product of this repo (see "Base vs. theme"), but a base/theme split is only proven by a
  real theme, and two of the worst bugs this project has had (dark mode silently dead, `attrs.class` dropped) only
  showed _under_ one.
- `examples/pages/` — the demo builders (`build-*.ts`, `sample-cards.ts`) that write `demo/` (gitignored output, safe to
  `rm -rf`).
- `examples/tests/` — the Puppeteer suites and the perf audit; they drive the generated demo pages and are the only
  integration coverage the components have. `deno task test` runs build → demos → all suites (`test:suites`, then
  `test:visual`).

**The catalogue (2026-09-16) — every component, every variant, generated, one page per group.**
`examples/shared/catalogue.ts` is a manifest: one entry per component directory (with a `group`: forms, data, charts,
cards, navigation, actions, feedback — `catalogueGroups`), one case per exported template function × every declared
variant/size/tone/status and every meaningful state. Its server-driven cases (the projects and invoices tables, the
`#reviewer` combobox, the `#palette` command, the `#period` picker, the "Show toast" button) come from
`examples/shared/data.ts` and take a `DemoRoutes` — inert query strings on the static pages, real routes in the app —
plus a `CatalogueState` so the app can render a pushed URL's state. The demo site renders each entry on its own page
(`demo/components/<name>.html`, see "The demo site" below); the app serves the same groups at `/components/<group>`.
`examples/tests/test-catalogue.ts` (`deno task test:catalogue`, first in `test`) enforces it: **statically**, every
`export function` under `components/` and every literal of every
`*Variant|*Size|*Tone|*Status|*Type|*Width|*Mode|
Orientation|Tag|Ratio|Span` union must be referenced by `catalogue.ts`
(+ `charts.ts`, `data.ts`), so a new component or variant fails CI until it is catalogued; **in Chrome**, every
component page carries its section with every case, non-empty, every chart drew, no console/page errors, no inline
styles, no horizontal overflow, the dark toggle changes the canvas — and the per-page behaviour and theme assertions
that used to live in the gallery-v2 suite. `demo/` stays at the repo root (gitignored build output) so that a local
build is easy to find and open. One harness lesson: `file://` pages share one origin, so a persisted theme toggle leaks
between pages — clear `localStorage` in `evaluateOnNewDocument`, not after load.

**Never delete `examples/` to "clean up"** — it is the regression suite. If a sample theme grows into a product, it
lifts out into its own repo with no restructuring; that is the intended path.

**`examples/themes/*.css`** are source with no generator. An earlier layout nested them under `demo/themes/` and a
same-session `rm -rf demo` deleted them **twice** before the fix was to relocate them, not just to remember more
carefully. Reference them from a demo script with a relative path back to repo root (e.g. `demo/admin/dashboard.html` →
`../../examples/themes/admin.css`, `demo/components/select.html` → `../../examples/themes/console.css`; the site chrome
computes it from the page's depth — `data-themes` on `#theme-css`) — get the `../` count wrong and the browser just
silently 404s the stylesheet, so re-run `deno task test:all` after touching any of these paths (it would have caught
this exact class of mistake).

`shared/icons.ts` is a small inline-SVG icon set (`Icon(name, opts)`, ~20 icons) — stroke-based, `currentColor`, built
only from primitive shapes (circle/rect/line/polyline/straight-line paths, no hand-authored bezier curves) specifically
so nothing risks rendering as a malformed blob. Used throughout the admin theme in place of emoji (sidebar nav, stat
cards, navbar, row actions) — emoji render inconsistently across platforms and read as visually "cheap"; this was the
single highest- leverage visual fix in the 2026-09-11 session. Verify a new icon by rendering it standalone at a large
size before wiring it into a real page (Puppeteer screenshot, not by eye in source) — every icon in the current set
rendered correctly on the first try doing this.

`shared/js/filter.js` is a generic client-side search/filter: an element with `data-filter-scope` defines a filterable
region; `[data-table-search]` free-text filters inside it, `[data-table-filter]` (a `<select>`) narrows further, and the
filtered items are a table's `tbody tr` rows when the scope contains a `<table>`, otherwise any `[data-filter-item]` —
so the same mechanism drives both a data table and a card grid (the admin theme's Projects/Team pages). No backend
needed; it's a real, working filter, not a decorative input.

`components/tabs/tabs.js` also supports a `#tab-<id>` URL deep link (activates that tab on load) — used by the admin
Settings page so its sidebar submenu (General/Billing/Integrations) links to a specific tab rather than a dead `#`
anchor.

Demos (rebuilt 2026-10-29, see "The demo site" below): one site under `demo/` whose sidebar is its only navigation, plus
`demo/admin/*.html`, the one full sample theme (SidebarLayout + collapsible **dark** sidebar nav + icon set + stat
cards + ApexCharts + working filtered/paginated tables + card-grid Projects/Team + deep-linked Settings tabs + modal +
navbar search/notifications/dark-mode toggle, indigo palette — built from scratch with this library's own components,
not a clone of any commercial template's assets; its own sidebar is its navigation, ending in a "Component library" link
back to the site). All generated by `examples/pages/build-demo.ts` and `build-admin-theme.ts` (`deno task build:demos`
runs both) — edit the scripts, not the generated HTML in `demo/`.

`deno task test:admin` (`examples/tests/test-admin.ts`) drives the admin demo with a real headless Chrome (Puppeteer via
`npm:puppeteer-core`, pointed at the system Chrome install — no bundled Chromium) and clicks through every interactive
piece — dark mode, sidebar collapse, modal, dropdown, tabs (including the hash deep-link, opened in a **fresh** page/tab
since a hash-only `page.goto` on an already-open page may not re-run deferred scripts), submenu, switches, and the
search/filter behavior — asserting the actual **computed style** (or, for filter, the actual visible-item count)
changed, not just that a class/attribute flipped. That distinction matters: a toggle can correctly flip its own class
while a later unlayered CSS rule (e.g. a theme's own `:root` overrides) silently cancels the visual effect — exactly the
bug this test caught in dark mode on themed pages (it was missing the dark blocks entirely, not a JS bug). OS-level UI
automation (System Events / osascript) proved unreliable in this environment for verifying interactions — prefer this
Puppeteer approach for anything beyond a one-off visual screenshot. When adding a filter-scope assertion, scope the
follow-up element queries to the SAME scope handle used to find the search input, not the whole page — a page with more
than one `[data-filter-scope]` (e.g. Tables, which has both a team table and an orders table) will otherwise count
another scope's untouched rows as if the filter had no effect.

`deno task test:all` (`examples/tests/test-all-pages.ts`) is the broader sweep — every page under `demo/` (all three
themes, both admin and blog, the plain-default-theme ones too), light and dark, console/page-error capture plus the same
computed-style dark-mode assertion. Run this one whenever a change touches `tokens/default.css`, any
`examples/themes/*.css`, or shared layout components (`sidebar`, `navbar`, `app-shell`) — a fix verified on one theme
(e.g. admin) doesn't verify the others, as the 2026-09-11 session found out twice over: the dark-mode gap existed
identically in `examples/themes/blog.css` and `sunset.css`, and two demo build scripts (`build-demo.ts`,
`build-demo-themed.ts`) separately hardcoded a literal body background that no theme or dark-mode override could reach —
caught only by running this sweep across every page, not just the one being actively worked on. (History: the blog
theme, `build-demo-themed.ts` and the `app-shell` component are gone; the rule stands.)

## Base vs. theme, and custom partials

This repo builds **the base only**: a set of granular, reusable partials (card, form elements, form-layout, accordion,
top-nav, side-nav, and the rest of the inventory above), each shipped as token-driven structural CSS, a JS behavior
module where interaction is needed, and a rAPId TS template (§1). The base owns all markup and structural CSS for what
it ships — a component's look changes only through tokens, never by editing its CSS or markup.

**A "theme" is a downstream consumer of the base**, not something this repo produces. A theme maker:

- Sets a palette (color tokens, and any other token overrides) as a small CSS file loaded _after_ the base bundle (a
  second `<link rel="stylesheet">`, or a second import) — pure overrides, no base file is ever edited.
- Picks a **layout** (`layouts/` — a frame: chrome + slots, see below) and assembles base partials into the sections
  that fill it. Section composition is the theme's job; the frame is not.
- Is free to add **custom partials** — markup/CSS of their own, JS for custom interaction, or (for rAPId) their own TS
  template written the same way base ones are (`html`/`template()`) — for anything the base doesn't cover. Supporting
  this well, from early on, is a first-class requirement, not a later add-on.

Custom-partial support is designed in from the start via three rules:

1. **Cascade layers give overrides a free ride.** The base declares its layer order up front
   (`@layer tokens, reset, base, layouts, components, utilities, print;`) and keeps everything inside those layers. CSS
   written _outside_ any `@layer` automatically wins over anything inside a layer, regardless of selector specificity —
   so a theme's custom CSS overrides the base by simply not being layered, no `!important`, no specificity coordination
   with us.
2. **Base TS templates are composable, not sealed.** Every component is a plain exported function; a custom partial can
   import and wrap a base one, or ignore it and write its own from scratch.
3. **Base JS behavior keys off `data-*` attributes/selectors**, not hard-wired classes, so a theme's own custom
   interactive widget can't collide with a base one just by coexisting on the same page.

## Styling approach

Plain, modern CSS — no Stylus/Sass. Custom properties are the _only_ variable system (compile-time-only variables would
fight runtime theming, which is this library's whole point); native nesting; cascade layers (above) instead of
import-order guessing. A component's structural CSS may never contain a literal color/size/shadow/font value — only
`var(--token-name)` — that's the rule that makes "swap the theme file" actually sufficient.

Target baseline is browsers from 2022 onward. Native CSS nesting and `color-mix()` don't reach that baseline on their
own (they land reliably only from mid-to-late 2023 browsers), so the build runs source through PostCSS with
`postcss-nesting` (downlevels nesting to flat selectors) and `postcss-mixins` (the one thing native CSS still can't do —
loops for parameterized output like `.col-1`...`.col-12`). Both are compile-time-only sugar with no variable system or
logic of their own — not a second language, just a downleveling/macro step ahead of plain CSS.

`color-mix()` and the small-viewport units (`svh`) are allowed only **inside
`@supports (color: color-mix(in oklab, red, blue))` / `@supports (height: 100svh)`**, nested in the rule, with the plain
token declaration outside it:

```css
.x {
  background: var(--color-surface-sunken);
  @supports (color: color-mix(in oklab, red, blue)) {
    background: color-mix(in oklab, var(--color-accent) 8%, var(--color-surface));
  }
}
```

The earlier rule here ("a fallback declaration on the line before it") was wrong and shipped for a year: a declaration
that contains `var()` is **never dropped at parse time**, so a browser without `color-mix()` accepted the second line
and then computed it to nothing — the fallback line was never used (verified in Chrome, 2026-12-02). No PostCSS plugin
can downlevel `color-mix()` because every use mixes `var()`s that only exist at runtime. `test-templates.ts` fails the
build when the bundle holds either outside an `@supports` block. The same reasoning applies to anything else a 2022
browser lacks inside a `var()`-carrying declaration: guard it with `@supports`, never with a line above.

## CSS rules: one definition, add-ons, no utilities (2026-12-21)

The owner's rules, set after an audit found the same look written many times and the copies drifting into bugs. They
bind every new stylesheet and every change to an old one. Where a rule can be checked cheaply and exactly,
`examples/tests/test-templates.ts` checks it.

1. **One definition per concept.** A component's base class defines it once (`.card`). There is never a second full
   definition of the same thing under another name ("a card" and "a card with an animated border" are one card).
2. **A variation is an add-on that declares only what differs.** A variant class, a state or an effect attribute
   (`.card--elevated`, `[data-beam]`) sets the properties it changes and nothing else. It uses the host's own border,
   ground and radius. It does not restate the base's declarations, even with the same values.
3. **A colour or size override is one more add-on**, or a custom property the add-on reads (`--beam-color`), on top of
   the variation: `.card` + the effect + the colour. Not a third copy.
4. **No single-property utility classes.** `styles/utilities.css` is closed at ten helpers, each doing more than one
   thing: `stack`, `stack--sm`, `stack--lg`, `cluster`, `text-truncate`, `hide-sm`, `hide-md`, `hide-lg`, `hide-md-up`,
   `hide-lg-up`. The other 221 (`mt-3`, `d-flex`, `px-4`, `text-center`, `rounded-lg`, `bg-surface`, …) were removed: a
   margin, a gap or an alignment is a layout setting, and it is written in the page's or the theme's own stylesheet with
   the tokens, under a class named for what the thing is (`.invoice-summary { margin-block-start: var(--space-4); }`),
   never `.x-mt-4`. A check fails the build when the file declares any other class. Do not propose new utilities; if a
   component needs spacing inside itself, that is the component's CSS.
5. **Demo and example markup follows the same rule.** A demo page's own layout lives in that harness's stylesheet
   (`siteCss` in `examples/pages/site/assets.ts`, prefix `site-`; `catalogueCss` in `examples/shared/catalogue.ts`,
   prefix `cat-`; the example app's `css`, prefix `app-`; `examples/themes/admin.css` for the admin pages). The layout
   samples and the published usage examples and recipes have no stylesheet, so they use kit classes only: a page header
   and the content under it are spaced by a `stack stack--lg` parent, as `page-header.css` says.

6. **A look several components share is written once, in `styles/shared.css`** (components layer, imported before every
   component): the field frame, its focus frame and inset shadow, the disabled field, the floating panel surface,
   `.float-escaped`, the dialog shell, the close and clear buttons, the buttons on an ink bar. Each is one rule whose
   selector list names every member. A new member joins the list; it never copies the declarations and never calls
   `@mixin control-frame`, `float-surface`, `close-button` or `field-clear` in its own file (the one exception is the
   drawn checkbox and radio in `choice.css`, whose only border it is). A list there holds no `:has()`, no vendor
   pseudo-element and no `:popover-open`: a selector a browser does not know drops the whole list. A component keeps
   only what differs (a radius, a size, a state that must outrank the shared one). A custom build imports `shared.css`
   first in its components layer.
7. **The focus ring is defined once**, the zero-specificity default in `base.css`. A component writes `outline-offset`
   alone when its ring sits at another distance. It uses `@mixin focus-ring` only where the default cannot show: the
   element sets `outline` at rest (a forced-colours frame) or `outline: none` on `:focus`; the element is not a link,
   button, field or `summary` and its markup carries no `tabindex` (a script adds one, or never); or a wrapper draws the
   ring for a control inside it.
8. **`[hidden]` needs no rule.** The reset's `[hidden] { display: none !important }` covers every element; a
   `.x[hidden] { display: none }` is dead code.
9. **A selector with `:has()` never shares a list with a plain selector.** A browser without `:has()` drops the whole
   rule, plain member included. Two rules.
10. **Moving a rule earlier in the cascade can lose a tie it used to win by order.** A rule lifted into `shared.css`
    sits before every component file, so anything of equal weight in a later file now beats it (`.btn:hover` against the
    ink bar's rest rule did). Before lifting, list the equal-weight rules it used to follow and restate in the shared
    definition what they would now take. The same holds for a touch screen: `:hover` sticks after a tap, and a rule
    under `@media (hover: hover)` is not there to answer it.

**What `test-templates.ts` holds** (block "the CSS rules"; each message names its rule and says what to do):

- the utilities file declares the ten helpers and nothing else (rule 4);
- no selector list in the bundle mixes a `:has()` member with plain ones (rule 9);
- no rule in the bundle only hides a `[hidden]` element (rule 8);
- `FOCUS_RING_MIXINS`, the exact count of `@mixin focus-ring` in components and layouts (rule 7; the constant holds the
  number, this file does not repeat it). It fails both ways: over means a ring was added where the default may do, under
  means lower the constant;
- `control-frame`, `float-surface`, `close-button` and `field-clear` are called only in `shared.css`
  (`SHARED_MIXIN_USES` lists the checkbox and radio), and `shared.css` holds no `:has()`, vendor pseudo-element or
  `:popover-open` (rule 6);
- no literal colour in a component or layout stylesheet (`LITERAL_COLOUR_FILES` holds the colour picker's colour
  science; a mask's alpha and a `::backdrop` fallback pass);
- a single-class variant does not set a property to the value its base already gives it (rule 2). `RESTATED` lists the
  one case where a rule between the two sets the property and the variant restores it on purpose;
- `CSS_BUNDLE_CEILING` (the constant holds the number): growth is a decision made in the same change, not a drift. Raise
  it in 2 KB steps, to the first step above the new size.

Earlier notes in this file that describe the utilities layer as "~200 Bootstrap-shaped classes", the `d-*` display
classes or `.mt-1..4` are history: none of those classes exists any more.

## Tooling and distribution

Build and test tooling runs on **Deno, Node (≥22) and Bun** — the same scripts, unchanged, like the rest of TundraLibs.
The rules that make that true (2026-09-15):

- **No `Deno.*`, `process.*` or `Bun.*` in any script.** File access, env and exit go through `@tundralibs/compat`
  (`/file`: `readDir`, `readTextFile`, `writeTextFile`, `writeFile`, `ensureDir`, `realPath`, `stat`, `pathExists`,
  `readFile`; `/runtime`: `getEnv()`, `exit()`; the perf audit's static server is `@tundralibs/compat/webserver`'s
  `WebServer`). grep `Deno\.` across `scripts/` and `examples/` should return nothing.
- **Bare specifiers only** (`postcss`, `puppeteer-core`, `@tundralibs/compat/file`) — resolved by `deno.json` `imports`
  (`jsr:`/`npm:` mappings, `nodeModulesDir: "none"` so Deno keeps its global cache) and by `package.json`
  `devDependencies` for Node/Bun, where `@tundralibs/*` install from JSR's npm bridge (`npm:@jsr/tundralibs__compat`)
  via `.npmrc` / `bunfig.toml` (`@jsr` → `https://npm.jsr.io`; registry mapping only, no tokens).
- **Running `.ts` directly**: Deno natively; Bun natively (`bun scripts/build-css.ts`); Node through `tsx`
  (`node --import tsx`), the monorepo's convention — the source is also strip-types clean, so Node ≥ 23.6 runs it
  without tsx.
- Entry points: `deno task <x>` · `npm run <x>` · `bun run bun:<x>` (Bun gets its own script names because `npm run`
  scripts invoke `tsx`, i.e. Node). `build`, `build:demos`, `test:*`, `app`, `perf` exist in all three. Verified:
  `dist/ui.css` and `dist/ui.js` are byte-identical from all three runtimes, and the Puppeteer suites pass under each.
- `deno fmt` / `deno lint` / `deno task check` are the quality gates (CI runs all three). `fmt.lineWidth` is 120 and
  `deno fmt` also reflows the markup inside
  `html\`…\``tagged templates — that is expected; it only adds whitespace
  between block-level tags, never inside an interpolation.`version.ts`
  is excluded from fmt (generated).
- **The bundle ships minified** (`scripts/minify.ts`, esbuild's `transform` — the last step of `build-css.ts` and
  `build-js.ts`, since 0.1.1): sources stay readable, `dist/ui.{css,js}` carry only a `/*! … */` license banner. esbuild
  keeps the `@supports` blocks, the `@layer` statement and every IIFE (verified before adopting it). The banner
  deliberately has **no version in it**: `version.ts` hashes the built bytes and the release PR bumps the version
  without rebuilding, so the bytes must not depend on it. `esbuild.stop()` is called so Deno exits. esbuild is pinned
  **exactly** (not a caret range): 0.25.0 and 0.25.12 minify media queries differently, and the three runtimes must
  produce the same bytes for the manifest's hashes to hold.

### Package: `@tundralibs/ui` (2026-09-16)

One package, two registries, one artifact:

- **JSR** (`deno.json`: `name`, `exports`, `publish.include`) carries the TS templates for rAPId apps — every component
  (`@tundralibs/ui/card`), `./layouts`, `./templates/{core,layout,errors}`, `./shared/*`, plus `./assets` and
  `./version` — **and** `dist/` (so `copyUiAssets()` can find the bundle from a JSR install).
- **npm** (`package.json`: `files: [dist/, README.md, LICENSE]`, public) exists for **jsDelivr**: the compiled bundle is
  served from `https://cdn.jsdelivr.net/npm/@tundralibs/ui@<version>/dist/ui.{css,js}`. Nothing else ships on npm; rAPId
  apps import from JSR.
- **`version.ts` is generated by the build** (`scripts/build-manifest.ts`, the last step of `deno task build`): the
  version from `deno.json`, the pinned jsDelivr URLs, and the **sha384 SRI hash of each built file**. It is committed —
  the core template imports it — and CI fails ("version manifest drift") when a fresh build disagrees with the committed
  file, so a release can never ship the wrong integrity hashes. Releasing is release-please (see below); the version
  lines in `version.ts` carry `x-release-please-version` markers so the release PR bumps them.
- **`createCoreTemplate({ assets, lang, stylesheets, scripts, head, history, live, toastRegion })`**
  (`templates/core.ts`) is the document shell. `assets: "cdn"` (default, `CoreTemplate`) emits the versioned CDN
  `<link>`/`<script>` with `integrity` + `crossorigin`; `assets: "/ui"` (any `/prefix`) self-hosts through
  `view.asset()` (§8) — the app mounts `dist/` there with `server.static: { "/ui": { root, fingerprint: true } }`. Extra
  `stylesheets`/`scripts` starting with `/` go through `view.asset()` too; full URLs are verbatim. The core always loads
  rAPId's runtime (`view.runtimePath`) **before** `ui.js` (combobox/command call `window.rapid.swap`), and
  `history: true` / `live: true` add the fixed `/__rapid/history.js` / `/__rapid/live.js` modules. Every script is
  `defer` so `<body data-*>` overrides are in place first.
- **`assets.ts`** (`@tundralibs/ui/assets`): `uiAssetsDir()` (absolute `dist/` path when the package is on disk —
  checkout or npm — else `undefined` under a JSR install), `uiAssetUrl(asset)`, and `copyUiAssets(toDir)` which
  reads-or-fetches (`file:` vs `https:` via `import.meta.resolve`) each distributable into the app's own static dir. JSR
  warns that `import.meta.resolve` is "unanalyzable" — expected; the resolve is package-relative and works.

### Example app (`examples/app/`, 2026-09-16)

`createApp({ port, hostname, assets, quiet })` (`app.ts`) boots a real rAPId `Application` (`^0.4.0`, see below) wearing
the library: `ui.core` from `createCoreTemplate`, `ui.errorTemplates` from `templates/errors.ts`, `prefer: "html"`,
`history: true`, and `server.static` for the self-hosted `/ui` mount (`UI_ASSETS=cdn` switches to the CDN path — only
meaningful once a version is on npm). `serve.ts` runs it (`deno task app`, `npm run app`, `bun run bun:app`; `PORT`
overrides 8010). Routes: `/` (lazy `data-load` stats region, server toasts appended into `#toast-region`), `/layouts` +
`/layouts/<name>` (every frame, `layout: false` since each sample is its own frame), `/components` (v1 gallery),
`/components/data` (v2 gallery), `/forms` (validated signup form), `/errors` (+ a route that throws), and the fragment
routes `/fragments/{stats,toast,reviewers,commands}`.

Two patterns worth copying:

- **A pushable region's URL is the page route itself.** Sort/page links of both tables on `/components/data` and
  month/day links on `/components/forms` point back at those same routes; the handler returns
  `{ …, fragment: ctx.isSwap && <which
  region> }` and the template renders **only that region** on a swap and the
  whole page otherwise. That is what makes `data-push` safe (rAPId's contract: only push page routes) — a reload or deep
  link of a pushed URL renders the full page in the right state, and the history module's back/forward re-fetch lands in
  the right region. With several pushable regions on one page, disambiguate by query keys (`psort/pdir/page` → projects,
  `sort/dir` → invoices, `month/day/preset` → picker) and build each region's links from a fixed base, not
  `withQuery(view.path, view.query, …)`, so one region's state never leaks into another's URLs.
- **Form union straight through.** `/forms/signup` validates into
  `RapidFormError | { state: "clean" } | { state:
  "added" }`; `SignupView` renders `Form({ error })` (→
  `FormErrorAlert` + per-field `FormField.error`) or the success state; the route's `prefer: "html"` + `ctx.isSwap`
  branch gives JS clients an in-place swap and no-JS clients a real 302 (PRG) to `/forms?welcome=…`.

The catalogue, its data (`examples/shared/data.ts`) and the layout samples are **shared modules** parametrised by a
`routes`/`hrefs` object: the static builders pass inert links, the app passes real routes. Add a case to the shared
module, and both the static page and the app show it. The app serves the catalogue's harness CSS from a `/app.css` route
(a string constant) — no `<style>` block, no inline styles, ever; `test-app.ts` greps every page for `style="`, `<style`
and inline `<script>` blocks.

**`examples/tests/test-app.ts`** (`deno task test:app`, part of `test`) boots the app on port 0 and asserts, with a real
Chrome: assets fingerprinted (or CDN + SRI under `UI_ASSETS=cdn`), runtime + history loaded, lazy region filled, toasts
appended, every layout page at 375/1440 with no overflow, table sort/pagination/back-button/reload-of-pushed-URL,
combobox and command palette server-filtered, date-picker month nav + day pick, invoices sort replacing only its region,
the form's error and success states in place plus the no-JS PRG path, and 404/500 through `ErrorTemplate`. Three harness
lessons baked into it: **every swap rides a View Transition** — a click fired before
`document.activeViewTransition.finished` lands on the transition overlay and does nothing (`waitForSwaps` awaits it);
Puppeteer's own scroll-into-view can park a target under the sticky header (`click()` centres first); and a
`type="email"` input with a value the _browser_ rejects never submits at all (use a value only the server rejects).

**`examples/tests/browser.ts`** is the shared Puppeteer launcher for every suite: `CHROME_PATH` (macOS default; CI sets
`/usr/bin/google-chrome`), `--no-sandbox` under `CI`, and **hermetic mode** (`HERMETIC=1`, on in CI) which blocks every
host except loopback and `cdn.jsdelivr.net` via `--host-resolver-rules` so fonts/placeholder images can never flake a
run; `isNetworkNoise()`/`isBlockedRequest()` drop the resulting console/request noise from the assertions. Under Node
(tsx) esbuild's keep-names wraps nested functions in a `__name(fn, "fn")` helper that Puppeteer's serialised
`page.evaluate` callbacks then call in the browser — the launcher installs a no-op `__name` on every new page
(`evaluateOnNewDocument`), which is what made the layouts suite pass on Node in CI. `puppeteer-core` is pinned to 25.x:
23.x pulled `extract-zip` (two unfixable high advisories that failed `deno audit`), and its `ClickOptions` renamed
`clickCount` → `count`.

### Documentation (`docs/`, 2026-09-17)

Wiki-style guides in the TundraLibs shape (title, intro, `---`, TL;DR bullets, sections): `UI-Getting-Started.md`,
`UI-Components.md` (a tour by group with usage snippets — every snippet is type-checked against the real templates
before a release, see the scratch check in the 2026-09-17 session), `UI-Layouts.md`, `UI-Rapid.md`, `UI-Theming.md`,
`UI-Charts.md`; README links them. **`docs/reference/*.md` and `docs/Reference.md` are generated** — `deno task docs`
runs `deno doc --json` over every export into `.docs-api.json` (gitignored) and `scripts/build-docs.ts` renders one page
per module: functions with signatures and JSDoc, types as prop tables (JSDoc per prop) or union lists, constants, the
CSS class hooks from the module's stylesheet, the `data-*` attributes and events from its script. They are committed,
excluded from `deno fmt`, and CI fails on drift. The JSDoc on a prop is its documentation — write it on the type, not in
a guide. `deno doc` is the one Deno-only dev tool; the generator itself is compat-based.

### Icons (2026-09-17)

`shared/icons.ts` is the library's own vocabulary (33 primitive-shape line icons, `Icon(name, { size, className })`,
typed `IconName`), not a general icon library — that stays a separate product; every icon prop takes `Html`, and the
documented recipe for another set is a one-line `raw()` helper over its SVG strings. For plain HTML there is now a
sprite: `IconSprite()` (inline once, `<use href="#icon-<name>">`) and `dist/icons.svg` (built by
`scripts/build-icons.ts` in `build`, listed in `version.ts` as `UI_ICONS` and copied by `copyUiAssets()`; same-origin
only — browsers refuse a cross-origin `<use>`). `iconNames` drives the index page's icon grid and `test-catalogue.ts`
checks the sprite holds every name.

### Releases, changelog, wiki, issues (`.github/`, 2026-09-17)

- **release-please** (`release-please.yml`, `release-please-config.json`, `.release-please-manifest.json`) owns versions
  and `CHANGELOG.md`: conventional commits on `main` feed one open `chore(main): release x.y.z` PR that bumps
  `deno.json`, `package.json` and the marked lines of `version.ts` (release-type `node`, `bump-minor-pre-major`, the
  TundraLibs changelog sections). Merging it tags `vX.Y.Z` and the `publish` job (gated on `TundraSoft/ui` + a created
  release, `workflow_dispatch` as the manual escape hatch) builds, asserts `version.ts` has no drift and the three
  versions agree, publishes **npm first** (`--provenance`; trusted publishing or `NPM_TOKEN`), waits for jsDelivr via
  `scripts/check-cdn.ts`, then `deno publish` (JSR OIDC, 3 retries). The manifest starts at `0.0.0` so the first `feat:`
  commit proposes `0.1.0`; never hand-edit the version or the changelog again. `.github/RELEASING.md` lists the one-time
  setup (JSR repo link, npm trusted publishing, optional `RELEASE_PLEASE_TOKEN` PAT, create the wiki once).
  Bootstrapping lessons (first run, 2026-09-17): a repo with no release tag is a "first release" and release-please
  proposes **1.0.0** regardless of the manifest — `initial-version: "0.1.0"` in the config pins it; `CHANGELOG.md` is
  excluded from `deno fmt` (release-please writes `*` bullets and inserts each release straight under the H1, so the
  file is just `# Changelog` — an intro paragraph gets demoted under a second heading); and release-please only rewrites
  its PR when the release notes change, so a hidden-type commit (`ci:`, `chore:`) that touches a file the PR also edits
  leaves the PR behind main. Release PRs are opened with the `RELEASE_PLEASE_TOKEN` PAT so their `pull_request` event
  runs CI (one opened with the default token triggers nothing).
- **Wiki** (`wiki-sync.yml` + `scripts/wiki-sync.ts`): `docs/` is the source of truth; every push to `main` touching it
  flattens `docs/*.md` + `docs/reference/*.md` into the `TundraSoft/ui.wiki` checkout (page name = file name, links
  between docs rewritten to page names, other repo links become GitHub blob URLs, generated `Home.md` + `_Sidebar.md`,
  fails on a link to a missing doc page) and pushes. Run it locally with `--out=<dir>` to preview.
- **Issue templates** (`.github/ISSUE_TEMPLATE/`): `bug_report.yml` (area, component, version, usage mode, browser,
  runtime, repro/expected/actual), `feature_request.yml` (area, what/why, contract checklist), `config.yml` (blank
  issues off, links to the wiki and to TundraLibs for rAPId runtime bugs) alongside the health report body.

### CI and weekly health (`.github/workflows/`, 2026-09-16)

- **`ci.yml`** on every pull request — when it opens and on each push to it; not after the merge (2026-10-29: the
  post-merge run repeated the PR's last one, and the merge-skew it alone caught still shows in the release PR's CI and
  the weekly health run) (**`main` is protected by a ruleset**, 2026-09-17: PR required, the CI job names below are
  required status checks — since 2026-12-02 `Format, lint, type-check, publish dry-run`, `Dependency audit (high+)`,
  `Browser suites (deno)` and `Visual baselines` — no force-push or deletion; there is no review-count requirement since
  there is one maintainer, so land changes as a branch + PR and `gh pr merge --squash` once green — a direct push to
  `main` is refused): `quality` (fmt check, lint, build, **version-manifest drift**, `deno task check`, JSR
  `publish --dry-run`, `npm pack --dry-run` asserting `dist/ui.{css,js}` are in the tarball), `audit` (high+), `browser`
  — **Deno only, in four parallel parts** since 2026-12-02 (`Browser suites (deno, <part>)`: the catalogue split by
  component group with `CATALOGUE_GROUPS` into forms / data+charts / the other five groups, and every other suite
  together) behind a summary job named `Browser suites (deno)` that passes only when every part did (the name the
  ruleset requires; a pull request went from ~14 minutes to the slowest part plus setup) — with the runner's Chrome, and
  `visual` ("Visual baselines", 2026-10-29) running `test:visual` once — the screenshots come from the same Chrome
  whatever the runtime (CI's hashes were byte-identical across all three), so running it per runtime only tripled its
  cost. Screenshots upload on failure (`include-hidden-files: true`: `.test-output` is a dot-directory and
  upload-artifact v4 skipped it, so no failed run had ever uploaded any). `deno task test` locally is still everything:
  build → demos → `test:suites` → `test:visual`.
- **npm 12 and the JSR aliases (2026-11-13).** npm 12 (`allow-remote=none` by default) refuses a tarball whose host is
  not the registry of the dependency's own scope (`EALLOWREMOTE`), and for an alias like
  `"@tundralibs/rapid": "npm:@jsr/tundralibs__rapid@…"` that scope is `@tundralibs`, so `.npmrc` maps
  `@tundralibs:registry` to npm.jsr.io as well as `@jsr`. A scope registry beats `publishConfig.registry`, which would
  have sent `npm publish` to JSR: `package.json` `publishConfig` carries
  `"@tundralibs:registry":
  "https://registry.npmjs.org/"`, and `ci.yml` asserts `npm publish --dry-run` names
  npmjs.org. Found by the weekly health run's `node-current` job (Node 27 alpha, npm 12), which failed three weeks
  running without filing an issue because the `ci-health` label did not exist — the report step now creates it.
- **Suites run pages side by side** (2026-10-29): `examples/tests/browser.ts` has `pool(items, fn, size)` and
  `isolatedPage(browser)` / `closeIsolated(page)`; `test-visual` (page × width renders), `test-all-pages` (every page),
  `test-layouts` (layout × band) and `test-catalogue`'s per-component render/axe/dark loop run `TEST_CONCURRENCY` lanes
  (default 4, `1` runs in order); `test-catalogue`'s behaviour blocks stay on one tab, in order. Each lane's tab has a
  **browser context of its own**: `file://` pages share one origin, so tabs in the default context share `localStorage`
  and a dark toggle in one leaked into another's light render. Results keep page order (the visual baseline is written
  in job order; all-pages sorts its issues by the manifest). CI wall time went from ~20 min to well under half that.
  Local caveat: in a container whose Chrome goes through an HTTPS proxy, `HERMETIC`'s DNS block never applies,
  placeholder images really download at network speed, and image pages render differently run to run — unset the proxy
  variables to reproduce CI (where those hosts fail instantly and renders are byte-stable).
- **`health.yml`** weekly (Mon 05:23 UTC) + manual, mirroring TundraLibs': `drift` (deno stable/canary, bun latest, node
  22/24/current — the full suite each), **`rapid-canary`** (`scripts/unpin.ts` rewrites the rAPId/compat pins in
  `deno.json` to `@latest`, drops the lock, re-runs `check` + `test:app` — a breaking rAPId release shows up here, not
  at a consumer's upgrade), `audit` (all severities), and `cdn` (`scripts/check-cdn.ts` fetches the jsDelivr URLs from
  `version.ts` and verifies the sha384 matches — skips while the version is 0.0.0). `close-on-success` closes any open
  `ci-health` issue; `report` creates or comments on one using `.github/ISSUE_TEMPLATE/ci_health.md` as the body (single
  source of truth) with the failing job names and run URL.

**The v3 round (2026-10-28): motion, floating panels, phone layouts, and eighteen new components.** A full walk of the
demos (every page at 1440 and 375, light and dark, every panel driven open) found that almost nothing animated, floating
panels had no viewport awareness, and phone layouts were desktop layouts stacked. What changed, and the rules that fell
out of it:

- **Motion is tokens + two conventions.** `tokens/default.css` has `--duration-fast|base|slow|enter|exit` and
  `--ease-out|in|in-out|spring` (`--transition-*` are built from them); `styles/motion.css` (layer base) holds the
  shared keyframes (`ui-float-in|out`, `ui-float-up-in|out`, `ui-scale-in|out`, `ui-rise-in`, `ui-sink-out`,
  `ui-fade-in|out`, `ui-slide-*`, `ui-reveal`). Convention one: **showing is free** — clearing `hidden` (or adding the
  open class) starts the `*-in` keyframes on the panel's own rule. Convention two: **hiding goes through
  `uiMotion.exit(el, done)`** (`shared/js/motion.js`): it adds `.is-closing`, the component's `.is-closing` rule plays
  the `*-out` keyframes with `forwards`, and `done` (set `hidden`, `remove()`, `dialog.close()`) runs on `animationend`
  — at once when the rule animates nothing, the node is detached, or reduced motion is on. `toggle.js`, `dismiss.js`,
  modal (incl. the native Escape `cancel` event, intercepted in capture), dropdown, popover, combobox/select lists, date
  and time pickers, the command palette, toasts and the rail flyout all use it. **Keyframes animate `transform`; a
  static offset goes on `translate`** (popover centring, the `--float-shift-x` nudge) so they compose.
  Collapsible/accordion animate `grid-template-rows: 0fr → 1fr` (the panel is a one-row grid, the padding moved to
  `.collapsible__inner`; collapsible.js runs in the capture phase and stops the click so toggle.js does not also act —
  accordion exclusivity moved there too). Tabs got the segmented thumb's idiom (`--tabs-x/--tabs-w` on the list,
  `::after` indicator, `data-tabs-ready`, ResizeObserver); the theme toggle cross-fades (one beat of
  `html.theme-changing` colour transitions — not a View Transition, which paints a snapshot that swallows every click
  while it runs and fights a concurrent rAPId swap); `.btn:active` and `.card--clickable:active` scale to 97%/99.5%;
  `data-table.js` gives rows a `view-transition-name` from their key (CSSOM) so a sort swap re-orders instead of
  cross-fading. Adding a component: pick the pair, set `transform-origin` towards the trigger, write the `.is-closing`
  rule, hide through `uiMotion.exit`.
- **Floating panels fit the viewport** (`shared/js/float.js`): `uiFloat.fit(panel, { anchor, flip })` measures an
  absolutely positioned panel and writes `--float-shift-x` (CSSOM) when it would run off the side, reporting
  `below: false` when it should flip (popover adds `popover--above`; the arrow counter-shifts with
  `translate: calc(-50% - var(--float-shift-x))`); `uiFloat.place(anchor, panel, { side, align, offset })` positions a
  `position: fixed` panel with flip + shift and sets `data-side` + `--float-anchor` for an arrow (tooltip.js uses it);
  `follow()` re-places on scroll/resize; `clear()` resets. Measuring never restarts the panel's animation: `place()`
  reads only `offsetWidth`/`offsetHeight` (a transform never changes them), `fit()` seeks a running animation to its end
  and back in the same task (see "Section 3"). Dropdown applies `fit()` to its absolute panel and keeps its own
  `place()` for the clipped (fixed) case.
- **The rail flyout painted under the content** on the admin dashboard: a sticky sidebar is a stacking context, so the
  flyout's `z-index` never reached the page and every later `position: relative` card covered it. collapse-sidebar.js
  now sets `sidebar--flyout-open` (→ `z-index: var(--z-popover)` on the sidebar) only while a flyout is open, so the
  sidebar does not otherwise cover a dropdown near its edge. The collapse toggle is hidden below 992 (a drawer has no
  rail). Dark-mode borders went one step stronger (`#302d27` / `#413d36`), every `.card` carries `--shadow-inset-top` (a
  hairline top highlight: invisible on white, the edge that lifts a dark card off the canvas), elevated cards use
  `--shadow-lg`; the dropdown's search box no longer paints the field ring when the menu opens.
- **Catalogue and usage split files**: `examples/shared/catalogue/<name>.ts` (`entry(routes, state)`) and
  `examples/docs/usage/<name>.ts` (`usage` map) — one per new component, merged by catalogue.ts/usage.ts; the coverage
  test and build-docs read them too. A new component adds two small files instead of growing the two big ones. New group
  `marketing` ("Marketing & media", `demo/marketing.html`).
- **Still plain HTML first.** Every new component renders as markup plus the bundle on the static demo pages with no
  runtime; the rAPId hooks stay optional. Sheets and the lightbox are native `<dialog>`s, the carousel is scroll-snap
  with the buttons as enhancement, the number input is a native `<input type="number">`, reveal/parallax are
  IntersectionObserver + rAF and inert under reduced motion, a lazy section calls `window.rapid.swap` only when the
  runtime exists and otherwise shows what it carries.

**Round 2 (2026-10-28/29): nineteen components, the editor, masks, grid per breakpoint, utilities, cleanliness.** Six
agents built the batch in parallel against the same hard rules; what changed and the rules that came out of it:

- **Grid per breakpoint + a utilities layer.** `GridCol({ span })` takes a number (`col-N`, from 768px as before) or a
  mobile-first map `{ xs, sm, md, lg, xl }` → `col-xs-N … col-xl-N` (576/768/992/1400 then; since the UI review round
  `xl` is 1200 and `xxl` 1400; `gridColClasses()` is the helper); `Grid({ gap: "sm" | "md" | "lg" })`. Tracks are
  `minmax(0, 1fr)` — a bare `1fr` is `minmax(auto, 1fr)`, so twelve tracks plus eleven gaps could never shrink below
  their content, and a `gap-lg` grid pushed a phone past the viewport (the phone column gap also falls back to the
  default below 768). `styles/utilities.css` is a new `utilities` cascade layer after `components` (~200
  Bootstrap-shaped, token-driven classes: `d-*` with breakpoint variants, flex, `gap-*`, logical `m*`/`p*` 0–8, text,
  sizing, position, borders, surfaces, `hide-*`/`hide-*-up`, `.stack`, `.cluster`); `.mt-*`, `.stack` and `.hide-*` left
  base.css for it. Getting Started documents the grid, the utilities and **custom builds** (import tokens + reset +
  base + chosen components through the same three PostCSS plugins; concatenate enhance/motion/float first for JS).
- **New components** (each `components/<name>/`, catalogued and with usage): list-group, toggle (+ ToggleGroup, hidden
  mirror input, `toggle:change`), kbd, rating (CSS-only star radios, DOM reversed so `~` fills "up to the checked one";
  rating.js remaps arrow keys to visual order), separator, ratio, figure, fab (`hideOnScroll`), scrollspy
  (`[data-scrollspy]` behaviour; the DocsLayout TOC carries it), back-to-top, context-menu (right-click, Shift+F10, long
  press; `uiFloat.place` at the pointer via a fake anchor rect), menubar (fixed panels placed with `uiFloat.follow` —
  the bar scrolls sideways below 768, which clipped absolute panels), split-pane (`--split-start` via CSSOM from
  `data-split-initial`/storage/drag/keys), scroll-area, transfer (native `<select multiple>` enhanced into two
  listboxes), color-picker (native `<input type="color">` enhanced; the literal colours in its CSS are colour science —
  black/white fades, hue spectrum, checkerboard — as custom properties with a comment), tour (spotlight = a fixed box
  with a 200vmax box-shadow scrim sized through the CSSOM; `startOn: "load"` + `storageKey`), code (per-line markup,
  `.tok-*` plus Prism/highlight.js class mappings on one set of `--code-*` properties, a regex tokeniser for plain
  pages, `codeHtml()` for trusted highlighter output), diff (`diffLines()` LCS for short texts; split pairs runs row by
  row). Reveal gained ScrollProgress (pure CSS under `@supports (animation-timeline:
  scroll())`), CountUp (final value
  in the markup; the script only animates once in view) and ScrollSteps (sticky stage, middle band of the viewport picks
  the step). Toast gained `position` (six) and the top-layer fix: with the Popover API the region shows as a manual
  popover re-raised when a toast lands or a dialog opens (visible above a modal, not clickable — a modal makes
  everything outside it inert; browser behaviour). Avatar gained `status`. `Input({ mask })`:
  phone/date/time/currency/card/postcode/custom, formatted from the significant characters with caret preservation,
  impossible dates/times as custom validities, `maskRaw` hidden value for currency.
- **Editor** grew a block-style select, popover forms for link/image/code (never `prompt()`; a `div`, not a nested
  `form`), tables with contextual row/column tools, task lists, fenced code with language, its own undo/redo in
  markdown, list continuation on Enter, Tab indent, fullscreen, a status bar (word/char counts, `maxLength`), image
  upload by drop/paste (`uploadAction`, multipart `file`, CSRF + swap headers from `<body data-*>`), align/indent in
  html mode, plain-text paste by default with a sanitising whitelist for Ctrl/Cmd+Shift+V, and `sync()` strips the
  inline styles Chrome's `execCommand` writes (keeping `text-align` as the `align` attribute) so the submitted HTML
  stays CSP-showable. `toolbar: "full" | "basic" | "minimal"`, `statusBar`, `label`.
- **The theme cross-fade was a two-second freeze on big pages.** `html.theme-changing *` (plus `*::before/::after`)
  under a class that toggles on `<html>` re-styles every element twice; on the 13,000-element forms catalogue the toggle
  took 1.7 s (134 ms without the class), which is why the suite's theme checks failed only there. The rule now names the
  surfaces that paint their own ground (body, layout regions, navbar, sidebar, card, alert, data-table cells, controls,
  panels…) — text follows `body`'s animated colour through inheritance — and the switch is 190 ms. Never put a universal
  descendant rule under a class that toggles on the root.
- **axe findings fixed at the source, not allowlisted** (the harness agent had allowlisted 21 with owner files):
  calendar weeks are `role="row"` wrappers (a grid's cells need row parents; `.calendar__week` is the 7-column grid), a
  capped DataTable scroll box and an unwrapped or capped code block are `tabindex="0"`, the combobox/command "no
  matches" note is a disabled `role="option"` (a listbox holding only text fails `aria-required-children`; the scripts'
  option queries exclude it via one `OPTION` selector constant), server-mode date links carry `aria-current` instead of
  `aria-pressed` (not allowed on `<a>`), the inverse hero's outline button is a ghost outline (its light surface
  vanished under the re-mapped text colour), the editor status bar and calendar time chip use colours that clear 4.5:1
  on their grounds, a card holding its own controls is not `interactive`, and every bare catalogue control carries an
  `aria-label` (a `<button role="combobox">` cannot take its name from content). What remains allowlisted is listed in
  `examples/tests/axe-allowlist.json` with its owner.
- **Cleanliness pass** (`scratchpad/audit`-style script, rerun on the final bundle): seven selectors declared twice in
  their own stylesheet were merged, four scripts' private `prefers-reduced-motion` checks became `uiMotion.reduced()`,
  and `.combobox__list--static` exists only for the catalogue's bare fragment sample.
  `CATALOGUE_GROUPS=forms,data deno task test:catalogue` runs one or two groups (a debugging aid).
- Harness lesson: an always-open panel in one catalogue case overlaps the next case's control, and a Puppeteer click at
  those coordinates lands on the panel's hints bar — wrap such cases in `.cat-room--lg`.
- **The user's walk of the demos (2026-10-29)** found what no suite had: a bare `ComboboxList` fragment wrapped in
  `.combobox__list` is an absolutely positioned open list floating over the page (fragment samples now sit in a static
  `.cat-listbox`); a read-only half star rendered as a small star because the overlay was a 50%-wide box and the reset's
  `svg { max-width: 100% }` shrank the icon inside it (it is full size with `clip-path: inset(0 50% 0 0)` now); an
  inline `DescriptionList` in a flex row wrapped its values letter by letter because `overflow-wrap:
  anywhere` makes
  the min-content one character (the value column has `min-width: 6rem`); a popover rendered `open` far down a page was
  flipped above its trigger on load because `uiFloat.fit` measured room against the viewport the anchor was not in
  (off-screen anchors never flip); and the collapsed sidebar rail gave no way to see a parent's children — hovering or
  focusing a rail parent opens its flyout, every rail link carries its label as a `title`, and menu.js marks the parent
  of the current child `menu__link--current-parent` (highlighted in the rail). A flyout closing restores the sublist's
  own state (`data-flyout-restore`): the current section's sublist, rendered open, used to come back collapsed after a
  hover; a flyout taller than the viewport scrolls. The catalogue's own sidebar carries `data-scrollspy` and renders the
  current page's components as plain hash links, so the component being read lights up while scrolling
  (`.menu__link.is-active` shares the active look). Stat sparklines have per-point hit columns (`sparklineLabels` names
  the points): `stat.js` shows the label in a `.stat__spark-tip` the moment the pointer is over a column (a native
  `<title>`, the no-script fallback, needs a second of stillness and never shows on touch — the user hovered and saw
  only the column tint); with `preserveAspectRatio="none"` any circle or text inside the box would stretch, so the tip
  is an HTML element placed through the CSSOM.

**Harness additions (round 2, 2026-10-28): theme builder, axe, visual baselines, density.**

- **`demo/foundations/theme-builder.html`** (`examples/shared/theme-builder.ts`'s `themeBuilderContent()` placed in the
  site chrome by `examples/pages/build-demo.ts`; Foundations › Theme builder; swept by `test:all` and `test:visual`):
  colour pickers + hex fields for ten colour tokens, sliders for radius / control height / type size / motion (derived
  tokens computed from the one slider), two font selects, a Light/Dark palette switch deciding which palette the colours
  edit, a preview of real components, Export (changed tokens only, `:root` + the two dark blocks with the tokens file's
  exact selectors) + Copy + Reset, state in localStorage and the URL hash. All through the CSSOM
  (`documentElement.style.setProperty`) — no inline style attribute, so the catalogue's CSP check still holds. Two
  lessons: `getComputedStyle(root).getPropertyValue("--color-x")` returns whatever syntax the sheet used (hex, `rgb()`,
  `color-mix()`), so the builder resolves a token to rgb through a hidden probe span's `color`; and reflecting a slider
  dispatches `input` (slider.js repaints its track from it), which the builder's own `input` listener must ignore
  (`reflecting` flag) or the reflected default lands in the exported theme.
- **axe-core in `test-catalogue.ts`** (`npm:axe-core@4.10.2`, injected from the package file with `page.addScriptTag`,
  `preload: false` because axe otherwise XHRs every stylesheet, which `file://` refuses): WCAG 2.0/2.1 A + AA on each
  catalogue page's untouched light render, serious + critical fail, `examples/tests/
  axe-allowlist.json`
  (`{ rule, target: <regex>, reason }`) names the known gaps with an owner file in the reason; the whole report goes to
  `.test-output/catalogue/axe.json`. An allowlist entry is a to-do, not a silencer — work the file down.
- **`examples/tests/test-visual.ts`** (`deno task test:visual`, after `test:all` in `test`; `test:visual:update`
  rewrites): every demo page × {1440, 375} × {light, dark} under `prefers-reduced-motion: reduce` (reveal/parallax stay
  inert, charts get 1.5 s), full-page screenshot → 16-column block-average hash (rows follow the aspect, 16–96) →
  `examples/tests/visual-baseline.json`, keyed by `navigator.platform` so a macOS run never compares with a Linux
  baseline (no baseline for the platform = pass with a note). A cell is one hex digit of grey (16 levels), changed when
  it moved ≥ 2 levels — not an above-the-mean bit: a mostly white page sits at its mean everywhere and a hairline would
  flip half the bits. Fails above 5% changed cells (`VISUAL_TOLERANCE`) or on a row-count change, **only after up to
  three more captures of the same loaded page (`VISUAL_RECAPTURES`) and then one fresh re-render have drifted too** (a
  first capture once landed with every inline command list collapsed, identically never again; Chrome's 1×1 shrink
  during a full-page capture once collapsed the 80vh-capped chat — a one-off state is not a drift; the end of the run
  lists every recapture and whether it matched), saving the screenshot to `.test-output/visual/`. `VISUAL_PAGES=a,b`
  limits a run or an update (which then merges) to matching paths, `VISUAL_SAVE=1` keeps every screenshot. **Any
  intended visual change updates the baseline in the same PR**: run `deno task test:visual:update` on the platform the
  baseline carries (CI's Linux Chrome is the committed one) and commit the JSON. A drift on a page nobody touched that
  repeats identically across runs is a baseline captured mid-state: update it.
- **Density**: `--control-height-{sm,md,lg}` are `calc(var(--control-height-<size>-base) * var(--density))` (bases
  30/36/44, factor 1); `[data-density="compact|comfortable|default"]` (0.85 / 1.15 / 1, styles/base.css) on any ancestor
  retunes the controls inside. **A custom property resolves its `var()`s where it is declared**, so the `:root` calc
  bakes `:root`'s factor in and a factor changed on a descendant alone does nothing — `[data-density]` re-derives the
  three heights from the bases, and a theme region doing its own density must do the same (`examples/themes/admin.css`
  `#forms-density[data-view]` is the example; the first version set only `--density` and measured 36px in Compact). A
  theme that sets a height to a plain px value opts that height out of density (portal.css does today — switch it to the
  `-base` tokens if density should work there). The admin Forms page's Density segmented writes its value to
  `#forms-density[data-view]` through `view-switch.js`; Compact gives a 36px control 30.6px.

## Thinking ahead: rAPId's UI surface will grow

rAPId's own docs describe this contract as intentionally minimal (§0) so that a component library — this one — has
maximum freedom. Expect rAPId to add to it over time (new `data-*` hooks, new `ui:` config fields, new built-in runtime
modules alongside `ui.js`/`live.js`/`history.js`) rather than change what already exists — that's the pattern its
existing `enabled`/`prefer`/`runtimePath`/`live`/`history`/`csrfCookie`/ `swapHeader`/`swapUnless`/`redirectHeader`
config already follows (each one purely additive, boolean/string opt-ins). Practical implications for this library:

- Track `packages/rapid/docs/Rapid-UI.md` in the TundraLibs monorepo as the living source of truth, and re-verify this
  file's claims against it periodically rather than trusting this document to stay accurate forever.
- Design components so a _new_ rAPId runtime feature (another `data-*` attribute, another optional client module) is
  additive to adopt — nothing here should need rework just because rAPId grew a new opt-in capability.
- If this library ever needs a rAPId capability that doesn't exist yet, that's a signal to raise it against rAPId itself
  (feature request / PR), not to route around the gap with private wiring that duplicates what the runtime already
  almost does.
