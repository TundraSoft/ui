# Components

A tour of every component by group, with the props you reach for first and the behaviour that comes with it. Each
heading links to the generated reference page with the complete prop table, CSS hooks, `data-*` attributes, and a
**Usage** section: one or two real call sites, each with the HTML it renders — the markup a plain page writes. All
snippets are TypeScript against `@tundralibs/rapid/ui`'s `html`; the markup they produce is what a plain HTML page
writes by hand.

Common to every component: `attrs` spreads extra attributes onto the root (a caller's `class` is merged, not dropped);
`id`s are stable and derived from what you pass (never counters), so `aria-controls`, `data-toggle` and history push
survive a swap; nothing emits an inline style. For whole pages built from these — a sign-in page, a dashboard, an
invoices table with bulk actions, an upload with progress — in both rAPId and plain HTML, see
[Recipes](./UI-Recipes.md).

---

## Forms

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
(a FormField's help or error), joined with the counter's and anything in `attrs`. Masks (`mask: "date" | "time"`) are
the typed-entry alternative to the pickers, for a birth date or a card expiry where a calendar only slows the person
down.

`FloatingInput` puts the label inside the field and lifts it once the field is focused or filled — over the password,
search, suffix, email-domain and mask variants too. A variant with something before the value (`prefix`, a url `scheme`,
tel `countries`, a currency mask, an expanding search) or a type that renders another control has no room inside, so its
label is stacked above the field instead.

`type: "password"` renders the [password field](#password-input-type-password) — the same `<input>` with a Show/Hide
toggle, and `strength` / `strengthMin` / `match` for sign-up forms; `reveal: false` is the bare control. Constraints are
typed props that render the native attributes — `required`, `minLength`, `maxLength`, `pattern`, `min`, `max`, `step` —
plus `match: "#other"` for a confirm field and `messages` (per-rule text for the validator, see
[Form](#formfield-form)). The browser enforces them on its own; `Form({ validate: true })` shows them inline.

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
```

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
untouched (the same module reads a tag field with `tagsFrom` and a creatable `Combobox` with `picksFrom`).
`validateAction` posts `<name>=<value>` once the native rules pass and shows a non-empty text reply as the field's
error, pinned until the value changes.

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

### Masked inputs (`Input({ mask })`)

```ts
Input({ id: "phone", name: "phone", mask: "phone" });
Input({ id: "amount", name: "amount", mask: "currency", maskCurrency: "EUR", maskLocale: "de-DE" });
Input({ id: "dob", name: "dob", mask: "date", maskLocale: "en-GB", messages: { mask: "Use dd/mm/yyyy." } });
Input({ id: "sku", name: "sku", mask: "custom", maskPattern: "AA-####" });
```

`mask` is `phone`, `date`, `time`, `currency`, `card`, `postcode` or `custom` (`maskPattern`: `#` digit, `A` letter, `*`
either, the rest literal). input.js formats as you type from the significant characters, so typing, pasting and dropping
all land the same way; the caret stays after the same count of typed characters and steps over a separator the person
typed; Backspace over a literal skips it. A date's slot order and a currency's separators follow `maskLocale` through
`Intl`; an impossible date or time (month 13, Feb 30) is a custom validity form.js reports, and so is a value that stops
short of a fixed mask (`labels.maskIncomplete`, or `messages.incomplete` per field). A currency has the decimals it has:
none for JPY, three for BHD. `currency` submits the raw number (`1234.50`) through a hidden input (`maskRaw`, default on
for currency only). Without the script the plain text field submits whatever was typed, so the server parses leniently
either way.

### [Textarea](./reference/components-textarea.md)

```ts
Textarea({ id: "bio", name: "bio", rows: 4, placeholder: "A short bio…" });
Textarea({ id: "memo", name: "memo", maxLength: 280, counter: true, autosize: true }); // counter + grows with the content
Textarea({ id: "reply", name: "reply", autosize: true, maxRows: 6, size: "sm" }); // grows to six lines, then scrolls
```

An autosizing box is never shorter than an input of its `size`; `maxRows` (or `--textarea-autosize-max`) caps it and
past the cap it scrolls. `describedBy` joins the counter's id in `aria-describedby`.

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
`--select-min-width` (12rem). For a narrow grid cell holding two Selects, `fit: true` drops that floor so they share the
cell instead of overflowing it; setting `--select-min-width` on any ancestor changes the floor for every Select inside.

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
`Form({ validate: true })`, worded by `requiredMessage`.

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

### [DatePicker](./reference/components-datepicker.md)

```ts
DatePicker({ id: "due", name: "due", value: "2026-09-14", min: "2026-09-01" }); // client mode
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
  ariaLabel: "Visit date", // no visible label: names the trigger
});
```

`weekStart` turns the week header and the grid; `disabledDates` (ISO days) and `disabledWeekdays` disable days the way
`min`/`max` do, and the client script skips them on a pick (the server must refuse them too). `clearable` adds a × that
empties the value; `size` matches an `Input` of that size; `ariaLabel` / `labelledBy` name a picker with no visible
label; `attrs` land on the root. The previous and next buttons stop at `min` and `max`, and a `required` picker asks
"Pick a date." (`requiredMessage`, `labels.required`). Every change a person makes fires `datepicker:change`
(`detail: { value, valueEnd }`, the end for a range) on the root. The trigger text is the page's base size (15px). The
calendar is an APG date grid from the keyboard: Enter, Space or ↓ on the trigger opens it with focus on the picked day
(else today), the arrows move by day and week, Home / End go to the week's ends, PageUp / PageDown by month (with Shift,
by year), Enter or Space picks, and Escape closes and returns focus to the trigger. A floating panel opens below the
trigger or above it when there is no room, shifts sideways to stay on screen, and escapes a scrolling table's clip.
Hovering the picked day keeps its fill.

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

### [TimePicker](./reference/components-timepicker.md)

```ts
TimePicker({ id: "pickup", name: "pickup", value: "09:30", min: "08:00", max: "18:00", step: 30, required: true });
TimePicker({ id: "send-at", name: "send_at", zone: "UTC", ariaLabel: "Send at" });
TimePicker({ id: "doors", name: "doors", value: "19:30", hour12: true, clearable: true, size: "sm" }); // 07:30 PM
Input({ type: "time", name: "t" }); // renders the TimePicker
```

A 24-hour time as two typeable segments. Keyboard first: digits fill a segment and jump on (`14` → minutes), `:` jumps
too, ↑/↓ step a segment, PageUp/PageDown move by `step` (stopping at `min`, `max` and midnight), a pasted `9:30` fills
both; Alt+↓ (or the chevron) opens a list of slots every `step` minutes (default 15) inside `min`–`max`, where typed
digits jump (`9` → 09:00) and Enter picks. Posts ISO `HH:MM` under `name`. `zone` is a label chip, nothing more. Without
JS the markup's native `<input type="time">` is the control; with it, `required`/`min`/`max` are reported on the hours
segment, so `Form({ validate: true })` shows them in the field's error slot (`messages` for the wording). The server
checks them too.

`hour12` shows hours 1–12 and a third AM/PM segment (A or P sets it, ↑/↓ flip it; `labels.am` / `labels.pm` word it),
and the list reads "7:30 PM"; the posted value is still 24-hour `HH:MM`. `clearable` adds a × (`labels.clear`), `size`
matches an `Input` of that size. The slot list opens below or above the field, caps at `--dropdown-max-height`, and
PageUp / PageDown, Home / End move through it. `timepicker:change` (`detail.value`) fires on the root for every change a
person makes. `formatTime12(value, am, pm)` is the same formatting for a server.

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
the time's bounds follow `min`/`max`; a missing date is reported on the date ("Pick a date."), a missing time on the
time ("Enter a time."). `datetimepicker:change` (`detail.value`, the instant or `""`) fires once per change a person
makes. By default the parts are UTC wall time and the chip says so; `local: true` converts the value and bounds into the
viewer's zone, names it in the chip, and still posts UTC. The parts also post as `<name>-date` / `<name>-time` — all a
no-JS page can send — and `dateTimeFrom()` (`@tundralibs/ui/shared/compose`) reads whichever arrived. Presets are
instants the server computes (pass the request's clock) and show only with JS. `size`, `hour12` and `weekStart` pass
through to both halves.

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

### [Switch](./reference/components-switch.md), [Choice](./reference/components-choice.md), [Segmented](./reference/components-segmented.md), [Slider](./reference/components-slider.md)

```ts
Switch({ id: "deploy", name: "deploy", label: "Deploy on merge", hint: "Pushes to main ship.", checked: true });
Switch({ name: "analytics", checked, labels: { on: "On", off: "Off" } }); // the word follows the state, no script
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

`Switch({ labels: { on, off } })` renders both words and CSS shows the one matching the checkbox, so the word is right
at every moment without a script or a re-render. Alone, the word is the switch's label; beside a `label` it is a quiet
echo after it, hidden from assistive tech (which announces checked / unchecked itself).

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

Both are drawn by the kit rather than the browser (`appearance: none` on the native input, which still submits and still
takes the keyboard). A switch's thumb squashes wider while it is pressed (`--switch-thumb-press-width`) and slides over
when let go. A checkbox's tick, or its dash when indeterminate, is an SVG stroke that draws itself in when the box is
checked, and a radio's dot grows from the middle. Under reduced motion each state simply appears, and in forced colours
both are drawn in system colours, so checked and unchecked still read apart.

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
a `Form({ validate })` gets one message for the whole set. "At least one" of a checkbox group is the server's rule.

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
`disabled` and `attrs` on the root. `accept`, `maxSize` (bytes) and `maxFiles` are checked in the page for every pick
and every drop — the picker filters by `accept`, a file dropped on the area does not — and a refused file becomes the
input's custom validity (`labels.wrongType` / `tooLarge` / `tooMany`), so the validator reports it and the submit waits.
The server checks again.

A native `<input type=file>` covers the area. Upload rows are server state (`progress` is a native `<progress>`;
`removeHref` renders a button that posts and swaps the row out). A picked file is listed at once, by dropzone.js, with a
Remove that takes it out of the input again. Put the dropzone in a `Form` with `data-action` /
`data-target="#<dropzone id>"` / `data-swap="outer"` and the upload is a swap: once the request leaves, the picked rows
turn pending; dropzone.js fills their bars from rAPId's `rapid:progress`, and the reply (the `Dropzone` again, with your
rows) replaces them. See the [upload recipe](./UI-Recipes.md#5-attachments-with-upload-progress).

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
Content-Security-Policy needs `img-src blob:`.

`value: { name, url? }` describes a file the server already holds. It is display only, because a file input can never be
pre-filled, and it comes from your own store, never from the submitted values. Remove then posts `<name>-remove=1` (a
checkbox the script drives, and a visible "Remove …" checkbox without it); a new pick posts the file under `<name>` and
clears the flag. Without the script the field is the plain native control.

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
not a gate.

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
bullet, numbered and task lists, a 3×3 table (Tab hops its cells), a fenced code block with a language, a rule, clear,
undo/redo (its own history, since programmatic edits break the browser's) and fullscreen (Escape leaves). Enter
continues a list and an empty item ends it; Tab/Shift+Tab indent list lines without holding the keyboard: Shift+Tab with
nothing left to outdent leaves the text, and so does Tab after Escape (`labels.keyboardHelp` says so to a screen
reader). The Preview view is what the **server** renders: `previewAction` receives `text` and answers an HTML fragment.
HTML: a WYSIWYG surface with the same tools plus underline, align, indent/outdent, tables with contextual row/column
tools and task lists whose checkboxes mirror into the submitted markup; a paste keeps its formatting through a whitelist
that drops scripts, `style` and `on*` (Ctrl/Cmd+Shift+V pastes plain text, as in other editors), and the HTML that
submits carries no inline styles. Both modes show a status bar with word and character counts (text past `maxLength`
makes the field invalid, `labels.tooLong`) and drop or paste an image to `uploadAction` (a multipart `file`, answered
with the URL as text) with a placeholder while it uploads. Sanitise on the server; the initial HTML value is trusted.

In a `FormField`, the html editor is a field like the others: the label names the surface and a click on it focuses the
surface (label-control.js, through `data-field-control`), `describedBy` lands on the surface, and `required` is reported
on it — its hidden textarea is a `data-validate-proxy` for the surface, so both `Form({ validate })` and a plain form
show the message instead of refusing silently; empty paragraphs count as empty. The main toolbar is one tab stop: ← / →
(mirrored in RTL), Home and End move between the tools and disabled ones are skipped. Below 576px it is one row that
scrolls sideways instead of wrapping over the text, fading the edge that has more.

`sourceView: true` (html mode) adds a **Visual / HTML** switch. The HTML view is the editor's own textarea — the field
that submits — shown as source to read and edit by hand, with the formatting tools disabled. Going back to Visual, the
source never becomes live markup as typed: with `sanitizeAction` it is posted to your route as the form field `html`
(urlencoded, CSRF and swap headers from `<body data-*>`) and the reply, an HTML fragment, is what the surface shows;
without a route the editor's own whitelist cleans it. A failed request keeps the HTML view and says so. The route's
reply is trusted like the initial value, and the server must sanitise again when it saves.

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
the editor does not read the body. Leaving the page sends a draft still waiting for its pause (a `keepalive` request, up
to 64 KB, an image marker included), and the browser asks before leaving only while the last save failed.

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

**Client-side validation** is one prop: `Form({ validate: true })`, and **unsaved-changes protection** another,
`Form({ guard: true })`, which asks before the page is left once any field changed, until the form submits. form.js
replaces the browser's bubble with the same message rendered inline in the field's error slot — the markup a server
error uses — on the field's first blur and on submit; an invalid submit is stopped before rAPId's runtime sees it and
the first invalid field gets focus. The rules are the native constraint attributes plus `match` and a password's
`strengthMin`; the wording is the browser's, or `messages` per rule. A server-rendered error stays until the user edits
that field. A required `Select` is reported on its visible field in any form — its native `<select>` is hidden behind
the UI, where a browser alone would block the submit without a word — and a required `Combobox` the same way. Without JS
the browser validates natively, and the server validates regardless — the client layer is feedback, never the gate.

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

A submit that is vetoed shakes the first refused field once, beside moving focus to it: in a `Form({ validate })` and in
a plain form the browser checks (form.js takes the `invalid` event), on the field's visible frame (a Select's button, an
`InputGroup`). Nothing shakes under reduced motion; the inline message and the focus move are the signal that does not
depend on it. A script with its own check calls `uiMotion.shake(control)` for the same beat.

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

**The error summary.** `Form({ error, fieldLabels, fieldIds })` renders the banner (`FormErrorAlert`) as a list of
links: each item names its field by label and focuses it on click. A label you do not pass is read from the field's own
`<label>` in the page, an id you do not pass is the field's name. The banner takes focus when it arrives by a swap.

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
Select fires `change` on its native control, so follow `#<select id>-native`. A hidden panel is `hidden` and every
control in it is disabled while it is, so it is neither validated nor posted (a control the page disabled itself stays
disabled). Panels are applied on load, in swapped markup, on every change and after a reset; nothing is announced, since
the panel appears beside the control that was changed. Without the script every panel shows and posts, so the server
ignores the fields that do not apply.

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

---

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
small stars but each is a 24px target. The colour picker takes `size` like an `Input`, and its panel opens through the
same picker shell as the date and time pickers (flips above when there is no room, Escape closes and returns focus).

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

---

## Data

### [DataTable](./reference/components-data-table.md)

```ts
DataTable<Invoice>({
  id: "invoices",
  title: "Invoices",
  selectable: true,
  selected: ["INV-2"],
  maxHeight: "md",
  sort: { key: "id", dir: "desc" },
  buildSortHref: (key, dir) => `/invoices?sort=${key}&dir=${dir}`,
  columns: [
    { key: "id", label: "Invoice", pinned: true, mono: true, sortable: true },
    { key: "client", label: "Client", sortable: true },
    { key: "status", label: "Status", render: (r) => Badge({ label: r.status, dot: true }) },
    { key: "total", label: "Total", numeric: true },
  ],
  rows,
  rowKey: (r) => r.id,
  bulkAction: "/invoices/bulk",
  bulkActions: html`${
    Button({ label: "Archive", size: "sm", type: "submit", attrs: { name: "op", value: "archive" } })
  }${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}`,
  rowActions: (r) =>
    RowActions({
      id: `row-${r.id}`,
      ariaLabel: `Actions for ${r.id}`,
      items: [
        { label: "View", href: `/invoices/${r.id}` },
        { label: "Duplicate", post: `/invoices/${r.id}/duplicate`, target: "#invoices" },
        {
          label: "Delete",
          danger: true,
          post: `/invoices/${r.id}/delete`,
          target: "#invoices",
          confirm: `Delete ${r.id}?`,
        },
      ],
    }),
  toolbar: Input({ type: "search", size: "sm", placeholder: "Filter" }),
  footer: Pagination({ page: 2, totalPages: 8, buildHref: (p) => `/invoices?page=${p}`, target: "#invoices" }),
  labels: { empty: "No invoices yet." },
});
```

The one table: sticky header, pinned/mono/numeric columns, selection with a bulk bar (`selectName`, default `selected`),
row actions, height caps, `empty` (any `Html`, e.g. an `Empty`) or `labels.empty`. Sort links are swaps that replace the
table and push history — make them point at the page route
([why](./UI-Rapid.md#a-pushable-regions-url-is-the-page-route)). Add `data-filter-scope` around it and
`[data-table-search]` / `[data-table-filter]` controls for client-side filtering with no backend. A destructive row
action is a `post` with a `confirm`, never a link, and a destructive bulk button carries `data-confirm`. `rowLabel` says
what a row is called: its checkbox, its detail toggle and its editable cells are named by it (the row key without it).

The same scope filters anything that is not a table: mark each entry `data-filter-item` (a `CardGrid`'s cards carry it
already, and a card that is filtered out is unticked). Wrap a set of entries and their heading (an FAQ section) in
`data-filter-group`: the group is hidden while none of its entries matches and comes back as soon as one does. The
announced count is still the number of entries.

**Long text.** Cells do not wrap, so one long value (a URL, a description) widens the whole table. Mark that column
`fill: true`: from 768px it takes the row's spare width and cuts its text short with an ellipsis, and a plain string
value carries the whole text as the cell's `title` (with `render`, pass a `title` through `cellAttrs`). Use one fill
column per table. Below 768px it is a plain column again (the table scrolls sideways or turns into cards). A theme puts
a shadow on the frame with `--data-table-shadow` (default `none`).

**Named, announced, recoverable.** A `title` names the `<table>` (`aria-labelledby`), `ariaLabel` overrides it. Every
sort link carries `id="<id>-sort-<key>"`, so focus comes back to it after the sort swap; an unsorted sortable heading
shows a faint pair of chevrons. Selection counts and client-side filter results are announced politely
(`labels.resultsOne` / `resultsOther` word the latter), and a select-all or a filter never leaves a hidden row ticked.
Shift-click (or Shift+Space) on a checkbox ticks the whole range from the last one ticked. A swap of the table that
fails (`rapid:error`) shows a notice above the rows with a Try again button that repeats the request; the next swap that
works removes it.

```ts
DataTable<Invoice>({
  id: "invoices",
  title: "Invoices",
  columns,
  rows,
  rowKey: (r) => r.id,
  rowHref: (r) => `/invoices/${r.id}`, // the first column is a real link; a click anywhere on the row follows it
  totals: { total: "$12,480" }, // a <tfoot> row, sticky at the bottom of a capped box, a summary line on a phone
});
```

**On a phone.** With `responsive: "cards"` a selectable table keeps a visible "Select all rows" above the cards, every
checkbox has a 40px touch target, a selected card is tinted, values start at the same line, and a card without a
checkbox starts its title where the labels do. The table's own frame goes, so the cards are not a box inside a box: they
line up with the column, and the toolbar and footer are plain rows. A flush table, a table in a flush `Card` body and a
table in an `Explorer` keep their inset, because there something else is the frame. In scroll mode below 576px the
pinned column scrolls with the rest and the actions cell keeps just the kebab, so the window between the sticky cells is
wide enough to read; the sticky cells cast a shadow while there is more to scroll on their side.

**The bulk bar overlays the header row** while rows are selected (sticky, inside the scroll box, the select-all cell
kept above it), so starting or clearing a selection never moves the rows. The trade-off is deliberate: while a selection
exists the header band _is_ the action bar, so sort links are covered until it is cleared (Clear, or untick select-all);
a selection made before a sort, page or back/forward swap is restored afterwards. The selection column is sticky at the
start, a pinned column sits right after it.

**Row actions open as a strip or a menu.** By default `RowActions` opens an in-row strip over the row's values;
`display: "menu"` makes it the kit's `Dropdown`, anchored at the kebab (`<id>-menu`, panel `<id>-menu-panel`), so it
covers no columns. Either way the kebab's `data-row-actions` names the element holding the `a`/`button` items and the
group's `aria-label`, for a script that reads them (a phone action sheet).

**Bulk actions post the selection.** With `bulkAction` set, the bulk bar sits in a `<form method="post" id="<id>-bulk">`
that is a rAPId swap replacing the table (`outer` into `#<id>`), and each row checkbox joins it through its `form`
attribute. The rows themselves are in no form, so a row action that posts keeps a form of its own, and a search box
never submits the selection. `csrfToken` adds the hidden CSRF field for a submit without the runtime. Make each bulk
button a submit that names its operation (`type: "submit"`, `attrs: { name: "op", value: "archive" }`) — the runtime
posts the submitter too, so the handler receives `op` plus one `selected` entry per checked row, and answers with the
re-rendered table (or a redirect without JavaScript, PRG). A selection survives sort and page swaps and back/forward:
the script remembers it per table id and re-applies it after a GET swap; a POST reply renders whatever `selected` the
server passes (usually nothing).

Three more features are opt-in. A table that uses none of them renders the markup it always did.

**Detail rows.** `rowDetail` gives a row a detail, drawn in a row of its own under it and opened by a chevron button in
a leading cell.

```ts
DataTable<Invoice>({
  id: "invoices",
  columns,
  rows,
  rowKey: (r) => r.id,
  rowLabel: (r) => `${r.id}, ${r.client}`, // "Details for INV-2048, Northwind"
  rowDetail: (r) => InvoiceLines(r), // rendered with the table
  expanded: (r) => r.id === openId, // the rows the server renders open
});

// Or let the server render a detail the first time its row opens:
DataTable<Invoice>({
  id: "invoices",
  columns,
  rows,
  rowKey: (r) => r.id,
  rowDetailAction: (r) => `/invoices/${r.id}/lines`,
});
```

The toggle carries `aria-expanded`, `aria-controls` and a name per row. The detail row is
`<tr class="data-table__detail" id="<id>-detail-<key>">` with one cell spanning the table. It is not a `data-table__row`
and has no `data-row-key`, so code that walks the rows never meets it. It opens and shuts with the grid-rows animation
(off under reduced motion), takes the selected ground when its row is selected, stays in view while a wide table scrolls
sideways, and hangs under its card with `responsive: "cards"`. What is open is remembered per table id and put back
after a sort or page swap, like the selection. A row for which `rowDetail` returns `undefined` keeps an empty cell; when
no row has a detail there is no toggle column.

With `rowDetailAction` the detail holds a placeholder (`data-action`, a `Skeleton` inside) that the runtime replaces
with the fragment the URL answers. The script asks for it the first time the row opens (`window.rapid.swap`); a row
rendered `expanded` carries `data-load` as well, so the runtime fetches it on mount. Where nothing can fetch it (no
script, no runtime, a failed request) the placeholder shows a link to the URL, so answer a plain GET there with a page.
Pass `rowDetail` as well and that content is the placeholder.

**Without the script every detail is shown**, and the toggle (a script's control) is not rendered at all. A native
`<details>` was the other candidate; it needs its `<summary>` inside the detail row, so each row would grow a second row
that only says "Details", and the script would then have two toggles to keep in step. Showing everything costs a longer
table and keeps every detail readable.

**The Columns menu.** `columnToggle: true` adds a "Columns" menu at the toolbar's end, a checkbox per column that may be
hidden: every column but the first, unless `hideable: false`. A column with `hidden: true` starts hidden.

```ts
DataTable<Invoice>({
  id: "invoices",
  columnToggle: true,
  columns: [
    { key: "id", label: "Invoice" }, // the first column is never offered
    { key: "client", label: "Client" },
    { key: "status", label: "Status", hideable: false },
    { key: "notes", label: "Notes", hidden: true },
  ],
  rows,
  rowKey: (r) => r.id,
});
```

Every header and body cell of a column carries `data-col="<key>"`, and the script hides a column by setting `hidden` on
those cells: no stylesheet is generated, so a strict CSP holds. Cells that span the table (group headings, details) are
re-spanned. The choice is kept in `localStorage` per table id, applied again on load and after every swap, and announced
with `data-table:columns` (`detail: { hidden, visible }`) on the table, for an app that wants to save it.

The menu is also a small GET form (`<id>-columns-form`), which is what a page without the script uses: its panel sits
open in the toolbar with an Apply button. Hand the request's entries back and the server renders the choice:

<!-- snippet: props -->

```ts
columnToggle: {
  action: "/invoices",
  name: "cols", // the default
  visible: url.searchParams.getAll("cols"), // none = no choice was made
  fields: { sort, dir, q }, // what else the URL must keep
},
```

**Column filters.** `filter` on a column draws a control under its heading, in a second header row that is sticky with
the first: `type: "text"` (matches anywhere in the column) or `type: "select"` (one of `options`; an empty "all" choice
is added for you).

<!-- snippet: props -->

```ts
columns: [
  { key: "client", label: "Client", filter: { type: "text", placeholder: "Any client" } },
  { key: "status", label: "Status", filter: { type: "select", options: [{ value: "Open" }, { value: "Paid" }] } },
],
```

Without `filterAction` the filters work on the rendered rows, in the browser. The table is its own `data-filter-scope`
and each control is a `filter.js` control scoped to its column with `data-filter-col`: a text filter is a substring
match in that column's cell, a select value matches whole words there (`Paid` never keeps `Unpaid`; a cell's
`data-filter-value`, from `cellAttrs`, is compared instead of its text when set). They combine with each other, with a
`[data-table-search]` box in the toolbar and with any other `[data-table-filter]` by AND. A row that is filtered out
takes its detail with it, and a detail is never matched or counted. On a page without the script this filter row is not
shown, since nothing there could run it.

With `filterAction` the server filters:

```ts
DataTable<Invoice>({
  id: "invoices",
  filterAction: "/invoices", // the page route: the swap is pushed
  filterFields: { sort: sort.key, dir: sort.dir }, // hidden fields: what else the URL must keep
  columns: [
    { key: "client", label: "Client", filter: { type: "text", name: "q", value: query.q } },
    { key: "status", label: "Status", filter: { type: "select", value: query.status, options: statuses } },
  ],
  rows, // already filtered
  rowKey: (r) => r.id,
});
```

The controls join one GET form (`<id>-filters`) through their `form` attribute, so the form wraps nothing and never
nests in the bulk form. It is a rAPId swap that replaces the table and pushes the URL
([make it the page route](./UI-Rapid.md#a-pushable-regions-url-is-the-page-route)). Enter in a text filter and a pick in
a select submit it. A GET form's fields replace the action's query string, which is why the sort travels as
`filterFields` and the filters travel in the sort links you build. Without the script the form's Apply button shows.

`labels` translates every piece of text these three write (`DataTableLabels`).

**Compact, inside a card.** `density: "compact"` makes rows 28px (row controls 24px, still a touch target) and
`--data-table-row-height` / `--data-table-cell-padding` retune either density. Put the table in `Card({ flush: true })`
and it loses its own frame and padding, meeting the card's edges; a `Pagination` in the card's footer reads as the
table's own.

**Sections, subtotals, sticky headings.** `rowGroup` alone draws a heading row before each run of rows with one label.
Add `groups` and every group becomes a `<tbody class="data-table__section">` of its own:

```ts
DataTable<Link>({
  id: "links",
  maxHeight: "md",
  responsive: "cards",
  columns,
  rows, // sorted by team
  rowKey: (r) => r.id,
  rowGroup: (r) => r.team,
  groups: {
    collapsible: true, // a <button aria-expanded> in each heading
    collapsed: (team) => team === "Partners", // rendered folded
    sticky: true, // the heading stays under the column header while its rows scroll
    count: true, // "3 rows"
    subtotal: (rows) => ({ clicks: rows.reduce((n, r) => n + r.clicks, 0) }), // or values per group key
  },
});
```

A folded group keeps its heading and its subtotal; what is folded survives a sort or page swap (remembered per table id)
and `data-table:group` fires on each fold. Without the script every group shows. On a phone with `responsive: "cards"`,
the heading and the subtotal sit above the group's cards, and a sticky heading sticks under the page's sticky header. A
client-side filter skips the heading and subtotal rows (`data-filter-skip`).

**Tiny charts.** `chart: { type: "bar" }` on a numeric column draws the value as a bar against the column's largest (or
`max`), with the number beside it; `chart: { type: "bars" }` draws a short series (`week: [3, 5, 4, 8]`) as tiny columns
and writes the series out for screen readers (`labels.chartSeries`). Both are SVG sized by their own attributes — no
inline style — retuned through `--data-table-chart-*` / `--data-table-bars-*`, mirrored in a right-to-left page and
drawn in system colours in a Windows contrast theme.

**Cells edited in place.** `edit: { action: (row) => url }` makes a column's cells `InlineEdit`s: each is a small form
of its own (the row checkboxes join the bulk form by `form=`, so nothing nests) that posts `name` (the column's key by
default) and swaps the reply in place. Enter or a click on the value edits, so does F2 anywhere in the cell, Escape
cancels. The route answers with `DataTableCellEditor(props, columnKey, row)` — the saved value — or with
`{ error, value }` to come back open with the message; `editable(row)` leaves some cells read-only, `editLabels` words
the editor.

**Rows the server pushes.** `live: { channel, action }` asks rAPId's live bridge for the channel (never a socket of its
own). Each `rapid:push` on it fills `action`'s `{field}`s from the push and fetches the row the server renders —
`DataTableRows(props, [row])`, the same cells the table draws; the script never builds markup. A row already showing
with the pushed key (`key`, default `"key"`) is replaced in place, a new one lands at the start (`insert: "append"` for
the end), `max` drops the oldest. Every row that arrives — by a push, or by any swap that replaces a row — glows for
`--data-table-glow-duration` (a still highlight under reduced motion, a highlighted rule in a contrast theme), and the
change is announced politely in the words of `labels.liveAddedOne|liveAddedOther|liveUpdated`.

### [Explorer](./reference/components-explorer.md)

```ts
type Link = ExplorerItem & { clicks: number };

Explorer<Link>({
  id: "links",
  ariaLabel: "Links in Spring launch",
  items, // folders and links: { kind: "folder" | "item", id, label, href, sub?, marks?, icon?, tone? }
  name: { label: "Link", sortable: true },
  columns: [{ key: "clicks", label: "Clicks", numeric: true, sortable: true, tile: true }],
  sort: { key: "clicks", dir: "desc" },
  buildSortHref: (key, dir) => withQuery("/links", view.query, { sort: `${key}:${dir}` }),
  tree: { nodes: folders, footer: newFolderLink }, // optional folder panel
  path: [{ label: "Links", href: "/links" }, { label: "Spring launch" }], // optional breadcrumb
  search: { action: "/links", value: view.query.q, fields: { show: view.query.show } }, // or true, or leave out
  view: view.query.show === "grid" ? "grid" : "list",
  viewHref: (show) => withQuery("/links", view.query, { show }),
  toolbar: statusLinks, // more controls in the top row
  above: presetStrip, // a full-width strip above the rows
  csrfToken: view.csrfToken, // the bulk form and every row menu item that posts
  selection: {
    action: "/links/bulk",
    actions: bulkButtons,
    selectAll: { total, fields: filters },
    rowSelectable: (row) => row.kind === "item", // folders get no checkbox
  },
  actions: (row) => ({
    quick: [{ label: "Copy short link", icon: "copy", copy: row.href }, {
      label: "Open",
      icon: "externalLink",
      href: row.href,
    }],
    menu: [{ label: "Delete", post: `/links/${row.id}/delete`, danger: true, confirm: "Delete this link?" }],
  }),
  pagination: Pagination({ page, totalPages, buildHref, target: "#links" }),
});
```

A browser for folders of things: files, links, media. The listing is one `DataTable` in both views; grid lays the same
rows out as tiles, so selection, the bulk bar, sorting and the ⋮ menu work in each. A column marked `tile` shows under
the name on a tile. Every part around it is optional, and a viewer who may not see a column simply gets columns without
it.

It is server first: folder names, sort and the view switch are links, a server `search` is a GET form, the bulk bar
posts, and under rAPId's runtime each swaps `#<id>` in place and pushes the URL (the table's own sort links and bulk
form too, so the server answers every swap with the whole explorer), so a reload shows the same state. With
`search: true` and no `viewHref` it works on the page instead (the rows it holds; hidden without script for the switch).
A quick action is an icon button on the row and the first item of its ⋮ menu (a dropdown; with `actionsDisplay: "strip"`
the in-row strip in a list from 768px, a tile and a phone card keeping the dropdown; with `actionsDisplay: "icons"` the
menu's own items as icon buttons beside the quick actions, which `actionsCollapse` folds behind a ⋮); right-clicking a
row, or Shift+F10 in it, opens that same menu, or expands the folded strip with focus on its first icon. An item with
`sheet` opens that `Sheet` instead of a page. A row's `label` is plain text and names its menu and checkbox; `labelHtml`
draws the name instead when it needs markup, such as a short link with a `<wbr>` after the host, and `wrap: "word"`
keeps a narrow column from breaking a name inside a word. Below 768px the folder panel becomes a folder picker: a
`<details>` listing every folder as a link, indented by depth, the current one marked, badges kept, so it works without
script (`tree.phone: "hidden"` leaves the breadcrumb alone), quick actions move into the menu and list rows become
cards. `ExplorerIcon(icon,
tone)` draws the tinted icon square elsewhere (a sheet's preview); `Tree` nodes take a
`badge` for a count or a lock.

### [Pagination](./reference/components-pagination.md)

```ts
Pagination({
  page: 5,
  totalPages: 12,
  buildHref: (p) => withQuery("/list", view.query, { page: p }),
  target: "#list",
  siblingCount: 1,
});
```

Disabled prev/next are `role="link" aria-disabled="true"` spans, not dead links. With `target` the links are swaps
(outer, pushed), and every link has an id (`<id>-prev`, `<id>-next`, `<id>-page-<n>`; the base is `id`, else derived
from `target`), so focus stays on the link that was used. On a phone the numbers fold to "Page 5 of 12", which a screen
reader reads too.

```ts
// "21–40 of 1,204" and a rows-per-page Select (a GET form that submits on a pick; Apply without the script).
Pagination({
  page: 2,
  totalPages: 61,
  total: 1204,
  pageSize: { value: 20, options: [10, 20, 50], fields: { sort: "name" } }, // keep the rest of the query
  buildHref: (p) => withQuery("/list", view.query, { page: p }),
  target: "#list",
});
// Cursor paging: only ‹ and ›, for an API with no page count.
Pagination({ cursor: { prev: page.before && `?before=${page.before}`, next: page.after && `?after=${page.after}` } });
```

### [Sortable](./reference/components-sortable.md)

```ts
// A list: every item carries a hidden `order` input, so the form posts the ids in DOM order.
SortableList({
  id: "checklist",
  ariaLabel: "Launch checklist",
  form: "checklist-form", // or put the list inside the form
  fallback: true, // Move up / Move down submit buttons for a page without the script
  items: [{ id: "brief", label: "Write the brief" }, { id: "review", label: "Design review" }],
});

// Table rows: three helpers, no change to the table.
DataTable<Step>({
  id: "steps",
  attrs: sortableAttrs({ autosubmit: true }),
  rowAttrs: (row) => sortableItemAttrs({ id: row.id, label: row.name }),
  columns: [
    {
      key: "order",
      label: "Order",
      render: (row) => SortableHandle({ label: row.name, value: row.id, form: "steps-form" }),
    },
    { key: "name", label: "Step" },
  ],
  rows,
  rowKey: (row) => row.id,
});

// In the handler: the posted order, a no-script Move up / Move down press applied.
const ids = sortableOrder(((await ctx.payload) ?? {}) as Record<string, unknown>); // ["review", "brief"]
```

Drag to reorder, by pointer events rather than HTML5 drag and drop, so it works by touch. The handle is a real
`<button>` and the only element with `touch-action: none`: a finger anywhere else still scrolls the page (with
`handle: false` the whole item drags — by mouse at once, by touch after a short press-and-hold). A press becomes a drag
after a few pixels, so a click still clicks; the dragged item follows the pointer, the others slide out of its way (not
under reduced motion), the nearest scroll box and the page scroll when the pointer nears an edge, items may differ in
height, and the drop is real DOM order. `orientation` is `vertical` (default), `horizontal` (a row that scrolls inside
itself, mirrored under `dir="rtl"`) or `grid` (wrapping tiles of similar size).

From the keyboard: focus a handle, Space or Enter lifts, the arrow keys move (Home / End jump), Space or Enter drops,
Escape or leaving the handle puts the item back. A click on a handle lifts and drops the same way (voice control and a
screen reader's virtual cursor press a button with a click). Every step is announced through a polite live region; the
wording, the handle names and the instructions are `labels` (`{item}`, `{position}`, `{total}`).

The script builds no request. The hidden inputs travel with their items, so the order is whatever the form posts;
`sortable:change` (`detail: { ids, id, from, to }`) fires on the container after a drop that changed the order, and
`autosubmit` then calls `requestSubmit()` on the form — with `data-action` on it, a rAPId swap. A list that a swap
replaced is wired again on `rapid:swapped`; a drag that is abandoned (Escape, `pointercancel`, the window losing focus,
the list swapped away) restores the order and never leaves the page unselectable. For rows, `sortableAttrs()` goes on
the container (a `<tbody>`, a `<table>`, a `DataTable`'s `attrs`), `sortableItemAttrs()` on each row and a
`SortableHandle` in a cell; the items must be siblings under one parent.

### [Kanban](./reference/components-kanban.md)

```ts
// A board a route renders and posts each move to.
Kanban({
  id: "sprint",
  label: "Sprint 42",
  action: "/sprint/move", // the board's form posts card, from, column, index here
  csrfToken: view.csrfToken,
  columns: [
    { id: "todo", title: "To do", cards: [{ id: "t1", title: "Write the guide", meta: Badge({ label: "Docs" }) }] },
    { id: "doing", title: "In progress", limit: 3, cards: [] },
    { id: "done", title: "Done", count: 128, cards: [] }, // count: the total when cards is one page of it
  ],
});

// In the handler: the move, applied; a swap gets the board back, a plain post a redirect.
const move = kanbanMove(((await ctx.payload) ?? {}) as Record<string, unknown>); // { card, from, column, index? }

// One column alone, for a swap of `#sprint-col-doing` (a live update, more cards).
KanbanColumn(boardProps, "doing");
```

Columns of cards, moved between and within columns. By pointer events rather than HTML5 drag and drop: a press becomes a
drag after 5px, so a click (and a title link) still works; by touch a finger rests on the card for a moment first, so a
swipe still scrolls the page and the board — a press-and-hold rather than a handle, because a handle is a small target
on a phone card and the whole card is what people reach for. The card follows the pointer with a slight tilt from its
horizontal speed (eased back as it slows, none under reduced motion), a dashed placeholder shows where it will land, the
other cards slide out of its way, the column under the pointer is outlined, a column's list, the board and the page
scroll when the pointer nears their edge, and the card settles into its place on release.

From the keyboard: focus a card, Space or Enter lifts it, ←/→ move it to the next column (mirrored under `dir="rtl"`),
↑/↓ within its column, Home/End to its top and bottom, Space or Enter drops it, Escape or leaving the card puts it back.
Nothing slides for a key. Each step is announced in a polite live region ("Moved Write the guide to In progress,
position 2 of 3."); the wording is `labels` (`{card}`, `{column}`, `{position}`, `{total}`).

A move that changed something updates the column counts (a column over its `limit` gets `data-over`: an edge, the count
in the danger tone and the words "Over limit"), then fires a cancelable `kanban:move` on the card
(`detail: { card,
from, to, index, fromIndex }`); refused, the card goes back. With an `action` the board then fills its
hidden form and calls `requestSubmit()`: with rAPId's runtime a swap of the board (`swapTarget`, default `#<id>` — the
server answers with `Kanban(props)`; the runtime swaps one target per reply, so the board, not only the two columns that
changed), without it a plain post. Without the script each card carries a "Move" menu (`<details>`) of one POST button
per other column, with the card and CSRF fields, so the board works with no script at all; it is hidden once the script
runs. Without an action the board is client-only and `kanban:move` is the app's hook. Ids are stable
(`<id>-col-<column>`, `<id>-card-<card>`), focus returns to a moved card after the swap, and `KanbanColumn` /
`KanbanCard` render one column or one card as a self-contained fragment. A card's `content` replaces its body for an
app's own layout (`title` still names it); `locked` cards do not move. On a phone the board scrolls sideways a column at
a time (scroll snap), and a quick swipe over a card scrolls the page; only a 300ms press lifts it.

`live: { channel, action }` keeps the board current with other people's moves (§5): a `rapid:push` on `channel`
re-fetches `action` (a GET route answering `Kanban(props)`) and swaps the board `outer`. A push that lands while a card
is dragged or lifted waits until it is put down. It needs rAPId's live module (`ui.live: true`); the board never opens a
socket of its own.

`lift: true` (on `SortableList` or `sortableAttrs`) is the drag lift: the picked-up item grows a little
(`--sortable-lift-scale`, 1.03) from where it is held, its shadow eases in, and it hangs from the pointer: the held end
leads a move and the far end trails at a slight angle (at most 3°), settling level when the pointer stops, while the
held end tips up towards you by a degree or two. A keyboard lift grows from the middle without leaning. Reduced motion
keeps the plain drag.

### [InlineEdit](./reference/components-inline-edit.md)

```ts
InlineEdit({
  id: "project-title",
  name: "title",
  value: project.title,
  ariaLabel: "Project title",
  size: "lg",
  required: true,
  maxLength: 60,
  action: `/projects/${project.id}/title`,
  csrfToken: view.csrfToken,
  // Save in place: rAPId swaps the reply (this component, re-rendered) over it.
  attrs: { "data-action": `/projects/${project.id}/title`, "data-target": "#project-title", "data-swap": "outer" },
});
InlineEdit({ id: "notes", name: "notes", label: "Notes", multiline: true, placeholder: "Add a note", blur: "save" });
// The server said no: render it open, with the message, and what Cancel goes back to.
InlineEdit({ id: "slug", name: "slug", ariaLabel: "Slug", value: sent, savedValue: stored, error: "No spaces." });
// Inside another form: no form of its own.
InlineEdit({ id: "display-name", name: "display-name", label: "Display name", value: user.name, form: false });
```

Click-to-edit text for a title, a description or a table cell (`size: "sm"`, `icons: true`). The markup is a small
`<form method="post">` with the value's field and a Save button — what a page without the script shows and posts. With
the script it reads as text: the text is a button with a pencil that swaps to the field with Save and Cancel. Enter
saves (Ctrl/Cmd+Enter in a `multiline` field), Escape restores the value, `blur` is `"keep"` (default), `"save"` or
`"cancel"`, and focus returns to the text afterwards.

Saving is the form submitting; the component fetches nothing. With the rAPId attributes in `attrs` the reply swaps in
place, a pending state shows from `rapid:request` until `rapid:swapped` or `rapid:error`, and a failed request leaves
the editor open with `labels.failed`. `required`, `maxLength` and anything in `inputAttrs` (`type`, `pattern`,
`data-msg-*`) are native constraints reported in the field's error slot by form.js, as in `Form({ validate })`; the
server's own verdict is `error`. Validate on the server regardless.

**It renders a `<form>`, so it cannot sit inside another form** — the parser drops a nested one. Inside a form pass
`form: false`: the field and its buttons alone, posted by the form around them (a constraint that fails while the editor
is shut is reported on the text).

### [Badge](./reference/components-badge.md), [Avatar](./reference/components-avatar.md), [Stat](./reference/components-stat.md)

```ts
Badge({ label: "Live", tone: "success", dot: true });
Badge({ label: "v2.1.0", mono: true });
Badge({ label: "Beta", tone: "accent", size: "sm" });
Count({ value: 1204 }); // the one count pill: tabs, segments, menus and board columns all draw it
Count({ value: "99+", title: "143 unread", alert: true });
Chip({ label: "Design", removable: true });
Chip({ label: "Read-only" });
Avatar({ initials: "GH", size: "sm" });
Avatar({ src, alt: "Grace Hopper", initials: "GH" }); // the initials take over when the picture does not load
Avatar({ initials: "GH", alt: "Grace Hopper" }); // a screen reader hears the name, not the letters
Avatar({ initials: "JS", status: "online" }); // presence dot: online | away | busy | offline
AvatarGroup({ avatars: [a, b, c] });
AvatarGroup({ avatars: [a, b, c], fanout: true, names: ["Ada", "Grace", ""] }); // spreads and names on hover / focus / tap
Stat({
  label: "Revenue",
  value: "$48.2k",
  icon: Icon("coin"),
  tone: "success",
  trend: { label: "+12.4%", direction: "up" },
});
Stat({
  label: "Signups",
  value: "1,284",
  sparkline: [12, 18, 14, 22, 26],
  sparklineLabels: ["Mon", "Tue", "Wed", "Thu", "Fri"],
}); // hover a column for its value
Stat({ label: "Suspended", value: "12", note: "+3 this month", href: "/organisations?status=suspended" });
```

`AvatarGroup({ fanout: true })` spreads its avatars one after another on hover (with a fine pointer), on keyboard focus
(the group takes one Tab stop) or on a tap, and shows each `names` entry under its face; an empty name leaves that face
unlabelled (the "+3"). The group is a `role="group"` named by `ariaLabel`, else the names joined. The gap and the
stagger are `--avatar-group-spread` and `--avatar-group-step`; reduced motion spreads without moving through the steps.

A badge's `tone` is the kit's set (`neutral`, `accent`, `success`, `warning`, `danger`, `info`), `size` is `sm` / `md` /
`lg`, and `mono` sets an id or a version in the monospace face. `Count` is the one count pill: a figure beside a label
(a board column, a tab, a menu item), grouped when it is a number, `title` for the exact figure behind a compact one,
`alert` for one that needs attention. `Chip` is the removable pill, the same look as a Combobox token; when its label is
markup, `ariaLabel` names it for its remove button.

A stat's `trend` keeps two things apart: `direction` (`up`, `down`, `flat`: the arrow, and the words a screen reader
hears) and `tone` (`positive`, `negative`, `neutral`: the colour). Churn that rose is
`{ direction: "up", tone:
"negative" }`; without a tone, up is positive and down negative.

`note` is a line under the value. `href` turns the label into a link whose hit area covers the tile, or the whole card
when the stat is a `Card`'s body. The link's accessible name stays the label.

### [RollingNumber](./reference/components-rolling-number.md), [LiquidGauge](./reference/components-liquid-gauge.md)

```ts
RollingNumber({ id: "clicks-today", value: 12480, channel: "stats", key: "clicks" });
RollingNumber({ id: "mrr", value: 4210.5, format: { style: "currency", currency: "USD" } });
RollingNumber({ id: "visitors", value: 1280, effect: "odometer" });
Badge({ label: RollingNumber({ id: "inbox-count", value: 7 }), tone: "danger" });
LiquidGauge({
  id: "storage",
  value: 6.4,
  max: 10,
  label: "Storage used",
  detail: "6.4 of 10 GB",
  valueText: "6.4 of 10 GB",
});
LiquidGauge({ id: "goal", value: 30, label: "Monthly goal", shape: "jug", size: "lg", channel: "goal" });
```

A `RollingNumber` is a number whose changed digits roll to the new value in their own columns, up when it grows and down
when it shrinks, instead of snapping. The server prints it formatted (`format` is `Intl.NumberFormat` options; the
script formats new values with the same options and `locale`). It changes when its `data-value` does, through
`uiRolling.set(el, n)`, on a `rapid:push` on its `channel` (the number is `data[key]`, `value` by default), or when a
swap brings in one with the same `id`, which rolls from the value the old one showed. Screen readers read the plain
number; the columns are hidden decoration. Without the script, or under reduced motion, the number just changes.

`effect: "odometer"` turns each wheel as far as its place travelled instead of the short way: from 1,280 to 1,337 the
ones spin several laps, the tens five steps and the hundreds one, the fast wheels blurred at their edges. A turn is held
to four laps (still landing on the right digit), the longer wheels take longer, and when the number changes length (999
→ 1,000) it rolls as usual.

A `LiquidGauge` is a `role="meter"` drawn as a vessel of liquid: storage used, a goal, a battery. Its surface rolls
gently, a new value pours in with a small overshoot or drains away, and the percentage rolls with it. It moves on a
`data-value` change, `uiGauge.set(el, value, valueText?)`, a push on `channel` (`{ value, detail?, valueText? }`) or a
swap that keeps its `id`; `aria-valuenow` and `aria-valuetext` follow (your own `valueText` describes the value it was
rendered with: send new words with a new value, or the percentage is spoken). `shape` is `circle`, `jug` or `drop`. The
same liquid drawing fills `Rating({ effect: "liquid" })` and `LikeButton`, in a star or a heart: one SVG per vessel, its
level a server-rendered `transform` attribute, so without the script every vessel is drawn at its level, and under
reduced motion it stands still at it.

### [UptimeBar](./reference/components-uptime-bar.md)

```ts
UptimeBar({
  id: "redirects-uptime",
  title: "Redirects",
  summary: "99.98% uptime",
  days, // oldest first: { label: "29 days ago · Slower answers for 22 minutes", tone: "warning", text: "Slower · 22 min" }
  start: "90 days ago",
  phoneStart: "45 days ago",
  end: "Today",
  idle: "Hover a day for its incidents",
});
```

One bar per day for a status page. `tone` is `success` / `warning` / `danger` / `neutral` (no data). Each bar's `label`
is what a screen reader reads for it. Hovering or focusing a bar dims the others and shows its `text` in the detail line
under the bars (`detail: "tip"` uses the kit's tooltip instead). The bars are one Tab stop: ←/→ step and Home/End jump.
Bars that start below the fold rise left to right the first time they come into view, and incident days ring twice. Bars
already on screen at load stay put, and nothing moves under reduced motion. On a phone only the newest half shows, so
give `phoneStart` as that caption. `entrance: false` keeps the bars still everywhere. Bars printed before they were
scrolled to print whole either way.

### [ActivityHeatmap](./reference/components-activity-heatmap.md)

```ts
ActivityHeatmap({
  id: "contributions",
  title: "Contributions in the last year",
  end: "2026-12-18", // from the request, never the template's clock
  days, // { date: "2026-12-15", count: 9 }, any order; missing days are zero
  idle: "Hover or focus a day for its count",
});
```

A year of daily counts as a grid of squares, one column per week (`weeks`, default 53; `weekStart: "sunday"` starts them
on Sunday instead of Monday), rendered by the server with no chart engine. Five levels are painted from `--color-accent`
(`--heatmap-color` retunes them); `levels` gives the lowest count of each coloured level, otherwise they are 1 and a
quarter, half and three quarters of the highest count. Month captions sit over the columns, every other weekday down the
side, the title and the `summary` (the sum, unless you give your own) above and a "Less … More" legend below. Each day
is a list item named in words ("12 contributions on 4 March 2026", through `labels`, month names from the shared list).
The grid is one Tab stop: ←/→ move a week, ↑/↓ a day, Home/End jump to the first and last day, and the hovered or
focused day's words show in the detail line. On a narrow screen the grid scrolls sideways and starts at the newest week,
with or without script, and the weekday labels stay at the start edge while the weeks pass under them (on
`--heatmap-ground`, the card colour by default). In forced colours the levels become a square of the highlight colour
growing from the middle of each box. A grid that starts below the fold grows in, week by week, when it comes into view;
`entrance: false` keeps it still.

### [Timeline](./reference/components-timeline.md), [Empty](./reference/components-empty.md), [Skeleton](./reference/components-skeleton.md), [Progress](./reference/components-progress.md)

```ts
Timeline({
  items: [{ title: "Created", meta: "09:12", status: "done" }, { title: "Awaiting payment", status: "current" }, {
    title: "Reconciled",
    status: "pending",
  }],
});
Empty({
  icon: "invoice",
  title: "No invoices yet",
  text: "Import a CSV to start.",
  actions: Button({ label: "Import", size: "sm" }),
});
Empty({ variant: "inline", tone: "danger", icon: "warning", title: "Could not load", code: `502 · ${requestId}` });
Skeleton({ variant: "title", width: "half" });
SkeletonTable({ rows: 3 });
SkeletonCard();
Progress({ value: 60, ariaLabel: "Import" });
Progress({ value: 640, max: 1000, label: "Importing rows", showValue: true, tone: "accent", size: "lg" });
Progress({ value: 7.2, max: 10, label: "Storage", showValue: true, format: (v, max) => `${v} of ${max} GB` });
Progress({ indeterminate: true, label: "Connecting" }); // no value: the fill travels
ProgressRing({ value: 62, size: "lg", tone: "success", showValue: true, label: "Storage" });
ProgressRing({ indeterminate: true, size: "sm", ariaLabel: "Syncing" });
Meter({ value: 91, low: 60, high: 85, optimum: 0, label: "Disk", showValue: true });
Spinner({ size: "sm", ariaLabel: "Loading rows" }); // sm | md | lg
```

A `status` on a timeline item is said as well as drawn ("Done:", "Current step:", "Upcoming:" before the title, `labels`
words them) and the current step is `aria-current="step"`; leave `status` unset in an activity feed. `tone` changes only
the marker's colour.

An `Empty`'s title is a `<span>` by default: an empty state inside a list or a table is rarely a section of its own.
When it stands for a region (a page, a card's whole body), give `headingLevel` (2–6) and the title becomes that heading,
with the same look, so heading navigation finds it.

`SkeletonTable` and `SkeletonCard` are a polite `role="status"` that says "Loading…" (`labels.loading`).

Skeletons pair with `data-load` regions: render them as the placeholder, the lazy GET swaps the real content in. Widths
are a step scale, never inline. When the fragment of a `data-load` region, or of a composed part (`[data-part]`), lands,
the region plays `is-arriving` once: its children sharpen into place one after another, so the skeleton hands over to
the content instead of the content snapping in. A later swap into the same region (a click inside it) plays nothing, and
neither does anything under reduced motion. The skeleton's own ground is `--color-border`, so it stays visible on the
page canvas.

`Progress` is a native `<progress>`. On its own it is the bare element (`ariaLabel` names it); a `label` or `showValue`
wraps it in a `.progress-field` with the text above, or beside it with `inline: true`. `tone` is the status colour of
the fill (`neutral`, `success`, `warning`, `danger`, `info`, `accent`; none is the primary colour), `size` its
thickness, `striped` adds stripes, and `format` writes both the visible value and `aria-valuetext`. Without a `value`
(or with `indeterminate`) a piece of the fill travels the track, and keeps travelling, slowly, under reduced motion.
`ProgressRing` is the same reading as a circle: an SVG arc whose length is an attribute (`stroke-dasharray` against
`pathLength="100"`, so no inline style), `role="progressbar"`, `showValue` in the centre, `label` beside it, `thickness`
in hundredths of the diameter.

`Meter` is a native `<meter>`: a measurement within a range (disk used, a score), not the progress of a task. `low`,
`high` and `optimum` split the range and the browser colours the fill from the part the value is in: success in the good
part, warning next to it, danger beyond (`optimum: 0` makes low readings the good ones).

None of the three has a script. The value text is rendered on the server: re-render the component (a swap) as the work
moves on, or have the script that moves the bar write the text as well. Chromium, WebKit and Firefox each draw
`<progress>` and `<meter>` from pseudo-elements of their own; every one of them is styled, from the same tokens
(`--progress-color`, `--progress-track`, `--progress-height`). Under forced colours every fill is the system highlight
colour, so a tone or a meter's good/bad colour never carries meaning alone: say it in the label or in `format`.

### [DescriptionList](./reference/components-description-list.md), [Calendar](./reference/components-calendar.md)

```ts
DescriptionList({
  layout: "inline",
  items: [{ term: "Billed to", description: "Blue Bottle Co." }, { term: "Due", description: "Sep 15, 2026" }],
});
DescriptionList({ layout: "columns", size: "sm", divided: true, items });
Calendar({
  id: "schedule",
  year: 2026,
  month: 9,
  today: "2026-10-28",
  events: [{ id: "e1", date: "2026-10-30", title: "Invoice run", tone: "accent", time: "09:00" }, {
    id: "e2",
    date: "2026-10-12",
    end: "2026-10-14",
    title: "Offsite",
    tone: "success",
  }],
  buildHref: (y, m) => `/schedule?month=${y}-${m + 1}`,
  target: "#schedule",
});
```

A description list is a real `<dl>`: `stacked`, `inline` (term in a fixed column) or `columns` (a responsive grid of
pairs), in three sizes. The calendar is a month grid with event chips (multi-day spans fill each day, `+N more` folds
the overflow, today is ringed), prev/next as links — or swaps with `target` — and it becomes a list of the days that
have events below 768px, each with its weekday and every event (nothing folds there). A day's accessible name includes
the weekday (`labels.weekdayNames`); `headingLevel` sets the month heading's level (default 2).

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
its `title` or `labels.region` ("Code" / "Changes") — the same rule ScrollArea follows (see below).

### [Chat](./reference/components-chat.md)

```ts
Chat({
  id: "support",
  list: ChatList({
    id: "support-log",
    ariaLabel: "Conversation with Ana Lima",
    entries: [
      { day: "Today", datetime: "2026-12-01" },
      {
        author: "Ana Lima",
        avatar: Avatar({ initials: "AL", size: "sm" }),
        content: "What can I help with?",
        time: "09:41",
      },
      { direction: "out", content: "Invoice INV-2041 shows as unpaid.", time: "09:43", status: "read" },
      { note: "Ana assigned this conversation to Billing" },
    ],
  }),
  typing: ChatTyping({ label: "Ana is typing…" }),
  composer: ChatComposer({ id: "support-composer", action: "/support/42/messages", target: "#support-log" }),
});
// What the route answers a send with: the new message, alone.
ChatMessage({ direction: "out", content: text, time: "09:44", datetime: sentAt, status: "sent", continued: true });
```

A message list and a composer for support chat or an assistant. `ChatList` is a `role="log"` region, announced politely,
that scrolls inside the `Chat` frame (`--chat-height`, or `fill` to take its parent's). Its `entries` are messages —
incoming or `direction: "out"`, with an author, an `Avatar`, a `<time datetime>`, an `attachments` slot and a delivery
`status` (`sending`, `sent`, `delivered`, `read`, `failed` with a `retry` slot; an icon and its word, never colour
alone) — day separators (`day`) and system notes (`note`); consecutive messages from one author are grouped. Text
content keeps its line breaks, and long words and URLs wrap inside the bubble; sides, tails and the avatar's edge mirror
under `dir="rtl"`. `ChatTyping` is three pulsing dots with the words for a screen reader, and the words alone, still,
under reduced motion.

`ChatComposer` is a form with a field that grows with its text. With `chat.js`, Enter sends and Shift+Enter breaks a
line (never during an IME composition), an empty message is not sent, and the list starts at its newest message and
stays pinned to it only while the reader is at the bottom — scrolled up, they are left where they are and a "New
messages" button jumps down. The script never builds a message: new ones are fragments the server rendered, appended by
rAPId or by the page's own code, and one `MutationObserver` on the list sees them arrive. `action` + `target` wire the
form for rAPId (`data-action`, `data-target`, `data-swap="append"`): the field empties once the request is on its way, a
second send waits for the first, and a failed one puts the text back under an error line. For a page that delivers the
text itself (an assistant streaming its answer), `mode: "event"` never submits the form: the composer dispatches
`chat:send` (`detail: { text, list }`) and clones its `echo` — the sender's message as the server rendered it, kept in a
`<template>` — into the log with the text. Without script the composer is a form that posts.

### [PullRefresh](./reference/components-pull-refresh.md)

```ts
// A list that re-renders from its own route: rAPId swaps /inbox/list into #inbox-content.
PullRefresh({ id: "inbox", title: "Inbox", action: "/inbox/list", content: InboxList(messages) });

// A page-long feed with its Refresh button in the header.
PullRefreshButton({ for: "feed" });
PullRefresh({ id: "feed", scroll: "page", button: false, content: Feed(posts) });

// No runtime, no action: the page refreshes the content itself.
document.addEventListener("pull-refresh:refresh", (event) => {
  event.preventDefault();
  reload(event.detail.target).then(() => event.detail.done(), () => event.detail.done(false));
});
```

Pull to refresh for a scroll box of its own (`scroll: "self"`, the default, capped at `--pull-refresh-height`: `size`
`sm`, `md`, `lg`) or for the page (`scroll: "page"`). Only at the very top, a drag that moves down by 5px — more down
than sideways — becomes a pull; anything else is left to the browser, so scrolling is never held up. The content follows
on a curve that keeps slowing rather than stopping, the cue's arrow turns, and past `threshold` (64px by default) the
words change from "Pull to refresh" to "Release to refresh". Fingers use touch events (a touchmove listener that can
cancel the scroll exists only while the scroller rests at its top, and cancels only once a pull has started); a mouse or
pen drags the same way, but never from a field, button or link, so selecting text still works. The scroll box has
`overscroll-behavior-y: contain`; a page-scrolled region turns off the browser's own pull-to-refresh only while the
script runs.

Letting go past the line, or Refresh, refreshes the target — the root's `data-target` (`target`), else the content
region `#<id>-content`. With rAPId's runtime that is `rapid.swap(action, target, { swap })` when there is an `action`,
else `rapid.refresh(target)`, which re-fetches only a region the runtime swapped in itself (a `data-load` region); the
cue holds a spinner until the request settles, then the content settles back on `--ease-drawer`. Without the runtime a
cancelable `pull-refresh:refresh` event (`detail: { target, done(ok?) }`) lets the page do it. When nobody answers, a
region with an `action` goes to it — what its Refresh link does without JS — and one without settles back with a console
note: it never reloads the page on its own, which would lose scroll position and form state nobody asked to lose.

The gesture is a shortcut. The Refresh button (or a `PullRefreshButton` elsewhere) is the keyboard and screen-reader
path, "Refreshing…" and "Updated" (or "Could not refresh. Try again.", which stays up for two seconds) are announced,
the button shows it is busy meanwhile, and every word is in `labels`. Under reduced motion the content does not travel:
the cue fades in over its top edge and out again.

### [CardStack](./reference/components-card-stack.md)

```ts
CardStack({
  id: "review",
  label: "Review expiring links",
  action: "/links/review", // each card posts card + choice (keep | skip) + the CSRF field
  csrfToken,
  cards: links.map((link) => ({ id: link.id, label: link.title, content: LinkSummary(link) })),
  reset: html`<a class="btn btn--ghost btn--sm" href="/links/review?again=1">Review again</a>`,
});
```

A deck to decide one card at a time. The top card drags sideways: it follows the pointer, turns with the distance (at
most 15°), and a KEEP (right) or SKIP (left) stamp fades in; let go past a third of its width, or flick it (speed over
the last 100ms, `uiSwipe.FLICK`), and it flies off while the next card rises from the fan of three. Short of that it
springs back. A drag that is more vertical than sideways belongs to the page (`touch-action: pan-y`), and a press on a
button never starts one. Skip and Keep on the card and ←/→ on the focused deck do the same; a keyboard choice is not
animated. Each answer is announced with the next card's place ("Kept Product launch page. Card 2 of 5: Docs home"), and
"All done" shows with the `reset` slot when the deck is empty (a `[data-card-stack-reset]` button in it restores the
deck in the browser).

Plain HTML first: without JS the deck is a list, and each card carries its own small POST form — Skip and Keep are
submit buttons (`name="choice" value="skip|keep"`) beside a hidden `card` and the CSRF field. With JS a swipe clicks the
matching button, so the post is identical however the choice was made: with rAPId's runtime the forms' `data-action`
posts in place and the reply replaces `target` (by default a polite line under the deck, `#<id>-result`). A cancelable
`card-stack:choose` (`detail: { card, choice, element }`) fires first; cancelling it keeps the card. Without an `action`
the buttons are plain buttons and the page answers that event. A `CardStack` holds forms, so it must not sit inside
another form. The gesture follows the writing direction: towards the line's end keeps and towards its start skips (right
keeps on an LTR page, left on an RTL one), and the arrow keys and the stamps mirror with it. Under reduced motion a card
does not turn, and a decided card fades where it is.

### [LiveFeed](./reference/components-live-feed.md), [Presence](./reference/components-presence.md)

```ts
LiveFeed({
  id: "activity",
  channel: "activity", // app.channel("activity"), then app.publish("activity", { id })
  ariaLabel: "Activity",
  action: "/activity/{id}", // rAPId fetches the item; the server renders it
  max: 50,
  items: recent.map(activityItem),
  empty: Empty({ variant: "inline", title: "No activity yet" }),
});
LiveFeed({ id: "deploys", channel: "deploys", mode: "manual", template: LiveFeedItem({ fields: true }) });
Presence({ id: "editors", channel: "doc-42-presence", users: editors, max: 4 });
```

Both follow rAPId's live bridge (`ui.live: true`, `createCoreTemplate({ live: true })`): they listen for `rapid:push` on
document, ask for their `channel` through `window.rapid.live.connect()`, and never open a socket of their own. Without
the bridge they are what the server rendered.

A live feed turns each push into an item in one of two ways, and neither puts push data into the page as markup. With
`action` the script asks rAPId to fetch a fragment (`window.rapid.swap`, one request at a time, `{key}` in the URL
filled from the push) — the server renders the item, so auth and escaping stay where they already are. With `template`
it clones a `<template>` the server rendered and fills `[data-field="key"]` elements with `textContent`;
`LiveFeedItem({ fields: true })` is the ready-made one (`title`, `text`, `time`, `datetime`, `href`). Four attributes
can be filled too, each only on its own element and never with a `javascript:` URL: `data-field-datetime` on `<time>`,
`data-field-alt` and `data-field-src` on `<img>`, `data-field-href` on `<a>`. `mode: "manual"` keeps arrivals behind a
"Show N new" button; `auto` (the default) does the same only while the reader has scrolled away from the edge items
arrive at, so the page never moves under them. `insert: "append"` with `scroll` is a log that follows its end. `max`
drops the oldest. The list is a `role="log"` — a polite live region for entries that arrive in order — rather than a
`feed`, which is for article streams a reader pages through and says nothing about arrivals.

Presence is a stack of avatars with a "+N" for the rest. Its payload contract, on the channel's `data`:
`{ presence: [{ id, name, avatar?, initials? }] }` replaces the list, `{ join: { id, name, avatar?, initials? } }` adds
or updates one person, `{ leave: id }` removes one; anything else is ignored. New avatars are clones of a
server-rendered template filled as text, and an `avatar` is used only when it is an http(s) URL. Every name is readable
text for a screen reader, joins and leaves are announced politely (`announce: false` turns that off), and
`presence:change` fires after each change.

---

## Cards & structure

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
  slides them out over the header (see ActionStrip below); a right-click expands it. Needs the card's `id`.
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
and between rows. Shift+click, or Shift+Space on a card's box, ticks (or clears) every card between it and the one
toggled last, as a DataTable row range does. Without the script the bar shows its operations and the boxes still post.
`--card-grid-min` and `gap` (`sm`, `md`, `lg` — Grid's scale) size the grid.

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
of its accordion. `headingLevel` (2–6, default 3; on an Accordion for every row) fits the row's heading to the page's
outline without changing its size, `meta` puts a count, a badge or a short value between the title and the mark, and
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
`count` (+ `countTitle` for the exact figure behind a rounded one) and `badge`; `listAttrs` puts attributes on the
strip.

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

### [Prose](./reference/components-prose.md)

```ts
Prose({ content: proseHtml(renderedMarkdown), size: "md", measure: true });
```

Styles for rendered Markdown — headings with rhythm, lists, quotes, code, tables, figures, `kbd` — on the library's
tokens. Headings scale from the body size (`--prose-h2-size` is 1.75× `--prose-size`, h3 1.35×, a step less below
576px), so a `size: "lg"` article keeps titles that read as titles; list items and table cells are body-sized.
`proseHtml()` wraps an HTML string the **server has already sanitised**; never hand it user input. A code block whose
lines run past the edge becomes a keyboard tab stop named by `labels.region` ("Code"), as every scroll box does.

---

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
shortcut are `ShortcutKeys` (see Navigation).

## Navigation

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
    { label: "Open", href: "/open", shortcut: "⌘+O" }, // a link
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
    // `items`: a dropdown. With an `href` the parent stays a link and gets a disclosure button.
    { href: "/docs", label: "Docs", items: [{ href: "/docs/api", label: "API", description: "Every endpoint." }] },
    { href: "/pricing", label: "Pricing" },
  ],
});
```

A navbar link with `items` opens a dropdown of links (each takes a `description` and an `icon`); one with `mega` opens a
panel as wide as the bar, from `NavbarMegaColumn[]` (titled columns of links) or markup of your own, with an optional
`featured` slot. This is the disclosure-navigation pattern, not a menu: the parent is a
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
horizontal. `actions` never wrap or shrink, so a long set overflows a phone: move the extras into `menuActions` (shown
inside the phone menu, hidden from 768px) and mark their twins in `actions` `hide-md` (hidden below 768px; `hide-sm`
hides below 576px). A top-level link takes `icon` and `badge` (a count — a string or number drawn as a `Badge` in
`badgeTone` — or `Html`), as panel links already did. The sidebar is the drawer / collapsible rail the `SidebarLayout`
manages; `SidebarToggle({ targetId })` is the button it renders. Beyond `brand` and `items` a sidebar takes `head`
(below the brand: an action, an organisation switcher — wrap a control's text in `<span class="sidebar__label">` and it
folds to its icon on the rail, the text shown as its tooltip; a dropdown there floats free of the sidebar's scroll box),
`sections` (labelled groups after `items`, `{ label?, items }`, a rule between them on the rail), `foot` (pinned to the
bottom above the toggle — a usage card; hidden on the rail) and `labels.nav` (the nav's accessible name, default "Main";
give each nav on a page its own). When the links overflow, a shade at the top or bottom edge of the scroll box says
there is more (pure CSS: scroll-linked background layers). `size` sets the link rows' height.
`collapsible: { position: "edge" }` puts the collapse toggle on the sidebar's end border at the top, a small round
button, and makes the nav scroll between a fixed head and foot; `true` keeps it at the foot. As the off-canvas drawer
(below 992px) a sidebar with an `id` shows a close (×) button at the top (`closeButton: false` drops it, `labels.close`
names it), which hands focus back to the toggle; the drawer slides only when it opens or closes, never when a window is
resized across the breakpoint. **The open drawer is modal** (toggle.js, for a class-only target that is a `.sidebar` or
carries `data-toggle-modal`, while it is `position: fixed`): it becomes `role="dialog"` with `aria-modal`, named
"Navigation" (`labels.drawer`; another target by its toggle); focus moves to its close button (else its first link); the
rest of the page is `inert` (the backdrop stays live, so a press there closes it); the page stops scrolling
(`html.has-drawer` says a drawer is open); Escape, the backdrop, the × or a picked link close it, and focus goes back to
the toggle. The DocsLayout nav drawer is the same `Sidebar`, so it behaves the same. Menus nest to any depth; the script
marks the link matching the full URL (path + hash) current and opens its parents.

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
rAPId swap — and when the window grows past the phone width. A current top-level link carries `aria-current="page"`; a
parent whose panel holds the current page says so too: a parent link with `aria-current="true"`, a parent button with
visually hidden text after its label (`labels.current`, ", current section"), since its role is the disclosure.

`scroll: "shadow"` gives the sticky bar a shadow once the page has scrolled — a scroll-driven animation where the
browser has one, `data-navbar-scrolled` set by the script elsewhere. `scroll: "hide"` slides it up out of view while the
page scrolls down (`data-navbar-hidden`, a `translate` on `--ease-out`) and brings it back on the way up; it stays while
focus is inside it or a panel, a dropdown or the phone menu is open, and focus arriving in it brings it back. Inside a
layout header the header moves. Under reduced motion it shows and hides without the slide. `indicator: true` draws a bar
under the current top-level link from 768px; it glides to the link under the pointer and back when the pointer leaves,
jumps at once for keyboard focus, does not glide under reduced motion and stays drawn in forced colours.
`overflow: "more"` folds top-level links that do not fit into a trailing More disclosure (`labels.more`) from 768px,
last first, and brings them back as room returns; the panel holds a copy of every link rendered by the server (a parent
as a titled group of its links), shown as its original folds. When the current page folds away, More is marked current.
A `mega` of your own markup cannot be copied there: such a link folds as a single link to its `href`, and one without an
`href` never folds. Without the script nothing folds.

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

### [Tree](./reference/components-tree.md)

```ts
Tree({
  id: "files",
  ariaLabel: "Project files",
  items: [{
    label: "src",
    icon: Icon("folder", { size: 16 }),
    expanded: true,
    children: [{ label: "app.ts", href: "/files/src/app.ts", selected: true }, {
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
`lg`) sets the row height on `--control-height-*`. A long badge gives way before the name does. **Lazy branches**: a
node with `action` and no `children` is a closed parent whose children the server sends on first expand — tree.js calls
`rapid.swap(action, "#<item id>-group")` and the route answers `TreeBranch({ parentId, level, items })`;
`labels.loading` shows meanwhile and `labels.failed` if it fails. Without the runtime the branch cannot open, so give
such a node an `href` to a page that lists it too.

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
    { label: "INV-2048", group: "Recent", href: "/invoices/2048", badge: "IN" },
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
so a screen reader hears "3 results" as the list narrows; the active result keeps a ring in forced colours. The dismiss
button is named "Close" (`labels.close`): an `esc` keycap where there is a keyboard, an × of at least 24px on a touch
screen, where the key hints in the footer hide.

---

### [ShortcutsDialog, ShortcutKeys](./reference/components-shortcuts.md)

```ts
createCoreTemplate({ shortcutsDialog: true }); // or ShortcutsDialog() once on the page
html`<a ${
  renderAttrs({
    href: "/board",
    ...shortcutAttrs({ keys: "g b", group: "Navigation", label: "Go to the board", activate: true }),
  })
}>Board</a>`;
ShortcutKeys({ keys: "⌘+K" });
```

`?` (not while typing in a field, no Ctrl, Meta or Alt) or any `[data-shortcuts-open]` button opens the page's list of
keyboard shortcuts: every element carrying `data-shortcut` (`shortcutAttrs()`), grouped by `data-shortcut-group` in the
order the page declares them, with a filter box (`filter: false` drops it). A key spec is alternatives (`j / k`) of
sequences (`g b`, "g then b") of chords (`⌘+K`); a lone `/` is the slash key. The keys are drawn by `ShortcutKeys`, the
kit's one key renderer (`size: "sm"` for a compact cap in a menu row or a palette result); use it for any keycap on a
page. With `activate: true` typing the keys presses the element (a link follows, a button runs) after a cancelable
`shortcuts:activate` event (`detail.keys`); never while typing, never with a modifier the spec does not name, and a
sequence's next key must come within a second. A single-step activating shortcut also gets `aria-keyshortcuts`. The
dialog is a kit `Modal` that opens and closes without animation, like the command palette; Escape closes it and focus
goes back. Keys another script already handled (the palette's ⌘K) are left alone.

---

### [ListGroup](./reference/components-list-group.md), [ScrollSpy](./reference/components-scrollspy.md), [BackToTop](./reference/components-back-to-top.md), [Menubar](./reference/components-menubar.md)

```ts
ListGroup({
  items: [
    { label: "Inbox", href: "/inbox", icon: Icon("mail"), badge: Badge({ label: "12" }), active: true },
    { label: "Archive", href: "/archive", text: "Older than 30 days" },
  ],
});
ListGroup({ variant: "flush", numbered: true, items: steps }); // inside a card
ScrollSpy({ id: "toc", items: [{ label: "Install", href: "#install" }, { label: "Usage", href: "#usage" }] });
BackToTop({ threshold: 800 });
Menubar({
  id: "app-menu",
  ariaLabel: "Application",
  items: [{ label: "File", items: [{ label: "New", href: "/new" }] }, {
    label: "Edit",
    items: [{ label: "Undo", href: "#" }],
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
interactive sits inside the link. An item's `icon` takes an icon name as well as markup. `dismissible: true` (or per
row) lets rows be swiped away: drag or flick a row sideways and a layer behind it fills in from the side it uncovers,
turning the danger colour with "Release to dismiss" once a third of the row is past; let go there and it flies off and
folds away. With a mouse a × shows on hover, and Delete (or Backspace) on the focused row does the same, focus moving to
the next row. A row with `dismissAction` (and a `rowId`) posts the dismissal: its × is a real submit, so without script
it still works, and with the runtime the reply replaces the hidden row. On a touch screen the × stays visible, so
dismissing never needs the swipe. Every route ends in a bubbling `swipe:dismiss`. Any other row gets the same through
`SwipeRow({ content, item })` from `@tundralibs/ui/effects`; its words (`dismiss`, `dismissItem`, `release`) are
`labels`. A scroll spy is a nav of hash links that lights up (`aria-current`, a parent opens for its child) as the page
scrolls past the sections — any element with `data-scrollspy` gets the behaviour, and the DocsLayout's TOC carries it.
Back-to-top appears past `threshold` pixels, scrolls up and moves focus to the main content; it sits above a phone tab
bar (`--layout-tabbar-height`) and the home indicator, and its name shows as the kit tooltip. A menubar is desktop-app
chrome: `role="menubar"` buttons whose panels are `Menu({ menu: true })`s in the shared item model (buttons, POSTs,
choices, separators, shortcut hints), with hover switching while one is open, Left/Right between menus, Down to open,
Up/Down/Home/End and type-ahead in a panel, Right on a submenu parent to open it and Left to come back, Escape to close.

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

## Actions

### [Button](./reference/components-button.md)

```ts
Button({ label: "Save", type: "submit" });
Button({ label: "Cancel", variant: "ghost" }); // primary | secondary | outline | subtle | ghost | accent | danger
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
CopyButton({ value: "brv_ak_7f2c", iconOnly: true, label: "Copy key id" });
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

A host whose ground is already the ghost button's hover ground sets `--btn-ghost-hover-ground` to the one its ghost
buttons should take (a table row and a list group do).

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

A dropdown with `items` (the shared `MenuItem` model, see Navigation) renders them as a `role="menu"` and follows the
APG menu button: ↓ / ↑ on the trigger open it on the first / last item, ↑ ↓ walk (wrapping), Home / End, a letter jumps
(or, in a searchable panel, starts the search), → / ← open and leave a submenu, and Tab moving focus out closes it.
`ariaLabel` names the menu (the trigger's text by default); `size` sizes a text trigger; `csrfToken` reaches POST items.
Dropdowns close on pick, Escape and outside click, and switch to fixed positioning inside a scrolling table. A panel
with no room below its trigger opens above it instead (in a table too), and it grows out of the trigger: from the middle
of the trigger, along the panel's edge nearest it (`--dropdown-origin`, measured after any shift, alignment or flip),
rather than from the panel's own middle. They are **searchable by default**: a search box above the content filters a
`Menu`'s items (a parent stays, its sublist opened, while a child matches) or any `[data-dropdown-item]`s; ↓ moves into
the items, Enter takes the first match, and closing clears it. Its words are `labels` (`search`, `searchPlaceholder`,
`empty`). A panel with nothing to filter (a notifications feed) hides the box — or pass `searchable: false`. The panel
caps at `--dropdown-max-height` and scrolls under the box. Opened from the keyboard, a dropdown with `items` and no
search box puts focus on its first item (`focusFirst`). Popovers restore focus, close when focus moves on to something
else, and only claim Escape when open; `loadFrom` fetches content lazily; a popover that would run off the viewport is
shifted back in (it keeps `--space-4` clear of the edge) and flips above its trigger when there is no room below.
`PopoverTrigger` is a kit `Button` (`variant`, `size`, `attrs`). A popover without an `ariaLabel` is named by the
trigger that opened it.

There is **one tooltip mechanism with two forms**: `tipAttrs(text, side?)` on any element (one shared bubble, the
element's own name shown on hover and keyboard focus) and `InfoTip` (an (i) button with a bubble of its own, rich
content, describing the button). Both show after a short delay on hover and at once on focus, wrap at a readable
measure, flip when there is no room on their `side`, and keep `--space-4` clear of the viewport edge. Both follow WCAG
1.4.13: the pointer can move from the trigger onto the bubble and it stays, and Escape hides it and nothing else, so a
dialog around it stays open. On a touch screen a tap shows an `InfoTip`, and a tip on something a tap does not activate
(an uptime day, an avatar); on a link or a button the tap is its action. An InfoTip still shows from CSS alone without
the script.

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

### [ActionStrip](./reference/components-action-strip.md)

```ts
ActionStrip({
  id: "link-42",
  ariaLabel: "Actions for spring-sale",
  items: [
    { label: "Open", icon: "externalLink", href: "/l/42" },
    { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://brv.ly/spring" } },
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

---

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
focus returned on close. `items` takes the shared `MenuItem` model (buttons, POSTs with `csrfToken`, choices,
separators, shortcut hints); `content` is still there for anything else.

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
- `decode` scrambles the element's text and settles it from start to end when the element first scrolls into view;
  `"hover"` also plays it on pointer entry. While it plays, a visually hidden copy carries the real text (the scramble
  is `aria-hidden`) and the element's own markup comes back when it ends. `--effect-decode-color` colours the glyphs.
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

## Feedback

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
same way (`bannerDismissed`). An alert's `tone` is the kit's set (`accent` for news that is not a status, with no icon
of its own). Its role follows the tone: `alert` (interrupts) for warning and danger, `status` for the rest.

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
and a guarded `Form` inside counts too. `modal:open` (`detail.opener`) and `modal:close` bubble from the dialog; a Sheet
sends `sheet:open` / `sheet:close`. `headingLevel` (2–6) sets the title's heading level. `closable: false` is a flow
that must finish: no ×, and only the dialog's own buttons close it.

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
shows it; shared/js/dismiss.js removes it when the browser dismissed it before, and the `ui-banner-<key>=1` cookie lets
the server leave it out instead (`bannerDismissed(cookieHeader, key)`), which spares the jump. Its role follows its tone
like an alert's.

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
`hidden`; consent.js shows it to a visitor with no stored choice, appends the `loaders` as script elements (in order,
`async` opting out) on Accept and on every later visit while the choice stands, and on Reject calls
`gtag("consent", "update", { analytics_storage: "denied" })` and `clarity("consent", false)` when present and expires
the trackers' cookies (`cookies`, default `_ga*`, `_gid`, `_gat*`, `_clck`, `_clsk`) on the host and its parent domains.
Accept and Reject are the same button, nothing is pre-ticked, the choice lives in the browser (`storageKey`, `granted` |
`denied`) so cached pages stay identical for everyone, and every choice fires `consent:change`
(`detail: { state, key }`). Without a script nothing loads and nothing is asked. No inline script anywhere: under a
strict CSP add the trackers' origins to `script-src`, or use a nonce policy with `'strict-dynamic'`, which trusts the
scripts the bundle inserts. The page's nonce is not copied onto the loaders: their `src` comes from markup, and a nonce
would let injected markup load a trusted script. In a rAPId app pass the props to `createCoreTemplate({ consent })` and
every page carries it.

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
`channel` whose data has a numeric `count`, or `uiBell.set(el, n)`) the bell rings and the count rolls to the new
number; going down it only rolls, and 0 hides the badge. Counts above `max` (99) show as `99+`. Its accessible name says
how many are unread ("Notifications, 3 unread", from `labels`); the visible badge is hidden from it, so the count is
said once. A rise is also announced through `uiLive.announce` (`announce: false` for a feed that would be chatty).
`href` makes it a link, and `bare` draws only the bell for a `Dropdown` or `Popover` trigger, which is then the button.
Without the script it is a bell with a number on it; under reduced motion the number changes without the ring.

A `StatusIsland` is a small pill floating at the top (or `position: "bottom"`) middle of the screen that says what the
app is doing in the background, and it morphs from one state to the next instead of popping: `idle` (hidden), `busy` (a
spinner), `done` (a tick), `error`. It widens or narrows for the new line, the icon cross-fades, and with `detail` a
button opens it into a card, which Escape or a press outside closes. A page renders one; the server sets it by swapping
the whole island, by a push on `channel` (`{ state, text, detail?, progress? }`, detail as plain lines and progress a
fraction drawn along the bottom), or a script calls `uiIsland.show(el, { state, text })`. Pushed text is always set as
text, never markup. Each new line or state is said through `uiLive.announce` — the first one too, which a live region
hidden while idle would lose — and an `error` interrupts. An island the server swaps in says its line as well.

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
list. Without `action` / `markAllAction` the buttons need the script, and `inbox:read` is the whole contract.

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
StatusMark({ tone: "warning", size: "sm", draw: false, ariaLabel: "Needs attention" });
```

A checkmark drawn in: the ring draws round, then the tick (`success`), the cross (`danger`) or the exclamation mark
(`warning`) strokes in and the mark settles with a small pop. It draws when it first scrolls into view, so a success
screen swapped in by rAPId plays it then; `uiMarks.draw(el)` plays it again. `draw: false` renders it already drawn. It
is an image named by `ariaLabel` (else "Done" / "Failed" / "Warning", `labels`), with an optional visible `caption`;
`size` is `sm | md | lg` and the timings are `--status-mark-ring-duration` and `--status-mark-glyph-duration`. Reduced
motion, print and the no-script page show it drawn.

### [StreamingText](./reference/components-streaming-text.md)

```ts
StreamingText({ id: "reply-42", channel: "reply-42" });
StreamingText({ text: "Your three busiest links are all from the spring campaign.", tag: "p" });
```

Text that arrives a few words at a time: an assistant's reply, a log, a live transcript. Each `rapid:push` on `channel`
appends `data.text` (plain text, never markup), each new run of words sharpens into place, and a caret blinks at the
end; `data.replace` sets the whole text and `data.done: true` ends the stream, folding the words back into one text
node. While it streams the region is `aria-busy`, so a screen reader waits and reads the whole reply once instead of
every word. Scripts feed it with `uiStream.append(el, text)` and `uiStream.done(el)`. Without the script it shows what
the server rendered; under reduced motion the words appear without the blur.

---

## Marketing & media

The landing-page partials. Each is a bare section that sits inside a `StackedLayout` (`width: "bleed"` for full-width
bands) and is composed from the same tokens as the app components, so a marketing page and the product behind it read as
one thing.

### [Hero](./reference/components-hero.md), [FeatureGrid](./reference/components-feature-grid.md), [PricingTable](./reference/components-pricing.md)

```ts
Hero({
  eyebrow: "Invoicing",
  title: "Invoices your customers pay on time",
  text: "Send, chase and collect from one place.",
  actions: html`${Button({ label: "Start free", size: "lg" })}${Button({ label: "See pricing", variant: "outline", size: "lg", href: "#pricing" })}`,
  media: html`<img src="/img/app.png" width="1200" height="800" alt="The invoices screen">`,
  layout: "split",
  size: "lg",
  parallax: true,
});
Section({
  title: "Everything the finance team asked for",
  content: FeatureGrid({
    columns: "3",
    variant: "cards",
    items: [{ icon: Icon("invoice"), title: "Recurring invoices", text: "Set it once.", href: "/recurring" }, …],
  }),
});
PricingTable({
  toggle: { monthly: "Monthly", yearly: "Yearly", note: "Two months free" },
  plans: [{
    name: "Team",
    price: "$49",
    priceYearly: "$490",
    period: "/mo",
    features: ["10 seats", { label: "SSO", hint: "SAML and OIDC." }, { label: "Audit log", included: false }],
    action: Button({ label: "Choose Team", block: true }),
    recommended: true,
    badge: "Popular",
  }, …],
  recommendedFirst: true,
});
```

The hero's `ground` is a Section's vocabulary — `default`, `sunken`, an `accent` wash or `inverse` — and an inverse hero
re-maps every colour token through the same shared rule as an inverse Section (`styles/mixins.css`), so its buttons,
links and fields need no variant. Its title is an `h1` (`headingLevel` for a hero further down a page) and its sizes
stay above a Section's at every width. `mediaFrame: false` drops the media's radius, clip and shadow for a picture with
its own shape; a framed picture's shadow is no longer clipped by the hero. `parallax` lets the media drift on scroll —
only beside the text in a split layout from 992px, and only downwards (away from the actions) when stacked; the text
always paints above it. `fill` makes it the first screen (`100svh` minus `--hero-fill-offset`: by default the room the
layout's header takes, sticky or not), with a `footer` strip (facts, logos) inside it.

A FeatureGrid has no heading of its own: put it in a Section, which titles it, and its items' titles are `h3`s
(`headingLevel` otherwise). A linked item is clickable as a whole; its title carries an arrow, underlines on hover and
the arrow nudges. Columns run one on a phone, two from 576px and `columns` from 992px.

A plan's name is the card's title (`--pricing-name-size`, default `--font-size-2xl`; an `h2` unless `headingLevel`).
`recommended` (the same name as CompareTable's) draws the plan raised with a badge — `labels.recommended`
("Recommended") unless `badge` says otherwise — and `recommendedFirst` puts it first on a phone. An excluded feature is
struck through and says "Not included" to a screen reader (`labels.excluded`); a feature's `hint` adds an `InfoTip`
beside it. Four plans are two by two from 768px and four across from 992px, the recommended plan raised only when the
row is one row. The pricing toggle is the kit's `Segmented` (a real radio group, `.pricing__toggle` on its root) that
`pricing.js` mirrors onto `data-billing`; without the script both prices show. `toggle.value` is the period the page
opens on (read the submitted `name`, default `billing`, back into it after a round trip).

Give a plan a numeric `amount` (and `amountYearly`) instead of a `price` string and it prints as a `RollingNumber` in
the table's `currency` (ISO 4217, default `"USD"`; the server formats in `locale`, the script in `<html lang>`), so the
digits roll when the period changes. `toggle.save` adds a badge beside the switch that pops in while yearly is picked
and leaves through `uiMotion.exit`: its text, or `true` for `labels.save` ("Save {percent}%") with the saving worked out
from the recommended plan's amounts (else the largest). A plan's `seats`
(`{ id, name, min, max, step, value, label,
control: "slider" | "number", period }`) adds the kit's `Slider` or
`NumberInput` and a total — amount × seats, "per month" by default — that rolls as the count changes. The seat control
is a real named field: wrap the table in a `<form>` whose plan actions are submit buttons
(`attrs: { name: "plan", value: "team" }`) and the checkout route gets the count, the plan and the period.

```ts
html`<form method="post" action="/checkout">${
  PricingTable({
    toggle: {
      monthly: "Monthly",
      yearly: "Yearly",
      value: view.query.billing === "yearly" ? "yearly" : "monthly",
      save: true,
    },
    plans: [{
      name: "Team",
      amount: 24,
      amountYearly: 19,
      period: "per seat / month",
      seats: { id: "team-seats", name: "seats", max: 50, value: 8 },
      features: ["Unlimited invoices"],
      action: Button({ label: "Choose Team", type: "submit", attrs: { name: "plan", value: "team" } }),
    }],
  })
}</form>`;
```

Without the script both prices show, the seat field still posts and the per-seat price line stands in for the total,
which is hidden (`@media (scripting: none)`). Under reduced motion the digits change without rolling and the badge only
fades.

`amountYearly` is a monthly figure, so on Yearly a plan reads "$47 a month" and nothing yet says what the year costs.
`toggle.billedYearly: true` adds a line under each such plan's price, shown only while Yearly is picked: "$564 billed
yearly" (`labels.billedYearly`, `{amount}` is the figure), which is `amountYearly` × 12, times the seat count on a plan
with `seats` (kept current as the count changes), in the table's currency and locale. Without the script it shows under
the two prices.

Side by side, the plans share their rows (CSS subgrid): every price starts at the same height and every action sits on
the same line, however the names and descriptions wrap. Picking a period is announced politely ("Yearly prices shown",
`labels.periodShown`). A plan needs a price: `price`, or the numeric `amount`. A browser without subgrid stacks each
plan as a column; set `--pricing-head-min-height` there to give every head one height.

### [Section](./reference/components-section.md)

```ts
Section({
  id: "features",
  eyebrow: "Why teams switch",
  title: "Everything between the invoice and the money",
  lead: "Three things every finance team does by hand, done for you.",
  actions: Button({ label: "See every feature", variant: "outline", href: "/features" }),
  content: FeatureGrid({ items }),
});
Section({
  id: "start",
  title: "Send your first invoice today",
  actions: html`${Button({ label: "Start free", size: "lg" })}${
    Button({ label: "See a demo", variant: "outline", size: "lg" })
  }`,
  ground: "inverse",
  align: "center",
  spacing: "lg",
});
Section({
  title: "How reminders are timed",
  titleId: "reminders",
  headingLevel: 3,
  width: "narrow",
  ground: "sunken",
  content,
});
```

One band of a page: an optional header (eyebrow, title, lead, actions) over its content. `spacing` is the block padding
(`sm`, `md`, `lg`; fluid between a phone and a desktop), `width` the container (`default`, a `narrow` reading measure,
`wide`, or `bleed` — the content runs edge to edge and the header keeps the page column), `ground` what it paints
(`default` none, `sunken`, an `accent` wash, or `inverse`) and `divider` a hairline along its top. The `id` is the
anchor and names the title (`<id>-title`), which labels the `<section>`; `headingLevel` (1–6, default 2) picks the
heading and its size, a scale that keeps each level above the next and a level-2 title above any card or plan title set
inside it (`--section-title-size-1…4`). Inside an `inverse` section the text, surface, border, primary, accent and
focus-ring tokens are re-mapped (and the `-inverse` ones turned back), so a `Button`, a `Card`, an `Input`, a link or a
tooltip placed there needs no variant of its own; status colours are left alone. Anchors land under the sticky header
through the page's own `scroll-padding-top` — `--section-scroll-margin` adds to it where the scroller is not the page.

### [CompareTable](./reference/components-compare-table.md), [LogoCloud](./reference/components-logo-cloud.md)

```ts
CompareTable({
  id: "plans",
  caption: "What each plan includes",
  plans: [
    { name: "Free", price: "$0", action: Button({ label: "Start free", variant: "outline", href: "/signup" }) },
    { name: "Team", price: "$24", period: "per seat / month", action: Button({ label: "Start trial" }), recommended: true },
    { name: "Business", price: "$59", period: "per seat / month", action: Button({ label: "Talk to sales", variant: "outline" }) },
  ],
  groups: [{
    title: "Links",
    features: [
      { label: "Short links", values: ["50 a month", "Unlimited", "Unlimited"] },
      { label: "Custom domains", hint: "Your own domain in front of every link.", values: [false, "5", "Unlimited"] },
      { label: "Single sign-on", href: "/features/sso", values: [false, false, true] },
    ],
  }],
});
LogoCloud({
  id: "customers",
  title: "Trusted by finance teams at",
  headingLevel: 2,
  logos: [{ alt: "Northwind", src: "/img/logos/northwind.svg", width: 168, height: 40, href: "/customers/northwind" }, …],
  columns: "5",
});
LogoCloud({ id: "press", ariaLabel: "Our customers", logos, marquee: true, tone: "muted" });
```

A compare table is a real `<table>`: plan columns (`scope="col"`) with a name, a price and a call to action, feature
rows (`scope="row"`) under group headings (`scope="rowgroup"`, a `<tbody>` each), and cells that are a tick (`true`), a
cross (`false`) — different shapes, each with its words for a screen reader — text or markup. A feature's `hint` is a
`Tooltip` on a help button; the `recommended` plan gets a tinted column under a ribbon that says so. The plan header
pins under the sticky page header (`--compare-table-sticky-top`). More than two plans cannot fit a phone, and `narrow`
decides what happens below 768px (below 992px from five plans). The default, `"switch"`, shows one plan at a time behind
a row of plan tabs — radios and sibling selectors, so it works with no script — because a table scrolled sideways shows
a phone one and a bit plans, loses its pinned plan header (an overflow box captures `position: sticky`) and makes every
row a scrub; the tabs stay pinned instead, so a tap flips the rows in view to another plan. `"scroll"` keeps every
column and scrolls sideways with the feature column pinned, for a spec sheet whose plans must stay side by side. Sitting
on a ground of its own (a card), give the pinned cells that ground: `--compare-table-ground`. `headingLevel` makes each
group title a heading too (inside its row-group header), so a reader moving by headings finds the groups.

A logo cloud draws every logo at one height (`--logo-cloud-height`), from an image (`src`, `alt`, and the artwork's own
`width` / `height`, so its box is reserved; `loading="lazy" decoding="async"`) or an inline `svg`, optionally linked. It
is a grid (`columns`: two on a phone, three from 576px, `columns` from 992px) or, with `marquee`, one endlessly
scrolling row in CSS alone: the list between two `aria-hidden` copies whose links leave the tab order, edges faded, held
still under the pointer and while focus is inside (the browser scrolls a focused logo into view), and a static wrapped
row under reduced motion. A pause button (a checkbox in CSS alone, first in the tab order, drawn after the row; its name
is `labels.pause`) stops it for good, as WCAG 2.2.2 asks of anything that moves for more than five seconds. One pass
takes `--logo-cloud-duration` (32s), a knob of its own rather than a multiple of the UI motion tokens. `tone: "muted"`
paints every logo one mid grey that reads on the light and the dark ground (`--logo-cloud-muted-filter`) until it is
hovered or focused; use artwork with a transparent ground. That grey flattens everything, so a logo drawn as a filled
badge (a word knocked out of a shape) becomes a grey block: `tone: "grayscale"` drops the colour but keeps light and
dark apart, faded a little (`--logo-cloud-grayscale-filter`, `--logo-cloud-grayscale-opacity`). `rel` (a linked logo's
`<a>`, e.g. `"nofollow"`) and `referrerPolicy` (an image logo's `referrerpolicy`, e.g. `"no-referrer"` for a third-party
host) can be set on the cloud for every logo, or on a logo, which wins.

### [Testimonial](./reference/components-testimonial.md), [SiteFooter](./reference/components-site-footer.md)

```ts
TestimonialGrid({
  columns: "3",
  items: [{
    quote: "We got paid 11 days faster.",
    name: "Priya N.",
    role: "CFO, Northwind",
    rating: 4.6,
    source: "G2",
    href: "https://www.g2.com/…",
    date: "March 2026",
    avatar: Avatar({ initials: "PN" }),
  }, …],
});
SiteFooter({
  brand: html`<span class="sidebar__brand-mark">A</span> Acme`,
  tagline: "Invoicing for teams.",
  columns: [{ title: "Product", links: [{ label: "Pricing", href: "/pricing" }] }, { title: "Company", links }],
  social: [{ ariaLabel: "Acme on GitHub", href: "https://github.com/acme", icon: Icon("externalLink") }],
  bottom: html`© 2026 Acme`,
  ground: "inverse",
  tag: "div", // in a layout's footer slot, which is already a <footer>
});
```

A testimonial's `rating` is the kit's read-only `Rating`: a whole or half star is drawn as stars, any other fraction by
its liquid fill, and the name says the value as given ("4.6 out of 5 stars", `labels.rating`). The quote marks are
`labels.openQuote` / `labels.closeQuote` (French « », German „ “); a quote given as paragraphs (`Html`) hangs the page
language's own marks on its first and last paragraph. `source` and `href` say where it was published, `date` when. A
grid is one column on a phone, two from 576px and `columns` from 992px.

The footer's link columns are one navigation landmark (`labels.nav`, "Footer"), each column an `h3` (`headingLevel`)
directly followed by its list, which it labels; they fit as many across as there is room for
(`--site-footer-column-min`). A social link shows only its icon, so `ariaLabel` is required. `ground` is a Section's
vocabulary — `sunken`, or `inverse` with every colour token re-mapped, so a newsletter form inside follows.

### [Carousel](./reference/components-carousel.md), [Lightbox](./reference/components-lightbox.md)

```ts
Carousel({
  id: "stories",
  ariaLabel: "Customer stories",
  items: cards,
  perView: "3",
  gap: "md",
  peek: true,
  autoplay: 6000,
});
Lightbox({
  id: "office",
  items: photos.map((p) => ({ src: p.src, srcset: p.srcset, sizes: "90vw", alt: p.alt, caption: p.caption })),
});
photos.map((p, i) =>
  LightboxLink({ controls: "office", index: i, href: p.src, content: html`<img src="${p.thumb}" alt="${p.alt}">` })
);
```

The carousel is a scroll-snap track: it scrolls by hand with nothing loaded, and the script adds prev/next, dots, keys
(arrows, Home and End, from the track or its own buttons), the active slide and autoplay that pauses on hover, focus and
off-screen. With `autoplay` a stop / start button leads the bar (`labels.stop`, `labels.start`; WCAG 2.2.2): a stop
holds whatever the pointer does next, and a start runs until the pointer or focus enters the slides. When every slide
fits, the bar and the arrows are hidden. A slide change a person makes is announced politely ("2 of 5",
`labels.position`); one the autoplay makes is not. Dots are drawn in the control colour (`--color-border-control`), at
least 3:1 against the page. `controls: "sides"` puts 44px arrows at the slides' middle edges (outside them where the
viewport has room). `stack: "sm" | "md" | "lg"`, `stackReducedMotion` and `stackNoScript` turn the track into a plain
grid of the slides below that breakpoint, under reduced motion, or without the script. `scroll: "page"` drives the track
from the page: pinned under the header with the slides filling the frame, in a band of that screen plus one per later
slide; each slide holds for `hold` (default 0.8) of its screen and the outgoing one fades through the brief move;
buttons, dots and keys scroll the page. A slide taller than the frame stacks the carousel instead of being clipped.
`effect: "depth"` is the carousel depth: the slide in the middle faces you and its neighbours turn away, and shrink as
they leave it (`--carousel-depth-width`, `-turn`, `-shrink`; `-dim` fades them too, off by default because faded text
falls below 4.5:1); slides snap to the middle and the buttons centre the next one. Reduced motion keeps a flat row.
`effect: "coverflow"` snaps the same way but tucks the neighbours in behind the middle slide, overlapping it, turned
away, smaller and blurred the further they are; `coverflow` picks the look, `"tilt"` (that one, the default),
`"overlap"` (overlapping, flat) or `"side"` (side by side, no overlap). The knobs are `--carousel-coverflow-pull`,
`-turn`, `-shrink`, `-blur` and `-darken`. Blur rather than fading shows the distance, so the middle slide keeps full
contrast; under reduced motion the slides sit flat and side by side, still blurred. The lightbox is a `<dialog>` opened
by any `LightboxLink` (a plain link to the full image without the script): keys, swipe, counter, caption, backdrop
click, and focus back on the thumbnail. Arrows, Home and End move between images; a single image shows neither arrows
nor counter. It fires `lightbox:open` and `lightbox:close`. Each step is announced ("Image 2 of 6: …",
`labels.announce`); an image still loading is veiled with a turning ring, one that fails says so (`labels.error`); an
item's `srcset` / `sizes` let the browser pick the file for the screen. The backdrop is denser than the page's media
scrim (`--lightbox-scrim`, 0.9 black) and the counter sits on a ground of its own.

### [BeforeAfter](./reference/components-before-after.md)

```ts
BeforeAfter({
  before: html`<img src="/img/before.jpg" width="1200" height="800" alt="The kitchen before" loading="lazy">`,
  after: html`<img src="/img/after.jpg" width="1200" height="800" alt="The kitchen after" loading="lazy">`,
  value: 50, // the divider's place from the start edge, 0–100
});
```

Two pictures of the same thing with a divider to drag between them. The control is a native range stretched invisibly
over both pictures: Tab reaches it, the arrow keys, Page Up/Down and Home/End move it, and a screen reader hears its
name ("Comparison") and "50% after" (`labels.value`). The after picture is uncovered with `clip-path` from
`--before-after-pos`. Pressing anywhere on the pictures moves the divider there and a drag follows; a finger starts only
once it moves along the divider, so a scroll across the picture still scrolls the page. `orientation: "vertical"` puts
the before picture on top; `ratio` fixes the shape (otherwise the before picture's own size sets it); `beforeLabel` /
`afterLabel` word the tags. Without script the two pictures show side by side (stacked when vertical or on a phone),
each with its tag, and paper gets the same layout. In a right-to-left page the before picture is on the right, where the
range starts.

### [Reveal, RevealGroup, Parallax, LazySection](./reference/components-reveal.md)

```ts
Reveal({ content: html`<h2>Why teams switch</h2>`, effect: "rise", tag: "section" });
RevealGroup({ items: cards, stagger: true }); // one after another
Parallax({ content: html`<img src="/img/texture.png" alt="">`, speed: "slow" });
Reveal({ content: html`<img src="/img/harbour.jpg" alt="The harbour at dawn">`, effect: "clip", from: "left" });
LazySection({ id: "customers", action: "/fragments/customers", placeholder: SkeletonCard() });
```

Scroll effects that cost nothing when they cannot run: a revealed block moves only under `html.js` and arrives by an
IntersectionObserver. `rise` and `scale` never make it transparent, so a heading a fast scroll passes is still read;
`hide: true` (and the `fade` / `blur` effects) start it invisible — for media, not text (already-visible blocks reveal
on load; `once: false` replays); the stagger is a `--reveal-index` set through the CSSOM; parallax is a rAF-throttled
transform, off under reduced motion and on coarse pointers. A lazy section calls `window.rapid.swap()` as it nears the
viewport when the runtime is present — on a plain page it simply shows what it carries.

`effect: "clip"` uncovers the block from an edge as it enters the viewport, once: a `clip-path: inset(…)` animation from
`from` — `"bottom"` (the default), `"top"`, `"left"`, `"right"` or `"center"`, physical sides — to the whole box, with
an image directly inside (or anything marked `data-reveal-media`) settling from a slight zoom over the same time
(`--reveal-clip-duration`, `--reveal-clip-zoom`, `--reveal-clip-radius`). The fill is `backwards` only, so nothing stays
clipped once it has played. While it waits the block is transparent rather than clipped (an element's own clip-path
hides it from the observer that reveals it), and a block the page jumps past is revealed like any other. Under reduced
motion and on paper it is simply there.

### [ScrollProgress, CountUp, ScrollSteps](./reference/components-reveal.md)

```ts
ScrollProgress({ position: "top" });
CountUp({ value: 48200, format: "currency:USD" });
ScrollSteps({ id: "story", steps: [{ content: step1, media: shot1 }, { content: step2, media: shot2 }] });
```

A reading-progress bar driven by `--scroll-progress` (pure CSS where scroll-driven animations exist, a rAF script
elsewhere). A count-up renders its final `Intl`-formatted value in the markup — what a screen reader, a search engine,
paper and a no-script page get — and with the script shows `from` at once (so the final value never flashes and snaps
back), keeps the final value's width reserved (the digits never shift the line) and counts up once when it first enters
the viewport, ending on the exact server text. `format` takes the Chart's names — `number`, `integer`, `compact`,
`percent`, `currency:XXX`, `unit:<intl unit>` or `{ intl, prefix, suffix }` — so one vocabulary formats a chart axis and
the figure above it. The decimals follow the value (4.8 stays 4.8, 0.42 as `percent` is 42%) unless `decimals` says
otherwise. Use CountUp for a figure that arrives once; `RollingNumber` for a value that changes while the page is open
(a price per period, a live count). Scroll steps pin a stage while the page scrolls through the steps' text,
cross-fading each step's media and marking the current one `aria-current` — the step whose text is nearest the
viewport's middle, so picture and text never disagree; a step's opening heading is drawn at `--scroll-steps-title-size`
(default `--font-size-3xl`, a `clamp()` works), and `dim: false` keeps every step at full text colour.
`transition: "fade-in"` hides the outgoing picture at once and fades only the new one in — for pictures of different
sizes, which a cross-fade (the default) shows through each other. On a phone the stage unpins and every step shows its
media in order. A reveal block the page jumps past (an anchor link, Home) is revealed as soon as it is above the
viewport, so a fade block is never left invisible.

---

## Charts

See [Charts](./UI-Charts.md) — `Chart({ type, series, … })` for all 28 ApexCharts types on the library's tokens.

A drawn chart carries no values a screen reader can reach, so every chart also renders its series as a `<table>` (off
screen while the chart is drawn; in its place without script or when the engine never loads), and `summary` adds a
sentence saying what to take from it. Both describe the chart (`aria-describedby`, given an `id`). `table: false` drops
the table; series that do not fit a table (a treemap's nesting) render none.

```ts
Chart({ id: "revenue", type: "line", series, categories, summary: "Revenue rose 12% in Q3; costs stayed flat." });
```
