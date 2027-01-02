# Theming

This library builds **the base**: token-driven structural CSS, a behaviour script and a template per component. A theme
is a downstream consumer — one stylesheet loaded after the bundle that overrides tokens (and, if it wants, adds its own
partials). No base file is ever edited.

---

## TL;DR

- Override tokens on `:root` in a second stylesheet. Include **both dark blocks** or dark mode silently stops working
  for your palette.
- Your CSS is unlayered, so it wins over everything in the bundle without `!important` or specificity games.
- A component's structural CSS never contains a literal colour, size, shadow or font — only `var(--token)` — which is
  why swapping the theme file is enough.
- Custom partials (your own markup + CSS + JS) sit alongside base components; key your JS off `data-*` attributes and
  they cannot collide.
- `examples/themes/` has five worked themes (admin, console, ledger, portal, sunset); the catalogue's theme switcher
  loads them live.

---

## A theme file

```css
/* acme.css — loaded after ui.css */
:root {
  --color-accent: #2563eb;
  --color-accent-strong: #1d4ed8;
  --color-accent-contrast: #ffffff;
  --color-accent-inverse: #93c5fd;
  --font-family-display: "Space Grotesk", var(--font-family-base);
  --radius-md: 6px;
}

/* Dark mode: both blocks, identical values — the system preference and an
   explicit choice must each win in their own direction. Screen only:
   paper gets the light palette. */
@media screen and (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-theme-default="light"]) {
    --color-accent: #60a5fa;
    --color-accent-contrast: #0b1220;
  }
}
@media screen {
  :root[data-theme="dark"],
  :root[data-theme-default="dark"]:not([data-theme="light"]) {
    --color-accent: #60a5fa;
    --color-accent-contrast: #0b1220;
  }
}
```

Every shipped theme sets the full colour set — palette, status colours, contrasts, borders, surfaces — for both modes.
Copying only the light `:root` is the classic mistake: the toggle then flips the attribute and nothing changes.

---

## Tokens

All in `tokens/default.css`, on `:root` (but `--color-hover` and `--color-icon-tile`, unset by default), dark variants
in the two blocks described above.

**Colour**

- Ink and accent: `--color-primary`, `--color-primary-strong`, `--color-primary-contrast` (primary is _ink_ —
  near-black, near-white in dark); `--color-accent`, `--color-accent-strong`, `--color-accent-contrast`,
  `--color-accent-inverse` (the hue); `--color-secondary`, `--color-secondary-strong`, `--color-secondary-contrast`.
- Surfaces: `--color-canvas` (page ground), `--color-surface` (card ground), `--color-surface-alt`,
  `--color-surface-sunken`, `--color-surface-inverse`, `--color-overlay`. At night `--color-surface-sunken` is expected
  to sit a step _above_ the canvas (lighter), as the default palette's does: the quiet fills that use it (subtle
  buttons, the neutral alert) vanish on a sunken that steps down.
- Hover: `--color-hover`, the ground of everything plain under the pointer: a row, an option, a menu link, a calendar
  day, an outline or ghost button. It is unset by default: a hover takes the surrounding sunken surface, so a region
  that sets `--color-surface-sunken` for itself (a sidebar that stays dark) needs nothing more. Set it on `:root` or on
  a region to change the hover ground there. A ghost button on a hovered table or list row takes `--color-border`
  instead, because the row is in the hover ground already. Filled controls (a primary, accent, danger or subtle button)
  keep hover colours of their own.
- Icon tiles: `--color-icon-tile`, the ground of the tile behind an icon in `Stat`, `FeatureGrid`, `Explorer` and an
  inline `Empty`. It is unset by default: a tile takes the sunken surface, and inside `[data-ground="inverse"]` a 16%
  tint of the text colour. Tiles in a status tone keep that tone's soft colour.
- The small discs that must show whatever the theme does have knobs of their own, `--compare-table-mark-ground` and
  `--timeline-marker-ground` (default: an 8% tint of the text colour).
- Text: `--color-text`, `--color-text-muted`, `--color-text-subtle` (the lightest legal text, ≥ 4.5:1),
  `--color-text-inverse`, `--color-disabled`, `--color-disabled-text`.
- Borders: `--color-border`, `--color-border-subtle`, `--color-border-strong`, `--color-border-control` (form-control
  outline, ≥ 3:1).
- Status, each with `-contrast`, `-soft` and `-soft-text`: `--color-success`, `--color-warning`, `--color-danger`,
  `--color-info`.
- Status on an inverse ground: `--color-success-on-inverse`, `--color-warning-on-inverse`, `--color-danger-on-inverse`,
  `--color-info-on-inverse`. Inside a `[data-ground="inverse"]` band (the inverse Hero, Section and SiteFooter, the
  AuthLayout narrative) the status colours take these, the `-soft` grounds become a tint of them in the band with them
  as the `-soft-text`, and a status fill takes the band's ground as its text, so an error message or a danger button
  keeps 4.5:1 there. The defaults are light tones (the band is dark in light mode) and dark tones in the two dark
  blocks. A theme whose inverse ground is not near-black (light mode) or near-white (dark mode) sets its own and checks
  them against that ground.
- The attribute works on any element that paints `var(--color-surface)`; around it, `:root` holds the page's values, so
  a Navbar, a layout header or a Sidebar (`attrs: { "data-ground": "inverse" }`) needs no band. What floats over the
  page from inside it (a dropdown, popover, picker or list panel, a context menu, a rail's flyout, a modal, a sheet, a
  toast) is a surface of its own and keeps the page's palette (`--page-<token>`, read-only copies on `:root`); what
  stays in flow, an inline date picker or a phone menu, belongs to the band. A theme overrides its tokens on `:root` as
  ever and both follow; tokens overridden on a region further down do not reach a panel in an inverse band inside it.
- Media: `--color-media-scrim`, `--color-on-media` (text over images; fixed in both modes).
- `--shadow-color` — an RGB triplet feeding the shadows.

**Type**: `--font-family-base`, `--font-family-display` (headings), `--font-family-mono`; sizes `--font-size-2xs … 4xl`
and `-base`; weights `--font-weight-normal|medium|semibold|bold`; `--line-height-tight|base|relaxed`;
`--letter-spacing-tighter|tight|caps`. The base stack names Instrument Sans / JetBrains Mono with system fallbacks and
does not bundle the fonts — add a font link if you want them.

**Space and shape**: `--space-0 … 16`; `--radius-sm|md|lg|full`; `--border-width`, `--border-width-thick`;
`--shadow-sm|md|lg|xl`, `--shadow-inset-top`; `--control-height-sm|md|lg` (30/36/44 — inputs and buttons align because
heights are fixed, not padding-derived); `--container-max-width`.

**Touch**: on a coarse pointer (a phone, a tablet) `--control-height-md-base` takes the 44px of
`--control-height-lg-base`, so every default-size control is a 44px target; density still scales it, and a theme that
sets `--control-height-md-base` itself keeps its own value. `--field-font-size-min` is 16px there too (0 otherwise), so
a phone never zooms the page in on a focused field.

What the kit keeps on a touch screen: a control takes a press over 44px of its height, or as much of it as its
neighbours leave, and is at least 24px wide; two press areas do not overlap. A mouse layout does not change by a pixel,
because every one of these rules sits under `@media (pointer: coarse)`.

- Default-size controls, rows to pick (list options, menu rows, tree links) and what is packed (calendar days, stars,
  colour presets, editor tools) are drawn that size.
- Small buttons, small pickers and the small icon buttons (a dialog's or a toast's ×, a chip's remove, the CodeBlock
  copy) keep their look and their row its height: an invisible area around them takes the press. The area reaches up to
  44px and stops half-way to a neighbour, so it is less where controls stand close: a table's rows, lines of buttons
  that wrap, the tokens of a multi Combobox.
- A plain small `Input` has no such area (an `<input>` cannot hold one). Browsers give a near miss to the field.

To keep it in a theme, size controls through `--control-height-*-base`, not with a height of your own, and leave
`--control-height-lg-base` at 44px or more: it is the size of a press area. Where your own CSS puts small buttons closer
than the kit does, tell the row half its gap, and the areas stop there:

```css
.acme-actions {
  gap: var(--space-1);
  --press-room-inline: calc(var(--space-1) / 2); /* sideways */
  --press-room-block: calc(var(--space-1) / 2); /* up and down, when the row wraps */
}
```

A control that stands alone can be given more: `--press-room-inline: 44px` makes a small icon button's area 44px wide.

**Closed picker fields**: a Select, a Combobox and the date, month, time and colour pickers share one field, beside an
`Input` without a step: a lead (flag, tone dot, avatar, swatch), the value, its × and a glyph. `--field-glyph-size`
(15px) is the glyph; the pickers' roots set `--field-height`, `--field-inset`, `--field-radius`, `--field-font-size` and
`--field-lead-size` for their size, so a rule on `.combobox` or `.datepicker` retunes one of them.

**Density**: the three control heights are `calc(var(--control-height-<size>-base) * var(--density))` — bases of
30/36/44px and a factor of `1` on `:root`. Put `data-density="compact"` (0.85 — a 36px control becomes 30.6px) or
`data-density="comfortable"` (1.15) on `<html>`, `<body>` or any region to retune every button, input, select and
segmented control inside it, and with them every row that reads as a control: list options, command results, menu, tree
and list-group rows, time slots, Transfer rows, tabs, pagination and navbar links. `data-density="default"` resets a
nested region. A theme retunes the `-base` sizes (density keeps working) or sets a height outright (that height opts out
of the factor). Setting `--density` on a region of your own is not enough on its own: a custom property resolves its
`var()`s where it is declared, so re-derive the three heights in that rule the way `[data-density]` does in
`styles/base.css`. Nothing else reads the factor — spacing and type stay put, so a compact table is still readable. A
row of your own follows with
`padding-block: calc(var(--space-2) + (var(--control-height-md) - var(--control-height-md-base)) / 2)`: the padding you
want at the default density, plus half of what the field beside it gained. On a touch screen the kit's rows stay at
least 44px at every density.

**Focus**: `--ring-color`, `--ring-width`, `--ring-offset` — every focus ring reads these, so set them (on `:root`, or
on a region to retint the rings inside it). Two more offsets are for a ring that sits elsewhere: `--ring-offset-inset`
(inside the box, for a control its container would clip) and `--ring-offset-tight` (1px, for a small control).
`--focus-ring-color|width|offset` are kept as read-only aliases for code that reads them; setting one changes no ring.

**Motion and stacking**: `--duration-fast|base|slow|enter|exit` and `--ease-out|exit|in|in-out|spring|settle|drawer`,
`--duration-settle`, `--duration-spin` (one turn of a spinner); the `--transition-fast|base|slow` shorthands are built
from them. `--origin-start` / `--origin-end` are the side a panel grows from (left and right, swapped right to left).
`--z-dropdown|sticky|popover|overlay|modal|toast`. See [Motion](#motion) below.

**State**: `--disabled-opacity` (0.5) is how far a disabled part fades where a colour cannot say it: a drawn box (a
checkbox, a switch), or text that is muted already (a tab, an editor tool).

**Layout**: `--layout-max-width`, `--layout-measure`, `--layout-focus-width`, `--layout-sidebar-width`,
`--layout-rail-width`, `--layout-aside-width`, `--layout-pane-width`, `--layout-gutter`, `--scroll-padding-top` (the
room kept under a sticky header; `header-offset.js` measures the header and writes the real height over it, unless
something set the property on `<html>` itself).

**Charts**: `--apx-accent`, `--apx-fore`, `--apx-grid`, `--apx-surface`, `--apx-series-1 … 6` — see
[Charts](./UI-Charts.md).

Some components expose their own knobs, documented on their reference page (for example `--data-table-max-height` on the
scroll classes). A few a theme often reaches for:

- `--hero-backdrop`, `--section-backdrop` (default `none`): an image layer — a gradient, a glow — painted over the
  band's ground colour. The ground (`--hero-ground`, `--section-ground`) stays a plain colour, and that colour is what
  the inverse tones (text, borders, buttons) are mixed against, so keep it close to the backdrop's average. The accent
  Hero paints its own wash and has no backdrop.
- `--data-table-shadow` (default `none`): a shadow on the table frame, `var(--shadow-sm)` for the card look. A flush
  table and the phone cards layout draw none.
- `--file-input-preview-ground` (default `--color-border-control`): what a `FileInput` image preview is shown on.
- `--alert-edge-width` (default `--border-width-thick`): the alert's coloured side edge; `0` drops it.

---

## Why it works: cascade layers

`ui.css` declares `@layer tokens, reset, base, layouts, components, utilities, print;` and keeps every rule inside those
layers. CSS written outside any layer beats every layered rule regardless of selector specificity. So a theme's plain
`:root { … }` overrides tokens, and a theme's `.card { … }` — should it ever want to go beyond tokens — overrides the
base's `.card` too, with no `!important`.

If your theme itself wants layers, declare them after the bundle's; an unlayered rule still wins over both.

The one exception is the handful of page-level declarations everything inherits from —
`html { font-family;
line-height }`, `body { margin; min-height; font-size; color; background }` and `color-scheme`
(`styles/page.css`). They are **unlayered**, because a host that injects its own unlayered page defaults (an embedding
frame, a preview iframe, a CMS: `body { font: 14px system-ui; color: #000; background: #fff }`) would otherwise beat a
layered reset — black text on a dark theme's cards and the system font instead of yours. They use plain `html` / `body`
selectors, so they compete on the host's terms (the later stylesheet wins) and a theme's own `body { … }`, loaded after
`ui.css`, still overrides them. Do not restate them in a theme to "fix" a host; load `ui.css` after the host's styles.

---

## Names you can rely on

The same thing has the same name in every component, so a selector can be guessed before it is looked up. New components
follow these rules, and `examples/tests/test-templates.ts` holds them.

| What                                      | How it is written                      | Example                                           |
| ----------------------------------------- | -------------------------------------- | ------------------------------------------------- |
| A component's main class                  | its folder's name                      | `.datepicker`, `.data-table`                      |
| A state that changes while the page is up | `.is-<state>` on the element in it     | `.combobox.is-open`, `.kanban__card.is-dragging`  |
| A choice made when the markup is rendered | a `--modifier`                         | `.card--elevated`, `.input--sm`                   |
| Disabled                                  | `--disabled`, beside the native state  | `.transfer--disabled`, `.color-picker--disabled`  |
| A state ARIA already has                  | the attribute, always present          | `[aria-expanded="true"]`, `[aria-current="page"]` |
| A value or a setting for the script       | `data-*`, never a bare state           | `data-toast-duration="4000"`                      |
| A component's own custom property         | `--<component>-<thing>`, words in full | `--color-picker-preset`, `--segmented-padding`    |

- States: `is-open`, `is-dragging`, `is-closing` (the exit animation is running). Write the component's class with it,
  `.datepicker.is-open`: `.is-open` alone matches every open thing on the page. While a card or a list item is dragged
  `<html>` may carry the class too.
- ARIA: `aria-expanded`, `aria-selected`, `aria-current`, `aria-pressed`, `aria-busy` and `aria-invalid` are the hook
  where a component sets them. A native `<details>` or `<dialog>` has its own `[open]`.
- Older marks that are still attributes keep their names: the keyboard-lifted item (`data-kanban-lifted`,
  `data-sortable-lifted`), the form's `data-dirty` and `data-saving`, a region's `data-busy`.
- Main classes: six components have a shorter class than their folder, kept because apps and themes already use them:
  `.btn` (button), `.bell` (notification-bell), `.kbd` (the keycap in shortcuts), `.uptime` (uptime-bar), `.heatmap`
  (activity-heatmap) and `.like` (like-button). There will be no seventh.
- Custom properties: an effect is its own block, so its knobs start with the effect's name (`--beam-*`, `--shimmer-*`,
  `--decode-color`).

### Script globals

A component script that offers functions puts them on one global, `ui` plus the component's name: `uiStatusIsland.show`,
`uiLiquidGauge.set`, `uiConsent.get`, `uiNotificationBell.set`, `uiStreamingText.append`, `uiStatusMark.draw`, or the
name of the template it serves, `uiConfirmModal.ask`. A shared helper is `ui` plus its file's name in `shared/js/`
(`uiLive`, `uiMotion`).

---

## Custom partials

Anything the base does not cover you build yourself, three rules apart:

1. Markup and CSS are yours; the class vocabulary is yours (prefix it — `.acme-masthead`). Keep it unlayered and it
   overrides nothing by accident and everything on purpose.
2. Reuse the shared behaviours instead of re-solving them: `[data-toggle="#id"]` / `[data-toggle-class]` for show/hide,
   `[data-dismiss]` for close buttons, `[data-theme-toggle]` / `[data-theme-set]`, the filter scope
   (`[data-filter-scope]`, `[data-table-search]`, `[data-table-filter]`, `[data-filter-item]`, `[data-filter-group]`,
   `[data-filter-heading]`), `[data-view-target]`, `[data-show-when]` / `[data-show-unless]` for parts of a form shown
   by another control's value, `[data-print-page]` for a print button.
3. For rAPId, write templates the same way the base does — `html` / `template()` from `@tundralibs/rapid/ui`, `raw()`
   never on caller data — and compose base components inside them. Every base component is a plain exported function you
   can wrap.

The admin sample (`examples/themes/admin.css` + `examples/pages/build-admin-theme.ts`) is the worked example: a dark
sidebar in light mode, stat chips, invoice totals — all partials, no base edits.

---

## Dark mode

`shared/js/theme-toggle.js` flips `document.documentElement.dataset.theme` on any `[data-theme-toggle]` click and
persists it in `localStorage`. It runs after first paint, so a stored dark preference can flash light for one frame; the
CSP-clean fix is to set `data-theme` server-side from a cookie — a rAPId app's job, not the library's.

Who decides, in order: an explicit `data-theme` on `<html>` (the person's choice — rendered by the server or stored by
the toggle), then **`data-theme-default`** on `<html>` (the site's default for someone who has not chosen), then the
system's `prefers-color-scheme`. The tokens honour that order in CSS, so `<html data-theme-default="dark">` paints dark
with no script and no flash, and the toggle reads the same order, so its first click always flips what is on screen. The
default is never stored. `createCoreTemplate({ htmlAttrs: { "data-theme-default": "dark" } })` renders it in a rAPId
app. `color-scheme` follows too, so native controls and scrollbars match the palette.

`ThemeToggle()` is the button: a moon while the page is light, a sun while it is dark, named "Dark mode" with
`aria-pressed` while dark mode is on; `ThemeToggle({ text: true })` shows words that say what a click does ("Dark mode"
/ "Light mode") and carries no `aria-pressed`, since its name changes instead. Any toggle can do the same: the script
keeps `data-theme-current="dark|light"` on every `[data-theme-toggle]` (on load, on a click, on `theme:change`, when a
script writes `data-theme`, and when the system setting changes) and `aria-pressed` on a plain button, and a child
marked `data-theme-when="light"` or `"dark"` shows only in that mode. A toggle whose words change says
`data-theme-toggle="next"`.

**A choice of three.** `data-theme-set="system|light|dark"` picks a mode instead of flipping it: on a button or a menu
item (a click) or a radio (`change`). `system` is a choice like the others: it is stored, and it takes `data-theme` and
the site's `data-theme-default` off `<html>`, now and on later loads, so the page follows the device. Each control shows
the current choice however it was made: a radio is checked, a plain button has `aria-pressed`, a radio menu item its
`aria-checked`. `ThemeChoice({ id })` renders the three as a segmented control.

```html
<button type="button" data-theme-set="light">Light</button>
<button type="button" data-theme-set="dark">Dark</button>
<button type="button" data-theme-set="system">Match my device</button>
```

Every change fires `theme:change` on `<html>`: `detail.theme` is the mode shown (`light` or `dark`), `detail.choice`
what was picked (`system` too). Save `choice`; a server that renders it back puts it in `data-theme`, and for `system`
leaves `data-theme-default` out, so nothing flashes.

The switch cross-fades the page's surfaces by default. `data-theme-transition="wipe"` on the toggle (or on `<html>`, for
every toggle) grows the new palette as a circle from the button instead, over `--theme-wipe-duration` (450ms), through a
View Transition; where View Transitions are missing, under reduced motion, or while a swap's own transition runs, it
falls back to the cross-fade. `"fade"` on one toggle keeps the cross-fade on a page that wipes.

A theme that wants dark mode adds its two dark blocks with the same selectors as `tokens/default.css`, and the same
`screen` condition:

```css
@media screen and (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]):not([data-theme-default="light"]) {
    /* dark palette */
  }
}
@media screen {
  :root[data-theme="dark"],
  :root[data-theme-default="dark"]:not([data-theme="light"]) {
    /* the same dark palette */
  }
}
```

The `screen` condition is what keeps a printout readable. Printers drop backgrounds, so a dark page printed as pale text
on white paper; with both blocks screen-only, paper always gets the light palette, whatever the person picked on screen.
A theme whose dark blocks lack it prints them anyway, and the base's own print rules cannot undo that, because a theme's
unlayered CSS outranks them. See [Printing](./UI-Getting-Started.md#printing).

A theme with no dark blocks is light-only; add `:root { color-scheme: light }` to it so native controls and scrollbars
stay light when the visitor's system is dark (the library's own system-preference rule has no specificity, so that one
line wins).

A dark-first theme (Console) puts its light palette on plain `:root` and its dark palette in
`@media screen { :root:not([data-theme="light"]) { … } }`, which outranks `:root` on screen by specificity: dark unless
someone picks light, and light on paper. Render `data-theme-default="dark"` with it: without it the toggle reads the
system's light preference and its first click is a no-op. Such a theme ignores the device on purpose, so offer Light and
Dark without System on a page that wears it; to follow the device, use the three selectors above.

---

## Motion

Every panel in the kit enters and leaves the same way, and every move is built from the duration and curve tokens, so a
theme retunes the whole feel from the tokens alone — `--duration-enter: 160ms` makes everything snappier,
`--ease-spring: linear` takes the bounce out of the segmented thumb and the tab indicator.

- **Floating panels** (dropdown, popover, select and combobox lists, date and time pickers, the rail flyout) fade and
  rise from their trigger (`ui-float-in`, 220ms, `--ease-out`) and leave the same way, quicker (`ui-float-out`, 150ms,
  `--ease-exit`, which is `--ease-out` by default: a close answers at once rather than easing in). Modal, sheet and
  lightbox scale from 96% with a backdrop fade (`ui-scale-in`); toasts and banners rise in (`ui-rise-in`); a side sheet
  slides in from its edge on `--ease-drawer` (quick off the edge, a long soft landing). The command palette does not
  animate: it is a keyboard tool opened many times a day. A stacked toast region rearranges on `--duration-settle` /
  `--ease-settle` (400ms `ease`, no overshoot); `--ease-spring` is kept for thumbs, ticks and one-off pops.
- **Pressed**: small controls (close buttons, chip remove, segmented options, pagination links, date-picker days and
  arrows, carousel arrows) give under the finger with the `press` mixin (`scale`, so it composes with a translate);
  buttons and toggles scale to 97%. A hold-to-confirm fill is slow while pressed and snaps back in 200ms when released.
- **Leaving is a convention, not a special case.** A component hides a panel with `uiMotion.exit(el, done)`
  (`shared/js/motion.js`): the element gets `.is-closing`, its stylesheet's `.is-closing` rule plays the `*-out`
  keyframes, and `done` runs after `animationend`. Give any custom partial an `.is-closing` rule and the same helper
  animates it out; leave the rule out and it is hidden at once. The generic `[data-toggle]` and `[data-dismiss]`
  behaviours already go through it.
- **Height** (collapsible, accordion) animates the panel's grid row from `0fr` to `1fr`, so nothing is measured.
- **Indicators** (segmented thumb, tabs underline) are one surface that glides to the selected option; the selected
  tab's own border is the fallback until the script has measured.
- **The theme toggle** cross-fades the palette with one beat of colour transitions on the kit's surfaces
  (`html.theme-changing`) — not a View Transition, which would swallow clicks while it runs. An app's own surface joins
  with the `data-theme-fade` attribute or the `.theme-fade` class; anything else switches at once.
- **Pressed** buttons and clickable cards scale to 97%; table rows carry a `view-transition-name` from their key, so a
  sorted table re-orders under rAPId's swap transition instead of cross-fading.
- **Hover lifts** (clickable cards, feature cards, the FAB, rating stars, colour presets, lightbox thumbnails) apply
  only under `(hover: hover) and (pointer: fine)`: a tap on a touch screen leaves `:hover` behind, and a card stayed
  lifted.
- **Reduced motion** means fewer and gentler animations, not none. Under `prefers-reduced-motion`, `styles/reset.css`
  zeroes every transition and animation except the enter and exit of the surfaces it lists, which keep a 150ms fade:
  `styles/motion.css` redefines the shared `ui-*-in|out` keyframes as opacity alone there, so nothing moves and nothing
  flashes in or out either. Spinners keep turning (slowly). A custom partial that uses a shared keyframe and wants the
  fade adds its own `animation-duration` under the same query.

The keyframes live in `styles/motion.css` (`ui-fade-in|out`, `ui-float-in|out`, `ui-float-up-in|out`, `ui-scale-in|out`,
`ui-rise-in`, `ui-sink-out`, `ui-slide-in|out-start|end|bottom`, `ui-reveal`). They animate `transform`; a panel's
static offset (centring, the shift `shared/js/float.js` writes when a panel would leave the viewport) goes on
`translate`, so the two never fight.

## Charts, images, media

Charts follow tokens automatically. Images sit on `--color-surface-alt` until they paint. Text over media uses
`--color-media-scrim` / `--color-on-media`, which do not flip in dark mode — a scrim over a photo should stay a scrim.

---

## Theme builder

`demo/foundations/theme-builder.html` (part of `build:demos`; Foundations › Theme builder in the demo sidebar) is the
quick way to a first theme file. Colour pickers for primary, accent, canvas, surface, text, border and the four status
colours, sliders for the radius (`--radius-md`, small and large derived at 0.55× / 1.55×), the control height
(`--control-height-md`, small and large derived), the base type size and the motion duration (fast/slow/enter/exit
derived), and two font selects — every move is written onto the page through the CSSOM, so a preview made of real
components (buttons, fields, a select, switches, an alert, stats, tabs, a data table) follows it live. "Light palette" /
"Dark palette" picks which palette the colour pickers edit; shape, type and motion are shared. **Export theme.css**
writes only the tokens you changed, as a `:root` block plus the two dark blocks with the exact selectors
`tokens/default.css` uses, ready to load after the bundle; **Copy CSS** puts it on the clipboard. The state lives in
`localStorage` and in the URL hash, so a half-finished theme survives a reload and a link to it can be shared. The page
is a demo, not part of the bundle: its harness script and stylesheet are generated beside it.

---

## Checking a theme

Run the demo site with your stylesheet in the header's theme switch (add it to `THEMES` in
`examples/pages/site/chrome.ts`, and the file to `examples/themes/`) and `deno task test:catalogue` — it asserts each
theme's computed body background changes, light and dark, and runs **axe-core** (WCAG 2.0/2.1 A + AA, colour contrast
included) over every component page: a serious or critical violation fails the suite unless
`examples/tests/axe-allowlist.json` names its rule and a selector pattern with a reason. The full report, allowlisted
and minor findings included, is written to `.test-output/catalogue/axe.json`. `deno task test:all` sweeps every page
under `demo/` in both modes for console errors and the same computed-style check.

`deno task test:visual` compares every demo page at 1440 and 375, light and dark, with the perceptual hashes in
`examples/tests/visual-baseline.json` (stored per browser platform — fonts and line wraps differ between macOS and
Linux). A page that drifts past 5% of its cells (`VISUAL_TOLERANCE=0.08` to loosen) is captured again up to three times,
then rendered once more on a fresh page, and fails only when every one of them drifts, naming the page and the
screenshot in `.test-output/visual/`. When the change is the point, look at the screenshot, then
`deno task test:visual:update` and commit the JSON. `VISUAL_PAGES=navigation,admin/forms` limits a run (and an update,
which then merges) to the pages whose path contains one of the names; `VISUAL_SAVE=1` keeps every screenshot. A platform
with no baseline passes with a note.
