# Components: Navigation

Bars, menus and ways to find your place, with the `MenuItem` model that every menu of the kit shares. Part of
[Components](./UI-Components.md#navigation), which lists every component and says what they have in common.

---

## Bars & menus

### [Navbar](./reference/components-navbar.md), [Sidebar](./reference/components-sidebar.md), [Menu](./reference/components-menu.md), [Breadcrumb](./reference/components-breadcrumb.md)

```ts
Navbar({
  id: "top",
  brand: "Acme",
  links: [{ href: "/", label: "Home", active: true }],
  actions: html`${Button({ label: "Theme", variant: "ghost", attrs: { "data-theme-toggle": "", class: "hide-md" } })}${
    Button({ label: "Sign in", size: "sm" })
  }`,
  // Below 768px the bar has no room: this goes into the phone menu, after the links.
  menuActions: Button({ label: "Theme", variant: "ghost", attrs: { "data-theme-toggle": "" } }),
});
Sidebar({
  id: "nav",
  brand,
  collapsible: true,
  items: [
    { label: "Overview", href: "/", icon: Icon("dashboard"), active: true },
    {
      label: "Settings",
      icon: Icon("settings"),
      expanded: true,
      children: [{ label: "General", href: "/settings#tab-general" }, {
        label: "Billing",
        href: "/settings#tab-billing",
      }],
    },
  ],
});
Menu({ id: "m", items });
Menu({
  items: [{ label: "Tickets", href: "/tickets", badge: 6 }, {
    label: "Abuse",
    href: "/abuse",
    badge: 2,
    badgeTone: "danger",
  }],
});
Breadcrumb({ items: [{ label: "Home", href: "/" }, { label: "Settings", href: "/settings" }, { label: "Profile" }] });
```

The phone-menu button sits right after the brand. `toggle: "end"` moves it to the bar's trailing edge (it stays right
before its menu in the Tab order), and `toggle: false` renders no button: the links and `menuActions` are then not shown
below 768px at all, for a page that offers its navigation another way there (a DocsLayout drawer, a tab bar). A
DocsLayout's drawer button takes `drawerIcon` so the two buttons do not look alike (`"columns"`). The button is "Open
menu", and "Close menu" while its menu is open (`labels.toggle`, `labels.close`); a `SidebarToggle` is "Open navigation"
and "Close navigation" (`labels.name`, `labels.close`), so a page that shows both buttons names them apart. `ariaLabel`
names the `<nav>` itself: "Site" by default, "Main" for a Sidebar.

On a touch screen (`pointer: coarse`) the kit's navigation controls are 44px targets: the Navbar and SidebarToggle
buttons (with a negative margin, so the bar keeps its height), the sidebar's close and collapse buttons, menu rows,
breadcrumb links, pagination links and SiteFooter links.

A Dropdown in a Sidebar's `head` or `foot` lifts the sidebar above the content while it is open (`sidebar--panel-open`),
so its panel never paints under the page beside it. In the drawer, Escape closes whatever is open inside it first (a
Dropdown, a Popover, a Select's list, a date picker) and the drawer on the next press.

A `MenuItem.badge` (a count, a short status, or any `Html`) sits after the label, outside `.menu__link-label`, so the
collapsed sidebar's tooltips and flyout titles read the label alone. The rail hides badges; a `danger` one (or
`alert: true`) leaves a dot on the item's icon.

**One item model.** `MenuItem` is what `Menu`, `Sidebar`, `Menubar`, `Dropdown({ items })` and `ContextMenu({ items })`
all take:

```ts
Dropdown({
  id: "file",
  trigger: "File",
  items: [
    { label: "Open", href: "/open", shortcut: "mod+O" }, // a link
    { label: "Duplicate", attrs: { "data-modal-open": "#dup" } }, // a button: no href
    { label: "Archive", post: "/files/7/archive", confirm: "Archive this file?" }, // its own POST form
    MENU_SEPARATOR,
    { label: "Show hidden files", type: "checkbox", checked: true, name: "hidden" },
    { label: "List", type: "radio", name: "view", value: "list", checked: true },
    { label: "Grid", type: "radio", name: "view", value: "grid" },
    MENU_SEPARATOR,
    { label: "Delete", post: "/files/7/delete", danger: true, disabled: !canDelete },
  ],
  csrfToken: view.csrfToken,
});
```

An item without `href` is a `<button>`; `attrs` go on the link or button; `post` renders a one-button POST form with the
CSRF field and `fields` (`target` makes it a rAPId swap) and takes the same `confirm` family as a `RowAction`; `danger`
colours it; `disabled` keeps it in the list but inert (`aria-disabled`, no `href`, skipped by the arrow keys);
`separator` (or `MENU_SEPARATOR`) draws a rule. `shortcut` draws the keys with `ShortcutKeys` at the row's end and binds
them through `shortcutAttrs`: typing them presses the item even while its panel is shut, and the page's `?` dialog lists
it under `shortcutGroup`. `type: "checkbox" | "radio"` is a choice: `menuitemcheckbox` / `menuitemradio` with
`aria-checked` inside a menu (`aria-pressed` in a plain navigation list); menu.js flips it (a radio clears the others of
its `name`) and fires `menu:check` (`detail: { checked, name, value }`) for the app to act on. `Menu({ menu: true })`
gives the list menu roles (`role="menu"`, `menuitem`, `none` on the `<li>`s) — Dropdown, ContextMenu and Menubar pass
it; a navigation `Menu` (the sidebar) keeps plain links. In a menu ↑ ↓ walk the items (wrapping), Home / End jump, a
letter jumps to the next item starting with it, → opens a submenu and focuses its first item, ← closes it and goes back
to its parent (`uiMenu.key`); right to left, → and ← swap. `size` (`sm` / `md` / `lg`) sets the row height on
`--control-height-*`, so `data-density` retunes it.

A parent can be a page of its own as well: give it `href` **and** `children` and it renders a link followed by a small
disclosure button for its sublist (`labels.submenu`, "{label} submenu"). In a menu (Dropdown, ContextMenu, Menubar),
where one item cannot do both, it opens its submenu and its own page is the submenu's first item. An item that posts
needs the token wherever it sits: `Sidebar`, `Menubar` and the rest take `csrfToken` (and `csrfField`), and `menuLabels`
words the menus inside them. The current item reads differently from a hovered one in every theme: a tint, the text
colour and an accent bar at the start edge (`--nav-current-bg`, `--nav-current-color`, `--nav-current-indicator`, shared
by Menu, Sidebar, Tree and ListGroup), with `Highlight` in forced colours. After a rAPId push (`data-push`), back and
forward, menu.js re-marks the link for the new URL.

```ts
Navbar({
  id: "site",
  brand: "Acme",
  hover: true, // panels also open under a resting mouse
  links: [
    // `mega`: a panel as wide as the bar — titled columns of links and a featured slot.
    { label: "Product", mega: [{ title: "Build", items: [{ href: "/links", label: "Short links" }] }], featured },
    // `children`: a dropdown. With an `href` the parent stays a link and gets a disclosure button.
    { href: "/docs", label: "Docs", children: [{ href: "/docs/api", label: "API", description: "Every endpoint." }] },
    { href: "/pricing", label: "Pricing" },
  ],
});
```

A navbar link with `children` opens a dropdown of links (each takes a `description` and an `icon`); one with `mega`
opens a panel as wide as the bar, from `NavbarMegaColumn[]` (titled columns of links) or markup of your own, with an
optional `featured` slot. This is the disclosure-navigation pattern, not a menu: the parent is a
`<button aria-expanded aria-controls>` — or, when it has an `href`, a link followed by a small disclosure button — and
the panel is a plain list of links that Tab walks in order. A click opens and closes, Escape closes and returns focus to
the button, opening one panel closes the others, and a press or focus landing outside closes it; `hover: true` adds a
resting mouse (a short intent delay, a grace period on leaving, and a click pins the panel), never as the only way in.
Panels are shifted to stay inside the viewport and capped to the room below the bar. In the phone menu they are
collapsible sections in flow, independent of each other. A link `active` inside a panel marks its parent as the current
section. `labels` rewords the toggle and the disclosure button (`{label}` is the parent's label), and `navbar:open` /
`navbar:close` fire on the button.

**Without the script** nothing can open a panel, so under `@media (scripting: none)` every panel sits in flow beneath
its parent and all its links stay reachable. That is keyed off the media feature rather than `html:not(.js)`: the `.js`
class arrives with the deferred bundle, so a rule waiting for it would flash every panel open on each page load.
Browsers that predate the feature (before Chrome 120, Firefox 113, Safari 17) keep the panels shut with scripting off,
so give a parent an `href` to its section's index page wherever one exists.

The navbar collapses to a toggle on phones, and links stay on one line (`white-space: nowrap`) while the bar is
horizontal. `actions` never wrap or shrink. Below 576px icon-only actions stand edge to edge (their touch areas are 44px
wide already), so four of them and the toggle fit a 320px screen beside a readable brand. The brand is what gives way to
a longer set, down to `--navbar-brand-min-width` (0 by default); past that the bar overflows: move the extras into
`menuActions` (shown inside the phone menu, hidden from 768px) and mark their twins in `actions` `hide-md` (hidden below
768px; `hide-sm` hides below 576px). A top-level link takes `icon` and `badge` (a count — a string or number drawn as a
`Badge` in `badgeTone` — or `Html`), as panel links already did. The sidebar is the drawer / collapsible rail the
`SidebarLayout` manages; `SidebarToggle({ targetId })` is the button it renders. Beyond `brand` and `items` a sidebar
takes `head` (below the brand: an action, an organisation switcher — wrap a control's text in
`<span class="sidebar__label">` and it folds to its icon on the rail, the text shown as its tooltip; a dropdown there
floats free of the sidebar's scroll box), `sections` (labelled groups after `items`, `{ label?, items }`, a rule between
them on the rail), `foot` (pinned to the bottom above the toggle — a usage card; hidden on the rail) and `labels.nav`
(the nav's accessible name, default "Main"; give each nav on a page its own). When the links overflow, a shade at the
top or bottom edge of the scroll box says there is more (pure CSS: scroll-linked background layers). `size` sets the
link rows' height. `collapsible: { position: "edge" }` puts the collapse toggle on the sidebar's end border at the top,
a small round button, and makes the nav scroll between a fixed head and foot; `true` keeps it at the foot. As the
off-canvas drawer (below 992px) a sidebar with an `id` shows a close (×) button at the top (`closeButton: false` drops
it, `labels.close` names it), which hands focus back to the toggle; the drawer slides only when it opens or closes,
never when a window is resized across the breakpoint. **The open drawer is modal** (toggle.js, for a class-only target
that is a `.sidebar` or carries `data-toggle-modal`, while it is `position: fixed`): it becomes `role="dialog"` with
`aria-modal`, named "Navigation" (`labels.drawer`; another target by its toggle); focus moves to its close button (else
its first link); the rest of the page is `inert` (the backdrop stays live, so a press there closes it); the page stops
scrolling (`html.has-drawer` says a drawer is open); Escape, the backdrop, the × or a picked link close it, and focus
goes back to the toggle. The DocsLayout nav drawer is the same `Sidebar`, so it behaves the same. Menus nest to any
depth; the script marks the link matching the full URL (path + hash) current and opens its parents.

```ts
Navbar({
  id: "site",
  brand: "Acme",
  scroll: "shadow", // or "hide": slides away while the page scrolls down
  indicator: true, // a bar under the current link, gliding after the pointer
  overflow: "more", // links that do not fit fold into a trailing More panel
  links,
});
Sidebar({
  id: "nav",
  items,
  collapsed: cookies.sidebar === "1", // the server's choice: no snap after the first paint
  collapsible: { shortcut: "[" },
  resizable: true,
});
```

The phone menu is a class-only toggle (`.is-open`; the nav never gets `hidden`, so a window widened after the menu was
closed still shows the links). It slides down from under the bar and back, its toggle draws the `menu` icon that turns
into `x` while it is open (`SidebarToggle` draws the same), and it closes on Escape (focus back on the toggle), on a
press outside the bar, on a link or `[data-action]` picked inside it — the page may stay, after a fragment link or a
rAPId swap — when focus leaves it (not for its own toggle, nor for a panel or a dialog opened from it), and when the
window grows past the phone width. A current top-level link carries `aria-current="page"`; a parent whose panel holds
the current page says so too: a parent link with `aria-current="true"`, a parent button with visually hidden text after
its label (`labels.current`, ", current section"), since its role is the disclosure.

`scroll: "shadow"` gives the sticky bar a shadow once the page has scrolled — a scroll-driven animation where the
browser has one, `data-navbar-scrolled` set by the script elsewhere. `scroll: "hide"` slides it up out of view while the
page scrolls down (`data-navbar-hidden`, a `translate` on `--ease-out`) and brings it back on the way up; it stays while
focus is inside it or a panel, a dropdown or the phone menu is open, and focus arriving in it brings it back. Inside a
layout header the header moves. Under reduced motion it shows and hides without the slide. `indicator: true` draws a bar
under the current top-level link from 768px; it glides to the link under the pointer and back when the pointer leaves,
jumps at once for keyboard focus, does not glide under reduced motion and stays drawn in forced colours.
`ground: "inverse"` puts the bar on the inverse surface: links, buttons, borders, rings and the phone menu follow it,
and what floats from it (a dropdown, a mega panel, More) keeps the page's palette. In a layout set `headerGround`
instead. `overflow: "more"` folds top-level links that do not fit into a trailing More disclosure (`labels.more`) from
768px, last first, and brings them back as room returns; the panel holds a copy of every link rendered by the server (a
parent as a titled group of its links), shown as its original folds. When the current page folds away, More is marked
current. A `mega` of your own markup cannot be copied there: such a link folds as a single link to its `href`, and one
without an `href` never folds. Without the script nothing folds.

A collapsible sidebar's toggle keeps `aria-expanded` and its name in step with the rail — "Collapse sidebar" / "Expand
sidebar" (`labels.collapse`, `labels.expand`) — on load and on every toggle. The choice is stored per sidebar id and
fires `sidebar:collapse` (`detail.collapsed`) on the sidebar. The stored choice can only apply once the deferred script
runs, so a sidebar restored to the rail would snap from full width after the first paint; to avoid that, keep the choice
in a cookie from the event and render it with `collapsed` — the server's value wins over the stored one and is stored,
the same pattern as a server-set `data-theme`:

```ts
// client: document.addEventListener("sidebar:collapse", (e) => document.cookie = `sidebar=${e.detail.collapsed ? 1 : 0}; path=/`);
Sidebar({ id: "nav", items, collapsible: true, collapsed: ctx.cookies.sidebar === "1" });
```

On the rail the labels are hidden from sight only, so every link keeps its name, and each link or folded head control
shows its label as the kit tooltip on hover and on keyboard focus (parents open their flyout instead). In a
right-to-left page a flyout opens on the rail's left. `collapsible: { shortcut: "[" }` makes a key collapse and expand
it (not while typing in a field or with a modifier held): it is bound through `shortcutAttrs` on the toggle, so the `?`
dialog lists it (under `labels.collapse`) and the toggle carries `aria-keyshortcuts`. `resizable: true` (desktop, not on
the rail, needs `id`) adds a `role="separator"` handle on the end edge: a drag, ← → (Shift: further), Home and End set
`--layout-sidebar-width` on the sidebar between `--sidebar-min-width` and `--sidebar-max-width`, a double-click or Enter
goes back to the theme's width, the width is stored per id and `sidebar:resize` (`detail.width`) fires. A pointer can
only drag the handle; the keys and collapsing to the rail are the single-press alternatives, so keep it an enhancement
over a width that already works. The drawer opens and closes on `--ease-drawer`, follows a finger or a mouse dragged
towards its edge and closes past a third of its width or on a flick (else springs back), and closes when a link or
`[data-action]` inside it is picked.

### [ListGroup](./reference/components-list-group.md), [ScrollSpy](./reference/components-scrollspy.md), [BackToTop](./reference/components-back-to-top.md), [Menubar](./reference/components-menubar.md)

```ts
ListGroup({
  items: [
    { label: "Inbox", href: "/inbox", icon: Icon("mail"), badge: 12, active: true },
    { label: "Archive", href: "/archive", text: "Older than 30 days" },
  ],
});
ListGroup({ variant: "flush", numbered: true, items: steps }); // inside a card
ScrollSpy({ id: "toc", items: [{ label: "Install", href: "#install" }, { label: "Usage", href: "#usage" }] });
BackToTop({ threshold: 800 });
Menubar({
  id: "app-menu",
  ariaLabel: "Application",
  items: [{ label: "File", children: [{ label: "New", href: "/new" }] }, {
    label: "Edit",
    children: [{ label: "Undo", href: "#" }],
  }],
});
```

A list group is a real list of links, buttons or text rows with an active row, secondary text, icons, badges and
right-aligned meta; `size` is `sm`, `md` or `lg`. **ListGroup or Menu?** A list group is content: rows to pick one of
(settings sections, search results, a mailbox list), its `active` row `aria-current="true"`. The site's navigation is a
`Menu` (or a `Sidebar`, which is one), whose current link is `aria-current="page"` and which follows a rAPId push; use
it for anything that moves between pages of the app. Both draw the current row the same way. A link or button row can
carry `actions` (a `Button`, a `CopyButton`, a `Dropdown`) at its end: the label becomes the link, stretched over the
whole row, so the row keeps its hit area and hover while the actions above it take their own clicks — nothing
interactive sits inside the link. In a `data-filter-scope`, give each item `attrs: { "data-filter-item": "" }`: the mark
goes on the row's `<li>`, so a search hides the whole row. `--list-group-padding-inline`, on the list or around it, sets
the rows' side padding (0 starts a flush list on the page's own edge). An item's `icon` takes an icon name as well as
markup, and its `badge` text or a number (drawn as a `Badge` in `badgeTone`) as well as markup. `dismissible: true` (or
per row) lets rows be swiped away: drag or flick a row sideways and a layer behind it fills in from the side it
uncovers, turning the danger colour with "Release to dismiss" once a third of the row is past; let go there and it flies
off and folds away. With a mouse a × shows on hover, and Delete (or Backspace) on the focused row does the same, focus
moving to the next row. A row with `dismissAction` (and a `rowId`) posts the dismissal: its × is a real submit, so
without script it still works, and with the runtime the reply replaces the hidden row. On a touch screen the × stays
visible, so dismissing never needs the swipe. Every route ends in a bubbling `swipe:dismiss`. Any other row gets the
same through `SwipeRow({ content, item })` from `@tundralibs/ui/effects`; its words (`dismiss`, `dismissItem`,
`release`) are `labels`. A scroll spy is a nav of hash links that lights up (`aria-current`, a parent opens for its
child) as the page scrolls past the sections — any element with `data-scrollspy` gets the behaviour, and the
DocsLayout's TOC carries it. Back-to-top appears past `threshold` pixels, scrolls up and moves focus to the main
content; it sits above a phone tab bar (`--layout-tabbar-height`) and the home indicator, and its name shows as the kit
tooltip. A menubar is desktop-app chrome: `role="menubar"` buttons whose panels are `Menu({ menu: true })`s in the
shared item model (buttons, POSTs, choices, separators, shortcut hints), with hover switching while one is open,
Left/Right between menus, Down to open, Up/Down/Home/End and type-ahead in a panel, Right on a submenu parent to open it
and Left to come back, Escape to close.

### [Tree](./reference/components-tree.md)

```ts
Tree({
  id: "files",
  ariaLabel: "Project files",
  items: [{
    label: "src",
    icon: Icon("folder", { size: 16 }),
    expanded: true,
    children: [{ label: "app.ts", href: "/files/src/app.ts", active: true }, {
      label: "mod.ts",
      href: "/files/src/mod.ts",
    }],
  }, { label: "README.md", href: "/files/README.md" }],
});
```

A WAI-ARIA tree: roving tabindex, arrow keys open, close and walk the levels, Home/End, Enter follows the link,
type-ahead (→ and ← swap right to left). Picking a link row moves `aria-current="page"` to it. Two events bubble from
the item: `tree:select` (`detail: { id, href }`) and `tree:toggle` (`detail: { id, expanded }`). Groups render open and
the script folds the ones not `expanded`, so a page without it shows everything. `ariaLabel` names the tree; the chevron
is pointer-only and hidden from assistive technology (the item's `aria-expanded` says it). `size` (`sm` default, `md`,
`lg`) sets the row height on `--control-height-*`. A `badge` of text or a number is plain small text here (pass a
`Badge` for a pill). A count is never cut: the name beside it ends in an ellipsis first. A long badge gives way before
the name does, and in a narrow tree the levels indent less. **Lazy branches**: a node with `action` and no `children` is
a closed parent whose children the server sends on first expand — tree.js calls `rapid.swap(action, "#<item id>-group")`
and the route answers `TreeBranch({ parentId, level, items })`; `labels.loading` shows meanwhile and `labels.failed` if
it fails. Without the runtime the branch cannot open, so give such a node an `href` to a page that lists it too. A
`disabled` node stays in the list, dimmed and `aria-disabled`: a click does nothing, the arrow keys and type-ahead pass
it, its `href` is not rendered and its branch cannot be opened or closed (render it `expanded` and its children still
work).

`search: true` puts a search box above the tree (`search: { placeholder, ariaLabel }` words it for one tree, `labels`
for all). It keeps the items whose own text holds what was typed, in any case, with the items above them, and opens the
branches that hold a match; an item that matches keeps what is under it, closed. Emptying the box (Escape, or its ×)
puts every branch back as it was. The number of matches is announced after a pause, ↓ goes from the box to the first
match, and the arrow keys walk only what shows. A lazy branch that was never opened is not searched; what it brings when
it opens is. The box needs the script and does not show without it. The tree then sits in `<div id="<id>-box">`: swap
that one, and the text in the box is applied to the new tree.

### [ThemeToggle, ThemeChoice](./reference/components-theme-toggle.md)

```ts
ThemeToggle(); // an icon button: a moon while the page is light, a sun while it is dark
ThemeToggle({ text: true, variant: "outline" }); // words that say what a click does: "Dark mode" / "Light mode"
ThemeToggle({ transition: "wipe" }); // the new palette grows as a circle from the button
ThemeChoice({ id: "theme" }); // System, Light, Dark
ThemeChoice({ id: "theme", iconOnly: true, size: "sm", value: user.theme }); // value: what the server rendered
```

The dark-mode switch, hidden without the script. What it sets, how a choice is kept and how a plain button becomes a
toggle are in [Theming](./UI-Theming.md#dark-mode). `transition` (`fade` or `wipe`) wins over a `data-theme-transition`
on the page.

`ThemeChoice` is the same switch with a way back: a [Segmented](./UI-Components-Forms.md#switch-choice-segmented-slider)
of System, Light and Dark, where System follows the device again. Several on one page stay in step. Its radios belong to
no form, so inside a settings form they are not posted and do not mark it changed: to keep the choice with the account,
save `detail.choice` of `theme:change`.

---

## Wayfinding

### [Command](./reference/components-command.md)

```ts
Command({
  id: "palette",
  items: [
    {
      label: "New invoice",
      group: "Actions",
      icon: "invoice",
      shortcut: "c i",
      keywords: ["create", "bill"],
      attrs: { "data-modal-open": "#new-invoice" },
    },
    { label: "Toggle dark mode", group: "Actions", icon: "moon", attrs: { "data-theme-toggle": "" } },
    { label: "INV-2048", group: "Recent", href: "/invoices/2048", mark: "IN" },
  ],
  action: "/commands",
});
Button({ label: "Search…", attrs: { "data-command-open": "#palette" } });
document.addEventListener(
  "command:run",
  (e) => {/* e.detail: { label, value, href }; preventDefault() to take over */},
);
```

A floating palette (⌘K or any `[data-command-open]` opens it; overlay click, Escape or its close button closes; focus
returns) or `inline: true` for an in-page one. While a floating one is open the page behind it is inert and does not
scroll. The results are not Tab stops: ↑ ↓ move through them from the field, and Home and End go to the first and last
while it is empty. With `action` the server answers `?q=` with `CommandList({ id, items, query })`. A result is a link
(`href`) or a button whose `attrs` make it act — any kit opener works (`data-modal-open`, `data-theme-toggle`,
`data-action` + `data-target`, `data-confirm`) — and every pick first dispatches a cancelable `command:run`
(`detail: { label, value, href }`, `value` defaulting to the label), so an app can run the command itself. `keywords`
are extra words the client-side filter matches ("theme" finds "Toggle dark mode"); `icon` takes a kit icon name or your
own `Html`. `shortcut` draws the keys with `ShortcutKeys` and binds them, so typing them runs the command with the
palette closed and the `?` dialog lists them (under `group`); a floating palette also lists its own ⌘K there
(`labels.open`). The first result is active as the palette opens, so Enter runs it; the count is a polite live region,
so a screen reader hears "3 results" as the list narrows, whether the page filtered it or the server answered (it counts
the rows of the `CommandList` that arrived); the active result keeps a ring in forced colours. The dismiss button is
named "Close" (`labels.close`): an `esc` keycap where there is a keyboard, an × of at least 24px on a touch screen,
where the key hints in the footer hide.

### [ShortcutsDialog, ShortcutKeys](./reference/components-shortcuts.md)

```ts
createCoreTemplate({ shortcutsDialog: true }); // or ShortcutsDialog() once on the page
html`<a ${
  renderAttrs({
    href: "/board",
    ...shortcutAttrs({ keys: "g b", group: "Navigation", label: "Go to the board", activate: true }),
  })
}>Board</a>`;
ShortcutKeys({ keys: "mod+K" }); // ⌘ K on a Mac, Ctrl K elsewhere
```

`?` (not while typing in a field, no Ctrl, Meta or Alt) or any `[data-shortcuts-open]` button opens the page's list of
keyboard shortcuts: every element carrying `data-shortcut` (`shortcutAttrs()`), grouped by `data-shortcut-group` in the
order the page declares them, with a filter box (`filter: false` drops it). A key spec is alternatives (`j / k`) of
sequences (`g b`, "g then b") of chords (`mod+K`); a lone `/` is the slash key. `mod` is the platform's command key: ⌘
on Apple's platforms, Ctrl elsewhere, for the keycap and the key alike (the markup says "Ctrl K" and the script
completes it). The keys are drawn by `ShortcutKeys`, the kit's one key renderer (`size: "sm"` for a compact cap in a
menu row or a palette result); use it for any keycap on a page. With `activate: true` typing the keys presses the
element (a link follows, a button runs) after a cancelable `shortcuts:activate` event (`detail.keys`); never while
typing, never with a modifier the spec does not name, and a sequence's next key must come within a second. A single-step
activating shortcut also gets `aria-keyshortcuts`. The dialog is a kit `Modal` that opens and closes without animation,
like the command palette; Escape closes it and focus goes back. Keys another script already handled (the palette's ⌘K)
are left alone.

### [LoadMore](./reference/components-load-more.md)

```ts
// One route, two answers: a page for a visit, the next items and the next LoadMore for a swap.
const Comments = template<{ comments: Comment[]; page: number; more: boolean; swap: boolean }>((d, view) => {
  const rows = html`${d.comments.map(CommentRow)}${
    d.more
      ? LoadMore({ id: "comments-more", tag: "li", href: withQuery(view.path, view.query, { page: d.page + 1 }) })
      : ""
  }`;
  return d.swap ? rows : html`<ul>${rows}</ul>`;
});
LoadMore({ id: "orders-more", tag: "tr", colspan: 4, href: next, auto: true, autoLimit: 3 }); // infinite scroll
```

"Load more" and infinite scroll on rAPId's swap contract. It is a real link to the next page — a full navigation with no
script — that also carries `data-action`, `data-target="#<id>"` and `data-swap="outer"`: the route answers a swap
(`ctx.isSwap`) with the next items followed by the next `LoadMore`, and that reply takes the place of the one that asked
for it. rAPId's outer swap sets the target's `outerHTML`, so a reply of several elements is fine; at the end of the list
the route leaves the `LoadMore` out. `tag` makes it a `div`, the last `li` of a list or the last `tr` of a table body
(`colspan`). `auto` loads as it nears the viewport and stops after `autoLimit` loads in a row, so a footer stays
reachable; a click starts the count again. While a load is in flight the element is `aria-busy` and shows a spinner;
afterwards focus moves from the link (which is gone) to the first new item, and "N more loaded" is announced politely. A
failed load shows `labels.failed` beside the link, which stays. `load-more:loaded` (`detail: { count, end }`) bubbles
from the list.
