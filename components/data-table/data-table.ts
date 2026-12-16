import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { ActionStrip, confirmAttrs } from "../action-strip/action-strip.ts";
import { Checkbox } from "../choice/choice.ts";
import { Dropdown, type DropdownLabels } from "../dropdown/dropdown.ts";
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
  /** Accessible name of a row's checkbox; `{key}` is the row key. @default "Select row {key}" */
  selectRow: string;
  /** The row-actions column's heading, for assistive technology. @default "Actions" */
  actions: string;
  /** The bulk bar's count with one row ticked (data-table.js writes it too). @default "1 row selected" */
  countOne: string;
  /** The bulk bar's count otherwise; `{n}` is the number. @default "{n} rows selected" */
  countOther: string;
  /** The bulk bar's offer of every row the server matched (`selectAll`); `{n}` is the total. @default "Select all {n}" */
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
  /** Client-side filters: what shows when no row matches. @default "No matching rows." */
  noMatches: string;
};

/** English defaults of {@link DataTableLabels}. */
export const DATA_TABLE_LABELS: DataTableLabels = {
  selectAllRows: "Select all rows",
  selectRow: "Select row {key}",
  actions: "Actions",
  countOne: "1 row selected",
  countOther: "{n} rows selected",
  selectAll: "Select all {n}",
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
  noMatches: "No matching rows.",
};

export type DataTableColumn<T> = {
  key: string;
  label: string;
  sortable?: boolean;
  /** Right-aligns and applies tabular figures. */
  numeric?: boolean;
  /** Monospace + smaller: use for ids, shas, codes. */
  mono?: boolean;
  /** Sticky first column. Only set this on one column. */
  pinned?: boolean;
  render?: (row: T) => Html | string;
  /**
   * Extra attributes on this column's header cell (`data-*`, `title`…);
   * a `class` merges with the cell's own.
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
  /**
   * The offer, as written (no placeholder is filled). Still honoured, and wins over `labels.selectAll`.
   * @deprecated Use `labels.selectAll` (`"Select all {n}"`).
   */
  label?: string;
  /**
   * The bar's count once taken, as written. Still honoured, and wins over `labels.allSelected`.
   * @deprecated Use `labels.allSelected` (`"All {n} selected"`).
   */
  selectedLabel?: string;
  /**
   * The button once taken. Still honoured, and wins over `labels.clearSelection`.
   * @deprecated Use `labels.clearSelection`.
   */
  clearLabel?: string;
};

/**
 * How the table behaves on a phone: `scroll` (default) keeps the grid and
 * scrolls it sideways, edge fades showing there is more; `cards` re-lays
 * every row out as a card below 768px — each cell labelled with its column
 * heading (`data-label`, CSS only), the first column as the card's title,
 * numbers right-aligned, the checkbox and the actions at the corners.
 */
export type DataTableResponsive = "scroll" | "cards";

/** Row height and padding of a {@link DataTable}: `default` 34px rows, `compact` 28px. */
export type DataTableDensity = "default" | "compact";

export type DataTableProps<T> = {
  /** Required: history push refuses a region with no id. */
  id: string;
  /** Phone layout — see {@link DataTableResponsive}. @default "scroll" */
  responsive?: DataTableResponsive;
  title?: string;
  columns: DataTableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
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
   * Group heading rows: when this returns a label different from the
   * previous row's, a full-width heading row (`.data-table__group`, a
   * `<th scope="colgroup">`) is drawn before the row — days in a click log,
   * sections in a settings list. Rows are drawn in the order given.
   */
  rowGroup?: (row: T) => string | Html | undefined;
  selected?: string[];
  /** Form field name the row checkboxes submit under (default "selected"). */
  selectName?: string;
  sort?: { key: string; dir: "asc" | "desc" };
  /** Sort links are rAPId swaps (`outer` into `#<id>`, history push) —
   * implement with `withQuery()` (§7) so other params survive. */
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
  /** `view.csrfToken`: a hidden CSRF field in the bulk form, for a submit without the runtime (which sends the header). */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Offer every row the server matched, not just this page — see {@link DataTableSelectAll}. */
  selectAll?: DataTableSelectAll;
  /**
   * The bar's count, `{n}` standing for the number. Still honoured, and
   * wins over `labels.countOne` / `labels.countOther`.
   * @deprecated Use `labels.countOne` and `labels.countOther`.
   */
  countLabels?: { one: string; other: string };
  toolbar?: Html;
  footer?: Html;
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
  rowActions?: (row: T) => Html;
  /**
   * Caps the scroll body (sm 240px / md 400px / lg 600px) so the sticky
   * header has something to stick to. A step, not a length: it maps to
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
   * Accessible name of the table's scroll box — a named group with
   * `pinEnd` — when the `title` is not the name it should have.
   * @default `title`, else `labels.scroll` ("Table")
   */
  ariaLabel?: string;
  /**
   * Older name of `ariaLabel`: still honoured, and `ariaLabel` wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  scrollLabel?: string;
  /** Shown instead of the body when `rows` is empty — an `Empty`, or anything. */
  empty?: Html;
  /**
   * Plain-text alternative to `empty`. Still honoured, and wins over `labels.empty`.
   * @deprecated Use `labels.empty`.
   */
  emptyMessage?: string;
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
  /** What a row is called in accessible names (the detail toggle). @default the row key */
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
  attrs?: Attrs;
};

function header<T>(
  col: DataTableColumn<T>,
  /** The sort link's swap target, a selector. */
  tableId: string,
  sort: DataTableProps<T>["sort"],
  buildSortHref: DataTableProps<T>["buildSortHref"],
  colAttrs: Attrs = {},
): Html {
  const { class: extraClass, ...extra } = col.headAttrs ?? {};
  const cls = cx(col.pinned && "data-table__cell--pinned", col.numeric && "data-table__num", extraClass);
  const active = sort?.key === col.key;
  const label = col.label.toUpperCase();

  if (!col.sortable || !buildSortHref) {
    return html`
      <th class="${cls}" ${renderAttrs(mergeAttrs(extra, colAttrs))}>${label}</th>
    `;
  }

  const dir = sort?.dir === "desc" ? "desc" : "asc";
  const next = active && dir === "asc" ? "desc" : "asc";
  const href = buildSortHref(col.key, next);
  return html`
    <th class="${cls}"
      ${renderAttrs(mergeAttrs(
        {
          ...extra,
          "aria-sort": active ? `${dir}ending` : undefined,
        },
        colAttrs,
      ))}><a class="data-table__sort" href="${href}" data-action="${href}" data-target="${tableId}" data-swap="outer" data-push>${label}${active
        ? Icon(dir === "asc" ? "chevronUp" : "chevronDown", { size: 11 })
        : ""}</a></th>
  `;
}

export type RowAction = {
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
  /** The destructive one — rendered last, after a separator, in the danger colour. */
  danger?: boolean;
  /** `display: "icons"`: the icon button's glyph. Without one the item shows its label. */
  icon?: IconName | Html;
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
  /** Accessible name of the kebab and the group when neither `ariaLabel` nor `label` is given. @default "Actions" */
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
   * Accessible name of the kebab and of the group it opens, e.g. "Actions
   * for INV-2048" — say which row. @default `labels.actions`
   */
  ariaLabel?: string;
  /**
   * Older name of `ariaLabel` (it was never visible text): still honoured, and `ariaLabel` wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  label?: string;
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
  const name = props.ariaLabel ?? props.label ?? l.actions;
  if (props.display === "menu") return rowMenu(props, name);
  if (props.display === "icons") {
    return ActionStrip({
      id: `${props.id}-icons`,
      items: props.items,
      ariaLabel: name,
      csrfToken: props.csrfToken,
      csrfField: props.csrfField,
    });
  }
  const stripId = `${props.id}-strip`;
  const plain = props.items.filter((i) => !i.danger);
  const danger = props.items.filter((i) => i.danger);
  const item = (i: RowAction) => rowItem(i, props);
  return html`
    <button type="button" class="btn btn--ghost btn--sm btn--icon" data-row-actions="#${stripId}" aria-expanded="false"
      aria-controls="${stripId}">${Icon("kebab", { size: 16 })}<span class="sr-only">${name}</span></button><div
      class="data-table__row-actions" id="${stripId}" role="group" aria-label="${name}" hidden><div
        class="data-table__row-actions-view"><div class="data-table__row-actions-items">${plain.map(
          item,
        )}${danger.length
          ? html`<span class="data-table__row-actions-sep"></span>${danger.map(item)}`
          : ""}</div><span class="data-table__row-actions-more" data-row-actions-more="start" aria-hidden="true">${Icon(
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
    attrs: { class: "data-table__row-menu-root" },
    content: html`<ul class="data-table__row-menu-list">${plain.map(li)}${
      danger.length ? html`<li class="data-table__row-menu-sep" aria-hidden="true"></li>${danger.map(li)}` : ""
    }</ul>`,
  });
}

/** Stringify a cell without ever printing `[object Object]`. */
function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/** A body cell's attributes: the column's own, with its class merged in. */
function cellOf<T extends Record<string, unknown>>(
  col: DataTableColumn<T>,
  row: T,
  labelled: boolean,
  colAttrs: Attrs = {},
): Html {
  const own = typeof col.cellAttrs === "function" ? col.cellAttrs(row) : col.cellAttrs ?? {};
  const { class: extraClass, ...extra } = own;
  return html`
    <td class="${cx(
      col.pinned && "data-table__cell--pinned",
      col.mono && "data-table__mono",
      col.numeric && "data-table__num",
      extraClass,
    )}" ${renderAttrs(mergeAttrs({ "data-label": labelled ? col.label : undefined, ...extra }, colAttrs))}>${col.render
      ? col.render(row)
      : cell(row[col.key])}</td>
  `;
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
 * `data-open` shows it (the script sets it; without the script every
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
    <tr class="data-table__detail" id="${id}" data-detail-for="${key}" data-filter-follow${renderAttrs({
      "data-open": detail.open ? "" : undefined,
    })}>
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
  // The older one-off props are the last word (`selectAll`'s three are
  // read where the offer is built: they are printed as written).
  const L = resolveLabels(DATA_TABLE_LABELS, props.labels, {
    countOne: props.countLabels?.one,
    countOther: props.countLabels?.other,
    empty: props.emptyMessage,
  });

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
    "data-col": keyed ? col.key : undefined,
    hidden: isHidden(col, i) ? "" : undefined,
  }));
  const shown = colAttrs.filter((attrs) => attrs.hidden === undefined).length;

  // Detail rows. A table none of whose rows has one draws no toggle column.
  const detailId = (key: string) => `${props.id}-detail-${key.replace(/\s/g, "_")}`;
  const details = props.rows.map((row) => {
    const content = props.rowDetail?.(row);
    const action = props.rowDetailAction?.(row) || undefined;
    return content === undefined && action === undefined
      ? undefined
      : { content, action, open: Boolean(props.expanded?.(row)) };
  });
  const expandable = details.some(Boolean);
  // A function replacer: a `$` in a row's name is text, not a pattern.
  const rowLabel = (row: T, key: string) => L.expand.replace("{row}", () => props.rowLabel?.(row) ?? key);
  const selectRow = (key: string) => L.selectRow.replace("{key}", () => key);

  const head = html`<tr>${
    selectable
      ? html`<th class="data-table__select"><input type="checkbox" aria-label="${L.selectAllRows}"${
        renderAttrs({ checked: allSelected ? "" : undefined })
      } data-select-all></th>`
      : ""
  }${expandable ? html`<th class="data-table__expand"><span class="sr-only">${L.expandColumn}</span></th>` : ""}${
    props.columns.map((c, i) => header(c, swapTarget, props.sort, props.buildSortHref, colAttrs[i]))
  }${
    props.rowActions ? html`<th class="data-table__actions"><span class="sr-only">${L.actions}</span></th>` : ""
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
      "aria-label": filter.ariaLabel ?? L.filter.replace("{column}", () => col.label),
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
  let lastGroup: unknown;
  const body = props.rows.map((row, index) => {
    const group = props.rowGroup?.(row);
    const groupKey = group === undefined ? undefined : typeof group === "string" ? group : String(group);
    const heading = group !== undefined && (index === 0 || groupKey !== lastGroup)
      ? html`
        <tr class="data-table__group">
          <th scope="colgroup" colspan="${String(span)}">${group}</th>
        </tr>
      `
      : "";
    lastGroup = groupKey;
    const key = props.rowKey(row);
    const isSelected = selected.has(key) && canSelect(row);
    const own = props.rowAttrs?.(row) ?? {};
    const { class: rowClass, ...rowRest } = own;
    const detail = details[index];
    const rowCls = cx(
      "data-table__row",
      isSelected && "data-table__row--selected",
      detail?.open && "data-table__row--expanded",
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
            class="data-table__select"><input type="checkbox" name="${selectName}" aria-label="${selectRow(key)}"${renderAttrs(
              { checked: isSelected ? "" : undefined, form: bulkFormId },
            )} data-select-row value="${key}"></td>
        `
        : html`<td class="data-table__select"></td>`}${expandCell}${props.columns.map((col, i) =>
          cellOf(col, row, cards, colAttrs[i])
        )}${props.rowActions ? html`<td class="data-table__actions">${props.rowActions(row)}</td>` : ""}</tr>${after}
    `;
  });

  const count = selected.size === 1 ? L.countOne : L.countOther.replace("{n}", fmtCount(selected.size));
  const all = props.selectAll;
  // `{n}` in a label is the total; the older props are text as written.
  const ofAll = (label: string) => label.replace("{n}", () => fmtCount(all?.total ?? 0));
  const offerLabel = all?.label ?? ofAll(L.selectAll);
  const offer = all && all.total > 0
    ? html`
      <span
        class="data-table__bulk-all"><input type="hidden" name="all" value="" data-bulk-all>${Object.entries(
          all.fields ?? {},
        ).map(([name, value]) =>
          html`<input type="hidden" name="${name}" value="${value}">`
        )}<button type="button" class="data-table__bulk-all-button" data-bulk-select-all${renderAttrs({
          "data-total": String(all.total),
          "data-label": offerLabel,
          "data-selected": all.selectedLabel ?? ofAll(L.allSelected),
          "data-clear": all.clearLabel ?? L.clearSelection,
        })} hidden>${offerLabel}</button></span>
    `
    : "";

  const bulk = props.bulkActions && !noneSelectable
    ? html`
      <div class="data-table__bulk" ${selected.size ? "" : html`
        hidden
      `}
        data-bulk-bar><span class="data-table__bulk-count" data-bulk-count${renderAttrs({
          // What data-table.js writes as rows are ticked: only wording
          // that is not its own default needs to travel.
          "data-one": props.countLabels?.one ?? props.labels?.countOne,
          "data-other": props.countLabels?.other ?? props.labels?.countOther,
        })}>${count}</span>${offer}<span class="data-table__bulk-sep"></span>${props.bulkActions}</div>
    `
    : "";

  const scrollCls = cx("data-table__scroll", props.maxHeight && `data-table__scroll--${props.maxHeight}`);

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

  // The bulk bar lives inside the scroll box, sticky over the header row,
  // so it never takes up flow space: rows stay put when a selection starts.
  // A capped box scrolls, so it is focusable: the keyboard can scroll it.
  // With pinEnd, data-table.js takes the tab stop away while it fits.
  const region = html`
    <div
      class="${scrollCls}"
      ${renderAttrs({
        tabindex: props.maxHeight || props.pinEnd ? "0" : undefined,
        role: props.pinEnd ? "group" : undefined,
        "aria-label": props.pinEnd ? props.ariaLabel ?? props.scrollLabel ?? props.title ?? L.scroll : undefined,
      })}>${filterForm}${bulkForm}<table class="data-table__table"><thead>${head}${filterRow}</thead><tbody>${props.rows
          .length
        ? body
        : ""}</tbody></table>${props.rows.length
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

  const rootAttrs = classAttrs(
    "data-table",
    mergeAttrs(props.attrs, { id: props.id, "data-filter-scope": clientFilters ? "" : undefined }),
    cards && "data-table--cards",
    props.pinEnd && "data-table--pin-end",
    expandable && "data-table--expandable",
    hasFilters && "data-table--filters",
    props.density === "compact" && "data-table--compact",
    props.flush && "data-table--flush",
  );
  return html`<div ${rootAttrs}>${
    props.title || props.toolbar || toggle
      ? html`<div class="data-table__toolbar">${
        props.title ? html`<span class="data-table__title">${props.title}</span>` : ""
      }${props.toolbar ?? ""}${columnsMenu}</div>`
      : ""
  }${region}${props.footer ? html`<div class="data-table__footer">${props.footer}</div>` : ""}</div>`;
}
