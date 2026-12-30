# Upgrading

What to change in an app when the version moves. Renames are listed old name to new; there are no aliases, so an old
name stops working in the release that renames it.

---

## TL;DR

- **Props and types**: run your type-checker after the upgrade. It reports them, except where a row says otherwise.
- **Events, script globals, `data-*` attributes, classes, ids and tokens**: nothing reports these. Search your scripts,
  tests, themes and hand-written markup for the names in the _Old_ columns.
- **Behaviour**: read the list; those changes have no name to search for.
- Markup the templates render needs no edits. If you keep your own copy of `ui.css` / `ui.js`, replace both files
  together with the templates.

---

## 0.44 to the next release

Nothing is renamed. These look or behave differently without a change of yours:

- **`ColorPicker`**: the swatch and the presets have an edge in the control border colour, so white shows on a light
  page and black on a dark one.
- **`ChoiceGroup` and `ChoiceCardGroup` with `max`**: once too many are ticked, every box or card shows the error, as
  `min` does, and a ticked card's ring takes its colour.
- **`DataTable` with `groups.count`**: while a filter on the page hides rows, a group's count is the rows left.

---

## 0.43 to 0.44

Nothing is renamed. These look or behave differently without a change of yours:

- **Status colours on a dark band** (`[data-ground="inverse"]`): badges, alerts and timeline markers take a tint of the
  band, with text made for it, where they kept the page's pale ground. A theme that sets a band's soft colours itself
  should look at them again.
- **Textareas**: `rows` sets the height. One or two rows are shorter than the old fixed 96px, more than three are
  taller, and the text starts 8px from the top. Without `rows` the box is as tall as before.
- **`Editor`**: the Markdown source shows its 8 default rows (it stopped at 96px). The formatted surface grows with its
  text; `--editor-max-height` stops it and makes it scroll.
- **Links in an `Alert`** wear the message's own colour, underlined.
- **Heatmap charts** draw every row in one colour, from pale to full. `colors` or `colorScale` in `options` still win.
- **`Explorer`**: the folder panel is at least 14rem wide (`--explorer-tree-min`), and an explorer narrower than 40rem
  shows the folder picker instead, whatever the screen's width.
- **`SplitPane`**: `initial` is rounded to a whole percent and kept within the minimum sizes. A press on the divider
  that moves nothing no longer fires `split-pane:change`.
- **`DataTable`**: a total or subtotal hides with its column (`hide-sm`, `hide-md`, …), and in a phone card the second
  line of the title is regular weight. A search now hides a group's heading once it has hidden every row under it.
- **`ListGroup`**: a `data-filter-*` attribute in an item's `attrs` goes on the `<li>`, not on the link or button in it.
  A selector of yours that looked for it on the link needs the `<li>`.
- **`Empty` with `variant: "inline"`**: on a narrow row the actions go under the words.
- **Types**: `InputProps` and `ActivityHeatmapProps` are unions now. A wrapper that spreads `Omit<InputProps, …>` into
  `Input` may need `InputNeedsTarget &` in front of it; one around the heatmap, `ActivityHeatmapDays &`.

---

## 0.42 to 0.43

Nothing is renamed. One thing looks different without a change of yours:

- **Icon tiles on a dark ground**: in `Stat`, `FeatureGrid`, `Explorer` and an inline `Empty` inside
  `[data-ground="inverse"]`, the tile behind a neutral or accent icon is easier to see. `--color-icon-tile` sets it.

---

## 0.41 to 0.42

A rAPId app needs `@tundralibs/rapid` 0.22 (`^0.22.0`), updated together with the kit: a component rendered inside an
app's 0.21 `html` template prints `[object Object]`. From 0.22 on, two copies side by side mix.

Nothing is renamed. These look or behave differently without a change of yours:

- **Panels on a dark ground**: a dropdown, list, dialog or toast opened from inside `[data-ground="inverse"]` (a dark
  sidebar, a hero) now wears the page's colours, not the region's. Remove rules of your own that set them back.
- **Status banners on a dark ground** are a quiet tint of their tone, not the pale strip.
- **Data tables**: cells keep 4px above and below their content (2px in compact), so a two-line row is a little taller
  and a one-line row is not (`--data-table-cell-padding-block`). Row icons line up at the end of the row. A danger
  action with nothing before it has no separator.
- **`Explorer` with `actionsDisplay: "icons"`**: on a phone and on a tile the ⋮ opens the page's `ActionSheet` when it
  has one. A right-click still opens the menu.
- **Danger items in menus, row menus and action strips** show the soft danger ground under the pointer, not the grey
  one.
- **`Navbar` below 576px** closes the gaps between its actions, so the brand keeps more of its name.
- **`headerWidth: "boxed"`**: the bar pads by `--layout-gutter`, in line with the content under it.
- **A filter for a column no row names** is ignored, with one warning in the console, where it used to hide every row.
  Give the column `filterable: true`.
- **`theme:change`** also carries `detail.choice`, and the stored `ui-theme` can be `"system"` once a page offers it.

---

## 0.40 to 0.41

### Check these first

Nothing reports these, and each changes what a working app does:

- A rAPId app needs `@tundralibs/rapid` 0.21 (`^0.21.0`). Two versions side by side do not mix: a component rendered
  inside an app's 0.20 `html` template prints `[object Object]`. rAPId 0.21 has breaking changes of its own; see its
  [migration guide](https://github.com/TundraSoft/TundraLibs/blob/main/packages/rapid/docs/Rapid-Migration.md).
- `Switch({ labels })` no longer shows the words by itself: add `showState: true`.
- `sortable:change` and `kanban:move` carry new `detail` fields. `from` and `to` of `sortable:change` still exist and
  now mean the list's id.
- Renamed [script globals](#script-globals). A guard such as `if (window.uiRolling)` hides the miss.
- A typed date in place of `mask: "date"` posts `yyyy-mm-dd`, not the text as typed.
- `labels.incomplete` and `messages.incomplete` of `DatePicker` now mean a half-typed date, not a missing range end.
- A date is typed into parts. A script that reads or writes the old button text, or targets `.datepicker__trigger`,
  finds nothing.
- `Explorer` tree nodes, navbar links and command items built in an untyped variable keep their old field names and lose
  the value.
- Open and dragging states are `.is-open` and `.is-dragging`.
- Styles for `.hero__text`, `.command__item-badge`, `.timepicker__segment` or `.tree__item--selected` stop matching.
  They are `.hero__lead`, `.command__item-mark`, `.timepicker__part` and `.tree__item[aria-selected="true"]`.
- The names in an `Explorer` list are row headings, `<th>` in place of `<td>`. Your own rules for `.data-table th` now
  style them as column headings, and rules or scripts that look for `td` miss them. Write
  `.data-table th:not(.data-table__row-header)` for the headings.
- A script or hand-written `TimePicker` using `data-segment` needs `data-timepicker-part`.
- A listener on `modal:open`, `sheet:open` or `lightbox:open` reads `detail.trigger`, no longer `detail.opener`.

### Props

| Component                                                          | Old                                                  | New                                                                                                                                           |
| ------------------------------------------------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `Alert`, `Banner`                                                  | `variant`                                            | `tone`, same values                                                                                                                           |
| `Toast`, `ToastTemplate`, `UndoToast`                              | `variant` with a status                              | `tone`. `variant: "ink"` stays                                                                                                                |
| `FormErrorAlert` (second argument)                                 | `labels`                                             | `fieldLabels`                                                                                                                                 |
| `Input`, `Textarea`, `NumberInput`, `TimePicker`, `DateTimePicker` | `messages.required`                                  | `requiredMessage`                                                                                                                             |
| `DatePicker`                                                       | `incompleteMessage`                                  | `messages.endMissing`. Nothing reports a `messages.incomplete` written for it                                                                 |
| `MonthPicker`                                                      | `incompleteMessage`                                  | `messages.incomplete`                                                                                                                         |
| `DatePicker`, `DatePickerPanel`                                    | `start`, `end`                                       | `value`, `valueEnd`                                                                                                                           |
| `MonthPicker`                                                      | `end`                                                | `valueEnd`                                                                                                                                    |
| `CardFields`                                                       | `messages.<part>` for a missing part                 | `requiredMessage`; `messages.<part>` is only for a malformed one                                                                              |
| Every field, and `FormField`'s control callback                    | `labelId`                                            | `labelledBy`                                                                                                                                  |
| `Combobox`                                                         | `selected`                                           | `value`: a string, or an array with `multi`. `ComboboxList` keeps `selected`                                                                  |
| `Rating`                                                           | `readOnly`                                           | `readonly`                                                                                                                                    |
| `Otp`                                                              | `autoSubmit`, `help`                                 | `autosubmit`, `hint`                                                                                                                          |
| `ChoiceCardGroup`                                                  | `columns: 3`                                         | `columns: "3"`, `"1"` to `"4"`                                                                                                                |
| `Transfer`                                                         | `size` (default 16rem)                               | `maxHeight`: `sm` 15rem (default), `md` 24rem, `lg` 36rem                                                                                     |
| `Card`, `LoadMore`                                                 | `as`                                                 | `tag`                                                                                                                                         |
| `Collapsible`, `Accordion` items                                   | `defaultOpen`                                        | `open`                                                                                                                                        |
| `TabLinks` items                                                   | `current`                                            | `active`                                                                                                                                      |
| `Dropdown`                                                         | `menuLabel`                                          | `ariaLabel`                                                                                                                                   |
| `ScrollSteps`                                                      | `label`                                              | `ariaLabel`                                                                                                                                   |
| `Explorer` columns                                                 | `cell`                                               | `render`                                                                                                                                      |
| `RailLayout`                                                       | `tabBar.labels`                                      | `tabBar.showLabels`                                                                                                                           |
| `ActivityHeatmap`                                                  | `label`, `total`                                     | `title`, `summary`                                                                                                                            |
| `ActivityHeatmap`                                                  | `weekStart: 0 \| 1`, Sunday by default               | `"sunday" \| "monday"`, Monday by default                                                                                                     |
| `SwipeRow` and `ListGroup` swipe actions                           | `action`                                             | `post`                                                                                                                                        |
| `PricingPlan`                                                      | neither `price` nor `amount`                         | needs one of the two                                                                                                                          |
| `Hero`                                                             | `text`                                               | `lead`                                                                                                                                        |
| `Explorer`                                                         | `selection: { … }`                                   | its keys are props: add `selectable: true`                                                                                                    |
| `Explorer`                                                         | `selection.action`, `.actions`, `.name`              | `bulkAction`, `bulkActions`, `selectName`                                                                                                     |
| `Explorer`                                                         | `selection.selected`, `.selectAll`, `.rowSelectable` | `selected`, `selectAll`, `rowSelectable`                                                                                                      |
| `Tree` nodes, so `Explorer`'s `tree.nodes`                         | `selected`                                           | `active`. Reported only on an object literal                                                                                                  |
| `Navbar` links                                                     | `items`                                              | `children` (a mega column keeps `items`). Reported only on an object literal                                                                  |
| `Menubar` items                                                    | `items`                                              | `children`. The bar's own `items` stays                                                                                                       |
| `Command` items                                                    | `badge`                                              | `mark`. Reported only on an object literal                                                                                                    |
| `Switch`                                                           | `labels: { on, off }` alone shows the words          | `showState: true`; `labels` is optional and partial. An old call compiles and shows no words, and a switch with no `label` loses its name too |
| `Input`                                                            | `mask: "date"`, with `maskLocale` for the order      | `type: "date", calendar: false`, with `format` for the order. It posts `yyyy-mm-dd`; nothing reports the changed value                        |
| `Input`, `DatePicker`                                              | `labels.maskDate`                                    | `pickerLabels.impossible`                                                                                                                     |
| `Carousel`                                                         | `labels.stop`, `labels.start`                        | `labels.pause`                                                                                                                                |

### Types

| Module     | Old                                    | New                                         |
| ---------- | -------------------------------------- | ------------------------------------------- |
| `alert`    | `AlertVariant`                         | `AlertTone`                                 |
| `banner`   | `BannerVariant`                        | `BannerTone`                                |
| `toast`    | `ToastVariant` with the statuses       | `ToastTone`. `ToastVariant` is only `"ink"` |
| `combobox` | `ComboboxTone`                         | `Tone` from `shared/vocabulary`             |
| `transfer` | `TransferSize`                         | `TransferMaxHeight`                         |
| `explorer` | `ExplorerSelection`                    | gone: use `ExplorerProps`                   |
| `switch`   | `SwitchLabels` values `string \| Html` | `string`                                    |

### Events

| Component                             | Old                                    | New                                                                                |
| ------------------------------------- | -------------------------------------- | ---------------------------------------------------------------------------------- |
| `CardStack`                           | `cardstack:choose`                     | `card-stack:choose`                                                                |
| `PullRefresh`                         | `pullrefresh:refresh`                  | `pull-refresh:refresh`                                                             |
| `LikeButton`                          | `like:change`                          | `like-button:change`                                                               |
| `LockScreen`                          | `lock:locked`, `lock:unlocked`         | `lock-screen:lock`, `lock-screen:unlock`                                           |
| `SplitPane`                           | `split:change`                         | `split-pane:change`                                                                |
| `StreamingText`                       | `stream:done`                          | `streaming-text:done`                                                              |
| `ShortcutsDialog`                     | `shortcut:activate`                    | `shortcuts:activate`                                                               |
| `MonthPicker`                         | `monthpicker:change` with `detail.end` | `detail.valueEnd`                                                                  |
| `Tour`                                | `tour:step` counting every step        | `index` and `total` count the steps whose target is on the page                    |
| `Sortable` `sortable:change`          | `detail.from`, `detail.to` (positions) | `detail.fromIndex`, `detail.toIndex`; `from` and `to` are now the list's id        |
| `Kanban` `kanban:move`                | `detail.card`, `detail.index`          | `detail.id`, `detail.toIndex`. The posted fields and `kanbanMove()` are unchanged  |
| `Modal`, `Sheet`, `Lightbox` `*:open` | `detail.opener`                        | `detail.trigger`. `uiConfirmModal.ask({ opener })` is an option and keeps its name |

Every event the kit fires, with what it carries, is on one page: [Events](./reference/package-events.md).

### Script globals

| Old         | New                  |
| ----------- | -------------------- |
| `uiConfirm` | `uiConfirmModal`     |
| `uiGauge`   | `uiLiquidGauge`      |
| `uiBell`    | `uiNotificationBell` |
| `uiIsland`  | `uiStatusIsland`     |
| `uiStream`  | `uiStreamingText`    |
| `uiMarks`   | `uiStatusMark`       |
| `uiRolling` | `uiRollingNumber`    |

### Attributes in hand-written markup

| Component                                | Old                                                      | New                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `Modal` (any dialog)                     | `data-modal-reset-on-close`                              | `data-dialog-reset-on-close`                                                                             |
| `LiveFeed`                               | `data-live-feed-channel`                                 | `data-live-channel`                                                                                      |
| `Presence`                               | `data-presence-channel`                                  | `data-live-channel`                                                                                      |
| `Kanban`                                 | `data-kanban-live`, `data-kanban-live-action`            | `data-live-channel`, `data-live-action`                                                                  |
| `Tour` steps                             | `data-target`                                            | `data-tour-target`                                                                                       |
| `Tour`                                   | `data-next-label`, `data-done-label`, `data-template`    | `data-label-next`, `data-label-done`, `data-label-progress`                                              |
| `DataTable`, on `[data-bulk-select-all]` | `data-label`, `data-selected`, `data-clear`              | `data-label-select-all`, `data-label-all-selected`, `data-label-clear-selection`                         |
| `DataTable`, on `[data-bulk-count]`      | `data-one`, `data-other`                                 | `data-label-count-one`, `data-label-count-other`                                                         |
| `ConfirmModal`                           | `data-confirm-type-label`                                | `data-label-type`, on the element that shows the line                                                    |
| `Combobox`, `Select`                     | `data-combobox-empty`, `data-combobox-selected-text`     | `data-label-empty`, `data-label-already-selected`                                                        |
| `Transfer`                               | `data-empty-text`, `data-no-match-text`                  | `data-label-empty`, `data-label-no-match`                                                                |
| Password `Input`                         | `data-levels="a\|b\|c\|d"`                               | `data-label-level-1` to `data-label-level-4`                                                             |
| `LiquidGauge`                            | `data-value-text`                                        | removed: send `valueText` with the value                                                                 |
| `Command`                                | `data-label-empty` on the root                           | removed: the list holds its own `.command__empty`, `hidden` while there are results                      |
| `Explorer` quick actions                 | `title`                                                  | `data-tip`                                                                                               |
| `DateTimePicker`                         | `data-datetime-clear`                                    | `data-datepicker-clear`, on the date half                                                                |
| `TimePicker`                             | `data-segment="hour\|minute\|meridiem"`                  | `data-timepicker-part`, same values. Hand-written markup needs it, or the script finds no parts          |
| `DataTable` detail rows                  | `[data-open]`                                            | the class `is-open`                                                                                      |
| `Kanban`                                 | `data-kanban-dragging`                                   | the class `is-dragging`                                                                                  |
| `Sortable`                               | `data-sortable-dragging`                                 | the class `is-dragging` on `[data-sortable-item]`                                                        |
| `ColorPicker`                            | `data-color-picker-disabled`                             | the class `color-picker--disabled`                                                                       |
| `Transfer`                               | `data-transfer-disabled`                                 | the class `transfer--disabled`                                                                           |
| `Carousel` autoplay button               | `data-carousel-rotate`                                   | `data-pause` with `aria-pressed="false"`                                                                 |
| `Carousel`                               | `data-label-stop`, `data-label-start`                    | removed: name the button itself                                                                          |
| `Command`'s `?` entry                    | `data-shortcut="⌘+K"`                                    | `data-shortcut="mod+K"`                                                                                  |
| `Input` date mask                        | `data-mask="date"`, `data-mask-order`                    | gone: use the `DatePicker`'s markup                                                                      |
| `DatePicker` (days, client mode)         | `[data-datepicker-label]`, the date as text              | `[data-datepicker-part="day\|month\|year"]`; the ISO value stays in `[data-datepicker-start\|end]`       |
| `DatePicker` (days, client mode)         | `[data-datepicker-trigger]` on the whole field           | on the calendar button alone (absent with `readonly` or `calendar: false`). Focus `[data-field-control]` |
| `DatePicker` (days, client mode)         | `data-validate-proxy` and `data-msg-*` on the date input | `data-msg-*` on the root; the first part reports                                                         |
| `DatePicker` range end                   | `data-label-incomplete`, `data-msg-incomplete`           | `data-label-end-missing`, `data-msg-end-missing`                                                         |
| `DatePicker` (days, client mode)         | `data-label-placeholder`, `-start`, `-end`               | gone (a week picker keeps `data-label-placeholder`)                                                      |

The scripts' private announcement regions are gone (`data-repeater-status`, `data-form-savebar-live`,
`data-editor-save-live`, `data-combobox-status`, `data-sortable-live`, `data-sortable-status`, `data-card-stack-status`,
`data-pull-refresh-status`, `data-carousel-status`, `data-lightbox-status`). Everything is announced through one region
per page, `[data-ui-announcer]`, or an open dialog's own `[data-ui-dialog-announcer]`.

### Classes, ids and markup

| Component                                           | Old                                                                   | New                                                                                                                                                 |
| --------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ActivityHeatmap`                                   | `.heatmap__total`, `.heatmap--monday`, `<id>-label`                   | `.heatmap__summary`, `.heatmap--sunday` for the other case, `<id>-title`                                                                            |
| `Stat`                                              | `.stat__spark-tip`                                                    | removed: the shared tip bubble shows the point                                                                                                      |
| `DatePicker`                                        | `.datepicker__days > [data-day]`                                      | `.datepicker__days > .datepicker__row > .datepicker__cell > [data-day]`; the row is the grid                                                        |
| `DateTimePicker`                                    | styles on `.datetimepicker__preset`                                   | `.datepicker__preset` draws both                                                                                                                    |
| `Otp`                                               | `<id>-help`                                                           | `<id>-hint`                                                                                                                                         |
| `Dropzone`                                          | `<id>-label`                                                          | `<id>-prompt`                                                                                                                                       |
| `DatePicker`                                        | `<id>-label`                                                          | `<id>-name`                                                                                                                                         |
| `SplitLayout`                                       | `main.layout__content`                                                | one `main.layout__body` around both panes; the detail is a `div.layout__content`                                                                    |
| `Fab` with `actions` and no `id`                    | id `fab`                                                              | id `fab-<label>`                                                                                                                                    |
| `Calendar`                                          | roles `grid` / `gridcell`                                             | `table` / `cell`                                                                                                                                    |
| `Combobox`, `Select`                                | `.combobox--open`                                                     | `.combobox.is-open`                                                                                                                                 |
| `TimePicker`                                        | `.timepicker--open`                                                   | `.timepicker.is-open`                                                                                                                               |
| `ColorPicker`                                       | `.color-picker--open`                                                 | `.color-picker.is-open`                                                                                                                             |
| `DatePicker`, `MonthPicker`                         | `.datepicker--open`                                                   | `.datepicker.is-open`                                                                                                                               |
| `Kanban` and `Sortable`, on `<html>` while dragging | `.is-kanban-dragging`, `.is-sorting`                                  | `.is-dragging`. For lists alone add `:has([data-sortable-item].is-dragging)`                                                                        |
| `Hero`                                              | `.hero__text`                                                         | `.hero__lead`                                                                                                                                       |
| `Command`                                           | `.command__item-badge`                                                | `.command__item-mark`                                                                                                                               |
| `Tree`                                              | `.tree__item--selected`                                               | `.tree__item[aria-selected="true"]`                                                                                                                 |
| `SwipeRow` with actions                             | `.swipe-row.is-swipe-dragging`                                        | `.swipe-row.is-dragging`                                                                                                                            |
| `DateTimePicker`                                    | `.datetimepicker__clear`                                              | `.datepicker__clear` inside `.datetimepicker`                                                                                                       |
| `DatePicker` (days, client mode)                    | `.datepicker__trigger`, the whole field                               | `.datepicker__field` (frame), `.datepicker__part`, `.datepicker__sep`, `.datepicker__toggle`. Weeks, months, years and server mode keep the trigger |
| `DatePicker` (days, client mode)                    | `.datepicker__text`, `--placeholder`, `.datepicker__trigger--invalid` | `.datepicker__part::placeholder`, `.datepicker__field--invalid`                                                                                     |
| `DatePicker` (days, client mode)                    | `#<id>-trigger` to focus the field                                    | `#<id>-day`, the first part in the default format                                                                                                   |
| `TimePicker`                                        | `.timepicker__segment`, `--invalid`                                   | `.timepicker__part`, `.timepicker__part--invalid`. The parts sit in `.timepicker__parts`, so drop a `.timepicker__field >` before them              |
| `Sortable`                                          | `.sortable__fallback`                                                 | `.sortable__moves`                                                                                                                                  |
| `Kanban`                                            | `.kanban__move-to`                                                    | gone: the items are `.menu__link` with `data-kanban-to` or `data-kanban-edge`                                                                       |
| `Kanban`                                            | `.kanban__move` on a `<details>`                                      | a `Dropdown` root; the `<details>` for a page without the script is `.kanban__move-fold`                                                            |
| `Explorer` name cell                                | `td.explorer__name-cell`                                              | `th.explorer__name-cell.data-table__row-header`: drop a `td` from the selector                                                                      |
| `Carousel`                                          | `.carousel__rotate-icon`, `--stop`, `--start`                         | `[data-pause-icon="pause"]`, `[data-pause-icon="play"]`                                                                                             |
| `LogoCloud`                                         | `.logo-cloud__pause-input`, `<id>-pause`                              | `.logo-cloud__pause` is the button, `[aria-pressed="true"]` for `:checked`                                                                          |
| `LogoCloud`                                         | `.logo-cloud__pause-icon`, `--pause`, `--play`                        | `[data-pause-icon="pause"]`, `[data-pause-icon="play"]`                                                                                             |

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

| Old                                                                                                                      | New                                                                    |
| ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `--tabs-disabled-opacity`                                                                                                | `--disabled-opacity`, for the whole kit                                |
| `--datepicker-clear-size`                                                                                                | removed: the kit's 24px clear button                                   |
| `--color-surface-alt` as the hover ground of rows, links, menus and outline buttons                                      | `--color-surface-sunken`                                               |
| `--cp-*` (`-hue`, `-color`, `-x`, `-y`, `-preset`, `-white`, `-black`, `-check-a`, `-check-b`, `-checker`, `-hue-track`) | `--color-picker-*`, same endings                                       |
| `--cursor-color` (a remote cursor in the `Editor`)                                                                       | `--editor-cursor-color`                                                |
| `--effect-decode-color`                                                                                                  | `--decode-color`                                                       |
| `--file-input-pad`, `--inline-edit-pad`, `--segmented-pad`                                                               | `--file-input-padding`, `--inline-edit-padding`, `--segmented-padding` |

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
| `DatePicker`, `MonthPicker`              | the browser's own wording                                                | "Enter a date.", "Pick a month." and so on (`labels.required`)                     |
| `DateTimePicker` `dateRequired`          | "Pick a date."                                                           | "Enter a date."                                                                    |
| `DatePicker` `incomplete`                | "Pick an end date."                                                      | "Enter a full date."; a range's missing end is `endMissing`, "Enter the end date." |
| `DateTimePicker` `clear`                 | "Clear", printed on a button                                             | "Clear date and time", the name of the ×                                           |
| `Kanban` `move`, `moveTo`                | "Move"; "Move {card} to {column}" (a hidden name)                        | "Move {card}" (the card's menu); "Move to {column}" (the visible item)             |
| `Carousel` `pause`                       | "Stop the slides", "Start the slides"                                    | "Pause the slides", with `aria-pressed`                                            |
| `ActivityHeatmap` label keys             | `total`, `totalOne`                                                      | `summary`, `summaryOne`                                                            |
| `LiveStatus`                             | "Back online"                                                            | "Back online."                                                                     |

Messages that lacked a full stop now have one. New keys to translate: `Input` `maskIncomplete`; `Otp`
`cellAlphanumeric`; `Editor` `urlMissing`, `urlInvalid`, `tooLong`, `keyboardHelp`; `CopyButton` and `CodeBlock`
`failed`; `Calendar` `less`, `none`; `Chat` `empty`; `DiffView` `added`, `removed`; `UptimeBar` `listOne`; `Carousel`
`track`; `PricingTable` `periodShown`. Also `DatePicker` `dayPart`, `monthPart`, `yearPart`, `dayPlaceholder`,
`monthPlaceholder`, `yearPlaceholder`, `toggle`, `impossible`, `min`, `max`, `unavailable`, `startMissing`, `endMissing`
and `endBeforeStart`; `Combobox` `clear`; `ColorPicker` `placeholder`, `clear`, `invalid`; `TimePicker` `impossible`;
`ColorPicker` `required`; `Input` `emailDomainRefused`, `countryCodeRefused`; `Editor` `surfaceKeyboardHelp`; `Kanban`
`moveTop`, `moveBottom`; `Sortable` `moveBack`, `moveForward`; `DataTable` `sortBy`, `sortOption`, `ascending`,
`descending`, `sortNone`. A translated `Editor` `keyboardHelp` should now mention tables. The `DatePicker` `placeholder`
shows only on a server-mode trigger.

### Looks different without a code change

**Pickers and fields**

- A date is typed: `14 / 09 / 2026`, or `DD / MM / YYYY` while empty, with a calendar button, in place of the text "14
  Sep 2026" on a button. The order is `dd/mm/yyyy` whatever the page's language; set `format` or `labels.format`.
- The closed field of every picker has one shape. A `Select`, `Combobox` or date field as wide as its content is about
  8px wider, multi `Combobox` tokens wrap sooner, a `TimePicker` in a table cell is narrower, and a `ColorPicker` button
  fills its place (`compact` for the small one).
- The `DateTimePicker`'s "Clear" button is a ×.
- A chip's × meets the border. A multi `Combobox` token is 26px high, so a field with several rows of tokens grows.

**Touch and density**

- On a touch screen small buttons, pickers, rating stars (28, 32 and 36px), calendar headers and events, checkboxes,
  radios, switches, sliders, carousel dots and transfer rows are larger. Rows of small buttons that wrap stay 36 to 38px
  high. The `Editor` toolbar scrolls in one row. The mouse layout is unchanged.
- `data-density` now changes rows too: options, menu, tree, tab, navbar, list-group and pagination rows, command items,
  time slots and transfer rows. At the default density nothing moves.

**New controls, shown by default**

- A movable `Kanban` card has a ⋮ menu (`moveMenu: false` hides it).
- Each `Sortable` item, table row and `CardGrid` tile has move buttons (`moveButtons: false` hides them).
- Below 768px a `DataTable` with `responsive: "cards"` and sortable columns shows "Sort by" above the cards, and
  `Explorer` tiles show "Select all rows".

**Fields**

- A disabled field that is also invalid is grey, not red, and so is a read-only, invalid date, month or time field.
- Typed dates are spaced evenly, with placeholders in the monospace face.
- A colour picker panel is 4px taller, and its hue and transparency strips answer in 24px.

**Other**

- The move arrow at the end of a `Sortable` list is fainter, as a disabled control is.
- An `Editor` task-list box is 16px in a 24px target, so task lines are a little taller.
- On a touch screen a `Kanban` title wraps 5px sooner, and the command palette's × is 44px at compact density too.
- The `Kanban` move menu and `Sortable` handles and buttons do not print.
- A shortcut written `mod+K` draws as "Ctrl K", or "⌘ K" on Apple devices, with no plus sign. The kit's own command
  palette entry uses it.
- The current step of a `Timeline` has an accent marker.
- The `LogoCloud` pause control is the `Carousel`'s ghost button.
- The chat composer's key reminder is not drawn on a touch screen.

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
- A date field posts ISO as before. A date outside `min`/`max` is now reported on an optional field too.
- A plain form (no `validate`) shows the browser's own bubble on a required date's first part.
- Escape after the first pick of a range puts back what the field held; the next Escape closes the calendar.
- In `ColorPicker`, text that is no colour is kept and reported, and the form is not sent until it is fixed. It reads
  `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` and `hsl()`.
- A `TimePicker` keeps an impossible time and reports it. A lone digit in a date or time part counts once the part is
  left, or on Enter, so a `change` listener sees no value nobody typed.
- A `TimePicker` rendered `invalid` puts `aria-invalid` on the hours only.
- `Form({ autosubmit })` submits on `combobox:change` of a single field: a pick, its ×, or its text emptied. Picking the
  option it already holds no longer submits.
- In an autosubmit form with no submit button, Enter in a single-line box submits.
- A click on an `Otp`'s label goes to its first cell.
- Without the script, a `ColorPicker` shows any colour it can read as `#rrggbb` (transparency is lost), not black.
- A pasted address or number is split across a split email or telephone field. A value whose domain or country code is
  not offered stays whole in the field and is reported: it no longer takes the first choice. Without the script the
  whole value is accepted, so check the domain and code on the server.
- Arrows stop at the ends of a `Select`, `Combobox`, command palette and editor suggestion list.
- Saving an `Editor` with autosave clears the unsaved mark of its form and dialog, unless something else changed. So
  `editor:saved` also fires when an edit is taken back to the saved text.
- In a chat composer on touch, Enter breaks the line and Send sends. Ctrl or Cmd+Enter always sends.
- In an `Editor` table, Tab moves between cells; Shift+Tab leaves from the first, and Escape then Tab from anywhere.
- An `Editor`'s HTML source view reports `required` and the length limit.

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

- A `width` on a `Skeleton` title is honoured. An avatar keeps its own size.
- A `ChatComposer` with `method: "get"` sends a GET under rAPId; it posted before.
- On a phone a `responsive: "cards"` table drops its own frame, so the cards line up with the column.
- `Icon()` throws on a name it does not know. Add your own with `registerIcons()`.
- Inside an inverse `Section`, `Hero` or footer the status colours follow the dark ground
  (`--color-<status>-on-inverse`). A theme that sets the status colours sets these too.

**Navigation**

- A phone navbar menu stays open while focus is on its toggle or in a panel or dialog opened from it.
- A disabled `TreeNode` cannot be clicked or reached by key.
- `SidebarLayout({ side: "end" })` opens its drawer from the end side.
- The `Carousel` and `LogoCloud` pause buttons keep one name and flip `aria-pressed`. Without the script a marquee
  stands still.

**Overlays and actions**

- `copy:done` fires only after a copy that worked. A refused one fires `copy:error`, and the button says "Could not
  copy."
- A `Modal` without a title has a ×. `closable: false` drops it, and Escape and the backdrop with it.
- A `Popover` closes when focus leaves it.
- A `Dropdown` of `items` with no search box puts focus on its first item when opened from the keyboard.
  `focusFirst: false` keeps focus on the trigger.
- On a touch screen the controls and their targets are 44px, apart from the cases under Looks different.
- A `Modal` or `Sheet` with a form field opens with focus on `[autofocus]`, else on its first field when that is in view
  (a data table's checkboxes do not count). Put `autofocus` on a field further down to start there. By touch it stays on
  the ×. A field left because the dialog closed gets no message.
- A toast that names no region goes to `#toast-region`, else to the page's first `.toast-region`.
- A `Button` with `href` is a plain link even with `hold` or `progress`, without their classes.
- A `Dropzone` that is `disabled` disables the rows' Remove buttons.
- A click on an `InfoTip` keeps it open.
- The consent banner is announced once.
- A `sortable:change` listener can now cancel the move.

**Custom builds**

- Import `styles/shared.css` first in the components layer, and `styles/chart-skin.css` if you use charts. Load every
  file of `shared/js/` before the component scripts. See [Getting Started](./UI-Getting-Started.md).

### New options

- `DatePicker`, `Input({ type: "date" })` and `DateTimePicker`: `format`; the first two also `calendar`.
- `DatePicker({ autocomplete: "bday" })` fills a birth date from the browser.
- `Input({ clearable })` for date, week, month, time and colour; `Input({ type: "color", compact })`.
- `Combobox({ clearable })` (single), `ColorPicker({ clearable, compact })`.
- `Kanban({ moveMenu })`; `moveButtons` on `Sortable`, its handle and `CardGrid({ sortable })`;
  `SortableHandle({ orientation })`.
- `DataTableColumn.rowHeader` makes a column's cells row headers.
- `TreeNode.disabled`.
- `badgeTone` on `ListGroup`, `Tabs` and `TabLinks` items.
- `ColorPicker({ messages: { invalid } })`, also through `Input({ type: "color", messages })`.
- With `ColorPicker`'s `clearable`: `.color-picker.is-empty`, and `color-picker:change` sends `alpha: null` once
  cleared. With `required` the × still shows and an emptied field is reported (`labels.required`).
- A `format` that is no `DatePickerFormat` throws when the field renders.
- `--field-button-size` (the calendar and clock buttons).
- `ListGroup`, `Tabs` and `TabLinks` badges take text, a number or `Html`.
- `mod` in a key spec: Ctrl, or ⌘ on Apple devices.
- Events: `popover:open` and `popover:close`, `dropdown:open` and `dropdown:close`, `context-menu:open` and
  `context-menu:close`, each with `detail.trigger`.
- `--color-hover` sets the hover ground, on `:root` or a region. Unset, it is `--color-surface-sunken`.
- `--field-glyph-size`; `--field-height`, `--field-inset`, `--field-radius`, `--field-font-size` and `--field-lead-size`
  on a picker's root.
- `--slider-hit-height`; `--press-room-block` and `--press-room-inline` on a row of small buttons (touch).

### Guide links

The components guide is split by group. A link to `UI-Components.md#<name>` is now `UI-Components-<Group>.md#<name>`
(Forms, Data, Structure, Navigation, Actions, Feedback, Marketing); [UI-Components](./UI-Components.md) is the index,
and charts are in [UI-Charts](./UI-Charts.md).
