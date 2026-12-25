# Upgrading

What to change in an app when the version moves. Renames are listed old name to new; there are no aliases, so an old
name stops working in the release that renames it.

---

## TL;DR

- **Props and types**: run your type-checker after the upgrade. It reports every one of them.
- **Events, `data-*` attributes, classes, ids and tokens**: nothing reports these. Search your scripts, tests, themes
  and hand-written markup for the names in the _Old_ columns.
- **Behaviour**: read the list; those changes have no name to search for.
- Markup the templates render needs no edits. If you keep your own copy of `ui.css` / `ui.js`, replace both files
  together with the templates.

---

## 0.40 to the next release

### Props

| Component                                                          | Old                                    | New                                                                          |
| ------------------------------------------------------------------ | -------------------------------------- | ---------------------------------------------------------------------------- |
| `Alert`, `Banner`                                                  | `variant`                              | `tone`, same values                                                          |
| `Toast`, `ToastTemplate`, `UndoToast`                              | `variant` with a status                | `tone`. `variant: "ink"` stays                                               |
| `FormErrorAlert` (second argument)                                 | `labels`                               | `fieldLabels`                                                                |
| `Input`, `Textarea`, `NumberInput`, `TimePicker`, `DateTimePicker` | `messages.required`                    | `requiredMessage`                                                            |
| `DatePicker`, `MonthPicker`                                        | `incompleteMessage`                    | `messages.incomplete`                                                        |
| `DatePicker`, `DatePickerPanel`                                    | `start`, `end`                         | `value`, `valueEnd`                                                          |
| `MonthPicker`                                                      | `end`                                  | `valueEnd`                                                                   |
| `CardFields`                                                       | `messages.<part>` for a missing part   | `requiredMessage`; `messages.<part>` is only for a malformed one             |
| Every field, and `FormField`'s control callback                    | `labelId`                              | `labelledBy`                                                                 |
| `Combobox`                                                         | `selected`                             | `value`: a string, or an array with `multi`. `ComboboxList` keeps `selected` |
| `Rating`                                                           | `readOnly`                             | `readonly`                                                                   |
| `Otp`                                                              | `autoSubmit`, `help`                   | `autosubmit`, `hint`                                                         |
| `ChoiceCardGroup`                                                  | `columns: 3`                           | `columns: "3"`, `"1"` to `"4"`                                               |
| `Transfer`                                                         | `size` (default 16rem)                 | `maxHeight`: `sm` 15rem (default), `md` 24rem, `lg` 36rem                    |
| `Card`, `LoadMore`                                                 | `as`                                   | `tag`                                                                        |
| `Collapsible`, `Accordion` items                                   | `defaultOpen`                          | `open`                                                                       |
| `TabLinks` items                                                   | `current`                              | `active`                                                                     |
| `Dropdown`                                                         | `menuLabel`                            | `ariaLabel`                                                                  |
| `ScrollSteps`                                                      | `label`                                | `ariaLabel`                                                                  |
| `Explorer` columns                                                 | `cell`                                 | `render`                                                                     |
| `RailLayout`                                                       | `tabBar.labels`                        | `tabBar.showLabels`                                                          |
| `ActivityHeatmap`                                                  | `label`, `total`                       | `title`, `summary`                                                           |
| `ActivityHeatmap`                                                  | `weekStart: 0 \| 1`, Sunday by default | `"sunday" \| "monday"`, Monday by default                                    |
| `SwipeRow` and `ListGroup` swipe actions                           | `action`                               | `post`                                                                       |
| `PricingPlan`                                                      | neither `price` nor `amount`           | needs one of the two                                                         |

### Types

| Module     | Old                              | New                                         |
| ---------- | -------------------------------- | ------------------------------------------- |
| `alert`    | `AlertVariant`                   | `AlertTone`                                 |
| `banner`   | `BannerVariant`                  | `BannerTone`                                |
| `toast`    | `ToastVariant` with the statuses | `ToastTone`. `ToastVariant` is only `"ink"` |
| `combobox` | `ComboboxTone`                   | `Tone` from `shared/vocabulary`             |
| `transfer` | `TransferSize`                   | `TransferMaxHeight`                         |

### Events

| Component         | Old                                    | New                                                             |
| ----------------- | -------------------------------------- | --------------------------------------------------------------- |
| `CardStack`       | `cardstack:choose`                     | `card-stack:choose`                                             |
| `PullRefresh`     | `pullrefresh:refresh`                  | `pull-refresh:refresh`                                          |
| `LikeButton`      | `like:change`                          | `like-button:change`                                            |
| `LockScreen`      | `lock:locked`, `lock:unlocked`         | `lock-screen:lock`, `lock-screen:unlock`                        |
| `SplitPane`       | `split:change`                         | `split-pane:change`                                             |
| `StreamingText`   | `stream:done`                          | `streaming-text:done`                                           |
| `ShortcutsDialog` | `shortcut:activate`                    | `shortcuts:activate`                                            |
| `MonthPicker`     | `monthpicker:change` with `detail.end` | `detail.valueEnd`                                               |
| `Tour`            | `tour:step` counting every step        | `index` and `total` count the steps whose target is on the page |

Every event the kit fires, with what it carries, is on one page: [Events](./reference/package-events.md).

### Attributes in hand-written markup

| Component                                | Old                                                   | New                                                                                 |
| ---------------------------------------- | ----------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `Modal` (any dialog)                     | `data-modal-reset-on-close`                           | `data-dialog-reset-on-close`                                                        |
| `LiveFeed`                               | `data-live-feed-channel`                              | `data-live-channel`                                                                 |
| `Presence`                               | `data-presence-channel`                               | `data-live-channel`                                                                 |
| `Kanban`                                 | `data-kanban-live`, `data-kanban-live-action`         | `data-live-channel`, `data-live-action`                                             |
| `Tour` steps                             | `data-target`                                         | `data-tour-target`                                                                  |
| `Tour`                                   | `data-next-label`, `data-done-label`, `data-template` | `data-label-next`, `data-label-done`, `data-label-progress`                         |
| `DataTable`, on `[data-bulk-select-all]` | `data-label`, `data-selected`, `data-clear`           | `data-label-select-all`, `data-label-all-selected`, `data-label-clear-selection`    |
| `DataTable`, on `[data-bulk-count]`      | `data-one`, `data-other`                              | `data-label-count-one`, `data-label-count-other`                                    |
| `ConfirmModal`                           | `data-confirm-type-label`                             | `data-label-type`, on the element that shows the line                               |
| `Combobox`, `Select`                     | `data-combobox-empty`, `data-combobox-selected-text`  | `data-label-empty`, `data-label-already-selected`                                   |
| `Transfer`                               | `data-empty-text`, `data-no-match-text`               | `data-label-empty`, `data-label-no-match`                                           |
| Password `Input`                         | `data-levels="a\|b\|c\|d"`                            | `data-label-level-1` to `data-label-level-4`                                        |
| `LiquidGauge`                            | `data-value-text`                                     | removed: send `valueText` with the value                                            |
| `Command`                                | `data-label-empty` on the root                        | removed: the list holds its own `.command__empty`, `hidden` while there are results |
| `Explorer` quick actions                 | `title`                                               | `data-tip`                                                                          |

The scripts' private announcement regions are gone (`data-repeater-status`, `data-form-savebar-live`,
`data-editor-save-live`, `data-combobox-status`, `data-sortable-live`, `data-sortable-status`, `data-card-stack-status`,
`data-pull-refresh-status`, `data-carousel-status`, `data-lightbox-status`). Everything is announced through one region
per page, `[data-ui-announcer]`, or an open dialog's own `[data-ui-dialog-announcer]`.

### Classes, ids and markup

| Component                        | Old                                                 | New                                                                                          |
| -------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `ActivityHeatmap`                | `.heatmap__total`, `.heatmap--monday`, `<id>-label` | `.heatmap__summary`, `.heatmap--sunday` for the other case, `<id>-title`                     |
| `Stat`                           | `.stat__spark-tip`                                  | removed: the shared tip bubble shows the point                                               |
| `DatePicker`                     | `.datepicker__days > [data-day]`                    | `.datepicker__days > .datepicker__row > .datepicker__cell > [data-day]`; the row is the grid |
| `DateTimePicker`                 | styles on `.datetimepicker__preset`                 | `.datepicker__preset` draws both                                                             |
| `Otp`                            | `<id>-help`                                         | `<id>-hint`                                                                                  |
| `Dropzone`                       | `<id>-label`                                        | `<id>-prompt`                                                                                |
| `DatePicker`                     | `<id>-label`                                        | `<id>-name`                                                                                  |
| `SplitLayout`                    | `main.layout__content`                              | one `main.layout__body` around both panes; the detail is a `div.layout__content`             |
| `Fab` with `actions` and no `id` | id `fab`                                            | id `fab-<label>`                                                                             |
| `Calendar`                       | roles `grid` / `gridcell`                           | `table` / `cell`                                                                             |

### Utility classes

`styles/utilities.css` keeps ten helpers: `stack`, `stack--sm`, `stack--lg`, `cluster`, `text-truncate`, `hide-sm`,
`hide-md`, `hide-lg`, `hide-md-up` and `hide-lg-up`. Every other utility class is gone.

| Old                                                                                                                                 | New                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| `d-flex` with `gap-*` and `align-items-*` in a row                                                                                  | `cluster`                                              |
| `d-flex flex-column` with `gap-*`                                                                                                   | `stack`, `stack--sm`, `stack--lg`                      |
| `d-none d-md-block`                                                                                                                 | `hide-md` (shown from 768px)                           |
| `d-md-none`                                                                                                                         | `hide-md-up` (shown below 768px)                       |
| `m*-*`, `p*-*`, `gap-*`, `w-*`, `h-*`, `border*`, `rounded*`, `shadow*`, `bg-*`, `position-*`, `order-*`, `text-center`, `text-end` | a rule in your own stylesheet, written with the tokens |

The type classes of `styles/typography.css` (`text-muted`, `text-sm`, `text-bold` and the rest) stay.

### Tokens

| Old                                                                                 | New                                     |
| ----------------------------------------------------------------------------------- | --------------------------------------- |
| `--tabs-disabled-opacity`                                                           | `--disabled-opacity`, for the whole kit |
| `--datepicker-clear-size`                                                           | removed: the kit's 24px clear button    |
| `--color-surface-alt` as the hover ground of rows, links, menus and outline buttons | `--color-surface-sunken`                |

A theme or a region that re-maps `--color-surface-alt` for its hovers (a dark sidebar in a light app) sets
`--color-surface-sunken` as well.

### Default words

For tests that quote them, and for translations: a key that changed meaning or is new needs a look.

| Component                                | Old                                                                      | New                                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `Navbar`                                 | "Toggle navigation"                                                      | "Open menu" (`labels.toggle`) and "Close menu" (`labels.close`, new)               |
| `DataTable`                              | "Select all {n}", "No matching rows.", "The table could not be updated." | "Select all {n} matching", "No matches.", "Could not update the table. Try again." |
| `CardGrid`                               | "Select all {n}"                                                         | "Select {n} on this page"                                                          |
| `Command`, `ShortcutsDialog`, `Explorer` | their own "nothing found" lines                                          | "No matches."                                                                      |
| `Kanban`, `Pagination`, `Transfer`       | "No cards", "No results", "Nothing here"                                 | "Nothing to show."                                                                 |
| `LoadMore`, `Button`                     | "Loading more", "loading"                                                | "Loading…"                                                                         |
| `Inbox`                                  | "Mark all read"                                                          | "Mark all as read"                                                                 |
| Error page                               | "Go back"                                                                | "Go to the home page"; `homeHref` sets where                                       |
| `Dropzone`, `FileInput`                  | "Choose at most {max} files."                                            | "Too many files. The limit is {max}."                                              |
| `Editor`                                 | "Retry"                                                                  | "Try again"                                                                        |
| `DatePicker`, `MonthPicker`              | the browser's own wording                                                | "Pick a date.", "Pick a month." and so on (`labels.required`)                      |
| `ActivityHeatmap` label keys             | `total`, `totalOne`                                                      | `summary`, `summaryOne`                                                            |
| `LiveStatus`                             | "Back online"                                                            | "Back online."                                                                     |

Messages that lacked a full stop now have one. New keys to translate: `Input` `maskIncomplete`; `Otp`
`cellAlphanumeric`; `Editor` `urlMissing`, `urlInvalid`, `tooLong`, `keyboardHelp`; `CopyButton` and `CodeBlock`
`failed`; `Calendar` `less`, `none`; `Chat` `empty`; `DiffView` `added`, `removed`; `UptimeBar` `listOne`; `Carousel`
`track`; `PricingTable` `periodShown`.

### Behaviour

**Forms**

- An `Editor` over its `maxLength` blocks the submit, and so does a fixed mask that is only half typed.
- The `Editor`'s link and image forms refuse an address that is not `http(s)`, `mailto`, `tel`, a path or a `#` anchor.
- `combobox:change` fires for a single field too, with `detail.value` and no `values`.
- A pick in a `Select` fires `input` as well as `change`, then `select:change`. A form-wide `input` listener hears it.
- Text left in a `Combobox` that is no option does not stay: a single field goes back to its pick (an exact label is
  taken), a multi field empties its box.
- A combobox opens on a press or Tab, not when a script calls `.focus()`.
- A `Toggle` that is pressed and disabled posts nothing, like any disabled control.
- A `ToggleGroup` is one Tab stop; the arrow keys move inside it.
- A `Switch` has `role="switch"`, and its hint is a description, no longer part of its name.
- `DateTimePicker({ requiredMessage })` is the text of the empty field, shown for a missing date. A date without a time
  keeps its own words: `labels.timeRequired`, or `timeLabels.required`.
- Leaving a `TimePicker` or `DateTimePicker` without typing no longer marks a guarded form as changed.
- A disabled `Input({ type: "url", scheme })` and a disabled masked field with `maskRaw` post nothing, like any disabled
  field.
- `Button({ attrs: { type: "submit" } })` makes a submit button when the `type` prop is not given. It used to render
  `type="button"`.

**Pages and layouts**

- A sticky layout header is measured, and its real height is written to `--scroll-padding-top` on `<html>`. A theme that
  sets the token on `:root` by hand can drop the line; a value set on `<html>`'s own style is left alone.
- Under `stickyHeader: false` an anchor lands at the top of the window. A filled `Hero` and the error page subtract the
  room the header really takes (`--layout-header-room`, new), so they end at the window's foot under a static header and
  in a layout without one.
- `SplitLayout` puts both panes in one `<main>`.
- The frame function you give `asRapidLayout` receives the request's `view` as a third argument.
- rAPId's `rapid:notice` shows as a toast in the page's `ToastRegion`. An app that already toasts notices itself passes
  `ToastRegion({ notices: false })`, or shows two.

**Display**

- A `Timeline` item with no `status` draws as plain history. It used to draw as pending: give the steps still to come
  `status: "pending"`.
- An `ActivityHeatmap` week starts on Monday.
- `CountUp` without `decimals` keeps the value's own (4.8 stays "4.8"), and without `locale` renders in English.
- `diffLines` puts removals before additions in a changed run.
- `DataTable` header cells carry `scope="col"`.

- On a phone a `responsive: "cards"` table drops its own frame, so the cards line up with the column.
- `Icon()` throws on a name it does not know. Add your own with `registerIcons()`.
- Inside an inverse `Section`, `Hero` or footer the status colours follow the dark ground
  (`--color-<status>-on-inverse`). A theme that sets the status colours sets these too.

**Overlays and actions**

- `copy:done` fires only after a copy that worked. A refused one fires `copy:error`, and the button says "Could not
  copy."
- A `Modal` without a title has a ×. `closable: false` drops it, and Escape and the backdrop with it.
- A `Popover` closes when focus leaves it.
- A `Dropdown` of `items` with no search box puts focus on its first item when opened from the keyboard.
  `focusFirst: false` keeps focus on the trigger.
- On a touch screen the controls and their targets are 44px.

**Custom builds**

- Import `styles/shared.css` first in the components layer, and `styles/chart-skin.css` if you use charts. Load every
  file of `shared/js/` before the component scripts. See [Getting Started](./UI-Getting-Started.md).
