# theming — agent guide

Rules and settled decisions only. Every agent that works here loads this file, so it stays short: a rule replaces a
rule, and history goes in git and pull requests (`test-templates.ts` fails when the file passes 64 KB). The reasons
behind older decisions are in `docs/archive/agent-guide-2026-12.md`, which is frozen: nothing is added to it.

## What this project is

`@tundralibs/ui`: a standalone HTML + CSS + JS component and layout library that is also the first-class UI layer for
[rAPId](https://jsr.io/@tundralibs/rapid). Anyone can use the two bundle files (`dist/ui.css`, `dist/ui.js`) with plain
markup; a rAPId app gets typed templates, a document shell (`templates/core.ts`), a page frame (`templates/layout.ts`)
and error pages (`templates/errors.ts`) that go straight into `Application.initialize({ ui })` with no adapter code.

- **Plain HTML comes first.** Every component works as markup plus the bundle, with no runtime; native elements carry
  the state and submit it, and the script improves them. The rAPId hooks are optional.
- **This repository builds the base only.** A theme is a downstream consumer: token overrides in one stylesheet loaded
  after the bundle, a layout, and its own custom partials.
- A downstream app (a website and a console) reads the kit's class and attribute names directly; the suites'
  `downstream…` and `round5…` blocks hold what it asked for. Before you rename a name, search that app, read-only; ask
  the owner where it is.

## The rAPId contract

rAPId's runtime imposes no classes, no ARIA and no DOM structure. Its client contract is a set of `data-*` attributes
and events. `examples/tests/test-contract.ts` holds the hooks this library uses against the installed rAPId (the pin is
in `deno.json`); look there before relying on one that is not below, and add a line there when you start using one.

### 1. Markup is `Html`, never a raw string

- Build markup with `html` / `template()` from `@tundralibs/rapid/ui`; interpolated values are escaped for you.
- `raw()` takes constants and already-rendered `Html` only. **Never put a prop in `raw()`**: that is an XSS hole.

### 2. Interactivity is `data-*` attributes

| Attribute          | Meaning                                                                          |
| ------------------ | -------------------------------------------------------------------------------- |
| `data-action`      | URL to fetch, on a click or on a form's submit.                                  |
| `data-method`      | HTTP method: `get`, or `post` on a `<form>`.                                     |
| `data-target`      | Selector of what is updated; the element itself by default.                      |
| `data-swap`        | `outer`, `append`, `prepend`; otherwise the target's content is replaced.        |
| `data-load`        | A marker with no value: fetch on mount, GET only. The URL goes in `data-action`. |
| `data-push`        | Push history for this swap (§4); a value replaces the pushed URL.                |
| `data-swap-status` | Statuses besides 2xx whose reply is swapped in, such as `422`.                   |

- `<body data-*>` renames the runtime's cookie and headers (`data-csrf-cookie`, `data-csrf-header`, `data-swap-header`,
  `data-redirect-header`, `data-live-path`). Never hardcode those names; a script's own request goes through `uiNet`.
- Events bubble from the swap target (after an `outer` swap, from the new element): `rapid:request`, `rapid:progress`,
  `rapid:swapped`, `rapid:error` (`{ status, body }`, **no url**), `rapid:notice`. A superseded or redirected request
  ends with no event, so never count requests; follow one with `uiRequests`.
- The runtime reacts only to a click on `[data-action]` and to submit. A per-keystroke fetch is the component's script
  calling `window.rapid.swap(url, target)`, with its URL in an attribute of its own (`data-combobox-action`). A radio or
  checkbox never carries `data-action`: the runtime's `preventDefault` cancels the check.
- A link that swaps carries `data-action`, `data-target="#<id>"` and `data-swap="outer"` beside a real `href`. One reply
  updates one target: a change that shows in two places swaps the region that holds both.

### 3. Swap fragments are self-contained

A route may return one region with no document or layout around it. Every component renders correctly alone: no parent
class assumed, no sibling required. Every swap target has an exported fragment (`ComboboxList`, `CommandList`,
`DatePickerPanel`, `DataTableRows`). A component that wraps another one that swaps itself hands its own target down
(`swapTarget`), or the reply nests inside it.

### 4. A pushable region has a stable `id`

rAPId refuses to push a region without an `id`, and pushes GET swaps only. Back re-fetches the URL: there is no DOM
cache, so script state starts again from the markup. The pushed URL is the page's own route: it renders the whole page
on a plain load and only the region when `ctx.isSwap`. Build a region's links from a fixed base with query keys of its
own, so one region's state never reaches another's URL.

### 5. Realtime listens; it never connects

rAPId's live module owns the one websocket. Ask for a channel with `uiLive.connect`, then listen on `document` for
`rapid:push` (`{ channel, data }`) and `rapid:live` (`{ connected, paused? }`; `paused: true` is a hidden tab, not an
outage). Never open a `WebSocket`.

### 6. Forms render from rAPId's error shape

`RapidFormError` (`{ state: "error", message, fields, values }`) goes straight into `Form({ error })`. Never echo a file
input, a card number or a CVC back into markup.

### 7. Links that page or sort use `withQuery()`

It merges a patch into the current query and drops a key whose value is `undefined`. No query-string code of our own.

### 8. Assets go through `view.asset()`

rAPId versions them by content. Our output is a small set of fixed names (`ui.css`, `ui.js`, `icons.svg`); never hash a
file name.

### 9. No inline styles or scripts

No `style=`, no `<style>`, no `on*=`, no inline `<script>`, in components, demos and examples alike: an app runs a
strict CSP on us. A size known only at run time is written through the CSSOM; one the server knows is an attribute or a
step class (`.skeleton--w-md`, an SVG's `height`). ApexCharts' own `<style>` hashes are listed in
`APEXCHARTS.styleHashes`. No `data:` image in a stylesheet either: an app's `img-src` governs it.

## Writing a component

### Templates

- **Attributes** go through `shared/attrs.ts`. `renderAttrs({ … })` for optional ones (`undefined` is left out);
  `classAttrs(base, attrs, …extra)` on every root that takes `attrs` (a second `class` attribute is dropped by the
  parser); `mergeAttrs(base, own)` whenever you add keys a prop may leave undefined. Never
  `{ ...props.attrs, own: maybe }`: an undefined value erases the caller's.
- **Inline components** (a button, badge, icon, avatar) return through `inline()`, because `deno fmt` puts templates on
  new lines and the whitespace shows as a gap. Add a new one to the list in `catalogue/coverage.ts` ("inline
  whitespace").
- **Ids are deterministic**: from the `id` prop, an index path or a row key. Never a module counter: it drifts between
  renders and breaks `aria-controls` after a swap. No `id`, no id attributes built from it.
- `x?.length && …` in a template prints `0`; compare instead.
- `type`, not `interface`. The one exception is `IconRegistry` (declaration merging).
- **JSDoc is the documentation.** Every exported prop and function has one sentence that says what the code does, with
  the default in `@default`. `deno task docs` fails without it, and the reference pages are made from it.
- What a script reveals or clones is a `<template>` the function rendered, so markup is drawn in one place.

### Words

- A component that prints words takes `labels?: Partial<XLabels>` and exports `XLabels` and `X_LABELS`; resolve with
  `resolveLabels`, fill `{key}`s with `fillLabel`. Words a script shows travel as `data-label-*` (`labelAttrs`), a
  prefix kept for words alone; the script's English is only the fallback for hand-written markup. `test-templates.ts`
  fails on a declared label that is never rendered. `withLabels(Component, labels)` is how an app translates once.
  `Chart` uses `text` (its `labels` are data).
- `label` is visible text, `ariaLabel` is the accessible name. Neither belongs in `labels`.
- Nothing found: "No matches." An empty list: "Nothing to show." A failure: "Could not <do the thing>. Try again." The
  retry button: "Try again". Waiting: "Loading…". A sentence ends with a full stop; a label or a status word does not. A
  counted message has a `…One` key beside the plural.

### Names

The table is in `docs/UI-Theming.md`, "Names you can rely on", and `test-templates.ts` (`decidedNames`) holds it.

- Main class: the folder's name. Six short ones stay (`.btn`, `.bell`, `.kbd`, `.uptime`, `.heatmap`, `.like`); there is
  no seventh.
- A state that changes on the page is `.is-<state>` (`is-open`, `is-dragging`, `is-closing`) beside the component's
  class; a choice made at render time is a `--modifier`; disabled is `--disabled`; a state ARIA has is the ARIA
  attribute. `data-*` holds a value or a setting, never a bare state.
- Custom properties: `--<component>-<thing>`, words in full. An effect's start with the effect's name (`--beam-*`).
- Script globals: `ui` + the component (`uiStatusIsland`), or + a function it exports (`uiConfirmModal`); a shared
  helper is `ui` + its file's name.
- **One word per idea** (`shared/vocabulary.ts`): `tone` is a meaning (`Tone`), `variant` a look, `size` is
  `ControlSize` (from `--control-height-*`), `headingLevel` is 2 to 6, an icon prop takes `IconSlot` drawn by
  `iconOf()`, `maxHeight` is `sm | md | lg`. A set that leaves values out says why in its JSDoc.
- `lead` is the line under a marketing heading, `subtitle` under a compact title, `description` an item's longer copy.
  The current item is `active`, sub-items are `children`, a count or a word beside a label is `badge`.
- Also one each: `Count` is the count pill, `ShortcutKeys` the keycaps (`mod` is ⌘ or Ctrl), `MenuItem` the model for
  every menu, `DataTable` the only table, `Segmented` the exclusive choice.
- Move events carry `{ id, from, to, fromIndex, toIndex }` and can be cancelled.

### Fields

- **The field contract**: every field takes `invalid`, `describedBy`, `labelledBy`, `required`, `requiredMessage`,
  `disabled` and, where it applies, `readonly`, and is named by its `FormField` label. `disabled` disables every part,
  so nothing is posted. A new field needs a row in the table of `test-templates.ts` (`review3Fields`).
- **The native control is what submits.** The script may hide it, never replace it. A control the script hides either
  becomes `type="hidden"` or carries `data-validate-proxy="#<visible control>"`: a hidden control with constraints
  otherwise blocks a submit with no message. A whole value only a script can keep right is rendered disabled and enabled
  by the script.
- One composite field reports from one part: the others carry `data-validate-skip`, and the root is a
  `[data-validate-group]`, so moving between parts is not a blur. The part a label should focus is
  `[data-field-control]`. A control whose script knows it was left fires `validate:check`, never `change`: nothing was
  edited. With `detail.message` it shows that text (a failed save) and leaves the field valid.
- A search box inside a control gets `form="<id>-search-scope"` (no such form), so it neither submits nor stops Enter
  elsewhere from submitting.
- Every stateful control follows a form `reset` through `uiReset`, restoring what it rendered with. Add it to
  `resetContract` in `catalogue/forms.ts`.
- A script that writes a Select's native value or disabled state dispatches `select:refresh` on it; the date and time
  pickers take `datepicker:refresh` / `timepicker:refresh`.
- Disabled or read-only wins over invalid: the frame is grey, in every field.
- The × that empties a field is `ClearButton` (`shared/clear.ts`): it shows while the field holds a value and is not
  disabled. A field never writes its own.
- **The server checks every rule too.** Browser validation is feedback, never the gate.
- Dates are typed: `DatePicker`, `Input({ type: "date" })` and the date half of `DateTimePicker` show day, month and
  year parts. `format` sets the order and separator (default `dd/mm/yyyy`; app-wide through `labels.format`),
  `calendar: false` hides the calendar, and the field always posts `yyyy-mm-dd`. Years have four digits. A value that
  cannot be right (month 25, a bad time, a word that is no colour) is kept and reported, never changed or dropped.
- Names are flat, because rAPId keeps a form's keys as written: a part posts as `<name>-<part>`, a row as
  `<name>-<index>-<field>`, the end of a range as `<name>_end`. Two-part fields (email domain, phone country, URL
  scheme) post two values with or without the script; `shared/compose.ts` joins them on the server. A pasted whole value
  is split between the parts.
- A single Combobox submits an option's value through its hidden input; typed text alone is never a pick.

### Forms and destructive actions

- **No form inside a form.** The parser drops the inner one and closes the outer early. Join controls with
  `form="<id>"`, or use a submit button with `formaction` / `formmethod` / `formnovalidate`. A scan of the built demo
  pages checks it.
- A destructive action is a POST behind a confirm (`data-confirm`), never a GET link.
- Everything that renders a POST takes `csrfToken` and `csrfField` and renders `CsrfField()`. A GET form never does.
- A bulk button is a submit with a `name` and `value`: rAPId posts the button that was pressed.
- A script that stops a submit or a click does it in the capture phase with `stopImmediatePropagation`: rAPId's bubbling
  listeners were registered first.
- One `ConfirmModal` and one toast region per page: the first wins. A sample of one sits in a `<template>`.
- The consent banner's Accept and Reject are the same button. With `purposes`, an answer to one never withdraws a cookie
  or a signal another allowed purpose names.
- A rule about several boxes (`ChoiceGroup({ min })`) is a custom validity on one of them, which speaks for the group;
  the others carry `data-validate-skip`.

### Accessibility and HTML

- Use the native element: `<dialog>` for modals, `<details>` for a collapsible, `<input type="range">` under a slider,
  radios for a segmented control, scroll-snap for a carousel. A select-only combobox is a `<button role="combobox">`: a
  read-only text input still blocks implicit submission.
- A link goes somewhere, a button does something. Site navigation is disclosure buttons, not `role="menu"`.
- `role="alert"` only for warning and danger; anything polite is `status`.
- A box that scrolls is a tab stop with a name while it overflows, and not otherwise.
- After a component removes, hides or disables what had focus, focus goes somewhere sensible (`uiFocus.leave`), never to
  `<body>`.
- Escape closes one thing: the tip, then the strip, then the popover, then the dialog. A handler that closed nothing
  does not consume the key.
- Content that moves by itself has the shared pause button (`shared/pause.ts`).
- Text is never hidden waiting for an animation: Reveal moves by default, and starts transparent only when asked.

### With scripting off

- What only a script can answer is `.js-only`. Styles that need the script are written `.js .x`.
- A fallback that must not flash on load uses `@media (scripting: none)`, not `html:not(.js)`: the class arrives with
  the deferred bundle. A `[hidden]` panel that must show without script carries `data-noscript-open` (an exception in
  `reset.css`; no later layer can beat that `!important`).

### Icons, charts, code

- `shared/icons.ts` is the kit's own set: `currentColor` strokes built from circles, rects, lines, polylines and arcs.
  No hand-written curves, no emoji, no brand marks. Look at a new icon at a large size before you use it. Apps add
  theirs with `registerIcons()`.
- Charts are ApexCharts, pinned once in `APEXCHARTS` (`components/chart/chart.ts`), never bundled, loaded only by a page
  that draws one. A bump changes four values together: `version`, `src`, `integrity`, `styleHashes`. Colours come from
  `--apx-*` mapped to our tokens: never pass `colors`. Options are JSON, so functions are dropped; formats go through
  `format` / `xFormat`.
- A sanitiser looks names up with `Object.hasOwn`, never `in`. HTML typed by a person is never put live as written. The
  kit ships no Markdown parser: rendering is the server's job.
- Consent loaders get no page nonce: their `src` comes from markup, so a nonce would let injected markup load a script.

## CSS rules: one definition, add-ons, no utilities

The owner's rules. `test-templates.ts` cites them by number, so the numbers stay.

1. **One definition per concept.** A component's base class defines it once (`.card`). No second full definition of the
   same thing under another name.
2. **A variation declares only what differs.** A variant, a state or an effect uses its host's border, ground and
   radius, and does not repeat the base's values. A rule that restores a value on purpose is listed in `RESTATED`.
3. **A colour or size override is one more add-on**, or a custom property the add-on reads (`--beam-color`). Not a third
   copy.
4. **No single-property utility classes.** `styles/utilities.css` is closed at ten helpers: `stack`, `stack--sm`,
   `stack--lg`, `cluster`, `text-truncate`, `hide-sm`, `hide-md`, `hide-lg`, `hide-md-up`, `hide-lg-up`. A margin, a gap
   or an alignment is written in the page's own stylesheet with the tokens, under a class named for what the thing is.
5. **Demos and examples follow the same rule.** A harness's layout is in its own stylesheet: `site-`
   (`examples/pages/site/assets.ts`), `cat-` (`examples/shared/catalogue.ts`), `app-` (`examples/app/app.ts`), and
   `examples/themes/admin.css`. Layout samples, usage examples and recipes have none, so they use kit classes only.
6. **A look several components share is written once, in `styles/shared.css`**, as one rule listing its members: the
   field frame with its focus and disabled states, a picker's closed field, the floating panel, `.float-escaped`, the
   dialog shell, the close and clear buttons, the touch press areas, the pause control, buttons on an ink bar. A new
   member joins the list; its own file never calls `control-frame`, `float-surface`, `close-button` or `field-clear`
   (the drawn checkbox is the one exception). Joining gives the member every property of the rule, the inherited ones
   too: check what else in it changes. A browser that does not know a selector drops the whole list, so a list there
   holds no vendor pseudo-element or `:popover-open`, and holds `:has()` only when every member needs it; it never mixes
   a `:has()` member with a plain one.
7. **The focus ring is defined once**, at zero specificity in `base.css`. A component writes `outline-offset` alone,
   with a `--ring-offset*` token; no kit rule reads the `--focus-ring-*` aliases. It calls `@mixin focus-ring` only
   where the default cannot show: the element sets `outline` at rest or `outline: none` on `:focus`; a script gives it
   its `tabindex`; or a wrapper draws the ring for a control inside it. `FOCUS_RING_MIXINS` holds the exact count:
   moving it is a decision made in the same change.
8. **`[hidden]` needs no rule.** The reset hides it with `!important`.
9. **A selector with `:has()` never shares a list with a plain one.** Write two rules.
10. **Moving a rule earlier in the cascade can lose a tie it won by order.** `shared.css` comes before every component,
    so list the equal-weight rules it used to follow and restate what they would now take. `:hover` sticks after a tap,
    so check a touch screen too.

`CSS_BUNDLE_CEILING` in `test-templates.ts` is a decision too: look for a look written twice before you raise it, and
raise it in the change that needs the room, to the first 1 KB step above the new size.

## Styling approach

- Plain CSS with native nesting, run through PostCSS (`postcss-import`, `postcss-mixins`, `postcss-nesting`). Mixins are
  the only build-time macro (`styles/mixins.css`). No Sass, no build-time variables: custom properties are the only
  variable system, because a theme changes them at run time.
- **Tokens only.** No literal colour (checked; a colour that is data goes in `LITERAL_COLOUR_FILES`), spacing, radius,
  shadow or font in a component or layout. `tokens/default.css` is the list. `--color-primary` is ink (it inverts in
  dark); the hue is `--color-accent`.
- **Layer order**: `tokens, reset, base, layouts, components, utilities, print` (`styles/index.css`). Unlayered CSS
  beats all of them, which is how a theme overrides us with no `!important`. `styles/page.css` (the `html` and `body`
  rules) and `styles/chart-skin.css` are unlayered on purpose, with plain selectors: a host's own page defaults would
  otherwise win. Do not layer them and do not raise their specificity.
- **No fallback on a base token**: `var(--color-accent, …)` can never fire. A fallback is for a component's own knob
  (`--hero-fill-offset`), and for `::backdrop`, which could not read custom properties before 2024.
- **`--color-hover` is unset on purpose** and is the one base token read with a fallback. Every plain hover ground is
  `@mixin hover-ground`, which falls back to the surrounding `--color-surface-sunken`. Never declare it on `:root`.
- A custom property resolves its `var()`s where it is declared. A sum that depends on the element's surroundings is
  written on the element, not on `:root` (`[data-density]` re-derives the control heights for that reason).
- **Breakpoints** are literals: 576, 768, 992, 1200, 1400, mobile first. A maximum ends in `.98px`. Every width query
  says `screen`, because a printed page is about 718px wide.
- **`color-mix()` and `svh` only inside `@supports`.** A plain line above them does nothing: a declaration that holds
  `var()` is never dropped at parse time. The same goes for anything newer than the browser floor.
- Browser floor: `BROWSER_TARGET` in `scripts/minify.ts` (Chrome and Edge 105, Firefox 108, Safari 16). README
  "Browsers" and Getting Started "Browsers" name the same versions, and what a browser without `:has()`, the Popover API
  or container queries goes without; keep them in step.
- Grid and flex: `minmax(0, 1fr)`, not a bare `1fr`; `min-width: 0` on a flex child that may shrink. Long words:
  `overflow-wrap: break-word`; `anywhere` makes the smallest width one letter, so use it only where the box's width does
  not come from its text. A flex item with a `z-index` stacks even when static. A `fixed` element counts from an
  ancestor with a transform, a filter, containment or `will-change`, so never leave `will-change` on at rest.
- A control inside a group's frame is two border widths lower than its `--control-height-*`, so the group is as high as
  a plain field.
- Disabled guards go in `:where()`: `:hover:where(:not(:disabled, [aria-disabled="true"]))`. `--color-disabled` is a
  ground; the text is `--color-disabled-text`.
- Never put a universal descendant rule under a class that toggles on `<html>`: it restyles the whole page.
- When you replace a stylesheet, compare it with the old one for rules that are gone, not only for new ones.

### Themes, dark mode, density

- Order of choice: `data-theme` on `<html>`, then the site's `data-theme-default`, then the system. A server-set
  `data-theme` wins over the stored choice; a toggle fires `theme:change` for the app to save. `system` is a choice too
  (`data-theme-set`): it is stored, and takes both attributes off `<html>`.
- Both dark blocks are inside `@media screen`, in the base and in every theme: paper is always light. A theme copies the
  selectors of `tokens/default.css` exactly and sets the full colour set, or the base's neutrals show through. Its own
  partials stay outside any layer.
- A theme that sets a control height in plain px opts that height out of density; it retunes the `-base` token instead.
- Contrast: text at least 4.5:1 (`--color-text-subtle` is the lightest legal), a control's outline 3:1
  (`--color-border-control`). Text on a picture uses `--color-media-scrim` and `--color-on-media`, which stay the same
  in dark mode. An inverse ground carries `data-ground="inverse"`, which re-maps the text and status colours. A floating
  panel opened from there wears the page's palette: add a new panel to that list in `styles/shared.css`, and a token
  added to `inverse-remap` to `page-palette-keep` and `page-palette` beside it.

### Every state, every setting

- **Focus**: a wrapper that draws the ring for a control inside uses `:has(:focus-visible)`, with `:focus-within` under
  `@supports not selector(:has(*))`.
- **Forced colours**: grounds and shadows disappear. A state drawn with a fill needs a system-colour rule in
  `@media (forced-colors: active)`. A focus ring is an outline, never a shadow.
- **Right to left**: logical properties; `[dir="rtl"] .x` where there is none (a shadow, a directional icon mirrored
  with `scaleX(-1)`). Not `:dir()`. `.js` is on `<html>`, so write both `.js[dir="rtl"] .x` and `.js [dir="rtl"] .x`.
  Code, dates and times read left to right on any page.
- **Reduced motion** keeps fades and stops movement. A surface that plays a shared enter or exit keyframe is named in
  the list in `styles/reset.css` (a check says which is missing; `.back-to-top` stays first, the check finds the list by
  it); a spinner keeps turning, slowly.
- **Print**: `styles/print.css` drops the chrome and opens capped boxes. `data-print="hide"` leaves out anything else.
- **Touch** (`@media (pointer: coarse)`): a target is 44px high, and at least 24 wide. A small control keeps its look
  and gets the shared `press-area` (listed in `shared.css`); a row whose neighbours are close sets `--press-room-block`
  / `--press-room-inline` so two areas never meet. A mouse layout does not change. Hover lifts sit under
  `@media (hover: hover) and (pointer: fine)`. A field's text is at least `--field-font-size-min` (16px on touch), or
  iOS zooms.

### Motion

- Durations and curves are tokens. Show a panel by clearing `hidden`, which plays a `ui-*-in` keyframe from
  `styles/motion.css`; hide it only through `uiMotion.exit`, which plays the `.is-closing` rule. Exits use
  `--ease-exit`, never an ease-in.
- Keyframes animate `transform`; a static offset or a shift into view goes on `translate`, so the two add up. Set
  `transform-origin` towards the trigger. Inside a scroll box animate `clip-path`: a `transform` grows what can be
  scrolled.
- Something used constantly or from the keyboard does not animate: the command palette, arrow keys between tabs.
- An animation that hangs off a state selector replays whenever that selector starts to match. A one-off beat is a class
  the script adds (`uiMotion.beat`).
- A field that animates never waits on a positive `animation-delay`: Safari draws the text of a waiting `<input>` at its
  bottom edge until it is clicked. Stagger with a negative delay of one whole turn less the offset (the Otp's cells).
- Names for a transition between two pages hold only inside `:active-view-transition-type(…)`, so they never meet a
  swap's own transition. `@view-transition` is page-global: the app writes it, never the bundle.
- A sticky or transformed ancestor traps a `z-index`. A tip goes in the top layer (Popover API); a panel in a scroll box
  escapes with `uiFloat`.

## Scripts

One IIFE per `components/<name>/<name>.js` and `shared/js/<name>.js`, no imports. `scripts/build-js.ts` picks them up:
`init.js` first, then `shared/js`, then the components, each in its own error guard. Listeners are delegated from
`document` and keyed off `data-*` or ARIA, not classes. Only `init.js` is sure to be there while a `shared/js` file
loads, so such a file calls the other helpers inside handlers and setup functions; a component may take one as it loads.
The contract of each is the comment at the top of its file.

| Need                                                                            | Use                                                           | File in `shared/js/`     |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------- | ------------------------ |
| Set up markup, now and whenever it arrives                                      | `uiInit(selector, setup)`, `.ready`, `.scan`                  | `init.js`                |
| Look up a selector read from markup                                             | `uiFind(selector)` (`null` for a bad one)                     | `init.js`                |
| Hide, fold, shake, replay a beat, ask about reduced motion                      | `uiMotion.exit / fold / shake / beat / reduced`               | `motion.js`              |
| Keep a panel on screen or out of a clipping box                                 | `uiFloat.fit / place / follow / escape`                       | `float.js`               |
| Outside click and Escape for a panel or something small open                    | `uiLayer.open / transient / closed`                           | `layer.js`               |
| A field with a floating panel: open, place, its ×, when focus left it, disabled | `uiPicker.open / clearable / left / movedOn / blocked / keep` | `picker.js`              |
| Which sub-menu of the icon rail is a flyout                                     | `uiCollapseSidebar.flyout.open / close / isOpen`              | `collapse-sidebar.js`    |
| A click another script has answered, not to be toggled too                      | `uiToggle.leave(event)`                                       | `toggle.js`              |
| An active option in a list, a debounced server search                           | `uiListbox`                                                   | `listbox.js`             |
| A set of ticked items: range, filter, count, announcement                       | `uiSelection`                                                 | `selection.js`           |
| A native `<dialog>`                                                             | `uiDialog` (never `showModal()` yourself)                     | `dialog.js`              |
| Hold the page still behind something modal                                      | `uiScrollLock`                                                | `scroll-lock.js`         |
| Where focus goes; the rest of the page inert                                    | `uiFocus`                                                     | `focus.js`               |
| Arrow keys, Home and End, type-ahead, right to left                             | `uiKeys.step / edge / move / typeahead`                       | `keys.js`                |
| Was it a finger; did a press land here                                          | `uiPointer.touch(event)`, `.pressedIn(el)`                    | `pointer.js`             |
| Say something to a screen reader; a live channel                                | `uiLive.announce`, `.connect`, `.fill`                        | `live.js`                |
| A request of the script's own                                                   | `uiNet.post`, `.headers`                                      | `net.js`                 |
| Follow the request a click starts                                               | `uiRequests.watch`                                            | `requests.js`            |
| Follow a form reset; what counts as unsaved                                     | `uiReset`, `uiUnsaved`                                        | `form-reset`, `unsaved`  |
| Drag to reorder; swipe                                                          | `uiDrag`, `uiSwipe`                                           | `drag.js`, `swipe.js`    |
| Scroll boxes and their edge fades                                               | `uiScroll`                                                    | `scroll.js`              |
| Fill `{key}` in words or a URL; numbers; clamp; pad                             | `uiFormat.fill / url / number / clamp / pad`                  | `format.js`              |
| Picked files; suggestions at the caret                                          | `uiFiles`, `uiSuggest`                                        | `files.js`, `suggest.js` |

Behaviour that markup asks for needs no script of yours: `data-toggle` (with `data-toggle-class` for what is always
visible at wider widths: `hidden` would still be on it after a resize), `data-dismiss`, `data-copy`, `data-confirm`,
`data-tip`, `data-toast-open` / `data-toast-on`, `data-show-when`, `data-print-page`, `data-pause`, `data-filter-scope`.

**Never:**

- Build markup in a script, or put pushed or typed text in as HTML. Clone the template and fill it with `textContent`; a
  pushed address must be http(s) (`uiLive.fill` does both).
- Write a regex lookbehind, or syntax newer than the floor: one parse error takes the whole bundle down.
- Read `event.pointerType` in a click handler (Safari sends none, WebKit says "mouse" for a tap), or trust
  `relatedTarget` to say where focus went (Safari does not focus a pressed button).
- Toggle `animation-name` to measure: it restarts the animation. `offsetWidth` ignores transforms.
- Write a measured size from a tiny box (Chrome shrinks the page to 1×1 for a full-page screenshot), or inside its own
  `ResizeObserver` callback: write one frame later, and only on a change.
- Re-apply page-level state (an open tab, a scroll place) in a `rapid:swapped` listener: set up what arrived, no more.
- Make a live region, write into the toast region, set `overflow` on the page, or read `document.cookie` for the token.
- Confirm or submit on a held key (`event.repeat`), act on a key during IME composition, or open a list because a script
  moved focus there.
- Hang an action on a dialog's `close` event: a background tab may never fire it. Act on the press.
- Submit a value the server rendered. Setup is quiet: it fires no `change` and posts nothing.
- Claim a request started on click: wait for `rapid:request` (a click may be cancelled, or no runtime may be there).
- Use `rapid.swap` for a preview that follows typing: each swap is a View Transition, which freezes the page. Use
  `uiNet`.

Events are named `<component>:<verb>`, bubble, fire once per change, and are documented in the script's header with
`@event` / `@listens` lines, which the reference reads (`examples/docs/js-hooks.ts` has the form). Write event and
`data-*` names as literals: the reference lists them by reading the source.

The `shared/js` helpers are always there, so no `?.` on them; `window.rapid`, and another component's global in a custom
build, may be absent, so they keep one. A script's size counts only as gzip of `dist/ui.js`: a shared helper saves
bytes, golfing a file does not.

## Layouts

A layout is a frame: chrome and typed `Html` slots, never content (`layouts/<name>/`, exported from `layouts/mod.ts`).
What each does at each width is the table in `docs/UI-Layouts.md`.

- The content region always has a stable id (`contentId`, default `main-content`). Sizes are the `--layout-*` tokens.
- `asRapidLayout()` turns any frame into `ui.layout`; a route's `layoutData` arrives as `data.page`.
- `--scroll-padding-top` is the offset under a sticky header, measured by `header-offset.js`; `--layout-header-room` is
  the room the header takes at the top of the page. They are two things: a full-height block subtracts the second.
- The phone tab bar is one piece, `layouts/tab-bar.{ts,css}`, for the rail and the sidebar layout.
- A bottom-fixed element clears `--layout-tabbar-height` and the safe area (`@mixin fixed-corner`).

## Adding a component or a layout

1. `components/<name>/<name>.ts`, `.css` and, if it behaves, `.js`. A class in `shared.css` is credited to the component
   whose name its block starts with (`examples/docs/css-hooks.ts`).
2. `deno.json` `exports` and an import in `styles/index.css` (`test-templates.ts` checks both).
3. `examples/shared/catalogue/<name>.ts` (`entry(routes, state)`), joined in `examples/shared/catalogue.ts` (the import,
   `GROUP_OF`, `splitEntries`): a case for every exported function, every value of every variant, size, tone or status
   union, and every state worth seeing. A case that posts passes `csrfToken: routes.csrfToken`. On the static site a
   `<template data-demo-fragment>` answers instead of a server: the `data-demo-*` attributes are described above
   `demoHarnessJs` in `examples/pages/site/assets.ts`; the app's real routes are in `examples/app/app.ts` (`DemoRoutes`
   in `examples/shared/data.ts`). A new catalogue group also joins the matrix in `ci.yml`.
4. `examples/docs/usage/<name>.ts`, joined in `examples/docs/usage.ts` (the import and the list): one to three real call
   sites.
5. `examples/pages/site/nav.ts`: an entry in `COMPONENTS` (label, icon, blurb) and one place in `COMPONENT_TREE`. That
   file is the inventory; its groups are not the catalogue's.
6. The tables that apply. In `test-templates.ts`: field contract (`review3Fields`), `translated()` for labels. In
   `examples/tests/catalogue/`: `resetContract` (`forms.ts`), inline whitespace (`coverage.ts`), `decidedTouch`
   (`styles.ts`, its exemptions), a row in `OPEN_PANELS` (`open-panels.ts`) for a new kind of panel. In
   `styles/reset.css`: the reduced-motion list.
7. The guide: a section on its group's page, `docs/UI-Components-<Group>.md` (charts: `docs/UI-Charts.md`), and a line
   in the index `docs/UI-Components.md` that repeats the blurb. The block `decidedDocs` prints the exact heading and
   line. A new guide also needs a place in `scripts/wiki-sync.ts`.
8. Behaviour checks in `examples/tests/catalogue/`: a function exported from the file that fits what it checks and named
   in `R3_BLOCKS` (`blocks.ts`), which opens the component's page with `r3At` (touch, right to left, reduced motion,
   print and no script are its options).
9. `deno task docs`, then the visual baseline ("Tests").

`status-mark` is a small one to copy: its stylesheet, script, catalogue and usage files are all separate.

Cases and usage examples render the same bytes every day: pass `today`, use drawn or local pictures, no clock, no
random, no other host. A control in a case does something when it is pressed. `cat-<component>` is the page section's
own id: name a case's element something else. A case whose panel stands open needs `.cat-room--lg`, or it covers the
next case.

An option added to an existing component defaults to off and leaves the markup without it byte for byte as it was. A
layout skips 3, 5 and 7: it is exported from `layouts/mod.ts` too, and goes in `LAYOUT_INFO` (`site/nav.ts`), `BANDS`
(`site/pages.ts`), `examples/shared/layout-samples.ts`, the list in `test-layouts.ts` and `docs/UI-Layouts.md`.

**A rename deletes the old name everywhere**, with no alias, and adds a row to `docs/UI-Upgrading.md` (component, old,
new), under the kind of name it is.

## The demo site and the example app

- `demo/` is build output, ignored by git and safe to delete. Never edit it. Never delete `examples/`: it is the
  regression suite, and none of it is published.
- `examples/pages/build-demo.ts` writes the site; `demo/pages.json` lists every page and the suites read it.
- **Navigation is the collapsible sidebar plus one ⌘K `Command` palette per page**, both made from `site/nav.ts` and
  listing the same pages. The header holds no links, only the palette's button and the display controls. No breadcrumb.
- A component page runs: On this page, Usage, Props, Examples, Hooks. Props are parsed from the committed reference
  page, so run `deno task docs` first when props change.
- `examples/app/` is a real rAPId app wearing the library, with `csrf()` on. Cases, data and layout samples are shared:
  the static pages pass inert routes, the app passes real ones (`DemoRoutes`). A new posting case works in both.
- `examples/themes/`: five sample themes (admin, console, ledger, portal, sunset).

## Tests

`deno task test` runs the build, the demos and every suite. Each runs alone after `deno task build` and
`deno task build:demos`.

| Task             | What it holds                                                                                |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `test:contract`  | rAPId's hooks. No browser.                                                                   |
| `test:templates` | Rendered markup, the bundle, CSS rules, names, labels, registration, docs. No browser.       |
| `test:catalogue` | Coverage, every component page, behaviour, axe, forced colours, right to left, print, touch. |
| `test:layouts`   | Every frame at six widths.                                                                   |
| `test:all`       | Every page: errors, overflow, dark mode, navigation, no visible native `<select>`.           |
| `test:admin`     | The admin pages, and a walk that presses every button (`deadControls`).                      |
| `test:app`       | The example app against a real server.                                                       |
| `test:visual`    | Every page at 1440 and 375, light and dark, against `visual-baseline.json`.                  |
| `test:engines`   | A smoke pass in WebKit and Firefox. Not in `test`.                                           |

- `test-catalogue.ts` is the runner; its checks are in `examples/tests/catalogue/`, by what they check. No file there
  passes 3,000 lines, and a block that is not in `blocks.ts` fails `test:templates`.
- `test:engines` needs `engines:install` once. On macOS run `ENGINES=webkit`; Firefox is CI's.
- `CATALOGUE_BLOCK=<name>` runs one block, `CATALOGUE_GROUPS=forms,data` some groups, `VISUAL_PAGES=…` some pages,
  `TEST_CONCURRENCY=1` one page at a time. The catalogue's named blocks run side by side: `TEST_BLOCK_LANES=1` runs them
  in order, `TEST_TIMINGS=1` prints each one's time, and the last line counts the checks that ran. `HERMETIC=1` blocks
  other hosts, as CI does; `CHROME_PATH` names the browser. `deno task perf` measures sizes and load times.
- Every behaviour you add or fix gets a check that fails without it: run it against the old code. A check that passes
  when nothing happened is not a check, so assert the precondition too.
- Assert what the browser computed (a style, a position, a count), not only that a class or attribute changed.
- When a check fails, read the check and the change before touching either. Never delete one to make it pass.
- Simulated events carry exactly what the runtime sends. Mouse behaviour uses real input; touch uses
  `Input.dispatchTouchEvent`, since DOM events and synthesised gestures do not pan.
- **An intended visual change updates the baseline in the same pull request.** The committed hashes are CI's Linux
  Chrome: take them from the `VISUAL-HASH` lines of the CI log, and never commit another platform's. A new page, or a
  platform with no baseline, passes with a note; a new page's hash is in `.test-output/visual/current.json` of a Linux
  run. A page nobody touched that drifts the same way on every run has a stale hash: look at the screenshot, then update
  it.
- Fix the cause of an axe finding. `axe-allowlist.json` holds only what the scanner gets wrong, each with its reason and
  an owner (two today: the lightbox caption on its backdrop, the editor's suggestion lists). Panels are also scanned
  open (`decidedOpenPanels`): a serious finding fails the suite (`OPEN_PANEL_AXE_ENFORCE`). Scroll-shadow gradients are
  switched off during every scan, because axe skips contrast for text over a gradient.

Harness facts:

- A state that lasts a moment (a shake, an upload bar, a busy button) is read with `record()`, never after a fixed wait:
  on a busy machine it is over before the question arrives. `steadyClick`, `atRest` and `flick` are there for the same
  reason.
- Each lane has a Chrome of its own, and each tab a context of its own. Focus emulation goes through
  `page.emulateFocusedPage(true)`: a second CDP session for it loses `emulateMediaType("print")` at the next load.
- A click during a View Transition is swallowed: await `document.activeViewTransition?.finished` after a swap.
- Smooth scrolling runs while something has focus: scroll with `behavior: "instant"` before a click at coordinates.
- `file://` pages share one `localStorage`: use `isolatedPage()`. A parallel tab is in the background: `:focus-visible`
  needs `Emulation.setFocusEmulationEnabled`.
- `uiInit` runs after a suite's first read, and an exit animation keeps a panel visible: wait for the state.
- A visually hidden radio is not clickable for Puppeteer: use a DOM click. `clip` is in page coordinates.
- `uiLive` joins messages said in one beat: compare with `endsWith`, never `===`.
- Launch only through `examples/tests/browser.ts`, and close what you launch in a `finally`.

## Build, runtimes, packages

- Tooling is TypeScript on Deno, Node 22 or later (`tsx`) and Bun, with the same bytes from all three. No `Deno.*`,
  `process.*` or `Bun.*`: use `@tundralibs/compat`. Bare specifiers only, in `deno.json` `imports` and `package.json`. A
  new task goes in `deno.json` and, as `x` and `bun:x`, in `package.json`. Only `fmt`, `lint`, `check` and `docs` need
  Deno.
- `esbuild` and `playwright-core` are pinned exactly: the first decides the bytes, the second its browser builds.
- `deno task build` writes `dist/` (ignored) and `version.ts` (committed, never edited): the CDN addresses and the hash
  of each file. Commit it with the change that moved it. No version goes in the bundle's banner: the release bumps the
  version without rebuilding.
- `deno task docs` writes `docs/reference/`, `docs/Reference.md` and the HTML in `docs/UI-Recipes.md`: run it after a
  change to a prop, a class or a script, read the diff, commit it. Guides are written by hand, and `deno task check`
  compiles their `ts` blocks (`<!-- snippet: skip, why -->` opts one out). `docs/` is the source of the wiki. A new
  shared script or stylesheet joins "Custom builds" in Getting Started.
- **JSR** carries the templates, sources and `dist/`; **npm** carries `dist/` only, for jsDelivr. A file a rAPId app
  imports is in `deno.json` `exports`. `shared/pause.ts`, `shared/pad.ts`, `shared/clear.ts`, `shared/inline.ts`,
  `shared/liquid.ts` and `layouts/header.ts` are internal.
- `createCoreTemplate` loads rAPId's runtime before `ui.js`, everything `defer`. A page feature that needs one dialog or
  region per page is an option there, off by default unless every page needs it.
- `package-lock.json` and `bun.lock` are committed and written by a full `npm install` / `bun install`, never with
  `--package-lock-only` or `--lockfile-only`, which guess addresses and leave out hashes.
- Both `@jsr` and `@tundralibs` point at JSR in `.npmrc`; `publishConfig` is what keeps `npm publish` on npmjs.org.
- `deno.json` has four `exclude` arrays. Edit it by parsing the JSON. `minimumDependencyAge.exclude` lists the whole
  `@tundralibs` scope and `scripts/bump-rapid.ts` rewrites it. Keep `_archive/` ignored: it exists in the owner's
  checkout.
- rAPId is a caret range (Deno's `jsr:` grammar has no `>=`). `rapid-bump.yml` raises it when the full suite passes;
  when the suite fails, fix the library, not the pin. Something rAPId lacks is a request to rAPId, not private wiring
  here.

## Releases and CI

- `main` is protected: a pull request, resolved threads and these checks, whose job names must not change: "Format,
  lint, type-check, publish dry-run", "Dependency audit (high+)", "Browser suites (deno)" (which waits for the engines
  job) and "Visual baselines". Node, Bun and the rAPId canary run weekly (`health.yml`), which files a `ci-health`
  issue.
- release-please owns the version and `CHANGELOG.md`: never edit either. Conventional commits decide: `feat`, `fix`,
  `perf`, `refactor` and `docs` are listed; `chore`, `test` and `ci` are not. `!` marks a breaking change. It rewrites
  its pull request only when the notes change, so update that branch after a `chore` or `ci` commit to a file it also
  edits. Merging it publishes npm, then JSR (`.github/RELEASING.md`).

## Working here

- Branch and open a pull request. Commit, push and open one only when asked.
- This repository is public. Name no downstream app, private project, person or local path in a file, a sample, a test
  name, a commit or a pull request: write "a downstream app", and use Acme and `.test` hosts in sample data.
- Before you hand over: `deno fmt`, `deno lint`, `deno task check`, `deno task build`, `deno task build:demos`,
  `deno task test:templates`, and the suites your change touches (tokens, a theme or the page chrome: `test:all`, since
  some bugs show under one theme only).
- Verify a claim in the code before you act on it, and measure before you call something slow or unused: "dead" CSS is a
  claim about the cascade, proven element by element.
- **Never end a process by name or pattern**, in a test, a script or a shell. Find the browser your own run started by
  its temporary profile, and end only that process id.
- A probe run with `deno` inside a worktree uses `--no-lock`, or it rewrites `deno.lock`. Nothing temporary stays in the
  repository, and no private path, address or name goes into it.
- Ask before you drop an ignore rule, download a browser or bring in a dependency.
- Several builders at once: give each its own worktree and check what it was cut from; one owner per shared file or
  helper; say the expected cost first. Registries conflict on every merge, so keep both sides and read the ones with a
  changed base; never `merge=union`. Run the full browser suites once, after the merge, and review the merged change: no
  single builder can see a clash between two.

## Decisions not to reopen

The owner settled these. Do not propose the alternative unless they raise it.

- **One CSS file and one JS file ship today.** The owner is weighing a split: do not start one or propose another; ask.
- **No utility classes** beyond the ten. **Delete, do not deprecate**: no alias for a renamed name.
- **Every dropdown a person sees is the kit's `Select`**, never a native `<select>`. A `Select` and a `Dropdown` are
  searchable by default.
- **ApexCharts only**, no wrapper over a second engine. **No flag artwork** (`SelectOption.lead` is the hook), no brand
  logos, no bundled fonts.
- **Toasts need no script API.** Markup and events do it (`data-toast-open`, `ToastTemplate({ on })`); there is no
  `uiToast`.
- **An action strip under a tip takes two Escapes to fold**: each Escape closes the top thing.
- **A notice carried across a redirect is the app's to show** (`view.notice`); the kit only toasts it on a swap.
- **Kanban and Sortable always show move buttons** besides the drag; an app may turn them off.
- **Dates are typed, `dd/mm/yyyy` by default**; weeks, months, years and the server-driven calendar are picked.
- **On touch, small buttons keep their look** (the press area is invisible); only the rating stars are drawn larger.
- **A dialog opens on its first field** when that field is in view, except on touch; never on a table's checkbox.
- The admin demo's dark sidebar in light mode is intended.
- **Dark flash**: a stored theme can flash for one frame. The fix is `data-theme` rendered by the server, the app's job.
- **Width animations that stay**: the segmented thumb, the tabs underline, the native progress bar and the status island
  (a scale would stretch their ends or text). A ripple grows from `scale(0)`: it starts at a point.
- **Accepted costs**: while rows are selected the bulk bar covers the sort links; a toast above a modal is seen but not
  clickable.
- **Not taken**: per-component bundles, generated registries, a measuring Breadcrumb, `:dir()`, moving Explorer items by
  drag and drop, scroll-to-load pages in a Combobox (until a screen needs browsing rather than search).

## Where things are

| Path                                 | What                                                                    |
| ------------------------------------ | ----------------------------------------------------------------------- |
| `components/`, `layouts/`, `shared/` | The published sources; `shared/js/` holds the script helpers            |
| `styles/`, `tokens/`                 | The bundle's entry, shared looks, mixins, motion, print; the token list |
| `templates/`, `assets.ts`            | The rAPId shell, frame and error pages; copying the bundle into an app  |
| `scripts/`                           | Build, docs, manifest, wiki, rAPId bump                                 |
| `examples/`                          | Catalogue, usage, recipes, demo builders, example app, themes, tests    |
| `docs/UI-*.md`                       | The guides; `UI-Components.md` is the index of the components' pages    |
| `docs/reference/`                    | Generated: every export, class hook, attribute and event                |
| `packages/rapid` in TundraLibs       | rAPId's source, the truth behind the contract                           |
