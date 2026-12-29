# Components: Actions

Buttons, the menus and panels they open, and the effects any element can carry. Part of
[Components](./UI-Components.md#actions), which lists every component and says what they have in common.

---

## Buttons

### [Button](./reference/components-button.md)

```ts
Button({ label: "Save", type: "submit" });
Button({ label: "Cancel", variant: "ghost" }); // primary | secondary | outline | subtle | ghost | accent | danger
Button({ label: "Remove", variant: "ghost", tone: "danger" }); // tone: ghost, outline and subtle only
Button({ label: "Small", size: "sm" }); // sm | md | lg
Button({ label: "Saving", loading: true });
Button({ label: "Docs", href: "/docs" });
Button({ label: "Wide", block: true });
Button({ iconOnly: true, iconStart: Icon("search"), label: "Search" }); // the label is read, not shown
Button({ iconOnly: true, iconStart: Icon("trash"), label: "Delete", ariaLabel: "Delete invoice INV-2048" });
ButtonGroup({
  ariaLabel: "Range",
  size: "sm", // sm | md | lg — every button in the group follows it
  orientation: "vertical", // horizontal (default) | vertical
  buttons: [Button({ label: "Day", variant: "outline" }), Button({ label: "Week", variant: "outline" })],
});
```

`iconOnly` is a square button: the icon is `iconStart` (or `iconEnd`) and `label` is visually hidden but read;
`ariaLabel` replaces the name when the label alone is not enough. `loading` shows a spinner over the label and makes the
button `aria-disabled` + `aria-busy` — not `disabled`, so it keeps its place in the Tab order and keyboard focus — while
the script stops every click on it (pointer, Enter, Space); a screen reader hears its label followed by "loading"
(`labels.loading`). A disabled `ghost` or `subtle` button stays transparent and a disabled `outline` keeps a frame, so
each still reads as the kind of button it is; no disabled or loading button answers the pointer. A `danger` button
hovers to `--color-danger-strong` (a theme that sets `--color-danger` sets it too, in each palette). `ButtonGroup` is a
`role="group"`; name it with `ariaLabel` when the buttons alone do not say what they choose between.

`tone: "danger"` is the quiet way to say an action destroys something: danger-coloured text on a `ghost`, `outline` or
`subtle` button, and the soft danger ground on hover, the look of a danger item in a menu or a row. Use it where the
action sits among others (a row, a card, a toolbar) and is asked about before it happens. The filled `danger` variant is
for the button that carries it out: the last one in a dialog or a danger zone. An icon beside text takes the same
vocabulary: `Icon("warning", { tone: "warning" })` colours it `neutral`, `accent`, `success`, `warning`, `danger` or
`info`; without `tone` it has the colour of the text around it. The words still have to say it.

Any button can be a swap:
`attrs: { "data-action": "/fragments/toast",
"data-target": "#toast-region", "data-swap": "append" }`.

**A print button** is `[data-print-page]`: a click opens the browser's print dialog, and the button itself is left off
paper. It needs the script, so render it `js-only`:
`Button({ label: "Print", attrs: { "data-print-page": "", class: "js-only" } })`. It is not the same hook as
`data-print="hide"`, which leaves any element off paper ([print](./UI-Getting-Started.md)).

```ts
Button({ label: "Delete project", variant: "danger", hold: true }); // hold for 1.2 s to confirm
Button({ label: "Discard draft", variant: "outline", hold: 2000 });
Form({
  action: "/uploads",
  attrs: { "data-action": "/uploads", "data-target": "#files" },
  content: html`${fileField}${Button({ label: "Upload", type: "submit", progress: true })}`,
});
CopyButton({ value: "https://go.acme.com/spring" });
CopyButton({ value: "acme_ak_7f2c", iconOnly: true, label: "Copy key id" });
```

`hold` makes a button press-and-hold: a fill sweeps across while it is held (pointer, Space or Enter), and the click
goes through only when the fill is full, so it submits, swaps or opens a `data-confirm` exactly as a click would.
Letting go early cancels and the fill snaps back. A click no hold earned is stopped before the rAPId runtime or any
other script sees it. A number is the hold in milliseconds (1200 by default). Assistive technology activates a button
with a click and no key or pointer down first; that click goes straight through, so pair a destructive hold button with
`data-confirm` if it must still ask. The button's name stays its label; "Press and hold to confirm" (`labels.hold`) is
its description (`aria-describedby`, an id derived from the button's). Without the script it is a plain button. Under
reduced motion the fill is drawn at once instead of sweeping, but the hold still has to last its full time.

`progress: true` follows the request the button starts (its own `data-action`, or the submit of its `form[data-action]`)
as a bar along its bottom edge. Nothing shows until the runtime's `rapid:request` says the request really left, so a
click the app cancelled, or a page without the runtime, never fills; `rapid:progress` then fills the bar (an upload;
indeterminate while the size is unknown). When the reply lands the button reads "Done" with a tick that draws itself for
a moment, or "Failed" in the danger colour if the request failed, then its own label again. Label and outcomes share one
grid cell, so the button never changes width; it is `aria-busy` while the request runs, and the outcome is announced and
worded by `labels.done` / `labels.failed`. A script doing its own work calls `uiButton.progress(button, fraction)`, with
`null` for indeterminate and `false` to finish.

`CopyButton` copies `value` and says so: its copy icon shrinks away while a tick draws itself in the same place, the
label turns into "Copied" (`labels.copied`) for two seconds, screen readers hear it, and `copy:done` fires. Without the
Clipboard API (a plain-http page), or when the browser refuses, the older copy command is tried; when that fails too,
`copy:error` fires (`detail.text`), the button reads "Could not copy." (`labels.failed`) with a cross for two seconds
(`data-copy-failed`) and the failure is announced, so the app can offer another way. The words share one grid cell, so
the button keeps its width and nothing beside it moves. `iconOnly: true` is icon-only; `label` (default "Copy") is then
read, not shown. Under reduced motion the icon and the words simply swap.

A ghost button hovers in `--color-hover`. A region of your own whose ground is already that colour sets `--color-hover`
to the next step (`var(--color-border)`) on the buttons in it, as a hovered table or list row does.

### [Toggle, ToggleGroup](./reference/components-toggle.md), [Fab](./reference/components-fab.md), [ContextMenu](./reference/components-context-menu.md)

```ts
ToggleGroup({
  id: "format",
  ariaLabel: "Formatting",
  items: [
    { label: "Bold", icon: Icon("bold"), iconOnly: true, pressed: true },
    { label: "Italic", icon: Icon("italic"), iconOnly: true },
  ],
});
Toggle({ label: "Bold", icon: Icon("bold"), iconOnly: true, variant: "outline", size: "lg" });
Fab({ icon: Icon("plus"), label: "New message", href: "/compose", hideOnScroll: true });
Fab({ icon: Icon("plus"), label: "Compose", extended: true, variant: "accent", size: "sm" }); // sm | md | lg
Fab({
  id: "create",
  icon: Icon("plus"),
  label: "Create",
  actions: [
    { label: "New invoice", icon: Icon("file"), href: "/invoices/new" },
    { label: "Upload", icon: Icon("download"), attrs: { "data-sheet-open": "#upload" } },
  ],
});
ContextMenu({ id: "row-menu", ariaLabel: "Row actions", items: [{ label: "Rename", attrs: { "data-rename": "" } }] });
html`<tr data-context-menu="#row-menu">…</tr>`;
```

A toggle is a `<button aria-pressed>`; with `name` and `value` a hidden mirror input submits it only while pressed
(never while disabled), and every press fires `toggle:change`. In a group each toggle is pressed on its own (the group
is one Tab stop; the arrow keys, Home and End move between them). One choice out of several, such as grid or list view,
is a `Segmented`. `size` (`sm | md | lg`) matches a `Button` of that size; a subtle group's tray is exactly one control
of its size tall, and its pressed toggle is a raised tile with a control-strength edge. The FAB is a fixed round action
in a corner (`position`, `extended` for a pill with its label, `hideOnScroll` tucks it away while scrolling down and
brings it back the moment it takes focus). It sits above a RailLayout's phone tab bar (`--layout-tabbar-height`) and the
device's safe area, and `position: "center"` is centred in either direction. With two to five `actions` it is a speed
dial: the button opens a menu of labelled actions above it (`aria-haspopup="menu"`, focus on the first; ↑/↓ walk them,
Home/End, Escape or a click outside closes and focus returns to the button). Without the script the actions are listed
open. A context menu opens on right-click, Shift+F10 or a long press on any element pointing at it, placed at the
pointer and flipped to stay on screen, with arrow keys, Home / End and type-ahead over its items, Tab closing it, and
focus returned on close; it fires `context-menu:open` and `context-menu:close` (`detail.trigger`, the element it opened
on). `items` takes the shared `MenuItem` model (buttons, POSTs with `csrfToken`, choices, separators, shortcut hints);
`content` is still there for anything else.

### [LikeButton](./reference/components-like-button.md)

```ts
html`
  <form method="post" action="/posts/42/like" data-action="/posts/42/like" data-target="#like-42"
    data-swap="outer">${LikeButton({ id: "like-42", name: "like", count: 128 })}</form>
`;
LikeButton({ id: "save-7", effect: "burst", shape: "star", showLabel: true, labels: { like: "Save" } });
```

A toggle button (`aria-pressed`) for a like, a favourite or a save. A press flips it at once, plays its `effect` —
`liquid` (the default: the shape fills with liquid poured from the top), `pop`, or `burst` (a pop and confetti) — rolls
the `count` by one, and fires `like-button:change` (`detail: { pressed }`). With a `name` it is a submit button posting
`1` to like and `0` to unlike (the change it asks for), so inside a `form[data-action]` rAPId posts it without a reload
and the server's reply has the last word; without the script the same form posts by a reload. `labels.like` is its name,
hidden unless `showLabel`; under reduced motion the shape fills without the pour. `size` is `sm | md | lg` (the control
heights), and `disabled` renders a disabled button that ignores presses and hover.

### [ActionStrip](./reference/components-action-strip.md)

```ts
ActionStrip({
  id: "link-42",
  ariaLabel: "Actions for spring-sale",
  items: [
    { label: "Open", icon: "externalLink", href: "/l/42" },
    { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://lnk.test/spring" } },
    {
      label: "Delete link",
      icon: "trash",
      danger: true,
      post: "/links/42/delete",
      confirm: "Its clicks go too.",
      confirmTitle: "Delete spring-sale?",
      confirmType: "spring-sale", // or confirmHold: true
    },
  ],
  csrfToken,
});
createCoreTemplate({ actionSheet: true }); // the one ActionSheet every strip on the page shares
```

Icon buttons with tips from 768px; below that one kebab opens the page's single `ActionSheet` (a bottom `Sheet`) listing
the same actions as rows, so a list of fifty rows holds one sheet, not fifty menus. A pick runs the real item (its link,
its POST form, its `data-confirm`), so every behaviour is written once. `always: true` keeps the icons on a phone. An
item with `disabled: true` renders as a disabled button (a link or POST item too) and is copied into the sheet dimmed
and skipped by the arrow keys. Without the script the strip shows its icons and wraps.
`RowActions({ display: "icons" })` puts one in a `DataTable` row; it works the same on a card.

```ts
RowActions({ id: `links-${row.id}`, display: "icons", collapse: true, ariaLabel: `Actions for ${row.slug}`, items });
ActionStrip({ id: "org-acme", items, collapse: { start: "expanded", open: "hover" } });
```

`collapse` folds the icons behind the same kebab from 768px too. With `start: "collapsed"` (the default, and what
`collapse: true` means) only the ⋮ shows; pressing it slides the icons out from behind it towards the row's or card's
start, the nearest first, a few milliseconds apart (200ms on `--ease-out`, under 250ms in all), over the content beside
it on a ground of its own, so no cell moves. Escape, a press outside, running one of its actions, focus leaving it or
another strip opening folds it back on `--ease-exit`, faster, and focus returns to the ⋮ when it was inside. From the
keyboard the first icon takes focus; ←/→ (mirrored in RTL), Home and End walk the icons, and Tab does too. With
`start: "expanded"` the icons show from the first paint (`is-open` and `aria-expanded="true"` are in the markup) in a
room of their own, and the ⋮ folds and unfolds them in place, keeping that room: since they cover nothing, nothing but
the ⋮ folds them. `open: "hover"` also expands a folded strip when a fine pointer rests on its row or card (the nearest
`tr`, `.card` or `[data-action-strip-scope]`) and folds what the hover opened shortly after the pointer leaves; it is
never the only way in. Below 768px the ⋮ opens the `ActionSheet` exactly as before. Without the script the icons show
and the ⋮ is hidden; reduced motion fades the strip without sliding it, it slides the other way in RTL, and on paper the
⋮ and a folded strip are left out. `RowActions({ collapse })`, `Card({ menu: { display: "icons", collapse } })` (and so
`CardGrid` items) and `Explorer({ actionsDisplay: "icons", actionsCollapse })` pass it through. When the icons need more
room than there is before the edge of what clips the row (a table's scroll box, a card, the viewport), the overlay is
capped to that room and scrolls sideways, and the edge that holds more fades out.

### [Resend](./reference/components-resend.md)

```ts
Resend({ label: "Send a new link", seconds: 30, href: "/login/resend" });
Otp({ id: "code", name: "code", resend: { label: "Send a new code", seconds: 30, action: "/verify/resend" } });
```

A send-again control that rests before it works again. Its label counts down ("Send again in 24s", `labels.wait`), and a
press during the wait is stopped. It counts down from the first render, because the thing was just sent; pass
`waiting: false` to start ready. Each press starts the wait again. `href` makes it a link. `action` makes it a submit
button that posts the surrounding form to that route (`formaction`, plus `data-action` for rAPId), never a form inside a
form. `[data-resend-wait="30"]` gives the same behaviour to any button or link you write yourself. The countdown only
gives feedback: the server must rate-limit too, and without JS the control is an ordinary link or button.

---

## Effects on any element

### [Effects](./reference/components-effects.md)

```ts
Button({ label: "Start free trial", variant: "accent", attrs: effectAttrs({ ripple: true, magnetic: 0.25 }) });
Button({ label: "Celebrate", attrs: effectAttrs({ burst: "click" }) });
Button({
  label: "Publish",
  attrs: { "data-action": "/posts/42/publish", "data-target": "#post", ...effectAttrs({ burst: true }) },
});
Card({ title: "Pro", body: "$24 / month", attrs: effectAttrs({ tilt: 8 }) });
html`<div class="grid grid--3" ${renderAttrs(effectAttrs({ spotlight: true }))}>${planCards}</div>`;
Form({ attrs: effectAttrs({ focusGlide: true }), content: signupFields });
Card({ title: "Pro", href: "/plans/pro", interactive: true, attrs: effectAttrs({ morph: "plan-pro" }) });
html`<div aria-busy="true"><span ${renderAttrs(effectAttrs({ shimmer: "busy" }))}>Reading 14 documents…</span></div>`;
Card({ title: "Team", body: "$24 per seat", attrs: effectAttrs({ beam: { speed: "slow" } }) });
html`<ul class="launcher" ${renderAttrs(effectAttrs({ dock: true }))}>${launcherItems}</ul>`;
html`<h2 ${renderAttrs(effectAttrs({ decode: true }))}>Ship faster</h2>`;
html`<form method="post" ${
  renderAttrs({ "data-action": "/keys/4/delete", "data-target": "#key-4", ...effectAttrs({ fold: true }) })
}>…</form>`;
SwipeRow({
  id: "mail-12",
  content: Card({ title: "Invoice from Northwind" }),
  fullSwipe: true,
  actions: {
    start: [{ label: "Pin", tone: "accent" }],
    end: [{ label: "Archive", tone: "warning", post: "/mail/12/archive" }, {
      label: "Delete",
      tone: "danger",
      post: "/mail/12/delete",
      confirm: "The message goes for good.", // asks first, like a RowAction
    }],
  },
});
Button({ label: "Dark mode", attrs: { "data-theme-toggle": "", "data-theme-transition": "wipe" } });
```

`effectAttrs()` (from `@tundralibs/ui/effects`) returns `data-*` attributes to spread into any component's `attrs`, or
into hand-written markup with `renderAttrs`. Every effect is decoration: the element does the same thing without the
script, and under reduced motion and in forced colours each one stands still.

- `ripple` spreads a ripple from where the element is pressed (from its middle for Enter or Space). `<body data-ripple>`
  gives every `.btn`, clickable card and list-group item one.
- `magnetic` leans the element towards a pointer that comes near and springs it back when the pointer leaves; a number
  is the pull (0.3). Not on touch.
- `tilt` tilts the element with the pointer's speed across it, a soft shine following the pointer; a number is the
  largest tilt in degrees (12).
- `spotlight`, on a container, lights each child's border and ground with a glow that follows the pointer across the
  whole group. Children marked `data-spotlight-item` are the only ones lit when any is marked: `PricingTable` marks its
  plans, so its period toggle stays dark.
- `burst` throws confetti. `"click"` does it on every click; `true` does it only when the request the element starts
  (its own `data-action`, or the submit of its `form[data-action]`) comes back with a 2xx and is swapped in, at the
  place the element was, since the reply may have replaced it. A failed request throws nothing.
- `focusGlide`, on a container or `<body>`, draws one focus ring that travels from control to control, reshaping to
  each, and turns the danger colour on an `aria-invalid` control. Forced colours keep each control's own ring.
- `morph` names an element for a shared-element transition: when a rAPId swap (which rides a View Transition) replaces
  it with an element carrying the same name, a card in a list and the hero of its page, the one grows into the other.
  Give each element on a page its own name. Browsers without View Transitions just swap.
- `grow` does it between two real pages, for a list and the record it opens: `"record"`, `"title"` and `"status"` mark
  the parts of the record's page, and `DataTable({ rowGrow: true })` is the list. It needs one line of CSS on both
  pages; see "A row that grows into its page" in [Data](./UI-Components-Data.md).
- `decode` scrambles the element's text and settles it from start to end when the element first scrolls into view;
  `"hover"` also plays it on pointer entry. While it plays, a visually hidden copy carries the real text (the scramble
  is `aria-hidden`) and the element's own markup comes back when it ends. `--decode-color` colours the glyphs.
- `fold` is the delete collapse: when the request the element starts leaves (its own `data-action`, or the submit of its
  `form[data-action]`), the row folds away at once; if the reply is an error it unfolds and shakes. The row is the
  selector given, else the element's `data-target`, else the nearest `[data-fold-row]`, `<tr>` or `<li>`. A delete that
  can be undone is `undoAttrs` with an `UndoToast` instead.

- `shimmer` sends a narrow soft band of light across muted text, then pauses: "working", without a spinner and without
  hiding the words. It is CSS only (`background-clip: text`); the resting text is `--color-text-muted`, which clears
  4.5:1 on surface and canvas in both palettes, and the band is `--color-text` (`--shimmer-rest`, `--shimmer-light`,
  `--shimmer-duration` retune it). `"busy"` shimmers only while the element, or a region around it, is
  `aria-busy="true"`, so it follows the work with no script of its own. Reduced motion leaves the muted text still;
  forced colours show plain text. An effect attribute rather than a class so it merges into any component's `attrs`
  beside the others.
- `beam` sends a short light round the element's border, following its radius: a conic gradient on a registered
  `--beam-angle`, masked to the border ring. `speed` is `"fast"` (3 s a lap), `"calm"` (6 s, the default) or `"slow"`
  (10 s); `--beam-color`, `--beam-glint`, `--beam-width` and `--beam-duration` retune it. It only paints. An
  unregistered custom property animates in one jump, so effects.js adds the light only where `CSS.registerProperty` and
  `mask-composite` exist (the same support as `@property`); elsewhere, and without the script, the border is simply
  accent-coloured. The light holds still under reduced motion; forced colours keep the plain border. One per screen.
- `dock`, on a flex row of items, grows each item by how close a mouse pointer is (a Gaussian of its distance, up to
  1.75× or the number given) from the row's bottom edge while its neighbours move aside — `scale` and `translate` only,
  measured at rest so the growth never feeds back — and widens the row's ground by `--dock-spread` each side (its
  `::before`, inheriting the row's background, border, radius and shadow). Items are the row's children, or the
  `[data-dock-item]`s inside it. Only with a hovering fine pointer and a mouse, never under reduced motion; it settles
  back in 200ms when the pointer leaves. Keyboard focus magnifies nothing: give each item a name and `tipAttrs(label)`
  and focus shows the tip. Decoration for a launcher, not a working toolbar.

Scripts reach three of them directly: `uiEffects.ripple(el, x?, y?)`, `uiEffects.burst(el)` and `uiEffects.decode(el)`.

`SwipeRow({ actions })` is swipe actions, the mail-app row: dragging the row sideways (by finger or mouse) uncovers its
`start` or `end` buttons, which stay open past a third of their width or after a flick. With `fullSwipe`, dragging past
half the row stretches the outer button across it and lets go into it. Each action is a link (`href`), a POST form that
swaps the row (`post`, `fields`, the row's `csrfToken`), or a button that fires `swipe:action`
(`detail: { row, action }`); any may ask first (`confirm`, `confirmTitle`, `confirmLabel`). Nothing needs the gesture: a
⋮ on the row (`[data-swipe-toggle]`, shown on a touch screen and on hover with a mouse, not a Tab stop, named "Actions
for <item>", `labels.actions` / `labels.actionsItem`) opens the end side (else the start) and closes it again, ←/→ on
the focused row open and close its sides, Tab into a button opens its side, Escape or a click elsewhere closes it, and
one row is open at a time. Tones are `neutral | accent | success | warning | danger | info`; the width is
`--swipe-action-width`. Without the script the buttons sit beside the row.

`data-theme-transition="wipe"`, on a `[data-theme-toggle]` or on `<html>` for every toggle, is the dark mode wipe: the
new palette grows as a circle from the toggle over `--theme-wipe-duration` (450ms), through a View Transition. A browser
without View Transitions, reduced motion, or a click during a swap's own transition falls back to the cross-fade.

---

## Menus & overlays

### [Dropdown](./reference/components-dropdown.md), [Popover](./reference/components-popover.md), [InfoTip, tipAttrs](./reference/components-tooltip.md)

```ts
Dropdown({ id: "opts", trigger: "Options", align: "end", items }); // a text trigger is a button with a caret; items → a menu
Dropdown({ id: "feed", trigger: "Notifications", searchable: false, content: html`…` }); // any content
ButtonGroup({
  buttons: [
    Button({ label: "Download" }),
    Dropdown({ id: "dl", trigger: Icon("chevronDown"), triggerClass: "btn btn--primary", content: Menu({ items }) }),
  ],
});
Popover({ id: "gh", trigger: PopoverTrigger({ controls: "gh", label: "Grace Hopper" }), content, align: "start" });
Popover({
  id: "profile",
  ariaLabel: "Profile",
  loadFrom: "/fragments/profile",
  trigger: PopoverTrigger({ controls: "profile", label: "Profile", variant: "subtle", size: "md" }), // outline, sm by default
});
Button({ label: "Archive", attrs: tipAttrs("Archive this invoice", "bottom") });
```

A dropdown with `items` (the shared `MenuItem` model, see
[Navigation](./UI-Components-Navigation.md#navbar-sidebar-menu-breadcrumb)) renders them as a `role="menu"` and follows
the APG menu button: ↓ / ↑ on the trigger open it on the first / last item, ↑ ↓ walk (wrapping), Home / End, a letter
jumps (or, in a searchable panel, starts the search), → / ← open and leave a submenu, and Tab moving focus out closes
it. `ariaLabel` names the menu (the trigger's text by default); `size` sizes a text trigger; `csrfToken` reaches POST
items. Dropdowns close on pick, Escape and outside click, and switch to fixed positioning inside a scrolling table. A
panel with no room below its trigger opens above it instead (in a table too), and it grows out of the trigger: from the
middle of the trigger, along the panel's edge nearest it (`--dropdown-origin`, measured after any shift, alignment or
flip), rather than from the panel's own middle. They are **searchable by default**: a search box above the content
filters a `Menu`'s items (a parent stays, its sublist opened, while a child matches) or any `[data-dropdown-item]`s; ↓
moves into the items, Enter takes the first match, and closing clears it. Its words are `labels` (`search`,
`searchPlaceholder`, `empty`). A panel with nothing to filter (a notifications feed) hides the box — or pass
`searchable: false`. The panel caps at `--dropdown-max-height` and scrolls under the box. Opened from the keyboard, a
dropdown with `items` and no search box puts focus on its first item (`focusFirst`). Popovers restore focus, close when
focus moves on to something else, and only claim Escape when open; `loadFrom` fetches content lazily; a popover that
would run off the viewport is shifted back in (it keeps `--space-4` clear of the edge) and flips above its trigger when
there is no room below. `PopoverTrigger` is a kit `Button` (`variant`, `size`, `attrs`). A popover without an
`ariaLabel` is named by the trigger that opened it. Both say when they open and close, on their root, with
`detail.trigger`: `dropdown:open` / `dropdown:close` and `popover:open` / `popover:close` (the close one as the exit
animation starts).

There is **one tooltip mechanism with two forms**: `tipAttrs(text, side?)` on any element (one shared bubble, the
element's own name shown on hover and keyboard focus) and `InfoTip` (an (i) button with a bubble of its own, rich
content, describing the button). Both show after a short delay on hover and at once on focus, wrap at a readable
measure, flip when there is no room on their `side`, and keep `--space-4` clear of the viewport edge. Both follow WCAG
1.4.13: the pointer can move from the trigger onto the bubble and it stays, and Escape hides it and nothing else, so a
dialog around it stays open. Clicking the (i) with a mouse keeps the help the hover showed. On a touch screen a tap
shows an `InfoTip`, and a tip on something a tap does not activate (an uptime day, an avatar); on a link or a button the
tap is its action. An InfoTip still shows from CSS alone without the script.

```ts
// One panel, opened from triggers anywhere on the page: it moves to whichever asked.
Popover({ id: "help", content: html`<p>…</p>` });
PopoverTrigger({ controls: "help", label: "What is this?", detached: true });

InfoTip({
  id: "tip-clicks",
  content: "Clicks from the same browser in a day count once.",
  ariaLabel: "About unique clicks",
});
InfoTip({ id: "tip-cvc", icon: "help", content: "Three digits on the back.", buttonAttrs: { class: "my-hint" } });
Button({ label: "Edit", iconStart: Icon("edit"), iconOnly: true, attrs: tipAttrs("Edit") }); // the shared [data-tip] bubble
html`<div data-tip-adopt>${chartFromElsewhere}</div>`; // its title attributes and SVG <title>s become tips
```

A popover without `trigger` is opened by any `PopoverTrigger({ detached: true })` (`data-popover-trigger="#id"`); the
panel floats beside the trigger that opened it, Escape returns focus there. `InfoTip` is the (i) beside a label: a real
button, 24px target, its bubble on focus as well as hover. For icon buttons and other dense controls, `tipAttrs(text)`
(`data-tip`) shows one shared bubble the script makes once, so a toolbar of thirty buttons holds no thirty bubbles; once
a tip has shown, the next within 400ms shows at once and without a fade (the same warm window applies to `InfoTip`).
`[data-tip-adopt]` turns the `title`s inside markup you do not control (a chart, a third-party widget) into tips, and
keeps their words for assistive technology (`aria-label` when nothing else names the element, else `aria-description`).
