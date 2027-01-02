# Components: Forms

Fields, choices, pickers and the form around them. What is checked, when, and where the message shows is one contract
for all of them: [Validation](#validation). Part of [Components](./UI-Components.md#forms), which lists every component
and says what they have in common.

---

## Fields

### [Input](./reference/components-input.md)

```ts
Input({ id: "email", name: "email", type: "email", placeholder: "you@acme.com", required: true });
Input({ value: "Locked", disabled: true });
Input({ value: "bad", invalid: true }); // aria-invalid + danger border
Input({ type: "date", name: "due" }); // renders the DatePicker
Input({ type: "month", name: "billing" }); // renders the MonthPicker
Input({ type: "week", name: "timesheet" }); // renders the DatePicker in week mode
Input({ type: "number", name: "qty", min: 1 }); // renders the NumberInput (stepper: false keeps the bare field)
Input({ type: "file", name: "doc" }); // the FileInput; "color" the ColorPicker, "range" the Slider
Input({ id: "ref", value: "INV-2041", readonly: true, describedBy: "ref-help" });
Input({ name: "code", size: "sm" }); // "sm" | "md" | "lg"
```

`number`, `file`, `color` and `range` render the kit control in place of the browser's (it needs an `id` or a `name` for
its parts' ids; without either the native field stays). A read-only field is drawn on the sunken ground with
full-contrast text — shown, not editable, and not disabled. `describedBy` adds ids to the control's `aria-describedby`
(a FormField's help or error), joined with the counter's and anything in `attrs`. A date is typed or picked in one
field; `Input({ type: "date", calendar: false })` leaves the calendar out for a birth date.

`FloatingInput` puts the label inside the field and lifts it once the field is focused or filled — over the password,
search, suffix, email-domain and mask variants too. A variant with something before the value (`prefix`, a url `scheme`,
tel `countries`, a currency mask, an expanding search) or a type that renders another control has no room inside, so its
label is stacked above the field instead.

`type: "password"` renders the [password field](#password-input-type-password-) — the same `<input>` with a Show/Hide
toggle, and `strength` / `strengthMin` / `match` for sign-up forms; `reveal: false` is the bare control. Constraints are
typed props that render the native attributes — `required`, `minLength`, `maxLength`, `pattern`, `min`, `max`, `step` —
plus `match: "#other"` for a confirm field and `messages` (per-rule text for the validator, see
[Validation](#validation)). The browser enforces them on its own; `Form({ validate: true })` shows them inline.

Some types carry their own sugar, all progressive and all posting plain fields:

```ts
Input({ type: "email", name: "email", domains: ["acme.com", "acme.io"] }); // local part · @ · domain select → email + email-domain
Input({ type: "tel", name: "phone", countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }] }); // phone-country + phone
Input({ type: "url", name: "website", scheme: "https://" }); // website-scheme (hidden) + website
Input({ type: "number", name: "price", prefix: "$", suffix: "per seat" }); // an InputGroup without the ceremony
Input({ name: "title", maxLength: 60, counter: true }); // "12 / 60" under the field
Input({ type: "search", name: "q" }); // a clear button, on by default (clearable: false)
Input({ type: "search", name: "q", expand: { key: "/" } }); // a button until used; "/" opens it from anywhere
Input({ name: "handle", validateAction: "/fragments/check-handle" }); // asks the server on blur ("taken")
Input({ name: "slug", action: "/fragments/address", target: "#address" }); // asks while someone types
```

**Asking the server while someone types**: with `action` and `target`, a text field (`text`, `search`, `email`, `url`,
`tel`, `number`) GETs `<action>?<name>=<value>` through `rapid.swap()` once the typing pauses for `delay` ms (300), and
rAPId swaps the fragment it answers with into `target`. A query the action already has is kept, a field without a name
sends `q`, and an emptied field asks too, so the answer can go.

```ts
html`${
  FormField({
    id: "slug",
    label: "Page address",
    control: (a) => Input({ ...a, name: "slug", action: "/fragments/address?kind=page", target: "#slug-reply" }),
  })
}<p id="slug-reply" aria-live="polite"></p>`;
```

- The target must not hold the field: the swap would take it away while someone types (the console warns once). Make it
  a live region (`aria-live="polite"`) when its text matters, since nothing else announces it.
- The value travels in the address, so it ends up in logs: not for anything secret. A password field never asks.
- Nothing is asked for a value that did not change, or while an input method composes a word. A submit calls off a
  request that still waits; a reset asks about the value it puts back. Without rAPId's runtime nothing happens.
- It shows an answer and never blocks the form. `validateAction` is the other one: it posts the value when the field is
  left and its reply is the field's error. One field can have both.

Country codes take a `flag`, and `SelectOption` takes a `lead` — any `Html` shown before the label in the list and
beside the value in the closed field. **The library ships no flag artwork**: flags are multicolour, heavy, and they
change, so they belong to a set you choose. Bring one the way the icon docs describe:

```ts
import { raw } from "@tundralibs/rapid/ui";
import flags from "some-flag-set"; // any package that gives you SVG strings
const flag = (code: string) => raw(flags[code]); // constant markup, never user data

Input({ type: "tel", name: "phone", countries: [{ code: "+44", label: "UK", flag: flag("gb") }] });
Select({ name: "market", options: [{ value: "de", label: "Germany", lead: flag("de") }] });
```

The composite fields (email domains, tel countries, url scheme) submit two parts each; a handler joins them with
`emailFrom` / `telFrom` / `urlFrom` from `@tundralibs/ui/shared/compose`, which also pass a whole value through
untouched (the same module reads a tag field with `tagsFrom` and a creatable `Combobox` with `picksFrom`). A whole value
pasted into the email or the tel field is split: `me@acme.com` leaves `me` and sets the domain, `+44 20 7946 0958` sets
the country code (a typed one is split when the field is left). A domain or a code that is not offered stays as typed,
with a message (`labels.emailDomainRefused`, `labels.countryCodeRefused`); a stored `value` like that shows whole and
gets the same message. Without the script a whole value posts in the main field, and `emailFrom` / `telFrom` pass it on,
so the server checks the domain or code.

`expand` makes a search field rest as a search button that grows into the field when pressed. It folds back when it
loses focus empty, or on Escape, and starts open when it renders with a value. The button's name is `labels.expand`
("Search") and the open width is `--input-expand-width` (16rem). `expand: { key: "/" }` adds the page shortcut: the key,
pressed while focus is not in a field (or a modal dialog the search is outside of), opens it and puts focus in it; the
key shows as a hint in the open, empty field and is named in `aria-keyshortcuts`. Without the script it is a plain
search field; under reduced motion it opens and folds without the slide.

`FloatingInput({ id, name, label })` is the floating-label variant. `InputIcon({ icon, control, end? })` puts an icon in
the field; `InputGroup({ start, end, control })` adds prefix/suffix addons — text, or a `Select` (give the inner control
`extraClass: "input-group__control"`).

```ts
FloatingInput({ id: "email", name: "email", type: "email", label: "Email", invalid: Boolean(fields.email) });
Input({ id: "find", type: "search", name: "q", expand: true, placeholder: "Search links" });
```

A floating label moves by `transform` (lifted and scaled, never a change of `top` or font size, so nothing re-lays out
while it moves) and takes the danger colour while its field is invalid, focused or not.

See also: [Validation](#validation).

### Masked inputs (`Input({ mask })`)

```ts
Input({ id: "phone", name: "phone", mask: "phone" });
Input({ id: "amount", name: "amount", mask: "currency", maskCurrency: "EUR", maskLocale: "de-DE" });
Input({ id: "opens", name: "opens", mask: "time" });
Input({ id: "sku", name: "sku", mask: "custom", maskPattern: "AA-####" });
```

`mask` is `phone`, `time`, `currency`, `card`, `postcode` or `custom` (`maskPattern`: `#` digit, `A` letter, `*` either,
the rest literal). input.js formats as you type from the significant characters, so typing, pasting and dropping all
land the same way; the caret stays after the same count of typed characters and steps over a separator the person typed;
Backspace over a literal skips it. A currency's separators follow `maskLocale` through `Intl`; an impossible time
(25:00) is a custom validity form.js reports, and so is a value that stops short of a fixed mask
(`labels.maskIncomplete`, or `messages.incomplete` per field). A currency has the decimals it has: none for JPY, three
for BHD. `currency` submits the raw number (`1234.50`) through a hidden input (`maskRaw`, default on for currency only).
Without the script the plain text field submits whatever was typed, so the server parses leniently either way.

See also: [Validation](#validation).

### Password (`Input({ type: "password" })`)

```ts
Input({ id: "password", name: "password", type: "password", required: true }); // sign-in: Show/Hide toggle
Input({
  id: "new-password",
  name: "password",
  type: "password",
  required: true,
  minLength: 12,
  autocomplete: "new-password",
  strength: true, // the four-segment bar, scored as the user types
  strengthMin: 3, // below "Good" the field is invalid
  messages: { strength: "Choose a stronger password." },
});
Input({
  id: "confirm",
  name: "confirm",
  type: "password",
  match: "#new-password",
  messages: { match: "The passwords do not match." },
});
```

`Input({ type: "password" })` renders this field: the plain input with a Show/Hide toggle, an optional strength bar
(length, character classes, repeats, sequences and the most common passwords → Too weak / Weak / Good / Strong, hidden
while empty, a class change only) and `match` for the confirm field; `reveal: false` is the bare native control.
Client-side by nature: without JS it is a password input, nothing more. Pair with `Form({ validate: true })` so "too
weak" and "does not match" read like any other field error; the server must enforce the same rules — the bar is a hint,
not a gate. A new level is announced once the typing pauses.

See also: [Validation](#validation).

### [Textarea](./reference/components-textarea.md)

```ts
Textarea({ id: "bio", name: "bio", rows: 4, placeholder: "A short bio…" });
Textarea({ id: "memo", name: "memo", maxLength: 280, counter: true, autosize: true }); // counter + grows with the content
Textarea({ id: "reply", name: "reply", autosize: true, maxRows: 6, size: "sm" }); // grows to six lines, then scrolls
```

`rows` is the box's height; without it the box has room for a few lines, and a drag on its corner stops at one. An
autosizing box is never shorter than an input of its `size`; `maxRows` (or `--textarea-autosize-max`) caps it and past
the cap it scrolls. `describedBy` joins the counter's id in `aria-describedby`.

See also: [Validation](#validation).

### [NumberInput](./reference/components-number-input.md)

```ts
NumberInput({ id: "seats", name: "seats", value: 5, min: 1, max: 500, step: 1, unit: "seats" });
NumberInput({ id: "budget", name: "budget", value: 125000, step: 500, format: "group" }); // 125,000 while blurred
```

A native `<input type="number">` between − and + steppers (hold to repeat; a stepper disables at `min`/`max`), the
browser's own spin buttons hidden. **− / + and ArrowDown / ArrowUp add or take away `step` from the value that is
there**, clamped to `min`/`max`: with `min: 1, step: 1000`, 600 and + gives 1600 (the browser's own `stepUp()` counts
its grid from `min` and gives 1001). PageUp / PageDown move ten steps. Any value can be typed — the script sets the
native step to `any`, so 600 is not refused. `snap: true` keeps the browser's grid instead (a value off it is refused,
and the steppers land on it) — for quantities sold in packs. `readonly`, `describedBy`, `messages`, `autocomplete` and
`inputAttrs` (attributes on the native input; `attrs` stays on the root) make it a field like Input;
`Input({ type:
"number" })` renders it. `format: "group"` shows thousands separators while the field is blurred and
submits the raw number. Without the script the native control stands alone.

```ts
FormField({
  id: "radius",
  label: "Corner radius",
  control: NumberInput({ id: "radius", name: "radius", value: 8, min: 0, max: 64, unit: "px", scrub: true }),
});
NumberInput({ id: "opacity", name: "opacity", value: 80, min: 0, max: 100, unit: "%", scrub: 2 }); // a step per 2px
```

`scrub` turns the field's label (a `FormField` label, or any `<label for>` naming it) and its unit into handles: drag
left or right to change the value, like a design tool, one step per `scrub` pixels (`true` is 4) and ten steps with
Shift held. It never starts on touch, where a drag scrolls the page. Typing, the steppers and the arrow keys still work,
so a keyboard or screen reader user loses nothing; without the script the label is a plain label.

`number:step` (`detail.value`) fires on the field once a run of stepper presses has settled (400 ms after the last,
never while one is held) and as a drag ends. In a `Form({ autosubmit })` that is what submits: five presses are one
submit. Typing and the arrow keys fire none; Enter submits those.

See also: [Validation](#validation).

### [Otp](./reference/components-otp.md)

```ts
Otp({ id: "code", name: "code", length: 6, groups: 2, label: "SMS code", autosubmit: true });
Otp({ id: "code", name: "code", value: "48213", length: 5, error: "That code has expired." });
```

Cells auto-advance, a paste or SMS autofill spreads across them, Backspace walks back, Home and End go to the ends,
`otp:complete` fires when full (`autosubmit` calls `form.requestSubmit()`). One `autocomplete="one-time-code"` input
submits; without JS it is the control. `resend` puts a [Resend](./reference/components-resend.md) under the cells.
`hint` is the text under the cells (`<id>-hint`). `required` (+ `requiredMessage`) is reported on the first cell,
`invalid` draws the danger frame for a message rendered elsewhere, and `describedBy` adds its id to the cells.

Checking a code has three result states (`data-otp-state`, the `OtpState` union). `checking`: the cells tint and bob in
turn. `ok`: they close in on the centre and a tick takes their place. `bad`: they shake in the danger colour, then the
cells and the submitted value clear and focus returns to the first cell. Inside a `form[data-action]` otp.js shows
`checking` once rAPId's request leaves, then `ok` on a 2xx that leaves the Otp in place or `bad` on an error. A reply
that swaps the Otp back in can render `state: "bad"` (with `error`) to play the refusal as it arrives. An app can also
set `data-otp-state` on the root or dispatch `otp:checking`, `otp:ok` or `otp:bad` on it. Each state is announced
politely (`labels.checking|ok|bad`). Under reduced motion nothing bobs or shakes and a refusal clears at once.

See also: [Validation](#validation).

### [CardFields](./reference/components-card-fields.md)

```ts
CardFields({ name: "card", luhn: true }); // card-number, card-expiry, card-name, card-cvc
CardFields({ name: "stored", fields: ["number", "expiry"] }); // only the parts a flow needs
CardFields({ name: "c", required: { cvc: false }, errors: { number: "This card was declined." } });
```

Four `FormField`s that know about each other: the number is grouped as typed and names its brand from the prefix (Visa,
Mastercard, Amex, Discover, Diners, JCB), which sets the CVC to 3 or 4 digits; expiry is `MM/YY` with the slash inserted
and a past date refused; every part carries the matching `autocomplete="cc-*"`. Format checks only — length, digits,
expiry range, CVC length — plus the Luhn checksum with `luhn`, which is offline and says nothing about whether the card
exists. `fields` picks the parts and `required` can be per part; the number and CVC are never echoed back into markup.
Rendering card fields means the number reaches your server unless the form posts to the processor: that is PCI scope,
and yours to decide.

See also: [Validation](#validation).

### [FileInput](./reference/components-file-input.md)

```ts
FormField({
  id: "contract",
  label: "Signed contract",
  help: "A PDF, 5 MB at most.",
  control: (a) =>
    FileInput({
      id: a.id,
      name: "contract",
      accept: ".pdf",
      maxSize: 5 * 1024 * 1024,
      required: true,
      describedBy: a.describedBy,
    }),
});
FileInput({ id: "avatar", name: "avatar", accept: "image/*", preview: "avatar", value: { name: "amara.png", url } });
```

The one-line file field (the `Dropzone` is the large drop area). The native `<input type="file">` is the control: it
lies, invisible, over a button-like face that shows the chosen name ("3 files" for several), so a click, a key press and
a drop all reach the real input. `multiple`, `accept`, `capture`, `disabled` and `required` are the native attributes
and `size` the control height. A file over `maxSize` (bytes) or outside `accept` becomes a custom validity
(`labels.tooLarge`, `labels.wrongType`) that `Form({ validate })` reports and a plain form refuses.
`preview: "image" | "avatar"` shows the picked picture from an object URL, revoked when it is replaced, so a
Content-Security-Policy needs `img-src blob:`. An `image` is shown whole, on a mid tone that dark and light logos both
show on (`--file-input-preview-ground`); an `avatar` is cut to fill its disc.

`value: { name, url? }` describes a file the server already holds. It is display only, because a file input can never be
pre-filled, and it comes from your own store, never from the submitted values. Remove then posts `<name>-remove=1` (a
checkbox the script drives, and a visible "Remove …" checkbox without it); a new pick posts the file under `<name>` and
clears the flag. Without the script the field is the plain native control.

See also: [Validation](#validation).

### [Dropzone](./reference/components-dropzone.md)

```ts
Dropzone({
  id: "files",
  name: "files",
  accept: ".pdf,.png",
  multiple: true,
  hint: "Up to 10 MB each",
  files: [{ name: "q3.pdf", kind: "pdf", size: "2.4 MB", progress: 64 }, {
    name: "logo.png",
    size: "184 KB",
    removeHref: "/uploads/logo/delete",
  }, { name: "a.zip", error: "Unsupported" }],
});
```

The field contract is the same as every other control's: `required` / `requiredMessage`, `invalid`, `describedBy`,
`disabled` (the rows' Remove buttons too) and `attrs` on the root. `accept`, `maxSize` (bytes) and `maxFiles` are
checked in the page for every pick and every drop — the picker filters by `accept`, a file dropped on the area does not
— and a refused file becomes the input's custom validity (`labels.wrongType` / `tooLarge` / `tooMany`), so the validator
reports it and the submit waits. The server checks again.

A native `<input type=file>` covers the area. Upload rows are server state (`progress` is a native `<progress>`;
`removeHref` renders a button that posts and swaps the row out). A picked file is listed at once, by dropzone.js, with a
Remove that takes it out of the input again. Put the dropzone in a `Form` with `data-action` /
`data-target="#<dropzone id>"` / `data-swap="outer"` and the upload is a swap: once the request leaves, the picked rows
turn pending; dropzone.js fills their bars from rAPId's `rapid:progress`, and the reply (the `Dropzone` again, with your
rows) replaces them. See the [upload recipe](./UI-Recipes.md#5-attachments-with-upload-progress).

See also: [Validation](#validation).

### [Editor](./reference/components-editor.md)

```ts
Editor({
  id: "post",
  name: "body",
  mode: "markdown",
  ariaLabel: "Post body",
  toolbar: "full", // "full" | "basic" | "minimal"
  previewAction: "/preview",
  uploadAction: "/uploads",
  maxLength: 5000,
});
Editor({
  id: "bio",
  name: "bio",
  mode: "html",
  toolbar: "basic",
  statusBar: false,
  ariaLabel: "Bio",
  value: trustedHtml,
});
```

Markdown: a textarea with a grouped icon toolbar — a block-style picker (paragraph, H1–H3), bold/italic/strikethrough,
quote, code, link and image through a small popover form (URL + text, Ctrl/Cmd+K; never `prompt()`; a script address is
refused under the field, `example.com` becomes `https://example.com`, Escape returns to where it was opened from),
bullet, numbered and task lists, a 3×3 table, a fenced code block with a language, a rule, clear, undo/redo (its own
history, since programmatic edits break the browser's) and fullscreen (Escape leaves). Enter continues a list and an
empty item ends it; Tab/Shift+Tab indent list lines without holding the keyboard: Shift+Tab with nothing left to outdent
leaves the text, and so does Tab after Escape. In a table, in both modes, Tab moves to the next cell and Shift+Tab to
the previous one; Tab in the last cell adds a row, and Shift+Tab in the first leaves the text. **Escape, then Tab,
leaves the text from anywhere**, a table included (in a dialog the first Escape in a table only frees Tab, the next one
closes the dialog); `labels.keyboardHelp` and `labels.surfaceKeyboardHelp` say so to a screen reader. The Preview view
is what the **server** renders: `previewAction` receives `text` and answers an HTML fragment. HTML: a WYSIWYG surface
with the same tools plus underline, align, indent/outdent, tables with contextual row/column tools and task lists whose
checkboxes mirror into the submitted markup; a paste keeps its formatting through a whitelist that drops scripts,
`style` and `on*` (Ctrl/Cmd+Shift+V pastes plain text, as in other editors), and the HTML that submits carries no inline
styles. Both modes show a status bar with word and character counts (text past `maxLength` makes the field invalid,
`labels.tooLong`) and drop or paste an image to `uploadAction` (a multipart `file`, answered with the URL as text) with
a placeholder while it uploads. Sanitise on the server; the initial HTML value is trusted.

The rich-text surface and the preview are as tall as what they hold, from `--editor-min-height` (8rem) up; `rows` (8) is
the height of the Markdown source and of the HTML view. Set `--editor-max-height` on the editor or anything around it
and each view stops there and scrolls inside, which keeps the toolbar beside a long document. The Split view has its own
height (`--editor-split-height`), and fullscreen fills the screen.

In a `FormField`, the html editor is a field like the others: the label names the surface and a click on it focuses the
surface (label-control.js, through `data-field-control`), `describedBy` lands on the surface, and `required` is reported
on it — its hidden textarea is a `data-validate-proxy` for the surface, so both `Form({ validate })` and a plain form
show the message instead of refusing silently; empty paragraphs count as empty. The main toolbar is one tab stop: ← / →
(mirrored in RTL), Home and End move between the tools and disabled ones are skipped. Below 576px it is one row that
scrolls sideways instead of wrapping over the text, fading the edge that has more.

`sourceView: true` (html mode) adds a **Visual / HTML** switch. The HTML view is the editor's own textarea — the field
that submits — shown as source to read and edit by hand, with the formatting tools disabled. `required` and `maxLength`
hold there too, with the same messages: the count and the limit go by the text the markup makes, not by its tags, so
both views agree, and markup that makes no text counts as empty. Going back to Visual, the source never becomes live
markup as typed: with `sanitizeAction` it is posted to your route as the form field `html` (urlencoded, CSRF and swap
headers from `<body data-*>`) and the reply, an HTML fragment, is what the surface shows; without a route the editor's
own whitelist cleans it. A failed request keeps the HTML view and says so. The route's reply is trusted like the initial
value, and the server must sanitise again when it saves.

```ts
Editor({ id: "template", name: "template", mode: "html", value: stored, sanitizeAction: "/templates/sanitize" });

// The route: source in, clean fragment out.
app.post("/templates/sanitize", { template: Clean }, async (ctx) => {
  const { html } = (await ctx.payload) as { html: string };
  return { content: { html: sanitize(html) } }; // your sanitiser
});
```

Three suggestion lists open at the caret while typing, in both modes. `slash: true` (or a chosen list of
`EditorSlashCommand`s) opens the block list when `/` is typed at the start of a line or after a space — headings, lists,
a task, quote, code block, table, image, link, rule, the same commands as the toolbar. `mentions` lists people when `@`
is typed; with `mentionAction` the text after the `@` is sent as `?q=` and the route answers with `EditorMentionList`
(the same markup as a `ComboboxList`), which rAPId swaps into the list. A pick writes `[@Name](mention:<id>)` in
Markdown and a non-editable `<a class="mention" data-mention-id="<id>">` chip in html mode, which the submitted HTML and
the paste whitelist keep (store the id, not the name). `emoji: true` opens a list after `:` and two letters: 24 common
emoji by default (`EDITOR_EMOJI`), or your own `{ name, char }` list. ↑/↓ move, Enter or Tab picks, Escape closes and
keeps what was typed; nothing opens while an input method is composing. Each list is a fixed panel placed under the
trigger character, so it is never clipped by the editor.

```ts
Editor({
  id: "update",
  name: "update",
  slash: true,
  mentions: team.map((p) => ({ id: p.id, name: p.name, hint: p.email })),
  mentionAction: "/people/mentions",
  emoji: true,
});

// The route: what was typed after the @ in, the matching people out.
app.get("/people/mentions", { template: Mentions }, (ctx) => {
  const q = new URL(ctx.url).searchParams.get("q") ?? "";
  return { content: { html: EditorMentionList({ id: "update", query: q, people: search(q) }) } };
});
```

**Tools of your own.** `tools` adds your own buttons after the toolbar's, and `slash` takes the same definitions among
the built-in commands. `insert` is the snippet, in the editor's own format: Markdown in markdown mode, HTML in html mode
(trusted as `value` is, so escape what you build it from). `{selection}` in it becomes the selected text and is where
the caret ends up; a snippet without one replaces the selection. In markdown a snippet of several lines stands on lines
of its own; `block: true` asks that of a one-line snippet too. The word count, the Split preview and autosave follow,
and one undo takes it back.

```ts
const tip = { id: "tip", label: "Tip", glyph: "i", hint: ":::tip", insert: ":::tip\n{selection}\n:::" };

Editor({
  id: "post",
  name: "post",
  tools: [
    tip,
    { id: "media", label: "Media library", icon: "folder", group: "media", attrs: { "data-sheet-open": "#media" } },
  ],
  slash: [...editorSlashCommands, tip, { id: "media", label: "Media library" }],
});
```

Every press fires `editor:tool` on the editor's root (`detail: { id, textarea, start, end }`; cancel it and nothing is
written), which is all a tool without `insert` does, besides what its `attrs` ask for. A `/` row without `insert`
presses the toolbar button with the same `id`, so `/media` opens the same Sheet. The picker answers with
`editor:insert`:

```js
document.querySelector("#post-editor").dispatchEvent(
  new CustomEvent("editor:insert", { detail: { text: "![Harbour](/media/harbour.jpg)" } }), // block: true for lines of its own
);
```

The editor remembers where the caret was, so the picker need not. While a Sheet or a Modal is open in front of the
editor the text waits, and goes in once that has closed, with the focus behind it. In html mode the editor's own
whitelist drops classes, `data-*` and elements the toolbar cannot make: with `sourceView`, set `sanitizeAction` to a
route that keeps your blocks.

**Split preview.** `preview: "split"` (markdown) adds a third view button, **Split**, between Write and Preview. Write
stays the default; Split puts the source and the server's preview side by side under **one scrollbar**: both panes sit
in one scroll box, each clipped to it, and the box's single scroll position moves both — the preview keyed to the source
by heading (the n-th heading of the text lines up with the n-th heading of the preview, the stretches between them
moving proportionally), so a long section on one side never leaves the other behind. Typing in Split posts the text to
`previewAction` again 400 ms after the last keystroke (the editor's own request, not a swap, so no View Transition
freezes the page while you type); a newer reply always wins. `preview: false` drops the Write / Preview switch for a
reply box, and `"tab"` is the default. Below 576px the Split button is hidden — two columns need the room.

**Bubble toolbar.** `bubble: true` floats a small toolbar over selected text — bold, italic, strikethrough and link,
plus underline in html mode and inline code in markdown — placed beside the selection (`uiFloat.place`, above it when
there is room) and closed by a click elsewhere or Escape (`uiLayer`). It is a shortcut, not a second toolbar: the main
toolbar stays the keyboard path to every command, and **Alt+F10** moves focus into the bubble while it shows (arrow keys
walk it, Escape returns to the text).

**Uploads in place.** With `uploadAction`, a dropped or pasted image is sent over `XMLHttpRequest` so its progress can
be shown: a placeholder with a thumbnail, the file name and the kit's `<progress>` bar sits where the caret was (html),
or in a tray under the text while the text holds an `![Uploading…]()` marker (markdown). It becomes the image when the
route answers with a URL, or stays in an error state with the reason and a Remove button. Placeholders never reach the
submitted value.

**Autosave.** `autosave: { action, delay? }` posts the draft after `delay` ms without a keystroke (default 1500) —
urlencoded, the field named like the editor, CSRF and swap headers from `<body data-*>`. The status bar says Unsaved
changes, Saving…, Saved or Not saved with a **Try again** button (a status bar is drawn for it even with
`statusBar: false`); only the outcome is announced, politely. A save never runs while an image is still uploading, a
second one waits for the first, and `editor:saved` / `editor:save-error` fire on the root. The route answers any 2xx;
the editor does not read the body. In a `Form({ guard })` or one with a save bar, a stored draft clears the unsaved mark
when this text is the only thing changed since the form was last clean; a change in any other field keeps it. A Modal or
Sheet with `guard` goes by the same rule before it asks "Discard changes?". Leaving the page sends a draft still waiting
for its pause (a `keepalive` request, up to 64 KB, an image marker included), and the browser asks before leaving only
while the last save failed.

```ts
Editor({ id: "doc", name: "doc", mode: "html", value, autosave: { action: "/docs/42/draft" }, cursors: "doc-42" });

const Saved = template(() => html``, "Saved"); // nothing to show: the editor reads the status alone
app.post("/docs/42/draft", { template: Saved }, async (ctx) => {
  const { doc } = (await ctx.payload) as { doc: string };
  await drafts.save(42, sanitize(doc)); // still the server's job
  return { content: {} };
});
```

**Live cursors.** `cursors: "<channel>"` shows other people's carets and selections as coloured markers with their
names. The editor subscribes through rAPId's live bridge (`ui.live: true`; it never opens a socket) and reads each
`rapid:push` on that channel: `data` is `{ id, name, offset, end?, tone? }` (or a list, or `{ cursors: [...] }`), the
offsets counting characters of the text — the textarea's value in markdown, the visible text in html mode — and
`{ id, gone: true }` removes one; `tone` 1–6 picks one of the `--editor-cursor-*` colours, otherwise the id does. The
editor reports its own caret as `editor:caret` (`{ start, end }`, the same offsets) for the app to publish. This is
**presence UI only**: nothing here merges edits, so two people typing in the same place still overwrite each other's
saves — real co-editing needs an operational-transform or CRDT layer on the server. Pair it with `Presence` for the list
of who is here.

See also: [Validation](#validation).

---

## Choices

### [Select](./reference/components-select.md)

```ts
Select({
  id: "plan",
  name: "plan",
  value: "team",
  placeholder: "Pick a plan",
  options: [{ value: "free", label: "Free" }, { value: "team", label: "Team" }, {
    value: "x",
    label: "Sold out",
    disabled: true,
  }],
});
```

Looks and behaves like the combobox (field, caret, list, arrow keys) minus free typing. A native `<select>` carries the
name and is what submits — and what a no-JS page shows. Give it an `id` or `name`. Inside a `FormField`, spread the
field's props (`control: (a) => Select({ ...a, name, options })`): `describedBy` goes on the button and the native
select as `aria-describedby`, and `labelledBy` names both (`aria-labelledby`): a page without the script shows the
native select, which the label's `for` does not reach.

`group` puts an option under a heading, as in a Combobox: `{ value: "fra", label: "Frankfurt", group: "Europe" }`. The
native select gets a real `<optgroup>`. Options keep the array's order and a new heading starts whenever the group
changes, so keep a group's options together and put the ones without a group first. The search hides a heading with
nothing left under it, and `searchable: 12` counts options only.

A page script that changes the native control itself — sets its `value` or `disabled`, or **refills its `<option>`s** (a
list that depends on another field) — dispatches `select:refresh` on it afterwards. The closed field shows the label for
the value and follows `disabled`; when the options differ from the list's, the list is rebuilt from them (value, label,
`disabled`, `<optgroup>` headings), an option that keeps its value keeps its lead, and an open list closes first.

```js
native.replaceChildren(new Option("Random", "random"), new Option("Words", "words"));
native.value = "words";
native.dispatchEvent(new Event("select:refresh", { bubbles: true }));
```

Every Select is **searchable by default**: the open list has a search box on top that filters the options as you type
(focus moves into it on open, Enter takes the first match, and typing on the closed field starts a search). The box is
unnamed and belongs to no form, so it never posts and never stops Enter in a sibling field from submitting.
`searchable: false` drops it and brings back the native-style type-ahead; a number is a threshold (`searchable: 12`
renders the box only for a list of twelve options or more, so one wrapper suits short and long lists);
`labels.searchPlaceholder`, `labels.search` and `labels.empty` word it. The list caps at `--dropdown-max-height`
(`min(20rem, 60vh)`) and scrolls, opening on the picked option. A Select fills its container's width and holds at least
`--select-min-width` (12rem, at most half the screen). For a narrow grid cell holding two Selects, `fit: true` drops
that floor so they share the cell instead of overflowing it; setting `--select-min-width` on any ancestor changes the
floor for every Select inside.

```ts
Select({
  id: "status",
  name: "status",
  clearable: true,
  size: "sm",
  options: [{ value: "live", label: "Live", tone: "success" }, { value: "failed", label: "Failed", tone: "danger" }],
});
```

An option's `tone` (`neutral | accent | success | warning | danger | info`, the kit's `Tone`) puts a dot before its
label in the list and beside the closed value, and the option carries `data-tone`. `clearable` adds a × that empties the
value (shown only while there is one; `labels.clear` names it). A pick fires `input` and `change` on the native control,
then `select:change` (`detail.value`) on the root. `size` is `sm | md | lg`, the field's height from
`--control-height-<size>`, matching an `Input` of that size. The list opens below the field, or above it when there is
no room, and shifts sideways to stay on screen; inside a scrolling table or a `[data-dropdown-clip]` box it floats free
of the clip. **Select or Combobox?** A Select is one value out of options the page already holds and works without the
script; a `Combobox` is for options the server searches, typed values (`creatable`) and several picks (`multi`).

See also: [Validation](#validation).

### [Combobox](./reference/components-combobox.md)

```ts
Combobox({
  id: "reviewer",
  name: "reviewer",
  label: "Assign reviewer",
  options: [{ value: "gh", label: "Grace Hopper", group: "Team" }, {
    value: "ag",
    label: "Ada Grant",
    meta: "Contractor",
  }],
  value: "gh",
  action: "/reviewers",
  hint: "Type to filter",
});
Combobox({ id: "tags", name: "tags", multi: true, value: ["a", "b"], options });
```

Free text + a listbox. With `action`, every keystroke asks the server for a new list (`?q=`) and your route returns
`ComboboxList({ id, options,
query, selected })`; without it the rendered options filter client-side. The value travels
in a hidden input (single) or one hidden input per token (multi; Backspace on an empty field pops the last). Keyboard:
opens when Tab or a press brings the focus (not when a script does, so a dialog or a form's first error is not covered),
arrows, Enter, Escape (only claimed while open). Typing highlights the option whose label is the text, else the first
match, so Enter takes it (arrows move the highlight); a creatable list showing its "Create …" row beside matches
highlights nothing, so Enter creates. `required` asks for a pick — one option, or at least one token with `multi`; typed
text that picks nothing does not count — reported by the browser in a plain form and inline by
`Form({ validate: true })`, worded by `requiredMessage`. The arrows stop at the first and the last option.

Typed text that picks nothing does not stay behind once focus leaves the field (Tab, a click elsewhere) or the create
form is cancelled. A multi field empties its text box. A single field takes the option whose label is exactly the text;
otherwise it goes back to the pick it held before the typing, or empties when it held none, so it never shows text while
it submits nothing. A tag field turns the text into a tag instead (`tags.addOnBlur`). Inside a `FormField`,
`describedBy` adds the field's help or error to the input's `aria-describedby`.

A multi combobox leaves its picks out of the list each time it opens or is searched (`hideSelected: false` keeps them,
ticked); a pick made while the list is open keeps its row until then, so nothing moves under the pointer, and a search
that finds only picks says "Already selected." (`labels.alreadySelected`). For a large, server-searched set:
`openOn: "type"` with `minChars` keeps the list shut — and unfetched — until enough is typed (it also drops the chevron;
`caret` overrides); the route returns one page as `ComboboxList({ …, total })`, which ends with "Showing 50 of 9,812.
Keep typing to narrow." (`labels.more`); and `selectedOptions` gives the labels of picks that page does not hold, so a
token never shows a raw id.

A combobox with no visible `label` — a filter in a toolbar — takes `ariaLabel` ("Organisation"), or `labelledBy` with
the id of a caption already on the page; either names the input and its list. With a `label`, the label names both.
`clearable` puts a × in a single field while it holds a pick (`labels.clear` names it); it empties the field and fires
`combobox:change` with an empty value.

`disabled` locks the field (nothing typed, picked, removed or submitted); `error` renders a message in the slot
`Form({ validate })` reports into (`invalid` alone only marks the field), and `attrs` reach the root. With `multi`, the
arrow keys walk from the start of the text box onto the tokens, Backspace or Delete on a token removes it, the input is
described by what is picked and every change is announced politely (`labels` rewords it) and fires `combobox:change`
(`detail.values`; a single field sends `detail.value`). A server search that fails says "Could not search. Try again."
(`labels.error`). A form reset puts back the picks the page was rendered with.

**Creating a value** — `creatable: true`:

```ts
Combobox({ id: "client", name: "client", label: "Client", creatable: true, options: clients });
Combobox({
  id: "stops",
  name: "stops",
  multi: true,
  creatable: true,
  options: cities,
  value: ["accra", "Zanzibar"],
});
```

Text that is no option's label and not already picked (compared trimmed, ignoring case) ends the list with a **Create
"…"** row (`labels.create`, with `{value}`). It is an option like the others — the arrows reach it, Enter or a click
takes it, and it is highlighted by itself when nothing else matches. Single: the text becomes the value. `multi`: it
becomes a token. `combobox:create` fires on the root (`detail.value` is the text) so the page can persist it. It keeps
to `required` (typed text is still not a value until the row is taken), `disabled`, `hideSelected` and `openOn: "type"`.

What the server receives: **`<name>` carries every pick, and `<name>-new` repeats the ones that were typed in** — so a
handler whose options are plain words can read `<name>` alone, and one whose options are ids reads `<name>-new` first.
`picksFrom(body, "stops")` from `@tundralibs/ui/shared/compose` returns `{ picked, created }` either way. Without the
script nothing can be picked from a list, so the text box itself posts as `<name>-new` and the hidden value stays out:
look the text up among your labels before creating anything — a handler must do that anyway, because two people can
create the same thing at once. A value passed in `selected` that no option holds is rendered as a created one.

With `action` the route knows whether the text exists, the page does not: return
`ComboboxList({ id, options, query, create: exists ? undefined : query })` and the row comes with the fragment (tokens
on the page survive the swap, and a row for text that is a token already is not shown).

#### Tag fields — `Combobox({ multi, creatable, tags })`

```ts
Combobox({ id: "tags", name: "tags", label: "Tags", multi: true, creatable: true, tags: true, options: [] });
Combobox({
  id: "labels",
  name: "labels",
  label: "Labels",
  multi: true,
  creatable: true,
  tags: { max: 5, maxLength: 24, pattern: "[a-z0-9-]+" },
  options: ["bug", "feature", "docs"].map((tag) => ({ value: tag, label: tag })),
  value: ["bug"],
  required: true,
});
```

A free-text token field is the creatable multi Combobox with `tags`. A token is made by Enter, by a separator as it is
typed (`tags.separators`, default `[","]`), by a pasted list (split on the separators, line breaks and tabs, trimmed,
de-duplicated), when focus leaves the field (`tags.addOnBlur: false` turns that off) and when the form is submitted —
never while an IME is composing. Backspace in the empty box selects the last token (focus moves to its button) and a
second one removes it; the arrow keys walk the tokens; every token has a remove button. A duplicate, however it is
cased, is dropped and its token outlined. `options` are suggestions: the list opens as you type (`openOn` defaults to
`"type"`) and ends with an "Add …" row.

Unlike a plain creatable multi field, every token posts under `<name>` alone (no `<name>-new`), and the markup is one
text box holding the separated list — what a page without the script posts. `tagsFrom(body, name)` from
`@tundralibs/ui/shared/compose` reads either (pass the same `separators` if you changed them).

`tags.max` tokens, `tags.maxLength` per token and `tags.pattern` per token (written like the `pattern` attribute) are
enforced as you go: a token that breaks one is **refused, not dropped** — it stays in the box and its message becomes
the field's validity, shown inline by `Form({ validate: true })` and by the browser in a plain form, and the form will
not submit until it is fixed. `required` asks for at least one token. `labels` replaces any built-in text, the messages
included (`labels.pattern`, `labels.maxLength`, `labels.max`, with `{value}` and `{max}`). The server must apply the
same rules.

With `action` the server searches instead, answering with `ComboboxList({ id, options, query, create })` where an
option's value and label are both the tag. Events are the Combobox's: `combobox:create` for a tag typed in,
`combobox:change` for any change.

**Creating with more than a name.** A tag with a category needs a small form, not just the typed text. `createForm`
(your own fields, any kit controls; one marked `data-combobox-create-text` is prefilled with what was typed) renders a
panel that the "Create …" row and the `createButton` (+) open beside the field. Save checks the fields' own rules, then:

- with `createAction`, POSTs them (CSRF and swap headers from `<body data-*>`). A 200 answers with
  `ComboboxCreated({ value, label, lead })`, which becomes the pick (a token in a multi, with `tokenLead` its `lead`
  chip); a 422 answers with the fields again, the error in them, and the panel stays open;
- without one, the cancelable `combobox:creating` event (`detail: { text, data, done, fail }`) lets your own code save
  it: call `done({ value, label, lead })` or `fail(message)`. With neither, the typed text becomes the option, as a
  plain create does.

The new option joins the list, so removing its token later offers it again, and the fields go back to what they were
rendered with. The fields stay `disabled` while the panel is shut, so a page without the script never posts them.

See also: [Validation](#validation).

### [ChoiceCard, ChoiceCardGroup](./reference/components-choice-card.md)

```ts
ChoiceCardGroup({
  id: "plan",
  type: "radio", // or "checkbox"
  name: "plan",
  label: "Plan",
  columns: "3",
  required: true,
  value: values.plan,
  error: fields.plan,
  hint: "You can change plans at any time.",
  items: [
    { value: "starter", label: "Starter", description: "Three seats.", aside: "Free" },
    { value: "team", label: "Team", description: "Unlimited workspaces.", aside: "$12 / seat", media: Icon("users") },
  ],
});
ChoiceCard({ type: "checkbox", id: "audit", name: "addons", value: "audit", label: "Audit log", aside: "+$4" });
```

Radios and checkboxes drawn as cards. The whole card is the `<label>` of a real input that stays in the tab order, so
the arrow keys move through a radio set and Space toggles a checkbox with no script; checked, focused, disabled and
invalid are sibling rules off the input, and the corner mark changes shape as well as colour. The group is a
`<fieldset>` with a `<legend>`, `columns` 1 to 4 (stacked on a phone, two per row from 576px) and a `hint` or `error`
wired with `aria-describedby`; an `error` frames every card for as long as the message is there. A required radio set in
a `Form({ validate })` gets one message for the whole set. A checkbox group takes `min` and `max` (and their messages),
as a [ChoiceGroup](#switch-choice-segmented-slider) does.

See also: [Validation](#validation).

### [Switch](./reference/components-switch.md), [Choice](./reference/components-choice.md), [Segmented](./reference/components-segmented.md), [Slider](./reference/components-slider.md)

```ts
Switch({ id: "deploy", name: "deploy", label: "Deploy on merge", hint: "Pushes to main ship.", checked: true });
Switch({ name: "analytics", checked, showState: true }); // the word follows the state, no script
Checkbox({ name: "opt", label: "Option A", checked: true });
Radio({ name: "size", value: "m", label: "Medium" });
ChoiceGroup({
  label: "Channels",
  id: "channels",
  inline: true,
  items: [Checkbox({ label: "A" }), Checkbox({ label: "B" })],
});
Segmented({
  id: "view",
  name: "view",
  ariaLabel: "View",
  value: "board",
  options: [{ value: "board", label: "Board" }, { value: "grid", icon: Icon("dashboard"), ariaLabel: "Grid" }],
  size: "sm",
  block: true,
});
Slider({
  id: "workers",
  name: "workers",
  label: "Concurrency",
  min: 1,
  max: 32,
  value: 12,
  unit: "workers",
  unitOne: "worker",
});
Slider({ id: "tier", name: "tier", label: "Size", min: 0, max: 3, value: 1, scale: ["S", "M", "L", "XL"] });
FormField({ label: "Position size", id: "size", control: Slider({ id: "size", name: "size", showValue: true }) });
Slider({
  id: "price",
  name: "price", // posts price and price_end
  label: "Price",
  range: true,
  max: 500,
  step: 10,
  value: 120,
  valueEnd: 380,
  minGap: 20,
  unit: "USD",
  labels: { from: "Lowest price", to: "Highest price" },
});
```

`Segmented` is a real radiogroup (it submits; a thumb glides to the checked option). It is as wide as its options and
never wider than its container: on a phone a long set scrolls sideways inside the control, the thumb with it (`block`
fills the row instead). To submit on change through rAPId, wrap it in a `<form
data-action data-target method="get">`.
`indicator: "clip"` makes the checked text change colour exactly at the thumb's edge: segmented.js clones the labels
into an `aria-hidden`, inert copy painted in the checked style (the thumb's ground and the checked text colour) and
clips it to the checked label; the clip and the thumb move together on a click and jump on the arrow keys, Space or a
resize. Without the script, in forced colours (where the real checked label keeps its highlight) and to anything that
reads the form it is the same radiogroup. Every colour is a token, so a theme's dark blocks restyle it. `Slider` keeps a
live `<output>` and paints its track from a custom property set by the script; its own `label` turns the output on, and
inside a `FormField` (whose label already names it) `showValue: true` shows the value without a second label.

`Segmented` sizes are `sm | md | lg` (30 / 36 / 44, from `--control-height-*`, so it lines up with a button or field of
the same size). `required` puts `required` on every radio (form.js or the browser reports "pick one", wording from
`requiredMessage`), `invalid` paints a server error, and `describedBy` points the group at a `FormField`'s help. When
the options overflow on a phone, the edge that has more fades out (`data-more-start` / `data-more-end`). **When to
use:** two to five short single choices; more or longer options are a `Select` or a radio `ChoiceGroup`, options that
need a description are a `ChoiceCardGroup`.

`Switch` and `Choice` take `size` (`sm | md | lg`): the track and the box follow the control height of that size, the
label its type. Both take `required` + `requiredMessage` (a switch that must be on, such as a consent), and `Switch`
takes `invalid` and `describedBy`. A disabled choice's label takes the disabled colour; its hint stays readable.

`Slider({ range: true })` is two native range inputs over one track, so the keyboard, touch and the form post are the
browser's own: `name` and `<name>_end` (the `DatePicker` range convention), ids `<id>` and `<id>-end`, values `value`
and `valueEnd`. The script paints the span between them, shows both in the output (`labels.range`, default
`"{from} – {to}"`) and keeps them `minGap` apart (0 lets them meet; they never cross, and a listener of yours never sees
them crossed). `labels.from` / `labels.to` name the thumbs; `ariaLabel` names the pair when the slider has no `label`. A
press on the track moves the nearer thumb, and when the two sit on one spot the direction of the drag picks which one
leaves. `format` writes the first paint and each thumb's `aria-valuetext`; once a thumb moves the script writes the
number with its `unit`, or the `scale` label, because a function cannot reach the page. Without the script the page
shows two labelled native ranges and no painted track. Every change a person makes fires `slider:change` on the root
(`detail: { value, valueEnd }`; a single slider sends `{ value }`).

`Switch({ showState: true })` renders both state words and CSS shows the one matching the checkbox, so the word is right
at every moment without a script or a re-render. They are "On" and "Off"; `labels` replaces either (`on: "Shown"`,
`off: "Hidden"`), and without `showState` no word is drawn. Alone, the word is the switch's label; beside a `label` it
is a quiet echo after it, hidden from assistive tech (which announces checked / unchecked itself).

```ts
Checkbox({ id: "terms", name: "terms", label: "I accept the terms", hint: "Read them first.", error: fields.terms });
Checkbox({ id: "all", label: "All channels", selectAll: "notify" }); // checks and reflects every name="notify" box
Checkbox({ name: "some", label: "Some of them", indeterminate: true });
```

A `Choice` takes `hint` and `error` (with an `id`): the text sits under the label and describes the input
(`aria-describedby`), the label alone stays its name, and `error` marks it `aria-invalid`. In a `Form({ validate })` a
required box's message lands in the same place. `indeterminate` has no HTML attribute, so the box carries
`data-indeterminate` and choice.js sets the property on load and after a swap; without the script the box shows as the
server rendered it, unchecked or checked. `selectAll: "<name>"` makes a box the parent of the checkboxes of that name in
its form: it checks or clears them and shows checked, unchecked or indeterminate as they change (`choice:change`). The
server still reads the children, never the parent.

```ts
FormField({
  id: "days",
  label: "Delivery days",
  required: true,
  control: ({ id, labelledBy }) =>
    ChoiceGroup({
      id,
      labelledBy,
      min: 2,
      minMessage: "Pick two days or more.",
      items: days.map((day) => Checkbox({ name: "days", value: day, label: day })),
    }),
});
```

**At least so many boxes**: `ChoiceGroup({ min })` of checkboxes (and `ChoiceCardGroup({ type: "checkbox", min })`) asks
for `min` ticked ones, which no native attribute can say. The group is one field: a `Form({ validate })` shows one
message under it, not under its first box, moving between the boxes is not leaving it, and ticking enough clears it. In
a plain form the browser reports it on the first box. The message is `minMessage`, else `labels.min` ("Pick at least
{n}.") or `labels.minOne` ("Pick at least one."). A disabled box does not count, so a group with fewer live boxes than
`min` asks for those, and one with none asks for nothing. choice.js does the check, so the server must check it too.

**At most so many**: `max` works the same way, alone or with `min` (`min: 2, max: 2` asks for exactly two), with
`maxMessage`, else `labels.max` ("Pick no more than {n}."). No box is refused a tick: past the limit the message says
what to do, and unticking enough clears it. Radios ignore both.

Both are drawn by the kit rather than the browser (`appearance: none` on the native input, which still submits and still
takes the keyboard). A switch's thumb squashes wider while it is pressed (`--switch-thumb-press-width`) and slides over
when let go. A checkbox's tick, or its dash when indeterminate, is an SVG stroke that draws itself in when the box is
checked, and a radio's dot grows from the middle. Under reduced motion each state simply appears, and in forced colours
both are drawn in system colours, so checked and unchecked still read apart.

See also: [Validation](#validation).

### [Transfer](./reference/components-transfer.md), [ColorPicker](./reference/components-color-picker.md), [Rating](./reference/components-rating.md)

```ts
Transfer({
  id: "members",
  name: "members",
  options: [{ value: "ada", label: "Ada" }, { value: "grace", label: "Grace", selected: true }],
  sourceTitle: "Available",
  targetTitle: "In the team",
});
ColorPicker({
  id: "brand",
  name: "brand",
  ariaLabel: "Brand colour",
  value: "#2563eb",
  presets: ["#2563eb", "#16a34a"],
});
ColorPicker({ id: "overlay", name: "overlay", ariaLabel: "Overlay", alpha: true, format: "rgb", size: "sm" });
ColorPicker({ id: "label", name: "label", ariaLabel: "Label colour", clearable: true }); // may be empty
ColorPicker({ id: "ink", name: "ink", ariaLabel: "Text colour", value: "#8b5cf6", compact: true }); // a toolbar button
Rating({ id: "stars", name: "stars", ariaLabel: "Your rating", value: 4, clearable: true });
Rating({ id: "stay", name: "stay", ariaLabel: "Rate your stay", required: true, requiredMessage: "Pick a rating." });
Rating({ id: "avg", ariaLabel: "Average rating", value: 4.5, readonly: true, size: "sm" });
```

A transfer list is a native `<select multiple name>` (what a page without the script shows and posts) enhanced into two
listboxes with search, move buttons, Space to mark, Enter or a double-click to move, Ctrl+A, and a `required` that
reports like a Select's; `maxHeight` (`sm | md | lg`, 15 / 24 / 36rem) caps each list, a move is announced, and it
stacks below 768px. The colour picker is a native `<input type="color">` enhanced with a saturation square (drag or
arrow keys), hue and alpha ranges, a text field in the format you choose and a contrast readout against the surface;
`alpha` or a non-hex `format` submits the formatted value through a hidden input. A rating is a radio group of stars
that works without a script (the DOM order is reversed so CSS can fill "every star up to the checked one"); `readonly`
renders a half-star display with one accessible label, `clearable` lets a second click on the chosen star, Delete or
Backspace clear it. The arrow keys follow the stars and stop at the first and the last. A rating's `required` makes one
star a must (every radio carries `required`), `invalid` and `describedBy` take a server error; an `sm` rating keeps
small stars but each is a 24px target. On a touch screen every star is 44px to press and drawn large enough to fill most
of it (28, 32 and 36px for `sm`, `md` and `lg`); a read-only rating keeps its size. The colour picker takes `size` like
an `Input`, and its panel opens through the same picker shell as the date and time pickers (flips above when there is no
room, Escape closes and returns focus).

In a transfer list a letter goes to the next name that starts with it. An `invalid` one (or one the validator reports)
takes the danger frame on both lists.

A `clearable` colour field starts empty without a `value`, shows a × while it holds a colour and posts an empty string
when it holds none (`labels.placeholder` and `labels.clear` word it); without it a colour field always holds a colour.
With `required` too, an emptied field is reported ("Pick a colour.": `requiredMessage`, `labels.required`).
`color-picker:change` then carries `alpha: null`. `compact` draws the swatch and the chevron alone. The text field reads
`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `hsl()`. Anything else stays as typed: once the field is left it
turns invalid, a line says which formats it reads (`messages.invalid`, else `labels.invalid`, `{formats}` filled in),
and the form does not submit until it holds a colour again.

The contrast readout measures against the page's surface, which changes with the theme. `contrastWith` names what the
colour will really stand on: a hex colour, or the field that holds the other one (a `ColorPicker` or a plain input),
which it then follows. `minContrast` refuses a colour under that ratio like any other wrong value, in words
(`labels.lowContrast`: "Contrast is 2.10:1. It needs at least 4.5:1."). Two pickers may name each other; each reports
its own. The check runs in the browser, so the server must make it too.

```ts
ColorPicker({ id: "label", name: "label", ariaLabel: "Label", contrastWith: "#ffffff" }); // printed on white paper
ColorPicker({ id: "text", name: "text", ariaLabel: "Text", contrastWith: "#ground", minContrast: 4.5 });
ColorPicker({ id: "ground", name: "ground", ariaLabel: "Ground", value: "#fef3c7", contrastWith: "#text" });
```

```ts
Rating({ id: "score", name: "score", ariaLabel: "Your rating", effect: "pop" }); // pop | sweep | spark | liquid
Rating({ id: "love", name: "love", ariaLabel: "How much did you love it?", effect: "liquid", shape: "heart" });
Rating({ id: "avg-liquid", ariaLabel: "Average rating", value: 4.3, readonly: true, effect: "liquid" });
```

`effect` decides how a pick fills the stars: `pop` pops each newly filled star in turn, `sweep` wipes the fill across
the row, `spark` pops the picked star with a ring of sparks, and `liquid` pours liquid into each new star, which sloshes
and settles under a slow wave. Only a person's pick plays it; stars rendered filled by the server never replay, and
nothing plays under reduced motion (the stars simply fill). A read-only `liquid` rating draws fractions: 4.3 is four
full stars and a third of the fifth. `shape: "heart"` draws hearts in the danger colour; `--rating-color` retunes either
shape.

See also: [Validation](#validation).

---

## Pickers

### [DatePicker](./reference/components-datepicker.md)

```ts
DatePicker({ id: "due", name: "due", value: "2026-09-14", min: "2026-09-01" }); // client mode: typed or picked
DatePicker({ id: "ships", name: "ships", format: "mm/dd/yyyy" }); // how it is written; posts yyyy-mm-dd
Input({ type: "date", name: "born", calendar: false, autocomplete: "bday", max: "2026-09-14" }); // a birth date: typed only
DatePicker({
  id: "period",
  name: "period",
  range: true,
  value,
  valueEnd,
  inline: true, // server mode
  buildMonthHref: (y, m) => `/report?month=${y}-${m + 1}`,
  buildDayHref: (iso) => `/report?day=${iso}`,
  presets: [{ label: "Last 7d", href: "/report?preset=7d" }],
});
```

A client-mode date is **typed or picked**. The field is three number parts, day, month and year: digits fill a part and
move on, `/` `.` `-` or space move on too, ↑/↓ step a part, ←/→ move between them, Backspace empties one and then goes
back, and a pasted date fills all three (`25/12/2026`, `2026-12-25`, `25 Dec 2026`, `Dec 25, 2026`; in a range both at
once). The calendar button, Alt+↓ or F4 opens the calendar. `format` is the order and the separator, one of `dd/mm/yyyy`
(the default), `mm/dd/yyyy` or `yyyy/mm/dd` with `/`, `-`, `.` or a space between; the value stays ISO both ways. Set it
once for a whole app through the labels, and a field's own `format` wins:

```ts
const AppDatePicker = withLabels(DatePicker, { format: "mm/dd/yyyy" });
Input({ type: "date", name: "due", pickerLabels: { format: "mm/dd/yyyy" } });
```

`labels.format` is a setting, not text to translate, and a format that is none of these throws when it renders. The
first digit of a day or a month is not read as a number until its part is left or Enter is pressed, so typing 15 over 25
never says the 1st.

What is wrong with a date is said under the field once it is left, like any other rule of `Form({ validate: true })`: a
required date that is empty, one half typed, a day that does not exist (31 February, a 19th month: it stays as typed), a
date before `min` or after `max`, a closed day, a range that ends before it starts or lacks its start. The words are in
`labels`, or `messages` for one field. While a date is not whole nothing posts for it. `calendar: false` leaves the
calendar and its button out, and `autocomplete: "bday"` tells the browser it is a birth date it may fill in. In a range,
Escape after the first pick drops that pick; the next Escape closes. Weeks, months, years and a server-mode calendar are
picked, not typed. With scripting off the browser's own date field shows.

Month **and year** navigation, single or range, min/max, presets, `align:
"end"` to hug a right edge, `inline` to stay
in flow (an inline picker is page content and ignores outside clicks). Server mode makes month/day/preset links rAPId
swaps that re-render the whole control; the route returns `DatePicker(...)` again. Hidden inputs `name` / `name_end`
carry ISO dates.

```ts
DatePicker({ id: "timesheet", name: "timesheet", week: true, value: "2026-W49", min: "2026-W40" });
Input({ type: "week", name: "timesheet" }); // the same picker

// in the handler
const days = weekDates(body.timesheet); // { start: "2026-11-30", end: "2026-12-06" } | undefined
```

`week: true` (client mode) picks a whole **ISO 8601 week**: the calendar gains a week-number column, a day under the
pointer or holding focus lights up its row, and a pick takes the week (the arrow keys walk days and weeks). The value
posts as `YYYY-Www` and the trigger reads "Week 49, 2026" (`labels` rewords it). The year is the week-numbering year,
which is not always the calendar year: 28 December 2026 to 3 January 2027 is `2026-W53`, and 30 December 2024 is already
`2025-W01` — `isoWeek(date)` and `weekDates(week)` do that arithmetic for a handler. `value` takes a week or any date in
it, `min` / `max` are weeks. Without JS the control is a native `<input type="week">`; Firefox and desktop Safari have
none and show a text box, so the field carries a `pattern` and a `YYYY-Www` placeholder.

```ts
DatePicker({
  id: "visit",
  name: "visit",
  weekStart: "sunday", // "monday" by default
  disabledWeekdays: [0, 6], // 0 = Sunday
  disabledDates: ["2026-12-25"],
  clearable: true,
  size: "sm",
  ariaLabel: "Visit date", // no visible label: names the field
});
```

`weekStart` turns the week header and the grid; `disabledDates` (ISO days) and `disabledWeekdays` disable days the way
`min`/`max` do, and the client script skips them on a pick (the server must refuse them too). `clearable` adds a × that
empties the value; `size` matches an `Input` of that size; `ariaLabel` / `labelledBy` name a picker with no visible
label; `attrs` land on the root. The previous and next buttons stop at `min` and `max`, and a `required` picker asks
"Enter a date." (`requiredMessage`, `labels.required`). Every change a person makes fires `datepicker:change`
(`detail: { value, valueEnd }`, the end for a range) on the root. The field's text is the page's base size (15px, 16px
on a phone). The calendar is an APG date grid from the keyboard: Enter, Space or ↓ on its button opens it with focus on
the picked day (else today), the arrows move by day and week, Home / End go to the week's ends, PageUp / PageDown by
month (with Shift, by year), Enter or Space picks, and Escape closes and returns focus to where it was opened from. A
floating panel opens below the field or above it when there is no room, shifts sideways to stay on screen, and escapes a
scrolling table's clip. Hovering the picked day keeps its fill.

See also: [Validation](#validation).

### [MonthPicker · YearPicker](./reference/components-monthpicker.md)

```ts
MonthPicker({ id: "billing", name: "billing", value: "2026-09", min: "2026-01", required: true });
MonthPicker({ id: "period", name: "period", range: true, value: "2026-04", valueEnd: "2026-06" }); // period + period_end
YearPicker({ id: "tax-year", name: "tax_year", value: 2025, min: 2015, max: 2026 });
Input({ type: "month", name: "billing" }); // renders the MonthPicker
```

The DatePicker's trigger and panel around a grid of twelve: a year of months with previous- and next-year buttons
(`MonthPicker`, posts ISO `YYYY-MM`), or a page of twelve years (`YearPicker`, posts `YYYY`). Same vocabulary as the
DatePicker — `align`, `inline`, `open`, `disabled`, `min` / `max`, `required` + `requiredMessage`, `invalid`,
`describedBy`, `size`, `clearable` — plus `ariaLabel` for a picker with no visible label, and `labels` for every piece
of text (`labels.clear` names the ×). The grid is one tab stop: the arrow keys move through it and carry on into the
page before or after, Home / End go to the ends of the row (with Ctrl, of the page), PageUp / PageDown turn the page,
Enter or Space picks, Escape closes and returns focus to the trigger. A floating panel closes on a pick; an `inline` one
is page content and stays open.

Month names follow the page's language (`<html lang>`, through `Intl` in the script); the English names in the markup
are what a page without a declared language shows, and `labels.months` / `labels.monthsShort` fix them yourself. Without
JS the control is the native field in the markup — `<input type="month">` (a text box with a `pattern` and a `YYYY-MM`
placeholder where the browser has no month input) or `<input type="number">` with `min` / `max` / `step="1"`. A required
picker reports through its trigger, like the DatePicker. Both fire `monthpicker:change` (`detail: { value, valueEnd }`)
on the root and `change` on the field. Pass `today` wherever the markup must not change with the clock (a cached page, a
snapshot test). The CSS builds on the DatePicker's: a custom build that takes `monthpicker.css` takes `datepicker.css`
too.

See also: [Validation](#validation).

### [TimePicker](./reference/components-timepicker.md)

```ts
TimePicker({ id: "pickup", name: "pickup", value: "09:30", min: "08:00", max: "18:00", step: 30, required: true });
TimePicker({ id: "send-at", name: "send_at", zone: "UTC", ariaLabel: "Send at" });
TimePicker({ id: "doors", name: "doors", value: "19:30", hour12: true, clearable: true, size: "sm" }); // 07:30 PM
Input({ type: "time", name: "t" }); // renders the TimePicker
```

A 24-hour time as two typeable parts. Keyboard first: digits fill a part and jump on (`14` → minutes), `:` jumps too,
↑/↓ step a part, PageUp/PageDown move by `step` (stopping at `min`, `max` and midnight), a pasted `9:30` fills both;
Alt+↓ (or the chevron) opens a list of slots every `step` minutes (default 15) inside `min`–`max`, where typed digits
jump (`9` → 09:00) and Enter picks. Posts ISO `HH:MM` under `name`. `zone` is a label chip, nothing more. Without JS the
markup's native `<input type="time">` is the control; with it, `required`/`min`/`max` are reported on the hours, so
`Form({ validate: true })` shows them in the field's error slot (`messages` for the wording). The server checks them
too. Digits that are no time ("25:75") stay as typed, post nothing and are reported (`labels.impossible`).

`hour12` shows hours 1–12 and a third AM/PM part (A or P sets it, ↑/↓ flip it; `labels.am` / `labels.pm` word it), and
the list reads "7:30 PM"; the posted value is still 24-hour `HH:MM`. `clearable` adds a × (`labels.clear`), `size`
matches an `Input` of that size. The slot list opens below or above the field, caps at `--dropdown-max-height`, and
PageUp / PageDown, Home / End move through it. `timepicker:change` (`detail.value`) fires on the root for every change a
person makes. `formatTime12(value, am, pm)` is the same formatting for a server.

See also: [Validation](#validation).

### [DateTimePicker](./reference/components-datetimepicker.md)

```ts
DateTimePicker({
  id: "go-live",
  name: "go_live",
  value: "2026-10-01T09:00:00Z",
  min: now.toISOString(),
  presets: dateTimePresets(now), // Tomorrow 09:00 · In 1 week · End of month
});
DateTimePicker({ id: "from", name: "from", local: true }); // the viewer's zone, posted as UTC

// in the handler
const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
const goLive = dateTimeFrom(body, "go_live"); // "2026-10-01T09:00:00Z" | undefined
```

A `DatePicker` beside a `TimePicker`, posting **one ISO UTC instant** under `name`. On the first and last allowed days
the time's bounds follow `min`/`max`; a missing date is reported on the date ("Enter a date."), a missing time on the
time ("Enter a time."). `datetimepicker:change` (`detail.value`, the instant or `""`) fires once per change a person
makes. By default the parts are UTC wall time and the chip says so; `local: true` converts the value and bounds into the
viewer's zone, names it in the chip, and still posts UTC. The parts also post as `<name>-date` / `<name>-time` — all a
no-JS page can send — and `dateTimeFrom()` (`@tundralibs/ui/shared/compose`) reads whichever arrived. Presets are
instants the server computes (pass the request's clock) and show only with JS. `size`, `hour12` and `weekStart` pass
through to both halves.

See also: [Validation](#validation).

---

## Form layout

### [FormField](./reference/components-form-field.md), [Form](./reference/components-form.md)

```ts
Form({
  id: "signup",
  action: "/signup",
  error: formError,
  attrs: { "data-action": "/signup", "data-target": "#signup", "data-swap": "outer" },
  content: html`${
    FormGrid({
      fields: [
        FormField({
          id: "name",
          label: "Name",
          required: true,
          span: 6,
          error: fields.name,
          control: (a11y) =>
            Input({ id: "name", name: "name", invalid: a11y.invalid, attrs: { "aria-describedby": a11y.describedBy } }),
        }),
        FormField({
          id: "plan",
          label: "Plan",
          help: "Change any time.",
          span: 6,
          control: Select({ id: "plan", name: "plan", options }),
        }),
      ],
    })
  }${FormActions({ content: Button({ label: "Create", type: "submit" }) })}`,
});
```

**A save bar** for a settings page: `Form({ saveBar: true })` pins "Unsaved changes", Discard and Save to the bottom of
the screen while the form holds edits. Discard is a reset (every kit control goes back to the value it was rendered
with), Save a submit that shows the button's loading state while rAPId's request runs and keeps the bar up until the
reply lands; a refused save brings the edits back as unsaved. It turns `guard` on (that is what tracks the edits), an
`autosubmit` form never shows one, and the words are `labels.unsaved` / `discard` / `save`. The bar is the form's last
child, sticky above the safe area and a `RailLayout` phone tab bar (`--layout-tabbar-height`); its room at the end of
the form is kept while it is hidden, so it never moves anything when it appears. It is a labelled region whose text is
announced politely once; focus stays where it is. Without JS nothing can tell the form is unsaved, so the bar stays up
with its buttons and without the text.

An edit page that has somewhere to go back to passes `saveBar: { cancelHref: "/settings" }`: a Cancel link
(`labels.cancel`) takes Discard's place. Following it does not ask about the unsaved edits, since leaving them is what
it is for.

```ts
Form({
  id: "workspace",
  action: "/settings/workspace",
  saveBar: true,
  csrfToken: view.csrfToken,
  attrs: { "data-action": "/settings/workspace", "data-target": "#workspace", "data-swap": "outer" },
  content: FormField({ id: "ws-name", label: "Workspace name", control: Input({ id: "ws-name", name: "name" }) }),
});
```

`FormField({ optional: true })` prints "(optional)" (`labels.optional`) instead of marking the required ones with `*`;
`layout: "horizontal"` puts the label beside the control from 768px (a settings page).
`FormFieldset({ legend,
description, content, error, required })` is the `<fieldset>` for a group that one `<label for>`
cannot name — a set of radios, an address block — with the same error wiring as a field. `FormGrid` is a 12-column grid
that reads its own width (a container query): narrower than 36rem every field takes the row, whatever the viewport.
`FormActions` is the button row; it wraps.

**Show a part of a form by value** (`data-show-when`, shared/js/show-when.js): a panel follows another control and is
shown only while that control holds one of the listed values. The control is a selector, looked up in the panel's form
first: an id, or `[name=…]` for a radio group. `data-show-value` lists the values, separated by spaces; without it the
panel shows while the control holds anything (a checked box or switch, a picked radio, a non-empty field).

```ts
html`${Radio({ name: "pay", value: "card", label: "Card" })}${
  Radio({ name: "pay", value: "invoice", label: "Invoice" })
}
<div data-show-when="[name=pay]" data-show-value="card">${cardFields}</div>
${Switch({ id: "remind", name: "remind", label: "Send a reminder" })}
<div data-show-when="#remind">${reminderFields}</div>`;
```

Radios count their checked value, checkboxes and switches the value of each checked box, a select its value — a kit
Select fires `change` on its native control, so follow `#<select id>-native`. Follow a `Combobox` or a tag field by its
name (`[name=team]`, what is picked), not by its id, which is the box that is typed in, and a `Repeater` by its number
of rows: `data-show-unless="[name=<name>-count]" data-show-value="0"` shows a panel while there is a row. A hidden panel
is `hidden` and every control in it is disabled while it is, so it is neither validated nor posted (a control the page
disabled itself stays disabled). Panels are applied on load, in swapped markup, on every change and after a reset;
nothing is announced, since the panel appears beside the control that was changed. Without the script every panel shows
and posts, so the server ignores the fields that do not apply. A panel may follow a control inside another panel, before
or after it in the page.

`data-show-unless` is the mirror: the panel shows while the control does **not** hold one of the `data-show-value`s, or,
without values, while it holds nothing. A panel with both attributes shows when both agree; `data-show-value` then
belongs to `data-show-when`. Nest two panels when each needs its own values.

```ts
html`${Checkbox({ id: "same", name: "same", label: "Bill to the delivery address", checked: true })}
<div data-show-unless="#same">${billingAddress}</div>
<div data-show-unless="#plan-native" data-show-value="free">${cardFields}</div>`;
```

`Form` lays its children out as a column of fields (`.form`). A form that is not a column turns that off with
`layout: false` and brings its own class in `attrs`: a filter bar (`attrs: { class: "cluster" }`, or your toolbar's
class), or a one-button POST in a table row, a menu or a sentence, whose button would otherwise stretch to the form's
width. Everything else stays: the CSRF field, the error banner, `validate`, `guard` and `autosubmit`.

```ts
Form({
  action: "/session/end",
  csrfToken: view.csrfToken,
  layout: false,
  content: Button({ label: "Sign out", type: "submit" }),
});
```

See also: [Validation](#validation) — `validate` and `guard`, the props every field shares, and the error summary.

### [Repeater](./reference/components-repeater.md)

```ts
Repeater({
  id: "lines",
  name: "lines",
  label: "Invoice lines",
  min: 1,
  max: 20,
  reorder: true,
  labels: { add: "Add line", row: "Line {n}", remove: "Remove line {n}", removed: "Line {n} removed" },
  rows, // one value per row
  row: (index, line) =>
    FormGrid({
      fields: [
        FormField({
          id: `lines-${index}-desc`,
          label: "Description",
          span: 6,
          error: fields[`lines-${index}-desc`],
          control: Input({ id: `lines-${index}-desc`, name: `lines-${index}-desc`, value: line?.desc }),
        }),
        FormField({
          id: `lines-${index}-qty`,
          label: "Qty",
          span: 6,
          control: Input({ id: `lines-${index}-qty`, name: `lines-${index}-qty`, type: "number", value: line?.qty }),
        }),
      ],
    }),
});
```

A list of field rows a person can add to, remove from and (with `reorder`) rearrange. It renders no `<form>`; put it in
yours. `row` is called with a number for every real row and once with a placeholder for the `<template>` row the script
clones, so every id, name, `for` and `aria-*` reference carries the index.

**Names.** rAPId's body parser keeps a form's keys flat and as written (a repeated name becomes an array, brackets are
not parsed), and `formState()` hands back only top-level strings in `values`. So a row's fields are named
`<name>-<index>-<field>`: each is a top-level string, survives a failed validation, and can carry its own message in
`fields`. `@tundralibs/ui/shared/compose` reads them:

```ts
import { applyRowOp, rowOpFrom, rowsFrom } from "@tundralibs/ui/shared/compose";

app.post("/invoices/new", { template: InvoiceLines }, async (ctx) => {
  const body = ((await ctx.payload) ?? {}) as Record<string, unknown>;
  const op = rowOpFrom(body, "lines"); // a Repeater button submitted (no script): add, remove:2, up:1, down:0
  if (op) {
    return {
      content: { state: "editing", rows: applyRowOp(rowsFrom(body, "lines"), op, { blank: {}, min: 1, max: 20 }) },
    };
  }
  const form = await formState(InvoiceBody, body);
  if (!form.ok) return { content: { ...form.error, rows: rowsFrom(form.error.values, "lines") } };
  return { content: { state: "saved" }, redirect: "/invoices" };
});
```

**Without script** Add, Remove and the move buttons are real submit buttons (`<name>-op`, with `formnovalidate`): the
handler applies the op and renders the form again. **With repeater.js** nothing is posted: Add clones the template row,
Remove fades the row out and renumbers the rest so the indices stay dense, focus moves to the new row's first control
(after a removal to the next row's, else to Add), removals and moves are announced, and `repeater:change` fires. At
`min` and `max` the buttons are `aria-disabled` and described by the reason. A hidden submit button ahead of the rows
keeps Enter in a field from pressing the first Remove (`defaultSubmit`). A cloned row's fields are set up as they
arrive, pickers and sliders included.

See also: [Validation](#validation).

---

## Validation

Everything a form checks, in one place. The browser's own rules do the checking, the kit shows what they say in the
field's error slot, and the server has the last word in that same slot. The rules themselves are props of the fields:
`required`, `minLength`, `pattern`, `min`, `match` and the rest are under [Input](#input).

### Checking in the browser

**Client-side validation** is one prop: `Form({ validate: true })`, and **unsaved-changes protection** another,
`Form({ guard: true })`, which asks before the page is left once any field changed, until the form submits. form.js
replaces the browser's bubble with the same message rendered inline in the field's error slot — the markup a server
error uses — on the field's first blur and on submit; an invalid submit is stopped before rAPId's runtime sees it and
the first invalid field gets focus. The rules are the native constraint attributes plus `match` and a password's
`strengthMin`; the wording is the browser's, or `messages` per rule. A server-rendered error stays until the user edits
that field. A required `Select` is reported on its visible field in any form — its native `<select>` is hidden behind
the UI, where a browser alone would block the submit without a word — and a required `Combobox` the same way. Without JS
the browser validates natively, and the server validates regardless — the client layer is feedback, never the gate.

A submit that is vetoed shakes the first refused field once, beside moving focus to it: in a `Form({ validate })` and in
a plain form the browser checks (form.js takes the `invalid` event), on the field's visible frame (a Select's button, an
`InputGroup`). Nothing shakes under reduced motion; the inline message and the focus move are the signal that does not
depend on it. A script with its own check calls `uiMotion.shake(control)` for the same beat.

### The field contract

**The one field contract.** Every control that can sit in a `FormField` takes the same props, by the same names, and
honours them:

- `value` (and `valueEnd` for a range) where it holds one, `disabled`, `readonly` where the control has such a state,
  `size`.
- `invalid` (`aria-invalid` and the danger frame) and `describedBy` (ids for `aria-describedby`).
- `required` + `requiredMessage`, the text shown when nothing was entered (`data-msg-required`). `messages` holds the
  wording of the other rules (`pattern`, `min`, `incomplete`…) and never `required`.
- `labelledBy` (the id of a visible label) and `ariaLabel` (the name when there is none, which wins). A control in parts
  puts the label before each part's own name: "Start time Minutes", "Price From", "Code Digit 1 of 6".

That covers Input (every `type`), Textarea, NumberInput, Select, Combobox, Slider, Segmented, Rating, ToggleGroup,
Transfer, Otp, Dropzone, FileInput, InlineEdit, Editor, Switch, Choice, ChoiceCard, ChoiceCardGroup and the date, month,
time, date-time and colour pickers. `FormField`'s `control` callback receives
`{ id, describedBy, invalid, required, labelledBy }`; spread it. A click on the field's label focuses the control, also
when the control is a group.

```ts
FormField({
  id: "email",
  label: "Email",
  required: true,
  help: "We never share it.",
  error: fields.email,
  control: (a) => Input({ ...a, name: "email", type: "email" }),
});
```

A composite control (an email with a domain Select, a tel with a country code, a TimePicker) reports one error: each
error slot belongs to the control that wrote it (`data-for`), and a part that checks valid never clears another part's
message. The control's frame turns red — a group, a NumberInput, an editor, an Otp's cells — from the server's class and
from the validator's `aria-invalid` alike, and stays red while focused. Outside a FormField the message goes after the
control's outermost wrapper. Messages are written once per change (a polite region; `role="alert"` only on submit), and
the counter speaks only from 90% of its limit. With `validateAction`, the field shows a running bar while the server
checks, and `messages.valid` ("Available.") once it answers with nothing to say.

### What pickers and composite fields report

A control the browser cannot check by itself reports through the same slot, on the part a person can see:

- [DatePicker](#datepicker): a missing or half-typed date, a day that does not exist, one outside `min` / `max`, a
  closed day, a range the wrong way round. [MonthPicker and YearPicker](#monthpicker--yearpicker) report on their
  trigger.
- [TimePicker](#timepicker): on its hours, for a missing, impossible or out-of-bounds time.
  [DateTimePicker](#datetimepicker): a missing date on the date, a missing time on the time.
- [Select](#select) and [Combobox](#combobox): on the visible field; typed text alone is not a pick.
- [ColorPicker](#transfer-colorpicker-rating): text it cannot read as a colour, or none in a `required` field that can
  be cleared. [Masked inputs](#masked-inputs-input-mask-): an impossible time, or a value that stops short of its mask.
- [Password](#password-input-type-password-): `strengthMin` and `match`. [CardFields](#cardfields): the number, expiry
  and CVC formats.
- A [ChoiceGroup](#switch-choice-segmented-slider) or [ChoiceCardGroup](#choicecard-choicecardgroup) with `min` or
  `max`: too few or too many boxes ticked, once, under the group.
- [Dropzone](#dropzone) and [FileInput](#fileinput): a file of the wrong type or too large.
- [Editor](#editor): `required`, and text past `maxLength`. [Otp](#otp): `required`, on the first cell.

### Asking the server about one field

`validateAction` posts `<name>=<value>` once the native rules pass and shows a non-empty text reply as the field's
error, pinned until the value changes. To show an answer while someone still types, without refusing anything, use
[`action`](#input). The route's side of it is in [rAPId integration](./UI-Rapid.md#forms).

### Errors from the server

A submission the server refuses comes back as rAPId's `RapidFormError` (`{ state: "error", message, fields, values }`).
`Form({ error })` draws the summary, `FormField({ error: fields.email })` the message at each field, and
`Input({ value: values.email })` fills the field again. The handler is in [rAPId integration](./UI-Rapid.md#forms).

**The error summary.** `Form({ error, fieldLabels, fieldIds })` renders the banner (`FormErrorAlert`) as a list of
links: each item names its field by label and focuses it on click. A label you do not pass is read from the field's own
`<label>` in the page, an id you do not pass is the field's name. The banner takes focus when it arrives by a swap.
