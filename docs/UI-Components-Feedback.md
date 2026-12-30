# Components: Feedback

Messages, dialogs and guidance. Part of [Components](./UI-Components.md#feedback), which lists every component and says
what they have in common.

**Which one.** Four strips can carry a message; pick by where the message belongs and who decides it:

- `Alert` sits **in the content it is about**: a form's errors, a card's warning, a section's notice. It scrolls with
  that content.
- `Banner` is a **page-level notice the server decides on**: maintenance tonight, a plan nudge, a failover. Full width,
  above everything, one action.
- `LiveStatus` says **only that the realtime connection is lost** (and back). The page decides nothing; the socket does.
- `Toast` is a **one-off result of something the person just did**: "Saved", "Deleted — Undo". It goes away on its own.
- `StatusIsland` follows **background work that runs a while** and changes state in place: an upload, an export, a
  publish. Use it, not a toast, for progress.

All of them follow one rule for screen readers: an error or a lost connection interrupts, everything else waits its
turn. A modal dialog makes the rest of the page inert, live regions included, so the kit speaks through a region inside
the topmost open dialog while one is open (`uiLive.announce`, shared/js/live.js). Toasts, the status island, LiveStatus,
the bell, LiveFeed and LoadMore all go through it, and they are heard from inside a modal or a sheet too.

---

## Messages

### [Alert](./reference/components-alert.md), [Toast](./reference/components-toast.md), [Modal](./reference/components-modal.md)

```ts
Alert({ tone: "info", title: "Scheduled maintenance", body: "Saturday 02:00–04:00 UTC.", dismissible: true });
Alert({ tone: "danger", title: "Validation failed", fields: { email: "Enter a valid email" } }); // what FormErrorAlert renders
Toast({ tone: "success", body: "Invoice sent", meta: "INV-2048", autoDismissMs: 4000 });
Toast({
  variant: "ink",
  body: "3 rows deleted",
  action: { label: "Undo", attrs: { "data-action": "/undo", "data-target": "#rows" } },
});
ToastRegion({ max: 3, position: "top-end" }); // the core template renders one per page as #toast-region
Button({ label: "Delete", attrs: { "data-modal-open": "#confirm" } });
Modal({
  id: "confirm",
  title: "Delete workspace?",
  body,
  footer: html`${Button({ label: "Cancel", variant: "ghost" })}${Button({ label: "Delete", variant: "danger" })}`,
});
Alert({ tone: "info", body: "Exports now include tags.", dismissible: true, storageKey: "exports-tags" });
```

Dismissed from the keyboard, focus moves on to the next dismissible notice's close button, else the previous one's, else
the next control on the page; `data-dismiss-return="<selector>"` on the alert (or its button) names another place.

A dismissible alert with `storageKey` stays dismissed in that browser: shared/js/dismiss.js records it in localStorage
and in a `ui-alert-<key>=1` cookie, and removes the alert when it arrives again. Read the cookie on the server with
`alertDismissed(cookieHeader, key)` and leave the alert out, so the page never jumps. `Banner({ storageKey })` works the
same way (`bannerDismissed`).

That is one browser. For an alert closed for good on every device, pass `dismissAction` (and an `id`, `csrfToken`): the
× becomes the button of a small POST form. Without the script the page posts and the route redirects back. With rAPId
the alert leaves at once and comes back if the request fails. Answer the swap with an empty HTML reply (status 200, not
204: the runtime takes a reply that is not HTML for an error), and leave the alert out of later pages. With `storageKey`
too, this browser remembers it as well, unless the request fails. The alert holds a form of its own, so it goes before
or after a form, never inside one.

```ts
Alert({
  id: "exports",
  tone: "accent",
  body: "Exports moved to Reports.",
  dismissAction: "/notices/exports/dismiss",
  csrfToken,
});
```

A plain link in the title or the body takes the message's own colour, underlined, so it reads on every tone:
`` body: html`Add the record. <a href="/docs/dns">Open the guide</a>` ``.

An alert's `tone` is the kit's set (`accent` for news that is not a status, with no icon of its own). Its role follows
the tone: `alert` (interrupts) for warning and danger, `status` for the rest.

**Notices from a rAPId route need no toast markup.** A reply that carries a notice (the runtime's `rapid:notice`, `kind`
`success`, `info`, `warning` or `error`) shows as a toast in the page's region, in that kind's tone (`error` is
`danger`); its text is set as text. `ToastRegion({ notices: false })` leaves the event to the app.

A timed toast can show its time running out: `countdown: "bar"` (or `true`) runs a bar down its bottom edge,
`countdown: "ring"` empties a ring round the seconds left in place of the icon; both pause while the pointer or focus is
in the region, and both keep running under reduced motion (a countdown is information).

An undoable delete is a real delete form plus two pieces: `undoAttrs({ toast, message })` on the form and an
`UndoToast({ id })` template on the page. With the runtime, submitting the form folds its row away (hidden, not removed)
and the toast counts down on a ring; Undo unfolds the row where it was and nothing is sent. When the countdown ends, the
toast is dismissed, another row is deleted or the page is left, the form is posted for real, so the server's reply
replaces the hidden row (a refused delete brings it back). The post waits rather than being sent and then reversed so
that the server needs no restore route; without the runtime the form posts at once, with no Undo.

```ts
html`${UndoToast({ id: "undo-file" })}<li id="file-42" data-undo-row>brand-guide.pdf <form method="post" ${
  renderAttrs({
    action: "/files/42/delete",
    "data-action": "/files/42/delete",
    "data-target": "#file-42",
    "data-swap": "outer",
    ...undoAttrs({ toast: "#undo-file", message: "“brand-guide.pdf” deleted" }),
  })
}>${Button({ label: "Delete", type: "submit" })}</form></li>`;
```

Toasts append into the region (`data-swap="append"` from the server, or `[data-toast-open="#template"]` client-side) and
auto-dismiss. A client-side toast needs no script of the page's own. `data-toast-body` / `data-toast-meta` on the
trigger fill a `ToastTemplate`'s text, so one template serves many messages.
`ToastTemplate({ on: "copy:done editor:saved" })` shows whenever one of those events reaches the document: a kit event
(`copy:done`, `editor:saved`, `otp:complete`, `theme:change`) or the app's own. `from` limits it to events from inside a
selector. The text comes from the nearest `[data-toast-body]` around where the event fired, else `event.detail.message`,
else the template's `body`. After the app's own logic, dispatch an event, e.g.
`document.dispatchEvent(new CustomEvent("app:saved", { detail: { message: "Saved offline" } }))`. The region sits at any
of six positions (`bottom-end` by default; `createCoreTemplate({ toastRegion: { position } })` in a rAPId app) and,
where the Popover API exists, shows as a manual popover so a toast paints above an open modal. At the bottom it stays
clear of a phone tab bar (`--layout-tabbar-height`), the home indicator and a showing `ConsentBanner`, whose buttons a
toast never covers.

**Toasts and the keyboard.** `Alt+T` (`ToastRegion({ hotkey })`, `false` for none) moves focus to the newest toast's
first control, its Undo, and the clock of every toast stops while focus is there; Escape goes back to where focus was.
The page's `ShortcutsDialog` lists the key, and the region is named by it ("Notifications (Alt+T)"). A toast holding an
action stays at least 10 seconds whatever its `autoDismissMs`, and its announcement ends with "Press Alt+T to reach it."
(`labels.reach`). Each new toast is said once through `uiLive.announce` (the region is not atomic, so a fourth toast
does not re-read the first three); a danger toast interrupts.

**Modals** are native `<dialog>`s: centred, backdrop click and Escape close, focus returns to what opened them. The
header and footer stay put while a long body scrolls. `size` is `sm` (24rem), `md` (32rem, the default), `lg` (48rem) or
`full`. Below 576px a modal docks at the bottom as a sheet with the safe area under its footer (`phone: "sheet"`, the
default); `phone: "center"` keeps it floating (a short confirm), `phone: "full"` fills the screen. Pickers and selects
inside lift out of the body as fixed panels, so the body keeps its scroll.

```ts
Modal({
  id: "new-link",
  title: "New link",
  size: "lg",
  guard: true, // closing with unsaved input asks first
  dismissible: false, // the backdrop and Escape do nothing; only its own buttons close it
  describedBy: "new-link-help",
  body,
  footer,
});
document.addEventListener("modal:open", (event) => loadOptions(event.target)); // and modal:close, sheet:open, sheet:close
```

`guard: true` marks the dialog dirty on any input; closing it then (backdrop, Escape, ×, Cancel) asks "Discard changes?"
in the page's `ConfirmModal` (`labels.guardTitle|guardText|guardConfirm`). A valid submit or a reset clears the mark,
and a guarded `Form` inside counts too. `modal:open` (`detail.trigger`) and `modal:close` bubble from the dialog; a
Sheet sends `sheet:open` / `sheet:close`. A dialog with a form opens with focus on the field marked `autofocus`, else on
its first field (in a radio group, the checked one) when that is in view without scrolling; one without fields, or a
long text with its field at the end, starts at the top, on its ×. A data table's checkboxes do not count as fields.
Opened by touch it starts on the × too, so the phone's keyboard does not cover the form. `headingLevel` (2–6) sets the
title's heading level. `closable: false` is a flow that must finish: no ×, and only the dialog's own buttons close it.

```ts
Toast({
  variant: "ink",
  body: "Link archived",
  autoDismissMs: 6000,
  countdown: true, // a bar runs down the time left
  action: { label: "Undo", attrs: { "data-action": "/links/42/restore", "data-target": "#links" } },
});
ToastRegion({ stack: true }); // newest in front, the rest peeking out; fans out on hover or focus
html`<div class="card" data-swipe-dismiss>…<button type="button" data-dismiss>Dismiss</button></div>`;
```

`countdown`, with `autoDismissMs`, draws a bar along the toast's bottom edge that runs down the time left: an Undo you
can see expiring. It stops while the pointer or focus is in the region, as the clock does.
`ToastRegion({ stack: true })` lays the toasts on one another, the newest in front and the next two peeking out behind;
while the pointer or focus is in the region it fans out into a list, so every toast stays reachable by keyboard. Without
the script they list as usual.

Every dismissible toast can be **swiped away**: drag it sideways past a third of its width, or flick it, and it flies
off, then its own `[data-dismiss]` button is clicked, so whatever dismissing does still happens. The drag starts only
after 4px of sideways movement, so a click still clicks, and a mostly vertical drag is left to the page.
`[data-swipe-dismiss]` gives any element the same gesture (`="off"` opts a toast out). The close button stays, so the
gesture is never the only way; under reduced motion it works without the fly-off.

While a dialog is open the page behind it does not scroll and does not shift. When it closes, focus goes back to what
opened it; if that was an item of a menu that has closed since, to the menu's trigger.

`Modal({ resetOnClose: true })` puts the forms inside back to how they rendered each time the dialog closes, however it
closed: values, and with them the validator's touched marks, inline errors and `aria-invalid`. Every kit control follows
a form reset (Select, the pickers, OTP, the editor, counters), so a quick-create dialog opens clean the second time with
no `close` handler of your own.

Any link, button or submit carrying `data-confirm="<question>"` asks first, in the page's `ConfirmModal` (the core
template renders one). One dialog serves the whole page; a trigger words it with `data-confirm-label` (the OK button),
`data-confirm-tone="danger"` and `data-confirm-title` (the heading, which otherwise is the dialog's own):

```ts
Button({
  label: "Delete invoice",
  variant: "danger",
  attrs: { "data-confirm": "INV-2048 and its attachments go for good.", "data-confirm-title": "Delete this invoice?" },
});
```

The OK button says what the trigger says ("Delete invoice"; an icon button's name) unless `data-confirm-label` words it,
and an empty `data-confirm` shows the heading alone. The dialog is a `role="alertdialog"` whose question is its
description, so a screen reader reads both on opening. Focus lands on Cancel when the action is a danger one (a stray
Enter must not delete) and on OK otherwise. Word the page's dialog with `ConfirmModal({ labels: { confirm, cancel } })`.
Two stronger asks for what cannot be undone: `data-confirm-type="acme"` keeps OK disabled until the word is typed, and
`data-confirm-hold` (milliseconds, `1200` by default) makes OK a hold-to-confirm button. `RowAction` and
`ActionStripItem` take the same as `confirmLabel`, `confirmType` and `confirmHold`.

### [ConsentBanner](./reference/components-consent.md)

```ts
ConsentBanner({
  title: "Cookies for analytics?",
  body:
    html`We would use Google Analytics and Microsoft Clarity to see which pages help. <a href="/privacy">Privacy</a>`,
  loaders: [
    { src: "https://www.googletagmanager.com/gtag/js?id=G-XXXX", async: true },
    { src: "/public/ga.js", attrs: { "data-id": "G-XXXX" } },
    { src: "/public/clarity.js", attrs: { "data-id": "abcd" } },
  ],
  storageKey: "acme-consent",
});
html`<a href="#" data-consent-open>Cookie settings</a>`; // anywhere: shows it again
```

Asks once, and runs analytics only after a yes. While it shows, toasts move up above its card (consent.js publishes
`--consent-block-size` on `<html>`), so nothing covers Reject; it sits above a phone tab bar. The banner renders
`hidden`; consent.js shows it to a visitor with no stored choice (its title and the first sentence of its body are
announced politely, and focus is left alone), appends the `loaders` as script elements (in order, `async` opting out) on
Accept and on every later visit while the choice stands, and on Reject calls
`gtag("consent", "update", { analytics_storage: "denied" })` and `clarity("consent", false)` when present and expires
the trackers' cookies (`cookies`, default `_ga*`, `_gid`, `_gat*`, `_clck`, `_clsk`) on the host and its parent domains.
Accept and Reject are the same button, nothing is pre-ticked, the choice lives in the browser (`storageKey`, `granted` |
`denied`) so cached pages stay identical for everyone, and every choice fires `consent:change`
(`detail: { state, key }`). Without a script nothing loads and nothing is asked. No inline script anywhere: under a
strict CSP add the trackers' origins to `script-src`, or use a nonce policy with `'strict-dynamic'`, which trusts the
scripts the bundle inserts. The page's nonce is not copied onto the loaders: their `src` comes from markup, and a nonce
would let injected markup load a trusted script. In a rAPId app pass the props to `createCoreTemplate({ consent })` and
every page carries it.

**Several purposes.** `purposes` asks about each thing apart:

```ts
ConsentBanner({
  title: "Cookies on Acme",
  body: "We would like to count visits and measure our ads. Neither runs unless you say yes.",
  storageKey: "acme-consent",
  purposes: [
    {
      key: "analytics",
      title: "Analytics",
      text: "Counts visits and shows which pages help. Shared with Google Analytics.",
      loaders: [{ src: "https://www.googletagmanager.com/gtag/js?id=G-XXXX", async: true }, { src: "/public/ga.js" }],
      cookies: ["_ga*", "_gid"],
      signals: ["analytics_storage"],
    },
    {
      key: "ads",
      title: "Ads",
      text: "Tells us which ad brought you here. Shared with Google Ads.",
      cookies: ["_gcl_*"],
      signals: ["ad_storage", "ad_user_data", "ad_personalization"],
    },
  ],
});
```

The banner opens short: Accept all, Reject all, and a quiet Choose that shows one switch per purpose, all off, with
"Save my choices". Opened again from a `[data-consent-open]` it shows the switches as they were answered. Each answer is
stored under `<storageKey>:<key>` and acts alone: a yes loads that purpose's `loaders`, in order; a no expires its
`cookies`. A purpose you add later brings the banner back, with the other answers kept. `cookies` and `signals` have no
default here.

`signals` are Google consent types. Where each stands is told before any loader runs, through `gtag`, or on `dataLayer`
when the loader brings `gtag` itself; until the visitor answers, it is `denied`. A type or a cookie that two purposes
name stays while either is allowed. `analytics_storage` also answers Clarity.

`consent:change` fires once per answer, with `detail: { state, key, purpose }`. A script asks at any time:

| Call                       | Returns                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `uiConsent.get("ads")`     | The visitor's own answer: `"granted"`, `"denied"`, or `undefined` when they gave none.     |
| `uiConsent.allowed("ads")` | `true` when it may run now: the answer, else what the banner's `mode` takes no answer for. |

Without a purpose, both read a banner that asks one question. A script that is already running keeps running after a no,
until the next page.

**On until refused.** `mode: "until-refused"` counts a visitor who has not answered as a yes: the loaders run at once,
the switches start on, and the buttons read "Got it" and "Turn off". The banner stays until it is answered. A browser
that sends Global Privacy Control counts as a refusal and gets no banner; an answer the visitor gave on your site comes
before it. Use this mode only where the law allows it. Your app decides where that is, per request, and passes the mode;
the kit does not know where a visitor is.

### [NotificationBell](./reference/components-notification-bell.md), [StatusIsland](./reference/components-status-island.md)

```ts
NotificationBell({ id: "bell", count: 3, channel: "notifications", href: "/notifications" });
Dropdown({
  id: "notifications",
  trigger: NotificationBell({ id: "bell-menu", count: 2, bare: true }),
  triggerClass: "btn btn--ghost btn--icon",
  searchable: false,
  content: feed,
});
StatusIsland({ id: "status-island", channel: "jobs" }); // one per page
StatusIsland({ id: "export-island", state: "busy", text: "Exporting 1,204 links", detail: html`<div>links.csv</div>` });
```

A `NotificationBell` is a bell with an unread count. When the count goes up (a swap that keeps its `id`, a push on
`channel` whose data has a numeric `count`, or `uiNotificationBell.set(el, n)`) the bell rings and the count rolls to
the new number; going down it only rolls, and 0 hides the badge. Counts above `max` (99) show as `99+`. Its accessible
name says how many are unread ("Notifications, 3 unread", from `labels`); the visible badge is hidden from it, so the
count is said once. A rise is also announced through `uiLive.announce` (`announce: false` for a feed that would be
chatty). `href` makes it a link, and `bare` draws only the bell for a `Dropdown` or `Popover` trigger, which is then the
button. Without the script it is a bell with a number on it; under reduced motion the number changes without the ring.

A `StatusIsland` is a small pill floating at the top (or `position: "bottom"`) middle of the screen that says what the
app is doing in the background, and it morphs from one state to the next instead of popping: `idle` (hidden), `busy` (a
spinner), `done` (a tick), `error`. It widens or narrows for the new line, the icon cross-fades, and with `detail` a
button opens it into a card, which Escape or a press outside closes. A page renders one; the server sets it by swapping
the whole island, by a push on `channel` (`{ state, text, detail?, progress? }`, detail as plain lines and progress a
fraction drawn along the bottom), or a script calls `uiStatusIsland.show(el, { state, text })`. Pushed text is always
set as text, never markup. Each new line or state is said through `uiLive.announce` — the first one too, which a live
region hidden while idle would lose — and an `error` interrupts. An island the server swaps in says its line as well.

### [Inbox](./reference/components-inbox.md)

```ts
Inbox({
  id: "notifications",
  items, // InboxEntry[]: { id, href, text, time, unread?, avatar?, icon? }, newest first
  channel: "notifications",
  itemAction: "/notifications/{id}", // renders one InboxItem for a push
  action: "/notifications/{id}/read", // POST, answers with the row, read
  markAllAction: "/notifications/read-all", // POST, answers with every row, read
  csrfToken,
  href: "/notifications",
});
Inbox({ id: "inbox-page", panel: "inline", view: "all", items, action, markAllAction });
InboxItem({
  inbox: "notifications",
  id: "42",
  href: "/reviews/42",
  text: html`<b>Linus</b> wants a review`,
  time: "now",
  unread: true,
  action,
});
```

An `Inbox` puts the notification pieces together: a `NotificationBell` that opens a floating `Popover` panel
(`panel: "inline"` puts the panel in the page instead), Unread / All tabs, the rows and an optional `footer`. Each row
(`InboxItem`) is one link the width of the row. An unread row is bold, has a dot at the start edge and the visually
hidden word "Unread", and a mark-as-read button that sits beside the link, not inside it. On desktop the button shows
when the row is hovered or focused, on touch screens it is always there. "Mark all as read" sits in the head. The counts
stay in step: the bell's badge and its accessible name ("Notifications, 3 unread"; word it with
`bellLabels: { unread }`), the Unread tab's count, and `data-unread` on the root.

It works without the script. The tabs are links to `?inbox=unread` / `?inbox=all` (`viewHrefs`; build them with
`withQuery` to keep the page's other query keys). The server renders the chosen tab as `view`, and CSS hides the read
rows in the Unread view. The mark-as-read and mark-all buttons are POST forms with the CSRF field, and the server
redirects back. The bell is a link to `href`; without `href` a page with no script shows the panel in the flow. With the
script the tabs filter in place. A mark-as-read form fires `inbox:read` (cancelable, `detail: { ids, all }`). With
rAPId's runtime the row turns read as soon as the request leaves: in the Unread view it folds away and focus moves to
the next row (or to the empty state), and if the request fails it comes back. The route answers with the row, read
(`data-target` is the row, `data-swap="outer"`). The mark-all route answers with every row, read; the reply replaces the
list. `markAll: false` leaves "Mark all as read" out, and `markRead: false` on an entry leaves that row's button out,
for notifications that are read by opening them. Without `action` / `markAllAction` the buttons need the script, and
`inbox:read` is the whole contract.

With `channel`, the rows sit in a `LiveFeed`. A push names a notification, rAPId fetches `itemAction` (one `InboxItem`
the server renders, so nothing in the push reaches the page as markup), the row opens its place at the top and glows,
the bell rings and every count rolls up. A push whose data carries `unread: n` sets the count to the server's number;
with `unread` and no `id` it only sets the count and adds no row (read on another device, or a notification the server
only counted). `inbox:count` (`detail: { unread }`) follows each change. Escape or a click outside closes the floating
panel and focus goes back to the bell. Under reduced motion rows fade instead of folding. Never put an Inbox inside a
form: its rows carry forms of their own.

### [StatusMark](./reference/components-status-mark.md)

```ts
StatusMark({ tone: "success", caption: "Payment sent" });
StatusMark({ tone: "danger", size: "lg", caption: "Card declined" });
StatusMark({ tone: "danger", glyph: "alert", size: "sm-md", ariaLabel: "Payment overdue" });
StatusMark({ tone: "warning", size: "sm", draw: false, ariaLabel: "Needs attention" });
```

A checkmark drawn in: the ring draws round, then the tick (`success`), the cross (`danger`) or the exclamation mark
(`warning`) strokes in and the mark settles with a small pop. `glyph: "alert"` gives a `danger` mark the exclamation
mark, for what is wrong rather than what failed; name it with `ariaLabel`. It draws when it first scrolls into view, so
a success screen swapped in by rAPId plays it then; `uiStatusMark.draw(el)` plays it again. `draw: false` renders it
already drawn. It is an image named by `ariaLabel` (else "Done" / "Failed" / "Warning", `labels`), with an optional
visible `caption`; `size` is `sm | sm-md | md | lg` (24, 32, 48 and 72px) and the timings are
`--status-mark-ring-duration` and `--status-mark-glyph-duration`. Reduced motion, print and the no-script page show it
drawn.

---

## Dialogs & guides

### [Sheet](./reference/components-sheet.md), [Banner](./reference/components-banner.md)

```ts
Button({ label: "Edit customer", attrs: { "data-sheet-open": "#customer" } });
Sheet({
  id: "customer",
  title: "Edit customer",
  side: "end",
  size: "md",
  body: Form({ content: fields }),
  footer: html`${Button({ label: "Cancel", variant: "ghost", attrs: { "data-sheet-close": "" } })}${
    Button({ label: "Save", type: "submit" })
  }`,
});
Banner({ tone: "info", body: "Markets close early on Friday.", action: { label: "Details", href: "/notices/1" } });
Banner({
  tone: "warning",
  body: "Billing fails over to the backup provider tonight.",
  dismissible: true,
  storageKey: "failover-2026-10",
});
```

A sheet is a native `<dialog>` that slides in from the side you name (`end`, `start`, `bottom`) — and from the bottom on
every phone, where it becomes a bottom sheet with a drag handle. Dragged down by the handle or header, a bottom sheet
follows the finger and closes when let go past a quarter of its height or flicked (faster than 0.11px/ms over the last
100ms, the same rule as swiping a toast away); a smaller drag settles back. Backdrop click, Escape and
`[data-sheet-close]` slide it out before it closes; `open` opens it on load and after a swap, the way a modal does.
`closable: false` drops the × and makes it a flow that must finish: the backdrop and Escape do nothing, only its own
buttons close it. It takes `guard`, `resetOnClose`, `dismissible`, `describedBy` and `headingLevel` like a modal, pads
its footer for the home indicator and caps a bottom sheet at 85% of the small viewport (`svh`).

A banner is the page-level strip an alert is not: full width, centred text, one action, an optional close that
`storageKey` remembers across visits; `sticky` keeps it at the top. It renders visible, so a page without the script
shows it. In a `[data-ground="inverse"]` band (a dark layout header's `subheader`) the soft tones are a quiet tint of
themselves in the band's own ground, with its ink. shared/js/dismiss.js removes it when the browser dismissed it before,
and the `ui-banner-<key>=1` cookie lets the server leave it out instead (`bannerDismissed(cookieHeader, key)`), which
spares the jump. Its role follows its tone like an alert's.

### [Tour](./reference/components-tour.md)

```ts
Tour({
  id: "welcome",
  storageKey: "tour-v1",
  steps: [
    { target: "#search", title: "Search", body: "Press ⌘K from anywhere.", placement: "bottom" },
    { target: "#new-project", title: "Start here", body: "Your first project." },
  ],
});
Button({ label: "Take the tour", attrs: { "data-tour-start": "#welcome" } });
```

A spotlight walkthrough: a scrim with a cut-out sized to each step's target and a card placed beside it (`placement`
flips when there is no room; a step without a target centres its card; one whose target is not on the page is passed
over and not counted), Back/Next/Done/Skip, arrow keys, Escape, focus trapped in the card and returned to the starter,
`tour:step` and `tour:done` events. `storageKey` remembers completion and `startOn: "load"` runs it once for a new
visitor. The arrow that points along the line is Next (← in a right-to-left page), and the card is described by the
step's text, so a screen reader reads it with the title. `ariaLabel` names the tour (read before each title),
`headingLevel` sets the titles' level (3), and `labels.progress` words "Step {n} of {total}". While it runs the page
behind does not scroll, and the keys work wherever the last press landed.

---

## Sign-in & locking

### [UnlockSequence](./reference/components-unlock.md), [LockScreen](./reference/components-lock-screen.md)

```ts
AuthLayout({
  brand: html`<strong>Acme</strong>`,
  sequence: { effect: "doors", arrive: true }, // or "vanish" | "disintegrate" | "fold"
  content: Card({
    title: "Sign in",
    body: Form({
      attrs: { id: "unlock-form", ...unlockFormAttrs({ action: "/auth/unlock", target: "#unlock-form" }) },
      content: passwordField,
    }),
  }),
});
// The route answers a right password with 200 + UnlockOpen({ next: "/dashboard" }),
// a wrong one with 422 + the form again (its field error set).
```

The sign-in card plays a short sequence around the post: the card goes away while the server checks, the seal (a padlock
by default, `mark` for your own SVG; strokes with `pathLength="1"` draw themselves on `arrive`) waits with a pill saying
"Verifying…", then the frame opens or refuses. `effect` picks how the card goes: `doors` (two panels meet behind the
card, the card folds into the seal, the seal moves to the middle; on success the panels slide apart), `vanish` (shrink,
blur, fade), `disintegrate` (the card breaks into tiles that drift up and towards the line's end, from its start edge —
tiles are `aria-hidden`, `inert` copies with ids and names stripped, clipped through the CSSOM) and `fold` (the card
folds back on its top edge). A refusal brings the card back, shakes the seal and puts focus on the invalid field, the
password, or the first field; a request that fails without a reply also shows the frame's alert (`labels.failed`). The
pill is a polite status region worded by `labels` (`locked`, `verifying`, `unlocked`, `error`). Reduced motion keeps the
states and the words and moves nothing; without the script or the runtime the form simply posts. `UnlockSequence` is the
frame on its own; `unlockFormAttrs()` gives the form its plain `method="post"` and rAPId hooks
(`data-swap-status="422"`). `unlock:state` and the cancelable `unlock:open` (`detail.next`) bubble from the frame. The
contract with the server is in [the rAPId guide](./UI-Rapid.md#signing-in-with-the-unlock-sequence).

```ts
createCoreTemplate({
  lockScreen: (data, view) =>
    session(view) && {
      user: { name: "Ada Lovelace", detail: "ada@example.com" },
      idle: 15, // minutes without input
      lockAction: "/session/lock", // told on every lock (POST)
      sync: true, // lock and unlock every tab of this site together
      signOut: { action: "/sign-out", csrfToken },
      content: unlockForm, // a Form posting to the unlock route, as above
    },
});
html`<button data-lock-now>Lock</button>`; // anywhere
```

`LockScreen` covers the app in place, so nothing typed on the page is lost: a modal dialog that Escape, the backdrop and
a close request never dismiss. It locks after `idle` minutes with no input (wall time, so a hidden tab locks when it is
shown again), on a `[data-lock-now]` click, or at once when the server renders it `locked`. Each lock starts a fresh
copy of the unlock form (kept in a `<template>`) and plays the frame's arrival; an unlock reply without `next` closes it
and focus goes back where it was. Sign out is a POST with the CSRF field. `lock-screen:lock` and `lock-screen:unlock`
bubble from the dialog with `detail.reason` (`idle`, `demand`, `server`, `tab`); `uiLockScreen.lock()` / `.unlock()` for
scripts. The server must refuse every request while the session is locked: the lock screen is the face of that rule, not
the rule.

`reasonText` words the line under the name by why the screen is locked: `{ idle, demand, server, tab }`, any of them. A
reason without its own text uses `labels.text`.

```ts
LockScreen({
  user,
  idle: 15,
  reasonText: {
    idle: "Locked after 15 quiet minutes. Unlock to go on.",
    tab: "Locked in another tab. Unlock to go on.",
  },
  content: unlockForm,
});
```

---

## Connection & loading

### [LiveStatus](./reference/components-live-status.md), [LoadingBar](./reference/components-loading-bar.md)

```ts
LiveStatus(); // first in <body>, or in a layout's header slot
Navbar({ id: "nav", brand, links, actions: html`${LiveStatus({ id: "nav-live", variant: "inline" })}${userMenu}` });
createCoreTemplate({ live: true, loadingBar: true }); // or LoadingBar() once per page
```

Live status says when the page has lost its realtime connection and when it is back. It follows rAPId's `rapid:live`
event (`detail.connected`, from the live bridge) and the browser's own `offline` / `online`, so it works on a plain page
too, and it never opens a socket. Nothing shows until the connection has been down for `delay` ms (1500 by default: a
page load or a blip never flashes it); then "Connection lost. Reconnecting…", and on reconnect "Back online." for
`linger` ms before it leaves. `variant: "bar"` is a full-width strip that sticks to the top; `"inline"` is a dot and a
few words for a navbar, taking no room while idle. Each message is said through `uiLive.announce`: a lost connection
interrupts, "Back online." waits its turn, and both are heard inside an open modal. `labels` replaces every message.

The loading bar is the thin line across the top of the page while a swap is in flight. It starts on the runtime's
`rapid:request` once 120 ms have passed (a quick swap shows nothing), creeps towards 90%, and completes and fades when
every request that started has settled (`rapid:swapped` / `rapid:error`). Only `transform` and `opacity` animate; under
reduced motion it is a full bar that appears and disappears. It is `hidden` — out of the accessibility tree — while
idle, and a named indeterminate `progressbar` while it shows. A swap whose target sits inside
`[data-loading-bar-ignore]` does not count: a `LiveFeed` fetching a pushed item is not the page loading.

The bar and the busy veil (every swap target wears a shimmer while its request runs) both follow a swap. Turn the bar on
when swaps often replace regions far from what was clicked, where the veil may be off screen. A swap target that is its
own scroll box (a chat pane, a capped list) dims instead of wearing the veil, so it keeps its scroll position.

### [StreamingText](./reference/components-streaming-text.md)

```ts
StreamingText({ id: "reply-42", channel: "reply-42" });
StreamingText({ text: "Your three busiest links are all from the spring campaign.", tag: "p" });
```

Text that arrives a few words at a time: an assistant's reply, a log, a live transcript. Each `rapid:push` on `channel`
appends `data.text` (plain text, never markup), each new run of words sharpens into place, and a caret blinks at the
end; `data.replace` sets the whole text and `data.done: true` ends the stream, folding the words back into one text
node. While it streams the region is `aria-busy`, so a screen reader waits and reads the whole reply once instead of
every word. Scripts feed it with `uiStreamingText.append(el, text)` and `uiStreamingText.done(el)`. Without the script
it shows what the server rendered; under reduced motion the words appear without the blur.
