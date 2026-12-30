import { type Html, html, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { inline } from "../../shared/inline.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { ActionStrip, type ActionStripCollapse, confirmAttrs } from "../action-strip/action-strip.ts";
import { Checkbox } from "../choice/choice.ts";
import { Dropdown, type DropdownLabels } from "../dropdown/dropdown.ts";
import { InlineEdit, type InlineEditBlur, type InlineEditLabels } from "../inline-edit/inline-edit.ts";
import { Input, type InputProps } from "../input/input.ts";
import { Select, type SelectProps } from "../select/select.ts";
import { Skeleton } from "../skeleton/skeleton.ts";

/** The control a column filter renders: a text box (matches anywhere) or a select (one of `options`). */
export type DataTableFilterType = "text" | "select";

/** One choice of a `select` column filter. */
export type DataTableFilterOption = {
  /**
   * What is submitted (server mode) or compared with the cell's text
   * (client mode, whole words: "Active" never keeps "Inactive").
   */
  value: string;
  /** What the list shows. @default the value */
  label?: string;
};

/**
 * A filter control for one column, drawn in a second header row under the
 * column's heading (sticky with it).
 *
 * - Without `DataTable.filterAction` it filters the rendered rows in the
 *   browser (shared/js/filter.js): a `text` filter keeps rows whose cell
 *   in this column contains what was typed, a `select` keeps rows whose
 *   cell holds the chosen value as whole words (the cell's
 *   `data-filter-value` attribute, from `cellAttrs`, is compared instead
 *   of its text when set). Every filter, the toolbar's
 *   `[data-table-search]` box and any other `[data-table-filter]` in the
 *   table combine with AND.
 * - With `filterAction` the control is a field of the table's filter form
 *   (`<id>-filters`, a GET the runtime swaps into the table): Enter in a
 *   text filter and a pick in a select submit it.
 */
export type DataTableFilter = {
  /** The control: `text` is a search box, `select` a list of `options`. */
  type: DataTableFilterType;
  /** `select`: the choices. A first "all" choice with an empty value is added for you. */
  options?: DataTableFilterOption[];
  /** The current value: what the request carried (server mode), or a filter applied on load (client mode). */
  value?: string;
  /** Field name. @default the column key */
  name?: string;
  /** `text`: the placeholder. `select`: the label of the empty "all" choice. */
  placeholder?: string;
  /** Accessible name of the control. @default "Filter <column label>" */
  ariaLabel?: string;
};

/**
 * Hidden fields a form of the table carries, by name. A list is one field
 * per entry under the same name (the visible columns, `cols=a&cols=b`).
 */
export type DataTableFields = Readonly<Record<string, string | readonly string[]>>;

/**
 * The Columns menu (`DataTable.columnToggle`). Every field is optional:
 * `columnToggle: true` is the menu with the defaults.
 */
export type DataTableColumnToggle = {
  /**
   * Where the menu's form GETs on a page without the script (its Apply
   * button only shows there). @default the current URL
   */
  action?: string;
  /** Field name of the checkboxes: one entry per visible column. @default "cols" */
  name?: string;
  /**
   * The request's entries for `name` (`url.searchParams.getAll("cols")`),
   * passed straight through. With any entry, a hideable column is visible
   * only when its key is listed, and that choice replaces the one the
   * browser stored; with none (or `undefined`) each column's own `hidden`
   * decides. The form always sends one empty entry, so a submit with every
   * box unticked still reads as a choice.
   */
  visible?: readonly string[];
  /** Hidden fields the form carries: the sort, the filters, the page. */
  fields?: DataTableFields;
};

/**
 * Every piece of text the table writes of its own: the selection column
 * and the bulk bar, the empty state, the detail rows, the Columns menu and
 * the column filters.
 */
export type DataTableLabels = {
  /** Accessible name of the header checkbox that ticks every row. @default "Select all rows" */
  selectAllRows: string;
  /** Accessible name of a row's checkbox; `{row}` is `rowLabel(row)`, `{key}` the row key. @default "Select row {row}" */
  selectRow: string;
  /** The row-actions column's heading, for assistive technology. @default "Actions" */
  actions: string;
  /** The bulk bar's count with one row ticked (data-table.js writes it too). @default "1 row selected" */
  countOne: string;
  /** The bulk bar's count otherwise; `{n}` is the number. @default "{n} rows selected" */
  countOther: string;
  /** The bulk bar's offer of every row the server matched (`selectAll`); `{n}` is the total. @default "Select all {n} matching" */
  selectAll: string;
  /** The bulk bar's count once that offer is taken; `{n}` is the total. @default "All {n} selected" */
  allSelected: string;
  /** The offer's button once taken: back to the ticked rows. @default "Clear selection" */
  clearSelection: string;
  /** Accessible name of the scroll box (`pinEnd`) of a table with no `ariaLabel` and no `title`. @default "Table" */
  scroll: string;
  /** Shown instead of the body when `rows` is empty and `empty` is not given. @default "Nothing to show." */
  empty: string;
  /** Accessible name of a row's detail toggle; `{row}` is `rowLabel(row)`. @default "Details for {row}" */
  expand: string;
  /** The toggle column's heading, for assistive technology. @default "Details" */
  expandColumn: string;
  /**
   * The link to a lazy detail (`rowDetailAction`) where nothing can fetch
   * it: no script, or no rAPId runtime. @default "Open details"
   */
  detailLink: string;
  /** The Columns menu's button. @default "Columns" */
  columns: string;
  /** The Columns form's submit button (shown without the script). @default "Apply" */
  columnsApply: string;
  /** Accessible name of the search box a Columns menu of more than eight columns gets. @default "Search columns" */
  columnsSearch: string;
  /** Accessible name of a column's filter; `{column}` is the column's label. @default "Filter {column}" */
  filter: string;
  /** A select filter's empty "all" choice. @default "All" */
  filterAny: string;
  /** Accessible name of the search box a select filter of more than eight choices gets. @default "Search options" */
  filterSearch: string;
  /** The filter form's submit button (shown without the script). @default "Apply filters" */
  filterApply: string;
  /** Placeholder of those two search boxes. @default "Search…" */
  searchPlaceholder: string;
  /** What they show when the search matches nothing. @default "No matches." */
  searchEmpty: string;
  /** Client-side filters: what shows when no row matches. @default "No matches." */
  noMatches: string;
  /** `groups.count`: a group heading's count with one row. @default "1 row" */
  groupCountOne: string;
  /** `groups.count` otherwise; `{n}` is the number. @default "{n} rows" */
  groupCountOther: string;
  /** `groups.subtotal`: the subtotal row's heading, in the first column. @default "Subtotal" */
  subtotal: string;
  /**
   * Accessible name of an editable cell (`DataTableColumn.edit`); `{column}`
   * is the column's label, `{row}` is `rowLabel(row)`. @default "{column} of {row}"
   */
  editCell: string;
  /**
   * What a `bars` chart reads out (`DataTableColumn.chart`); `{label}` is
   * the series' name, `{values}` its values, comma-separated. @default "{label}: {values}"
   */
  chartSeries: string;
  /** `live`: announced when one pushed row lands (data-table.js). @default "1 new row" */
  liveAddedOne: string;
  /** `live`: announced when several land at once; `{n}` is the number. @default "{n} new rows" */
  liveAddedOther: string;
  /** `live`: announced when a push replaced a row that was showing. @default "A row was updated." */
  liveUpdated: string;
  /**
   * Client-side filters: announced (politely, once typing pauses) when one
   * row is left — shared/js/filter.js reads it. @default "1 result"
   */
  resultsOne: string;
  /** The same for any other count; `{n}` is the number. @default "{n} results" */
  resultsOther: string;
  /** `totals`: the footer row's heading, in the first column. @default "Total" */
  total: string;
  /**
   * Shown in the table when one of its swaps fails (a sort, a page, a bulk
   * operation, a filter: rAPId's `rapid:error` on the region). @default "Could not update the table. Try again."
   */
  error: string;
  /** The button beside that message: sends the failed request again. @default "Try again" */
  retry: string;
  /** The label of the sort control that stands in for a header row out of sight (phone cards, an Explorer's tiles). @default "Sort by" */
  sortBy: string;
  /** One choice of it; `{column}` is the column's label, `{direction}` one of the next two. @default "{column}, {direction}" */
  sortOption: string;
  /** The word for an ascending sort, in `sortOption` and in the no-script direction control. @default "ascending" */
  ascending: string;
  /** The word for a descending sort, in `sortOption` and in the no-script direction control. @default "descending" */
  descending: string;
  /** What it shows while no sortable column is the sorted one. @default "Default order" */
  sortNone: string;
};

/** English defaults of {@link DataTableLabels}. */
export const DATA_TABLE_LABELS: DataTableLabels = {
  selectAllRows: "Select all rows",
  selectRow: "Select row {row}",
  actions: "Actions",
  countOne: "1 row selected",
  countOther: "{n} rows selected",
  selectAll: "Select all {n} matching",
  allSelected: "All {n} selected",
  clearSelection: "Clear selection",
  scroll: "Table",
  empty: "Nothing to show.",
  expand: "Details for {row}",
  expandColumn: "Details",
  detailLink: "Open details",
  columns: "Columns",
  columnsApply: "Apply",
  columnsSearch: "Search columns",
  filter: "Filter {column}",
  filterAny: "All",
  filterSearch: "Search options",
  filterApply: "Apply filters",
  searchPlaceholder: "Search…",
  searchEmpty: "No matches.",
  noMatches: "No matches.",
  groupCountOne: "1 row",
  groupCountOther: "{n} rows",
  subtotal: "Subtotal",
  editCell: "{column} of {row}",
  chartSeries: "{label}: {values}",
  liveAddedOne: "1 new row",
  liveAddedOther: "{n} new rows",
  liveUpdated: "A row was updated.",
  resultsOne: "1 result",
  resultsOther: "{n} results",
  total: "Total",
  error: "Could not update the table. Try again.",
  retry: "Try again",
  sortBy: "Sort by",
  sortOption: "{column}, {direction}",
  ascending: "ascending",
  descending: "descending",
  sortNone: "Default order",
};

/**
 * The tiny chart a column draws in every row (`DataTableColumn.chart`):
 * `bar` is one horizontal bar from the row's number, as long as its share
 * of `max`, with the number written beside it; `bars` is a row of small
 * columns from a series (a week of clicks), each as tall as its share of
 * the series' largest value — for a screen reader the series is text.
 */
export type DataTableChartType = "bar" | "bars";

/**
 * A column of tiny charts. Drawn on the server as an inline SVG whose
 * shapes are sized by attributes in the SVG's own coordinates, so the
 * lengths need no inline style (CSP) and no script; the colours are the
 * `--data-table-chart-*` knobs. The chart is hidden from assistive
 * technology: the value (`bar`) or the series (`bars`, visually hidden)
 * is in the cell as text.
 */
export type DataTableChart<T> = {
  /** `bar` draws one horizontal bar from a number, `bars` small columns from a series. */
  type: DataTableChartType;
  /** The number (`bar`) or the series (`bars`). @default the row's value for the column key */
  value?: (row: T) => number | readonly number[];
  /**
   * What a full bar stands for. @default `bar`: the largest value in the
   * column on this page; `bars`: the largest value of the row's own series
   */
  max?: number;
  /** A value as text: beside a `bar`, read out for `bars`. @default the number with en-US grouping */
  format?: (value: number) => string;
  /** `bars`: the series' name, read before its values (`labels.chartSeries`). @default the column's label */
  label?: string;
};

/**
 * Cells edited in place (`DataTableColumn.edit`): each is the kit's
 * `InlineEdit` — the value as a button that opens a small field with Save
 * and Cancel, Enter or F2 to edit, Escape to cancel — and each is a small
 * `<form method="post">` of its own (the rows are in no form, so it never
 * nests in the bulk form). The form is a rAPId swap of the editor itself
 * (`outer` into `#<id>-edit-<column>-<key>`): answer it with
 * `DataTableCellEditor(props, columnKey, row)` for the saved row, or with
 * `{ error }` and the rejected value; without the runtime it is a plain
 * POST — answer that with a redirect (PRG). The CSRF field is the table's
 * `csrfToken`. Validation is form.js's: `required`, `maxLength` and
 * `inputAttrs` are native constraints.
 */
export type DataTableCellEdit<T> = {
  /** Where the cell's form posts: one URL per row (`/links/${row.id}`). */
  action: (row: T) => string;
  /** The field's name. @default the column key */
  name?: string;
  /** The value in the field. @default the row's value for the column key, as text */
  value?: (row: T) => string;
  /** Whether this row's cell can be edited; one that cannot shows its value as usual. @default every row */
  editable?: (row: T) => boolean;
  /** Native constraint: the value cannot be empty. */
  required?: boolean;
  /** Native constraint: the longest value, in characters. */
  maxLength?: number;
  /** Text for a missing `required` value. Default: the browser's own. */
  requiredMessage?: string;
  /** Anything else for the field: `type`, `pattern`, `inputmode`, `data-msg-*`. */
  inputAttrs?: Attrs;
  /** What focus leaving an open editor does (`InlineEdit.blur`). @default "keep" */
  blur?: InlineEditBlur;
};

export type DataTableColumn<T> = {
  /**
   * Identifies the column, unique in the table: without `render`, `chart` or
   * `edit` its cells show the row's property of this name.
   */
  key: string;
  /** The column's heading, also its name in the Columns menu, the "Sort by" control and a phone's cards. */
  label: string;
  /** Makes the heading a sort link. It needs `DataTableProps.buildSortHref`. */
  sortable?: boolean;
  /** Right-aligns and applies tabular figures. */
  numeric?: boolean;
  /** Monospace + smaller: use for ids, shas, codes. */
  mono?: boolean;
  /** Sticky first column. Only set this on one column. */
  pinned?: boolean;
  /**
   * The column names its row: its cells are `<th scope="row">`, so a
   * screen reader says the name as it moves down another column. They look
   * like the `<td>`s they replace. One column per table. @default false
   */
  rowHeader?: boolean;
  /**
   * From 768px, the column takes the row's spare width and cuts its text
   * short with an ellipsis instead of widening the table (a long URL, a
   * description). A plain string value carries the whole text as the
   * cell's `title`; with `render`, pass a `title` (or `tipAttrs()` on an
   * element inside) through `cellAttrs`. One fill column per table; the
   * phone layouts (sideways scroll, `cards`) are unchanged.
   */
  fill?: boolean;
  /**
   * The column's text wraps in its cells instead of widening the table: a
   * note that must be read whole. Its lines are no longer than
   * `--data-table-wrap-max-width` (28rem), and the column no narrower than
   * `--data-table-wrap-min-width` (14rem). With `fill` too the lines take
   * all of the row's spare width, and nothing is cut short. In the phone's
   * cards every column wraps already. @default false
   */
  wrap?: boolean;
  /** The cell's content for a row. Without it the cell shows `row[key]` as text (an object as JSON). */
  render?: (row: T) => Html | string;
  /**
   * Extra attributes on this column's header cell (`data-*`, `title`…);
   * a `class` merges with the cell's own. A column hidden at some widths
   * carries its `hide-md` (or another `hide-*`) here and in `cellAttrs`; a
   * totals or subtotal row follows it.
   */
  headAttrs?: Attrs;
  /**
   * Extra attributes on every body cell of this column — fixed, or worked
   * out from the row (a responsive role, a tooltip, a state hook). A
   * `class` merges with the cell's own. This is the hook for re-laying a
   * table out at another width (cards on a phone) from CSS alone.
   */
  cellAttrs?: Attrs | ((row: T) => Attrs);
  /**
   * With `columnToggle`: whether the Columns menu lists this column.
   * @default true, except for the first column (the row's identity) and
   * the column `pinEnd` pins when there are no row actions
   */
  hideable?: boolean;
  /**
   * Render the column hidden (its cells carry the `hidden` attribute).
   * With `columnToggle` this is the state the menu starts from.
   */
  hidden?: boolean;
  /** A filter control under this column's heading — see {@link DataTableFilter}. */
  filter?: DataTableFilter;
  /**
   * Its cells carry `data-col="<key>"`, so a control of your own outside
   * the header (a `Segmented` in a `Toolbar` above) can filter by this
   * column: `data-filter-col="<key>"` with `data-table-filter` or
   * `data-table-search`, inside the same `data-filter-scope`. A table with
   * a `filter` or `columnToggle` names every cell already. @default false
   */
  filterable?: boolean;
  /** Draw the column's number as a tiny chart in every row — see {@link DataTableChart}. Replaces `render`. */
  chart?: DataTableChart<T>;
  /** Edit the column's cells in place — see {@link DataTableCellEdit}. Replaces `render` in rows it can edit. */
  edit?: DataTableCellEdit<T>;
};

/**
 * "Select all N": once every row on the page is ticked, the bulk bar
 * offers the whole result set the server matched, not just this page.
 * Picking it sets a hidden `all=1` and the bar posts `fields` with it
 * (the filter the total stands for), so the server chooses the rows —
 * the page's checkboxes still post too. Unticking any row, or the same
 * button again ("Clear selection"), goes back to the ticked rows.
 */
export type DataTableSelectAll = {
  /** How many rows the server would act on (cap it yourself if it caps). */
  total: number;
  /** Hidden fields the bulk form carries with `all=1` — the current filter. */
  fields?: Readonly<Record<string, string>>;
};

/**
 * How the table behaves on a phone: `scroll` (default) keeps the grid and
 * scrolls it sideways, edge fades showing there is more; `cards` re-lays
 * every row out as a card below 768px — each cell labelled with its column
 * heading (`data-label`, CSS only), the first column as the card's title,
 * every value at the start edge, the checkbox and the actions at the
 * corners. "Select all rows" and, when columns sort, a "Sort by" `Select`
 * stand above the cards in the header row's place. The
 * table's own frame goes, so the cards are not a box inside a box: they
 * line up with the column and the toolbar and footer are plain rows. A
 * flush table, a table in a flush `Card` body and a table in an `Explorer`
 * keep their inset from that frame.
 */
export type DataTableResponsive = "scroll" | "cards";

/** A subtotal row's values, by column key; a column with none keeps an empty cell. */
export type DataTableSubtotal = Readonly<Record<string, Html | string | number>>;

/**
 * Sections for the `rowGroup` headings (`DataTable.groups`). Any of these
 * turns each group into a `<tbody class="data-table__section">` of its own
 * whose heading row is a `<th scope="rowgroup">`; a table with no `groups`
 * draws its headings as before. A group is a run of consecutive rows with
 * one label, as with `rowGroup` alone. A group's key — what `collapsed`
 * and `subtotal` receive — is its label as text (an `Html` label: its
 * markup).
 */
export type DataTableGroups<T> = {
  /**
   * A button in each heading (`aria-expanded`, `aria-controls` naming the
   * section) folds and unfolds the group's rows; data-table.js remembers
   * what is folded per table id and re-applies it after a GET swap, and
   * fires `data-table:group` (`detail: { group, collapsed }`). On a page
   * without the script every group shows.
   */
  collapsible?: boolean;
  /** The groups the server renders folded (`collapsible`). */
  collapsed?: (group: string, rows: readonly T[]) => boolean;
  /**
   * The heading of the group being read sticks under the column header
   * while its rows scroll past (in a capped box, `maxHeight`; on a phone
   * with `responsive: "cards"` under the page's sticky header).
   */
  sticky?: boolean;
  /**
   * The group's row count beside its label (`labels.groupCountOne` /
   * `groupCountOther`). While a filter on the page hides rows, it counts
   * the ones left.
   */
  count?: boolean;
  /**
   * A subtotal row closing each group, `labels.subtotal` in its first
   * column: values by column key — worked out from the group's rows, or
   * given per group key. A folded group keeps its subtotal in view; on a
   * phone (`responsive: "cards"`) it sits under the heading, above the cards.
   */
  subtotal?: ((rows: readonly T[], group: string) => DataTableSubtotal) | Readonly<Record<string, DataTableSubtotal>>;
};

/** Where a pushed row that is not in the table yet goes (`DataTable.live`). */
export type DataTableLiveInsert = "prepend" | "append";

/**
 * Rows the server pushes (`DataTable.live`). The table asks rAPId's live
 * bridge for `channel` (`uiLive.connect`, never a socket of its own); on
 * each `rapid:push` for it, data-table.js fills `action` from the push's
 * data and fetches it with `window.rapid.swap` — the server renders the
 * row (`DataTableRows(props, [row])`), the script never builds one. A row
 * already showing with the pushed key is replaced in place (`outer`); any
 * other lands at the table's start or end (`insert`). Each glows briefly
 * (`--data-table-glow-*`; under reduced motion the glow still fades, it
 * does not move) and the change is announced politely. Pushes are fetched
 * one after another. Without the runtime nothing arrives.
 */
export type DataTableLive = {
  /** The channel (`rapid:push` `detail.channel`). */
  channel: string;
  /**
   * The URL of one row's fragment: `{field}` is that field of the push's
   * data, URL-encoded (`/links/row?id={key}`); a push missing one is skipped.
   */
  action: string;
  /** The push field holding the row's key (`rowKey`). @default "key" */
  key?: string;
  /** Where a new row goes. @default "prepend" */
  insert?: DataTableLiveInsert;
  /** Keep at most this many rows: the oldest at the other end go. */
  max?: number;
};

/** Row height and padding of a {@link DataTable}: `default` 34px rows, `compact` 28px. */
export type DataTableDensity = "default" | "compact";

export type DataTableProps<T> = {
  /** Required: history push refuses a region with no id. */
  id: string;
  /** Phone layout — see {@link DataTableResponsive}. @default "scroll" */
  responsive?: DataTableResponsive;
  /**
   * The visible heading in the toolbar. It also names the `<table>` for
   * assistive technology (`aria-labelledby`), so a screen reader's list of
   * tables says "Invoices", not "table"; `ariaLabel` overrides the name.
   */
  title?: string;
  /** The columns, in order. */
  columns: DataTableColumn<T>[];
  /** The rows, drawn in the order given; when there are none, `empty` shows. */
  rows: T[];
  /** A key for each row, unique in the table: its `data-row-key`, and the value its checkbox posts. */
  rowKey: (row: T) => string;
  /**
   * Adds a checkbox to each row and one in the header that ticks them all;
   * `bulkActions` then act on the ticked rows.
   */
  selectable?: boolean;
  /**
   * With `selectable`: whether this row gets a checkbox (default every
   * row). A row no bulk operation can act on keeps an empty cell, so the
   * columns stay aligned; when no row on the page is selectable the table
   * draws no selection column and no bulk bar at all.
   */
  rowSelectable?: (row: T) => boolean;
  /** Extra attributes on a row's `<tr>` (a class merges; `data-row-key` stays the table's). */
  rowAttrs?: (row: T) => Attrs;
  /**
   * The whole row is a way into the record: the first column's value
   * becomes a real link to this URL (`a.data-table__row-link` — what the
   * keyboard, a screen reader and a page without the script use), and
   * data-table.js follows it on a click anywhere else in the row that is
   * not a control of its own (a checkbox, a row action, a link, an
   * editable cell) and not the end of a text selection; Ctrl/Cmd+click
   * opens it in a new tab. Return `undefined` for a row that has no page.
   * The first column's `render` must not return a link of its own (links
   * cannot nest); a column with `edit` or `chart` is not wrapped.
   */
  rowHref?: (row: T) => string | undefined;
  /**
   * With `rowHref`: the row grows into the page it opens, its link's text
   * into that page's heading, and shrinks back into the row on Back. The
   * record's page marks its parts with `effectAttrs({ grow })`, which also
   * says the one line of CSS both pages need. Without that line nothing
   * changes. @default false
   */
  rowGrow?: boolean;
  /**
   * Group heading rows: when this returns a label different from the
   * previous row's, a full-width heading row (`.data-table__group`, a
   * `<th scope="colgroup">`) is drawn before the row — days in a click log,
   * sections in a settings list. Rows are drawn in the order given.
   */
  rowGroup?: (row: T) => string | Html | undefined;
  /** The keys (see `rowKey`) of the rows rendered ticked, with `selectable`. */
  selected?: string[];
  /** Form field name the row checkboxes submit under (default "selected"). */
  selectName?: string;
  /**
   * The current sort: with `buildSortHref`, that column's heading shows the
   * direction. It does not reorder `rows`.
   */
  sort?: { key: string; dir: "asc" | "desc" };
  /** Sort links are rAPId swaps (`outer` into `#<id>`, history push) —
   * implement with `withQuery()` (§7) so other params survive. With
   * `responsive: "cards"` a "Sort by" `Select` offers the same URLs where
   * the header row is out of sight (without the script, a disclosure with
   * the same URLs as links). */
  buildSortHref?: (key: string, dir: "asc" | "desc") => string;
  /**
   * Bulk actions, shown only when `selected` is non-empty. With
   * `bulkAction` set, make each one a submit button that names the
   * operation — `Button({ type: "submit", attrs: { name: "op", value: "archive" } })` —
   * and the server receives `op` plus one `selectName` entry per checked row.
   */
  bulkActions?: Html;
  /**
   * URL the selection posts to. When set, the bulk bar sits in a
   * `<form method="post" id="<id>-bulk">` carrying `data-action` (a rAPId
   * swap that replaces this table, `outer` into `#<id>`; a plain navigation
   * without the runtime — answer with a redirect, PRG), and every row
   * checkbox joins it through its `form` attribute. The rows themselves
   * are in no form, so a row action that posts keeps its own form, and a
   * search box or a filter never submits the selection. Without it the
   * bulk bar is a view concern only and its buttons need their own wiring.
   */
  bulkAction?: string;
  /**
   * Where the table's own swaps put their reply: the sort links, the bulk
   * form and the column-filter form. Set it when the table sits inside a
   * larger region that the server re-renders whole (an `Explorer`), so the
   * reply replaces that region instead of nesting it inside the table.
   * @default `#<id>`
   */
  swapTarget?: string;
  /**
   * `view.csrfToken`: a hidden CSRF field in the bulk form and in every
   * editable cell's form, for a submit without the runtime (which sends the header).
   */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Offer every row the server matched, not just this page — see {@link DataTableSelectAll}. */
  selectAll?: DataTableSelectAll;
  /** Content at the top of the table, after `title` and before the Columns menu. */
  toolbar?: Html;
  /** Content under the table, such as a `Pagination` or a row count. */
  footer?: Html;
  /**
   * A totals row at the foot of the table (`<tfoot>`, `.data-table__totals`):
   * values by column key, `labels.total` in the first column when it has
   * none, a column with none an empty cell. Numbers are grouped. It sits
   * under the last row (sticky at the bottom of a capped box); on a phone
   * with `responsive: "cards"` it is a line of label–value pairs under the
   * cards. A column hidden at some widths by a `hide-*` class in its
   * `headAttrs` (or a fixed `cellAttrs`) hides its total with it. Group
   * subtotals are `groups.subtotal`.
   */
  totals?: DataTableSubtotal;
  /**
   * Row height and cell padding. `compact` is 28px rows with tighter
   * padding (a dashboard card, a side panel). @default "default"
   */
  density?: DataTableDensity;
  /**
   * No border, radius or ground of its own: the table is part of what holds
   * it. A table that is a card's direct child (`Card({ content })`, beside
   * its header and footer) is flush without this. @default false
   */
  flush?: boolean;
  /** The content of an extra cell at the end of each row, usually a `RowActions`. */
  rowActions?: (row: T) => Html;
  /**
   * Caps the scroll body (sm 15rem / md 24rem / lg 36rem, the kit's one
   * `maxHeight` scale) so the sticky header has something to stick to. A step, not a length: it maps to
   * `.data-table__scroll--*`, so no inline style is emitted (CSP). A theme
   * can retune the steps via `--data-table-max-height` on that class.
   */
  maxHeight?: "sm" | "md" | "lg";
  /**
   * From 768px, pin the last column (the row actions, or the last of
   * `columns` when there are none) and its header to the box's end while
   * the rest scrolls sideways inside the box. While it overflows, the box
   * is a tab stop, so the keyboard can scroll it, and the pinned cell draws
   * an edge. Below 768px nothing is pinned, so a phone layout is untouched.
   */
  pinEnd?: boolean;
  /**
   * Accessible name of the table — the `<table>` itself, and its scroll
   * box when that is a named group (`pinEnd`, a capped `maxHeight`) — when
   * the `title` is not the name it should have (or there is no title).
   * @default the `title` (by `aria-labelledby`), else none on the table
   * and `labels.scroll` ("Table") on the scroll box
   */
  ariaLabel?: string;
  /** Shown instead of the body when `rows` is empty — an `Empty`, or anything (plain text: `labels.empty`). */
  empty?: Html;
  /**
   * A detail for a row, drawn in a row of its own under it and opened by a
   * chevron button in a leading cell (`aria-expanded`, `aria-controls`).
   * Return `undefined` for a row that has none: it keeps an empty cell, so
   * the columns stay aligned. The detail row is
   * `<tr class="data-table__detail" id="<id>-detail-<key>">` holding one
   * cell that spans the table; it is no `data-table__row` and carries no
   * `data-row-key`. On a page without the script every detail is shown.
   */
  rowDetail?: (row: T) => Html | undefined;
  /**
   * A detail the server renders when the row is first opened: the URL of
   * its fragment. The detail holds a placeholder (`data-action`, a
   * `Skeleton` inside) which the rAPId runtime replaces (`outer`) with the
   * reply: data-table.js asks for it the first time the row opens, and a
   * row rendered open (`expanded`) carries `data-load` as well, so the
   * runtime fetches it on mount. With `rowDetail` too, that content is the
   * placeholder instead of the skeleton. Where nothing can fetch it (no
   * script, no runtime, a failed request) the placeholder shows a link to
   * the URL, so answer a plain GET there with a page.
   */
  rowDetailAction?: (row: T) => string | undefined;
  /** Rows the server renders with their detail open. */
  expanded?: (row: T) => boolean;
  /** What a row is called in accessible names: its checkbox, its detail toggle, its editable cells. @default the row key */
  rowLabel?: (row: T) => string;
  /**
   * A "Columns" menu at the end of the toolbar listing every hideable
   * column (`DataTableColumn.hideable`) as a checkbox. data-table.js hides
   * a column by setting `hidden` on its cells (every cell carries
   * `data-col="<key>"`), remembers the choice per table id in
   * `localStorage`, re-applies it after a swap and fires
   * `data-table:columns`. Without the script the menu is a small GET form
   * (`<id>-columns-form`) with an Apply button: pass what it sent back as
   * `visible` — see {@link DataTableColumnToggle}.
   */
  columnToggle?: boolean | DataTableColumnToggle;
  /**
   * Makes the column filters (`DataTableColumn.filter`) server-driven: the
   * URL their form GETs. The form (`<id>-filters`) is a rAPId swap that
   * replaces this table (`outer` into `#<id>`, history push) and the
   * controls join it through their `form` attribute, so it wraps nothing
   * and never nests in the bulk form. Enter in a text filter and a pick in
   * a select submit it; without the script its Apply button shows.
   * Without `filterAction` the filters work on the rendered rows instead.
   */
  filterAction?: string;
  /** Hidden fields the filter form carries: the sort, the visible columns, anything the URL must keep. */
  filterFields?: DataTableFields;
  /**
   * Sections for the `rowGroup` headings: groups that fold, a subtotal row
   * per group, headings that stick — see {@link DataTableGroups}.
   */
  groups?: DataTableGroups<T>;
  /** Rows the server pushes over rAPId's live bridge — see {@link DataTableLive}. */
  live?: DataTableLive;
  /** Built-in text of the `InlineEdit` an editable cell renders (`DataTableColumn.edit`). */
  editLabels?: Partial<InlineEditLabels>;
  /** Built-in text, any subset replaced — see {@link DataTableLabels}. */
  labels?: Partial<DataTableLabels>;
  /**
   * Built-in text of the `Select` a `select` column filter renders, beyond
   * the three strings `labels` already words for it (`filterSearch`,
   * `searchPlaceholder`, `searchEmpty`, which win): its keyboard hints.
   */
  selectLabels?: SelectProps["labels"];
  /** Built-in text of the `Input` a text column filter renders: its clear button (`InputLabels.clear`). */
  inputLabels?: InputProps["labels"];
  /** Extra attributes on the root; a `class` merges, and the table's own attributes win. */
  attrs?: Attrs;
};

/**
 * The hint an unsorted sortable column shows: a faint up-and-down pair of
 * chevrons (straight lines only, like the icon set), so a touch user sees
 * which headings sort without a cursor to tell them. Decorative: the
 * sorted column says its order through `aria-sort`.
 */
const SORT_HINT = html`
  <svg class="data-table__sort-hint" width="11" height="11" viewBox="0 0 12 12" fill="none"
    stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    focusable="false">
    <polyline points="3.5,4.5 6,2 8.5,4.5"></polyline>
    <polyline points="3.5,7.5 6,10 8.5,7.5"></polyline>
  </svg>
`;

function header<T>(
  col: DataTableColumn<T>,
  /** The sort link's swap target, a selector. */
  tableId: string,
  sort: DataTableProps<T>["sort"],
  buildSortHref: DataTableProps<T>["buildSortHref"],
  colAttrs: Attrs = {},
  /** The table's id: the sort link's id derives from it (focus survives the swap). */
  baseId = "",
): Html {
  const { class: extraClass, ...extra } = col.headAttrs ?? {};
  const cls = cx(col.pinned && "data-table__cell--pinned", col.numeric && "data-table__num", extraClass);
  const active = sort?.key === col.key;
  // The heading as written: CSS sets the caps, so a screen reader reads
  // the word and not the letters, and a theme can turn them off.
  const label = col.label;

  if (!col.sortable || !buildSortHref) {
    return html`
      <th class="${cls}" ${renderAttrs(mergeAttrs({ scope: "col", ...extra }, colAttrs))}>${label}</th>
    `;
  }

  const dir = sort?.dir === "desc" ? "desc" : "asc";
  const next = active && dir === "asc" ? "desc" : "asc";
  const href = buildSortHref(col.key, next);
  return html`
    <th class="${cls}"
      ${renderAttrs(mergeAttrs(
        {
          scope: "col",
          ...extra,
          "aria-sort": active ? `${dir}ending` : undefined,
        },
        colAttrs,
      ))}><a class="data-table__sort" id="${baseId}-sort-${idPart(
        col.key,
      )}" href="${href}" data-action="${href}" data-target="${tableId}" data-swap="outer" data-push><span class="data-table__sort-name">${label}</span>${active
        ? Icon(dir === "asc" ? "chevronUp" : "chevronDown", { size: 11 })
        : SORT_HINT}</a></th>
  `;
}

export type RowAction = {
  /** The action's text; with an `icon` under `display: "icons"`, the button's name and tooltip. */
  label: string;
  /** A link (GET). Without it (and without `post`) the item is a `<button>` — give it `attrs`. */
  href?: string;
  /**
   * POST to this URL instead: the item is a submit button in its own small
   * form, carrying the CSRF field (`RowActionsProps.csrfToken`) and
   * `fields`. A plain POST (answer with a redirect, PRG) unless `target`
   * makes it a rAPId swap. A destructive action is a POST, never a link.
   * Because it is a form, the table must not itself sit inside a `<form>`
   * (HTML has no nested forms); a DataTable's own bulk form is built so
   * that it does not wrap the rows.
   */
  post?: string;
  /** Hidden fields the POST carries (`op: "lock"`, `next: "list"`). */
  fields?: Readonly<Record<string, string>>;
  /**
   * With `post`: swap the reply `outer` into this selector (usually the
   * table, `#<id>`) instead of navigating.
   */
  target?: string;
  /**
   * Ask first: the question a confirmation dialog shows (modal.js, using
   * the page's `ConfirmModal`; the browser's own `confirm()` without one).
   */
  confirm?: string;
  /** With `confirm`: the dialog's heading for this action ("Delete invoice?"), instead of the page dialog's own. */
  confirmTitle?: string;
  /** With `confirm`: the OK button. @default the action's own label */
  confirmLabel?: string;
  /** With `confirm`: OK stays off until this word is typed (an id, a name). */
  confirmType?: string;
  /** With `confirm`: OK must be held — `true` for 1.2 s, or the time in ms. */
  confirmHold?: boolean | number;
  /** The destructive one — rendered last, after a separator when another action comes before it, in the danger colour. */
  danger?: boolean;
  /** `display: "icons"`: the icon button's glyph. Without one the item shows its label. */
  icon?: IconSlot;
  /** Extra attributes on the action's link or button; a `class` merges, and the confirmation attributes win. */
  attrs?: Attrs;
};

/**
 * How a row's actions open. `strip`: an in-row strip over the row's
 * values. `menu`: a Dropdown anchored to the kebab, over the rows below.
 * `icons`: an {@link ActionStrip} — icon buttons in the row from 768px,
 * one kebab opening the page's ActionSheet below it.
 */
export type RowActionsDisplay = "strip" | "menu" | "icons";

/** The text `RowActions` prints of its own. */
export type RowActionsLabels = {
  /** Accessible name of the kebab and the group when `ariaLabel` is not given. @default "Actions" */
  actions: string;
  /** Accessible name of the strip's close button. @default "Close actions" */
  close: string;
};

/** English defaults of {@link RowActionsLabels}. */
export const ROW_ACTIONS_LABELS: RowActionsLabels = { actions: "Actions", close: "Close actions" };

export type RowActionsProps = {
  /**
   * Base id. Derive it from the row key (§4). The strip is `<id>-strip`;
   * the menu is the Dropdown `<id>-menu`, its panel `<id>-menu-panel`.
   */
  id: string;
  /** @default "strip" — see {@link RowActionsDisplay}. */
  display?: RowActionsDisplay;
  /**
   * `display: "icons"`: fold the icons behind one ⋮ from 768px that slides
   * them out over the row's cells — see `ActionStripCollapse` (start
   * collapsed or expanded, open on click or also on hover). Below 768 the
   * ⋮ opens the ActionSheet as before.
   */
  collapse?: boolean | ActionStripCollapse;
  /**
   * Accessible name of the kebab and of the group it opens, e.g. "Actions
   * for INV-2048" — say which row. @default `labels.actions`
   */
  ariaLabel?: string;
  /** The actions, in order. */
  items: RowAction[];
  /** `view.csrfToken`, for the items that `post`. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced — see {@link RowActionsLabels}. */
  labels?: Partial<RowActionsLabels>;
  /**
   * `display: "menu"`: built-in text of the `Dropdown` the menu is. (As
   * rendered here it has no search box, so today it prints none.)
   */
  dropdownLabels?: Partial<DropdownLabels>;
  /**
   * Extra attributes on the element that holds the actions: the strip, the
   * Dropdown or the ActionStrip, by `display`. A `class` merges.
   */
  attrs?: Attrs;
};

/** One item: a link, a POST form, or a bare button. */
function rowItem(i: RowAction, props: RowActionsProps, menu = false): Html {
  const cls = cx(
    "btn btn--sm",
    i.danger && "btn--danger",
    menu && "btn--ghost data-table__row-menu-item",
    menu && i.danger && "data-table__row-menu-item--danger",
  );
  const attrs: Attrs = mergeAttrs(i.attrs, confirmAttrs(i));
  if (i.href) return html`<a ${classAttrs(cls, { ...attrs, href: i.href })}>${i.label}</a>`;
  if (!i.post) return html`<button type="button" ${classAttrs(cls, attrs)}>${i.label}</button>`;
  const fields = Object.entries(i.fields ?? {}).map(([name, value]) =>
    html`<input type="hidden" name="${name}" value="${value}">`
  );
  return html`
    <form class="data-table__row-action-form" method="post" action="${i.post}"
      ${renderAttrs({
        "data-action": i.target ? i.post : undefined,
        "data-target": i.target,
        "data-swap": i.target ? "outer" : undefined,
      })}>${props.csrfToken === undefined
        ? ""
        : html`<input type="hidden" name="${
          props.csrfField ?? "_csrf"
        }" value="${props.csrfToken}">`}${fields}<button type="submit" ${classAttrs(cls, attrs)}>${i
        .label}</button></form>
  `;
}

/**
 * Row actions as an in-row strip (or, with `display: "menu"`, an anchored
 * Dropdown — see {@link RowActionsDisplay}): the kebab
 * opens a row-height ink strip of labelled buttons anchored at the row's
 * end (it covers the row's values while open, nothing moves, nothing
 * floats), with a close button; Escape and an outside click close it and
 * focus returns to the kebab. When the items do not fit, they scroll
 * between edge fades with a chevron to click, and the close button stays
 * in view. The same idiom as the bulk bar — one row gets a row strip, many
 * rows get the header strip. Pass it as
 * `DataTable.rowActions`. Items link (`href`), POST (`post`, optionally
 * swapped with `target`) or are bare buttons; any may `confirm` first.
 */
export function RowActions(props: RowActionsProps): Html {
  const l = resolveLabels(ROW_ACTIONS_LABELS, props.labels);
  const name = props.ariaLabel ?? l.actions;
  if (props.display === "menu") return rowMenu(props, name);
  if (props.display === "icons") {
    return ActionStrip({
      id: `${props.id}-icons`,
      items: props.items,
      ariaLabel: name,
      csrfToken: props.csrfToken,
      csrfField: props.csrfField,
      collapse: props.collapse,
      attrs: props.attrs,
    });
  }
  const stripId = `${props.id}-strip`;
  const plain = props.items.filter((i) => !i.danger);
  const danger = props.items.filter((i) => i.danger);
  const item = (i: RowAction) => rowItem(i, props);
  return html`
    <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions="#${stripId}" aria-expanded="false"
      aria-controls="${stripId}">${Icon("kebab", {
        size: 16,
      })}<span class="sr-only">${name}</span></button><div${classAttrs(
        "data-table__row-actions",
        mergeAttrs(props.attrs, { id: stripId, role: "group", "aria-label": name }),
      )} hidden><div
        class="data-table__row-actions-view"><div class="data-table__row-actions-items">${plain.map(
          item,
        )}${plain.length && danger.length ? html`<span class="data-table__row-actions-sep"></span>` : ""}${danger.map(
          item,
        )}</div><span class="data-table__row-actions-more" data-row-actions-more="start" aria-hidden="true">${Icon(
          "chevronLeft",
          { size: 14 },
        )}</span><span class="data-table__row-actions-more" data-row-actions-more="end" aria-hidden="true">${Icon(
          "chevronRight",
          { size: 14 },
        )}</span></div><span class="data-table__row-actions-sep"></span><button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions-close aria-label="${l
          .close}">${Icon(
            "x",
            { size: 14 },
          )}</button></div>
  `;
}

/**
 * `display: "menu"`: the kit's Dropdown, anchored at the kebab's end, its
 * panel a named group of the same items (danger last, after a rule). The
 * kebab keeps `data-row-actions` pointing at the panel, so a script that
 * reads a row's actions from there (a phone action sheet) still finds the
 * `a`/`button` items and the group's `aria-label`.
 */
function rowMenu(props: RowActionsProps, name: string): Html {
  const id = `${props.id}-menu`;
  const plain = props.items.filter((i) => !i.danger);
  const danger = props.items.filter((i) => i.danger);
  const li = (i: RowAction) => html`<li>${rowItem(i, props, true)}</li>`;
  return Dropdown({
    id,
    trigger: html`${Icon("kebab", { size: 16 })}<span class="sr-only">${name}</span>`,
    triggerClass: "btn btn--ghost btn--sm btn--icon",
    triggerAttrs: { "data-row-actions": `#${id}-panel` },
    panelAttrs: {
      class: "data-table__row-menu",
      role: "group",
      "aria-label": name,
      "data-row-actions-menu": "",
    },
    align: "end",
    searchable: false,
    focusFirst: true,
    labels: props.dropdownLabels,
    attrs: { ...props.attrs, class: cx("data-table__row-menu-root", props.attrs?.class) },
    content: html`<ul class="data-table__row-menu-list">${plain.map(li)}${
      plain.length && danger.length ? html`<li class="data-table__row-menu-sep" aria-hidden="true"></li>` : ""
    }${danger.map(li)}</ul>`,
  });
}

/** Stringify a cell without ever printing `[object Object]`. */
function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * A body cell's attributes: the column's own, with its class merged in.
 * `content` (a chart, an editor) takes the place of `render` and adds
 * `ownClass`; without it the cell is what it always was.
 */
function cellOf<T extends Record<string, unknown>>(
  col: DataTableColumn<T>,
  row: T,
  labelled: boolean,
  colAttrs: Attrs = {},
  content?: Html,
  ownClass?: string,
): Html {
  const own = typeof col.cellAttrs === "function" ? col.cellAttrs(row) : col.cellAttrs ?? {};
  const { class: extraClass, ...extra } = own;
  const value = row[col.key];
  const title = col.fill && !col.wrap && !col.render && content === undefined &&
      (typeof value === "string" || typeof value === "number")
    ? String(value)
    : undefined;
  // Everything a cell carries is the same whichever element it is.
  const attrs = html`class="${
    cx(
      col.rowHeader && "data-table__row-header",
      col.pinned && "data-table__cell--pinned",
      col.mono && "data-table__mono",
      col.numeric && "data-table__num",
      col.fill && "data-table__cell--fill",
      col.wrap && "data-table__cell--wrap",
      ownClass,
      extraClass,
    )
  }" ${
    renderAttrs(
      mergeAttrs({ "data-label": labelled ? col.label : undefined, title, ...extra }, colAttrs),
    )
  }`;
  const drawn = content ?? (col.render ? col.render(row) : cell(row[col.key]));
  // A cell's own width follows the table's spare room; the lines in it stop at theirs.
  const inner = col.wrap ? html`<div class="data-table__wrap">${drawn}</div>` : drawn;
  const [open, tag] = col.rowHeader ? [html`th scope="row"`, html`th`] : [html`td`, html`td`];
  // The whitespace is part of what a table has always rendered.
  // deno-fmt-ignore
  return html`
    <${open} ${attrs}>${inner}</${tag}>
  `;
}

/** A finite number, or 0. */
const num = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** A chart's value for a row: its own `value`, else the row's value for the column. */
function chartValue<T extends Record<string, unknown>>(col: DataTableColumn<T>, row: T): number | readonly number[] {
  const value = col.chart?.value ? col.chart.value(row) : row[col.key];
  if (Array.isArray(value)) return value.map(num);
  return typeof value === "string" ? num(Number(value)) : num(value);
}

/** SVG lengths: two decimals are plenty, and the markup stays stable. */
const svgLength = (n: number) => String(Math.round(n * 100) / 100);

/**
 * One tiny chart. The SVG's shapes are sized by attributes in its own
 * coordinates (a 100-wide box for a bar; ten units per column for a
 * series) and the SVG is stretched to the cell's chart size by CSS, so no
 * length needs an inline style. A `bar` grows from the inline start (CSS
 * mirrors it right to left).
 */
function chartHtml<T extends Record<string, unknown>>(
  col: DataTableColumn<T>,
  row: T,
  columnMax: number,
  columnChars: number,
  labels: DataTableLabels,
): Html {
  const chart = col.chart!;
  const format = chart.format ?? fmtCount;
  const value = chartValue(col, row);
  if (chart.type === "bars") {
    const series = typeof value === "number" ? [value] : value;
    const max = chart.max ?? Math.max(0, ...series);
    const bars = series.map((v, i) => {
      const h = max > 0 ? Math.min(20, Math.max(0, (v / max) * 20)) : 0;
      return html`<rect class="data-table__chart-fill" x="${svgLength(i * 10 + 1)}" y="${
        svgLength(20 - h)
      }" width="8" height="${svgLength(h)}"></rect>`;
    });
    const read = fillLabel(labels.chartSeries, {
      label: chart.label ?? col.label,
      values: series.map(format).join(", "),
    });
    return html`
      <span
        class="data-table__chart data-table__chart--bars"><svg class="data-table__chart-svg" viewBox="0 0 ${String(
          Math.max(1, series.length) * 10,
        )} 20" preserveAspectRatio="none" aria-hidden="true" focusable="false">${bars}</svg><span class="sr-only">${read}</span></span>
    `;
  }
  const v = typeof value === "number" ? value : num(value[0]);
  const max = chart.max ?? columnMax;
  // Six characters is the class's own width; longer ones have a class each, up to 16.
  const valueClass = cx(
    "data-table__chart-value",
    columnChars > 6 && `data-table__chart-value--${Math.min(columnChars, 16)}`,
  );
  const share = max > 0 ? Math.min(100, Math.max(0, (v / max) * 100)) : 0;
  return html`
    <span
      class="data-table__chart data-table__chart--bar"><svg class="data-table__chart-svg" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect class="data-table__chart-track" width="100" height="10"></rect><rect class="data-table__chart-fill" width="${svgLength(
        share,
      )}" height="10"></rect></svg><span class="${valueClass}">${format(v)}</span></span>
  `;
}

const HIDE_CLASS = /^hide-(?:sm|md|lg)(?:-up)?$/;

/**
 * The classes that hide a column at some widths, from its `headAttrs` and
 * fixed `cellAttrs`: a totals or subtotal cell takes them too, or every
 * figure after it would stand under the wrong heading.
 */
function hideClasses<T>(col: DataTableColumn<T>): string {
  const cells = typeof col.cellAttrs === "function" ? undefined : col.cellAttrs;
  const names = `${col.headAttrs?.class ?? ""} ${cells?.class ?? ""}`.split(/\s+/);
  return cx(...new Set(names.filter((name) => HIDE_CLASS.test(name))));
}

/** A key as it may appear in an id: no whitespace. */
const idPart = (key: string) => key.replace(/\s/g, "_");

/** Options of {@link DataTableCellEditor}: the server's verdict on a rejected value. */
export type DataTableCellEditorOptions = {
  /** The server's message: the editor renders open with it under the field. */
  error?: string;
  /** With `error`: the rejected value, shown in the field (the row's value is what Cancel goes back to). */
  value?: string;
};

/**
 * The editor of one editable cell (`DataTableColumn.edit`) — what the
 * cell's form swap is answered with. Pass the props the table renders
 * with, the column's key and the row as saved; with `{ error, value }`
 * it renders open with the message and the rejected value (answer that
 * with a 2xx, or name the status in the runtime's `swapStatus`).
 * The id is `<table id>-edit-<column key>-<row key>`.
 */
export function DataTableCellEditor<T extends Record<string, unknown>>(
  props: DataTableProps<T>,
  columnKey: string,
  row: T,
  options: DataTableCellEditorOptions = {},
): Html {
  const col = props.columns.find((c) => c.key === columnKey);
  const edit = col?.edit;
  if (!col || !edit) throw new Error(`DataTableCellEditor: column "${columnKey}" has no \`edit\``);
  const L = resolveLabels(DATA_TABLE_LABELS, props.labels);
  const key = props.rowKey(row);
  const id = `${props.id}-edit-${col.key}-${idPart(key)}`;
  const saved = edit.value ? edit.value(row) : cell(row[col.key]);
  const action = edit.action(row);
  const rejected = options.error !== undefined;
  return InlineEdit({
    id,
    name: edit.name ?? col.key,
    value: rejected && options.value !== undefined ? options.value : saved,
    savedValue: rejected ? saved : undefined,
    error: options.error,
    ariaLabel: fillLabel(L.editCell, { column: col.label, row: props.rowLabel?.(row) ?? key }),
    size: "sm",
    icons: true,
    blur: edit.blur,
    required: edit.required,
    maxLength: edit.maxLength,
    requiredMessage: edit.requiredMessage,
    inputAttrs: edit.inputAttrs,
    action,
    csrfToken: props.csrfToken,
    csrfField: props.csrfField,
    labels: props.editLabels,
    attrs: { "data-action": action, "data-target": `#${id}`, "data-swap": "outer" },
  });
}

const fmtCount = (n: number) => n.toLocaleString("en-US");

const hiddenFields = (fields: DataTableFields | undefined) =>
  Object.entries(fields ?? {}).flatMap(([name, value]) =>
    (typeof value === "string" ? [value] : value).map((one) =>
      html`<input type="hidden" name="${name}" value="${one}">`
    )
  );

type RowDetail = { content: Html | undefined; action: string | undefined; open: boolean };

/**
 * The leading cell of an expandable table: the detail's toggle, or an
 * empty cell for a row that has none. The toggle is a script's control
 * (`js-only`: without the script every detail is shown, so there is
 * nothing to toggle); its chevron turns with `aria-expanded`.
 */
function expandToggle(detail?: { open: boolean; controls: string; label: string }): Html {
  if (!detail) return html`<td class="data-table__expand"></td>`;
  const attrs = renderAttrs({
    "aria-expanded": detail.open ? "true" : "false",
    "aria-controls": detail.controls,
    "aria-label": detail.label,
  });
  const toggle = html`<button type="button" class="data-table__expand-toggle js-only" data-row-expand${attrs}>${
    Icon("chevronRight", { size: 14 })
  }</button>`;
  return html`<td class="data-table__expand">${toggle}</td>`;
}

/**
 * The row under a row that holds its detail: one cell spanning the table.
 * `.is-open` shows it (the script sets it; without the script every
 * detail shows). The wrap is the one-row grid that animates open and
 * shut, sticky at the scroll box's start and as wide as the box
 * (data-table.js writes `--data-table-view-width`), so a wide table's
 * detail stays in view while the columns scroll under it.
 * `data-filter-follow` tells filter.js the row belongs to the one before.
 *
 * A lazy detail (`action`) holds a placeholder the rAPId runtime replaces
 * (`outer`). On a row rendered open it carries `data-load`, so the runtime
 * fetches it on mount; a closed row's is fetched by data-table.js
 * (`window.rapid.swap`) the first time the row opens. The link inside is
 * the fallback where
 * nothing can fetch — it is a real link in an action container, which the
 * runtime leaves alone.
 */
function detailRow(id: string, key: string, detail: RowDetail, span: number, labels: DataTableLabels): Html {
  const content = detail.action === undefined
    ? detail.content
    : html`<div class="data-table__detail-load" data-detail-load${
      renderAttrs({
        "data-action": detail.action,
        "data-swap": "outer",
        "data-load": detail.open ? "" : undefined,
      })
    }>${
      detail.content ??
        html`
          <div class="data-table__detail-skeleton">${Skeleton({ width: "lg" })}${Skeleton({ width: "xl" })}${Skeleton({
            width: "md",
          })}</div><a class="data-table__detail-link"
            href="${detail.action}">${labels.detailLink}</a>
        `
    }</div>`;
  return html`
    <tr class="${cx(
      "data-table__detail",
      detail.open && "is-open",
    )}" id="${id}" data-detail-for="${key}" data-filter-follow>
      <td class="data-table__detail-cell" colspan="${String(span)}">
        <div class="data-table__detail-wrap">
          <div class="data-table__detail-inner">
            <div class="data-table__detail-body">${content}</div>
          </div>
        </div>
      </td>
    </tr>
  `;
}

/**
 * "Sort by": the header row's sort links as one `Select`, for where that
 * row is out of sight (CSS shows it there). A pick goes through a link
 * that swaps like a header's own (data-table.js); without the script a
 * `<details>` of plain links takes its place.
 */
function sortBy<T>(props: DataTableProps<T>, swapTarget: string, L: DataTableLabels): Html {
  const build = props.buildSortHref;
  const columns = props.columns.filter((col) => col.sortable && !(col.hidden && !props.columnToggle));
  if (props.responsive !== "cards" || !build || !columns.length || !props.rows.length) return html``;
  const dir = props.sort?.dir === "desc" ? "desc" : "asc";
  const choices = columns.flatMap((col) =>
    (["asc", "desc"] as const).map((way) => ({
      label: fillLabel(L.sortOption, {
        column: col.label,
        direction: way === "asc" ? L.ascending : L.descending,
      }),
      href: build(col.key, way),
      on: props.sort?.key === col.key && way === dir,
    }))
  );
  const id = `${props.id}-sort-by`;
  const on = choices.find((c) => c.on);
  const words = {
    ...props.selectLabels,
    search: L.filterSearch,
    searchPlaceholder: L.searchPlaceholder,
    empty: L.searchEmpty,
  };
  return inline(html`
    <div class="data-table__sort-by" data-print="hide">
      <div class="data-table__sort-pick js-only"><span
        class="data-table__sort-label" id="${id}-label">${L.sortBy}</span>${Select({
          id,
          labelledBy: `${id}-label`,
          value: on?.href,
          placeholder: on ? undefined : L.sortNone,
          options: choices.map((c) => ({ value: c.href, label: c.label })),
          searchable: 12,
          labels: words,
          attrs: { "data-table-sort-by": "" },
        })}<a hidden${renderAttrs({
          href: (on ?? choices[0]).href,
          "data-target": swapTarget,
          "data-swap": "outer",
          "data-push": "",
          "data-table-sort-link": "",
        })}></a></div>
      <details class="dropdown data-table__sort-fold">
        <summary
          class="btn btn--outline">${L.sortBy}${Icon("chevronDown", { size: 14 })}</summary>
        <div class="dropdown__panel dropdown__panel--end">
          <div class="dropdown__body">
            <ul
              class="menu__list menu__list--sm" aria-label="${L.sortBy}">${choices.map((c) =>
                html`
                  <li>
                    <a${renderAttrs({
                      class: cx("menu__link", c.on && "menu__link--active"),
                      href: c.href,
                      "aria-current": c.on ? "true" : undefined,
                    })}>${c.label}</a></li>
                `
              )}</ul>
          </div>
        </div>
      </details>
    </div>
  `);
}

/**
 * The one table: sticky header, pinned / mono / numeric columns, sort
 * links that swap the table, selection with a bulk bar that posts, row
 * actions, group headings, a card layout for phones, and — all opt-in —
 * expandable detail rows (`rowDetail` / `rowDetailAction`), a Columns
 * menu (`columnToggle`) and a filter row (`DataTableColumn.filter`,
 * server-driven with `filterAction`). A table that uses none of the
 * opt-in props renders exactly the markup it always did. It renders
 * forms of its own (the bulk bar's, a posting row action's, the filter
 * and Columns forms), so it must not itself sit inside a `<form>`.
 */
export function DataTable<T extends Record<string, unknown>>(
  props: DataTableProps<T>,
): Html {
  return renderTable(props);
}

/**
 * Rows of a table and nothing around them: the `<tr>`s (with their detail
 * rows) that `DataTable(props)` would draw for `rows`, cell for cell — the
 * fragment to answer a pushed row's `live.action` with, or any swap that
 * puts rows into an existing table. Pass the props the table renders with
 * (its `rows` too: which columns show, whether rows have a selection or a
 * detail cell, how long a full bar is and how much room its figure takes,
 * are worked out from them). No group headings or subtotals are drawn.
 */
export function DataTableRows<T extends Record<string, unknown>>(
  props: DataTableProps<T>,
  rows: readonly T[],
): Html {
  return renderTable(props, rows);
}

function renderTable<T extends Record<string, unknown>>(
  props: DataTableProps<T>,
  only?: readonly T[],
): Html {
  const selected = new Set(props.selected ?? []);
  const canSelect = (row: T) => props.rowSelectable?.(row) ?? true;
  const selectableRows = props.rows.filter(canSelect);
  // A table whose rows all opt out draws no selection column and no bar.
  const noneSelectable = Boolean(props.selectable && props.rowSelectable) && selectableRows.length === 0;
  const selectable = Boolean(props.selectable) && !noneSelectable;
  const swapTarget = props.swapTarget ?? `#${props.id}`;
  const bulkFormId = props.bulkAction && !noneSelectable ? `${props.id}-bulk` : undefined;
  const allSelected = selectableRows.length > 0 &&
    selectableRows.every((row) => selected.has(props.rowKey(row)));

  const selectName = props.selectName ?? "selected";
  const cards = props.responsive === "cards";
  const L = resolveLabels(DATA_TABLE_LABELS, props.labels);

  // Column visibility. The menu lists the hideable columns; a choice the
  // request carried (`visible`) decides for those, a column's own `hidden`
  // for the rest.
  const toggle: DataTableColumnToggle | undefined = props.columnToggle
    ? props.columnToggle === true ? {} : props.columnToggle
    : undefined;
  const lastPinned = Boolean(props.pinEnd) && !props.rowActions;
  const hideable = (col: DataTableColumn<T>, i: number) =>
    col.hideable ?? (i > 0 && !(lastPinned && i === props.columns.length - 1));
  const chosen = toggle?.visible?.length ? new Set(toggle.visible) : undefined;
  const isHidden = (col: DataTableColumn<T>, i: number) =>
    chosen && hideable(col, i) ? !chosen.has(col.key) : Boolean(col.hidden);

  // Column filters: one GET form the controls join by `form` (server), or
  // filter.js on the rendered rows (client).
  const hasFilters = props.columns.some((col) => col.filter);
  const filterFormId = hasFilters && props.filterAction !== undefined ? `${props.id}-filters` : undefined;
  const clientFilters = hasFilters && !filterFormId;

  // Cells name their column only when something reads the name.
  const keyed = Boolean(toggle) || hasFilters;
  const colAttrs = props.columns.map((col, i): Attrs => ({
    "data-col": keyed || col.filterable ? col.key : undefined,
    hidden: isHidden(col, i) ? "" : undefined,
  }));
  const shown = colAttrs.filter((attrs) => attrs.hidden === undefined).length;

  // Detail rows. A table none of whose rows has one draws no toggle column.
  const detailId = (key: string) => `${props.id}-detail-${idPart(key)}`;
  const detailCache = new Map<T, RowDetail | undefined>();
  const detailOf = (row: T): RowDetail | undefined => {
    if (detailCache.has(row)) return detailCache.get(row);
    const content = props.rowDetail?.(row);
    const action = props.rowDetailAction?.(row) || undefined;
    const detail = content === undefined && action === undefined
      ? undefined
      : { content, action, open: Boolean(props.expanded?.(row)) };
    detailCache.set(row, detail);
    return detail;
  };
  const expandable = props.rows.some((row) => detailOf(row) !== undefined) ||
    Boolean(only?.some((row) => detailOf(row) !== undefined));
  const rowLabel = (row: T, key: string) => fillLabel(L.expand, { row: props.rowLabel?.(row) ?? key });
  const selectRow = (row: T, key: string) => fillLabel(L.selectRow, { row: props.rowLabel?.(row) ?? key, key });

  // The checkboxes sit in a label that fills the cell, so the target is
  // the cell (24px at least), not the 16px box. The select-all one carries
  // its words too: hidden in the grid (the input has its name), shown above
  // the cards on a phone, where the header row is otherwise out of sight.
  // A table with no rows has nothing to select: the cell stays, for the
  // columns to line up, without its checkbox (a live one may get rows yet).
  const head = html`<tr>${
    selectable && !props.rows.length && !props.live ? html`<th class="data-table__select"></th>` : selectable
      ? html`
        <th
          class="data-table__select"
          scope="col"><label class="data-table__select-hit"><input type="checkbox" id="${props
            .id}-select-all" aria-label="${L.selectAllRows}"${renderAttrs({
              checked: allSelected ? "" : undefined,
            })} data-select-all><span class="data-table__select-all-text" aria-hidden="true">${L
            .selectAllRows}</span></label></th>
      `
      : ""
  }${
    expandable
      ? html`<th class="data-table__expand" scope="col"><span class="sr-only">${L.expandColumn}</span></th>`
      : ""
  }${props.columns.map((c, i) => header(c, swapTarget, props.sort, props.buildSortHref, colAttrs[i], props.id))}${
    props.rowActions
      ? html`<th class="data-table__actions" scope="col"><span class="sr-only">${L.actions}</span></th>`
      : ""
  }</tr>`;

  const filterCell = (col: DataTableColumn<T>, i: number): Html => {
    const cls = cx("data-table__filter", col.pinned && "data-table__cell--pinned");
    const filter = col.filter;
    // A column with no filter keeps a cell with nothing in it, not even
    // whitespace (the card layout drops `:empty` cells).
    const cell = (control: Html | string) => html`<td${classAttrs(cls, colAttrs[i])}>${control}</td>`;
    if (!filter) return cell("");
    const id = `${props.id}-filter-${col.key}`;
    const name = filter.name ?? col.key;
    const attrs: Attrs = {
      "aria-label": filter.ariaLabel ?? fillLabel(L.filter, { column: col.label }),
      form: filterFormId,
      "data-col-filter": col.key,
      // filter.js: a text filter matches anywhere in the column's cell
      // (`data-table-search`), a select value as whole words (`data-table-filter`).
      [filter.type === "select" ? "data-table-filter" : "data-table-search"]: clientFilters ? "" : undefined,
      "data-filter-col": clientFilters ? col.key : undefined,
    };
    if (filter.type !== "select") {
      return cell(Input({
        id,
        name,
        type: "search",
        size: "sm",
        value: filter.value,
        placeholder: filter.placeholder,
        // The clear button empties the box and fires `input`: that filters
        // at once on the client, but a server filter waits for Enter, so
        // there the button would look like it did nothing.
        clearable: clientFilters,
        labels: props.inputLabels,
        attrs,
      }));
    }
    const options = (filter.options ?? []).filter((o) => o.value !== "").map((o) => ({
      value: o.value,
      label: o.label ?? o.value,
    }));
    const any = filter.options?.find((o) => o.value === "");
    return cell(Select({
      id,
      name,
      size: "sm",
      value: filter.value ?? "",
      searchable: options.length > 8,
      labels: {
        ...props.selectLabels,
        search: L.filterSearch,
        searchPlaceholder: L.searchPlaceholder,
        empty: L.searchEmpty,
      },
      options: [{ value: "", label: any?.label ?? filter.placeholder ?? L.filterAny }, ...options],
      attrs,
    }));
  };
  // A second header row, sticky under the first. Its leading and trailing
  // cells keep the selection, toggle and actions columns aligned.
  const filterRow = hasFilters
    ? html`<tr class="${cx("data-table__filters", clientFilters && "data-table__filters--client")}">${
      selectable ? html`<td class="data-table__select"></td>` : ""
    }${expandable ? html`<td class="data-table__expand"></td>` : ""}${props.columns.map(filterCell)}${
      props.rowActions ? html`<td class="data-table__actions"></td>` : ""
    }</tr>`
    : "";

  const span = shown + (selectable ? 1 : 0) + (expandable ? 1 : 0) + (props.rowActions ? 1 : 0);

  // A column that draws a bar: the largest value on the page is a full bar.
  const chartMax = props.columns.map((col) => {
    if (col.chart?.type !== "bar" || col.chart.max !== undefined) return 0;
    return Math.max(
      0,
      ...props.rows.map((row) => {
        const value = chartValue(col, row);
        return typeof value === "number" ? value : num(value[0]);
      }),
    );
  });
  // And its longest figure, as printed: every figure takes that width, so the bars start on one line.
  const chartChars = props.columns.map((col) => {
    if (col.chart?.type !== "bar") return 0;
    const format = col.chart.format ?? fmtCount;
    return Math.max(
      0,
      ...[...props.rows, ...(only ?? [])].map((row) => {
        const value = chartValue(col, row);
        return format(typeof value === "number" ? value : num(value[0])).length;
      }),
    );
  });
  const cellHtml = (col: DataTableColumn<T>, row: T, i: number, href?: string): Html => {
    if (col.chart) {
      const drawn = chartHtml(col, row, chartMax[i], chartChars[i], L);
      return cellOf(col, row, cards, colAttrs[i], drawn, "data-table__cell--chart");
    }
    if (col.edit && (col.edit.editable?.(row) ?? true)) {
      return cellOf(col, row, cards, colAttrs[i], DataTableCellEditor(props, col.key, row), "data-table__cell--edit");
    }
    // `rowHref`: the first column's value is the row's real link.
    if (href !== undefined && i === 0) {
      return cellOf(
        col,
        row,
        cards,
        colAttrs[i],
        html`<a class="data-table__row-link" href="${href}" data-row-link>${
          col.render ? col.render(row) : cell(row[col.key])
        }</a>`,
      );
    }
    return cellOf(col, row, cards, colAttrs[i]);
  };

  const rowHtml = (row: T, heading: Html | string): Html => {
    const key = props.rowKey(row);
    const isSelected = selected.has(key) && canSelect(row);
    const own = props.rowAttrs?.(row) ?? {};
    const { class: rowClass, ...rowRest } = own;
    const detail = detailOf(row);
    const href = props.rowHref?.(row);
    const rowCls = cx(
      "data-table__row",
      isSelected && "data-table__row--selected",
      detail?.open && "data-table__row--expanded",
      href !== undefined && "data-table__row--link",
      rowClass,
    );
    const expandCell = !expandable
      ? ""
      : expandToggle(detail && { open: detail.open, controls: detailId(key), label: rowLabel(row, key) });
    const after = detail ? detailRow(detailId(key), key, detail, span, L) : "";
    // The whitespace this template writes is part of what a table without
    // the opt-in props has always rendered (downstream code reads the
    // markup), so the formatter must not reflow it.
    // deno-fmt-ignore
    return html`
      ${heading}<tr class="${rowCls}" ${renderAttrs(
        { ...rowRest, "data-row-key": undefined },
      )} data-row-key="${key}">${!selectable ? "" : canSelect(row)
        ? html`
          <td
            class="data-table__select"><label class="data-table__select-hit"><input type="checkbox" name="${selectName}" aria-label="${selectRow(row, key)}"${renderAttrs(
              { checked: isSelected ? "" : undefined, form: bulkFormId },
            )} data-select-row value="${key}"></label></td>
        `
        : html`<td class="data-table__select"></td>`}${expandCell}${props.columns.map((col, i) =>
          cellHtml(col, row, i, href)
        )}${props.rowActions ? html`<td class="data-table__actions">${props.rowActions(row)}</td>` : ""}</tr>${after}
    `;
  };

  // DataTableRows: the rows alone.
  if (only) return html`${only.map((row) => rowHtml(row, ""))}`;

  // Sections (`groups`): one <tbody> per run of rows with one label.
  const groups = props.groups;
  const sectioned = Boolean(groups && props.rowGroup);
  let lastGroup: unknown;
  const body = sectioned ? [] : props.rows.map((row, index) => {
    const group = props.rowGroup?.(row);
    const groupKey = group === undefined ? undefined : typeof group === "string" ? group : render(group);
    const heading = group !== undefined && (index === 0 || groupKey !== lastGroup)
      ? html`
        <tr class="data-table__group" data-filter-heading>
          <th scope="colgroup" colspan="${String(span)}">${group}</th>
        </tr>
      `
      : "";
    lastGroup = groupKey;
    return rowHtml(row, heading);
  });

  type Run = { group: string | Html | undefined; key: string; rows: T[] };
  const runs: Run[] = [];
  if (sectioned) {
    for (const row of props.rows) {
      const group = props.rowGroup!(row);
      const key = group === undefined ? "" : typeof group === "string" ? group : render(group);
      const last = runs[runs.length - 1];
      if (last && last.key === key && (last.group === undefined) === (group === undefined)) last.rows.push(row);
      else runs.push({ group, key, rows: [row] });
    }
  }
  // A subtotal row: the column's value under each column, `labels.subtotal`
  // in the first one when it has none; the leading and trailing cells keep
  // the selection, toggle and actions columns aligned.
  const subtotalRow = (values: DataTableSubtotal, rowClass = "data-table__subtotal", heading = L.subtotal) =>
    html`<tr class="${rowClass}" data-filter-skip>${selectable ? html`<td class="data-table__select"></td>` : ""}${
      expandable ? html`<td class="data-table__expand"></td>` : ""
    }${
      props.columns.map((col, i) => {
        const value = values[col.key];
        const cls = cx(
          col.pinned && "data-table__cell--pinned",
          col.mono && "data-table__mono",
          col.numeric && "data-table__num",
          hideClasses(col),
        );
        if (value === undefined && i === 0) {
          return html`<th${
            classAttrs("data-table__subtotal-label", { scope: "row", ...colAttrs[i] }, cls)
          }>${heading}</th>`;
        }
        const label = cards && value !== undefined ? col.label : undefined;
        return html`<td${classAttrs(cls, mergeAttrs({ "data-label": label }, colAttrs[i]))}>${
          value === undefined ? "" : typeof value === "number" ? fmtCount(value) : value
        }</td>`;
      })
    }${props.rowActions ? html`<td class="data-table__actions"></td>` : ""}</tr>`;
  const sectionHtml = (run: Run, n: number): Html => {
    const id = `${props.id}-group-${n}`;
    const folded = Boolean(groups?.collapsible && groups.collapsed?.(run.key, run.rows));
    const count = !groups?.count ? "" : html`<span class="data-table__group-count" data-group-count${
      // What data-table.js writes as a page filter hides rows.
      renderAttrs(labelAttrs({ countOne: L.groupCountOne, countOther: L.groupCountOther }))}>${
      run.rows.length === 1 ? L.groupCountOne : fillLabel(L.groupCountOther, { n: fmtCount(run.rows.length) })
    }</span>`;
    const label = html`<span class="data-table__group-label">${run.group ?? ""}</span>${count}`;
    const title = groups?.collapsible
      ? html`
        <button type="button" class="data-table__group-toggle" aria-expanded="${folded
          ? "false"
          : "true"}" aria-controls="${id}"
          data-group-toggle>${Icon("chevronDown", { size: 14 })}${label}</button>
      `
      : label;
    const heading = run.group === undefined ? "" : html`
      <tr class="data-table__group" data-filter-skip>
        <th scope="rowgroup" colspan="${String(span)}">${title}</th>
      </tr>
    `;
    const subtotal = groups?.subtotal;
    const values = typeof subtotal === "function" ? subtotal(run.rows, run.key) : subtotal?.[run.key];
    return html`<tbody${
      classAttrs("data-table__section", {
        id,
        "data-group": run.key,
        "data-collapsed": folded ? "" : undefined,
        "data-filter-group": "",
      })
    }>${heading}${run.rows.map((row) => rowHtml(row, ""))}${values ? subtotalRow(values) : ""}</tbody>`;
  };
  const bodies = sectioned
    ? runs.length ? html`${runs.map(sectionHtml)}` : html`<tbody></tbody>`
    : html`<tbody>${props.rows.length ? body : ""}</tbody>`;
  // `totals`: the same cells as a subtotal, in the table's own foot.
  const foot = props.totals && props.rows.length
    ? html`<tfoot>${subtotalRow(props.totals, "data-table__subtotal data-table__totals", L.total)}</tfoot>`
    : "";

  const count = selected.size === 1 ? L.countOne : fillLabel(L.countOther, { n: fmtCount(selected.size) });
  const all = props.selectAll;
  // `{n}` in a label is the total.
  const ofAll = (label: string) => fillLabel(label, { n: fmtCount(all?.total ?? 0) });
  const offerLabel = ofAll(L.selectAll);
  const offer = all && all.total > 0
    ? html`
      <span
        class="data-table__bulk-all"><input type="hidden" name="all" value="" data-bulk-all>${Object.entries(
          all.fields ?? {},
        ).map(([name, value]) =>
          html`<input type="hidden" name="${name}" value="${value}">`
        )}<button type="button" class="data-table__bulk-all-button" data-bulk-select-all${renderAttrs({
          "data-total": String(all.total),
          ...labelAttrs({
            selectAll: offerLabel,
            allSelected: ofAll(L.allSelected),
            clearSelection: L.clearSelection,
          }),
        })} hidden>${offerLabel}</button></span>
    `
    : "";

  const bulk = props.bulkActions && !noneSelectable
    ? html`
      <div class="data-table__bulk" ${selected.size ? "" : html`
        hidden
      `}
        data-bulk-bar><span class="data-table__bulk-count" data-bulk-count${renderAttrs(labelAttrs({
          // What data-table.js writes as rows are ticked: only wording
          // that is not its own default needs to travel.
          countOne: props.labels?.countOne,
          countOther: props.labels?.countOther,
        }))}>${count}</span>${offer}<span class="data-table__bulk-sep"></span>${props.bulkActions}</div>
    `
    : "";

  const scrollCls = cx("data-table__scroll", props.maxHeight && `data-table__scroll--${props.maxHeight}`);
  // The table's name: the visible title, else `ariaLabel`. The scroll box,
  // when it is a named group, takes the same words.
  const titleId = props.title ? `${props.id}-title` : undefined;
  const tableName = props.ariaLabel;
  const named = Boolean(props.pinEnd || props.maxHeight);

  // The bulk form holds the bar and nothing else. The row checkboxes join
  // it through their `form` attribute, so the rows are in no form at all:
  // a row action that posts renders a form of its own, and a form inside
  // a form is dropped by the parser (its button would submit the bulk
  // form, its fields would ride along on every bulk submit). It also means
  // a toolbar search box can never implicitly submit a bulk operation.
  const bulkForm = bulkFormId
    ? html`
      <form class="data-table__form" id="${bulkFormId}" method="post" action="${props.bulkAction!}" data-action="${props
        .bulkAction!}"
        data-target="${swapTarget}"
        data-swap="outer">${props.csrfToken === undefined
          ? ""
          : html`<input type="hidden" name="${props.csrfField ?? "_csrf"}" value="${props.csrfToken}">`}${bulk}</form>
    `
    : bulk;

  // The filter form holds its hidden fields and the button a page without
  // the script shows; the filter controls sit in the header row and join it
  // by their `form` attribute. It is a GET, so the runtime turns the fields
  // into the query string (the action's own query is replaced, as a native
  // form does): state the URL must keep travels as `filterFields`.
  const filterForm = filterFormId
    ? html`
      <form class="data-table__filter-form" id="${filterFormId}" method="get" action="${props
        .filterAction!}" data-action="${props
        .filterAction!}"
        data-method="get" data-target="${swapTarget}" data-swap="outer"
        data-push>${hiddenFields(
          props.filterFields,
        )}<button type="submit" class="btn btn--sm data-table__filter-apply">${L.filterApply}</button></form>
    `
    : "";

  // Client-side filters: what filter.js shows when no row is left.
  const noMatches = clientFilters
    ? html`<div class="data-table__empty" data-filter-empty hidden>${L.noMatches}</div>`
    : "";

  // A swap of the table that failed (rapid:error on the region): the
  // message and a retry, shown by data-table.js. Hidden until then.
  // A failed swap's notice, drawn once here: data-table.js clones it in
  // above the rows on `rapid:error` and takes it out on the next swap.
  const errorBox = html`
    <template data-table-error-template>
      <div class="data-table__error" role="alert"
        data-table-error><span class="data-table__error-text">${L.error}</span><button type="button"
          class="btn btn--sm data-table__retry" data-table-retry>${L.retry}</button></div>
    </template>
  `;

  // The bulk bar lives inside the scroll box, sticky over the header row,
  // so it never takes up flow space: rows stay put when a selection starts.
  // A capped box scrolls, so it is focusable: the keyboard can scroll it.
  // With pinEnd, data-table.js takes the tab stop away while it fits.
  const region = html`
    <div
      class="${scrollCls}"
      ${renderAttrs({
        tabindex: named ? "0" : undefined,
        role: named ? "group" : undefined,
        "aria-label": named ? tableName ?? props.title ?? L.scroll : undefined,
      })}>${filterForm}${bulkForm}${sortBy(props, swapTarget, L)}<table class="data-table__table"${renderAttrs({
        "aria-labelledby": tableName ? undefined : titleId,
        "aria-label": tableName,
      })}><thead>${head}${filterRow}</thead>${bodies}${foot}</table>${props
          .rows.length
        ? noMatches
        : html`<div class="data-table__empty">${props.empty ?? L.empty}</div>`}</div>
  `;

  // The Columns menu: a Dropdown at the toolbar's end holding a GET form of
  // checkboxes, one per hideable column, ticked while the column shows. The
  // script applies a tick at once; without it the panel sits open in the
  // toolbar (`data-noscript-open`) and Apply sends the choice to the server.
  const hideableCount = props.columns.filter(hideable).length;
  const columnsMenu = toggle
    ? Dropdown({
      id: `${props.id}-columns`,
      trigger: html`${Icon("columns", { size: 14 })}${L.columns}${Icon("chevronDown", { size: 14 })}`,
      triggerClass: "btn btn--outline btn--sm",
      align: "end",
      searchable: hideableCount > 8,
      labels: { search: L.columnsSearch, searchPlaceholder: L.searchPlaceholder, empty: L.searchEmpty },
      attrs: { class: "data-table__columns" },
      panelAttrs: { "data-noscript-open": "" },
      content: html`
        <form class="data-table__columns-form" id="${props.id}-columns-form" method="get"
          ${renderAttrs({
            action: toggle.action,
            "data-table-columns": `#${props.id}`,
            "data-columns-chosen": chosen ? "" : undefined,
          })}><input type="hidden" name="${toggle.name ?? "cols"}" value="">${hiddenFields(
            toggle.fields,
          )}<ul class="data-table__columns-list">${props.columns.map((col, i) =>
            hideable(col, i)
              ? html`<li data-dropdown-item>${
                Checkbox({
                  name: toggle.name ?? "cols",
                  value: col.key,
                  checked: !isHidden(col, i),
                  label: col.label,
                  attrs: { "data-col-toggle": col.key },
                })
              }</li>`
              : ""
          )}</ul><button type="submit" class="btn btn--sm data-table__columns-apply">${L.columnsApply}</button></form>
      `,
    })
    : "";

  // Rows the server pushes: what data-table.js needs to fetch and place
  // them, and the words it announces them with.
  const live = props.live;
  const liveAttrs: Attrs = live
    ? {
      "data-live-channel": live.channel,
      "data-live-action": live.action,
      "data-live-key": live.key ?? "key",
      "data-live-insert": live.insert ?? "prepend",
      "data-live-max": live.max === undefined ? undefined : String(live.max),
      ...labelAttrs({ liveOne: L.liveAddedOne, liveOther: L.liveAddedOther, liveUpdated: L.liveUpdated }),
    }
    : {};
  // Client-side filters: the words filter.js announces the count in, on
  // the scope it filters (the table root) — only when they are not the
  // English defaults filter.js holds.
  const resultAttrs: Attrs = clientFilters
    ? labelAttrs({ resultsOne: props.labels?.resultsOne, resultsOther: props.labels?.resultsOther })
    : {};
  const rootAttrs = classAttrs(
    "data-table",
    mergeAttrs(props.attrs, {
      id: props.id,
      "data-filter-scope": clientFilters ? "" : undefined,
      "data-row-grow": props.rowGrow ? "" : undefined,
      ...liveAttrs,
      ...resultAttrs,
    }),
    cards && "data-table--cards",
    props.pinEnd && "data-table--pin-end",
    expandable && "data-table--expandable",
    hasFilters && "data-table--filters",
    sectioned && "data-table--groups",
    sectioned && groups?.sticky && "data-table--sticky-groups",
    live && "data-table--live",
    selectable && "data-table--selectable",
    props.density === "compact" && "data-table--compact",
    props.flush && "data-table--flush",
  );
  return html`<div ${rootAttrs}>${
    props.title || props.toolbar || toggle
      ? html`<div class="data-table__toolbar">${
        props.title ? html`<span class="data-table__title" id="${titleId!}">${props.title}</span>` : ""
      }${props.toolbar ?? ""}${columnsMenu}</div>`
      : ""
  }${errorBox}${region}${props.footer ? html`<div class="data-table__footer">${props.footer}</div>` : ""}</div>`;
}
