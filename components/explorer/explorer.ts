import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { ActionStripCollapse } from "../action-strip/action-strip.ts";
import { Breadcrumb, type BreadcrumbItem } from "../breadcrumb/breadcrumb.ts";
import { Button, CopyButton } from "../button/button.ts";
import {
  DataTable,
  type DataTableColumn,
  type DataTableLabels,
  type DataTableSelectAll,
  type RowAction,
  RowActions,
} from "../data-table/data-table.ts";
import { Empty } from "../empty/empty.ts";
import { Input, InputIcon } from "../input/input.ts";
import { SplitPane } from "../split-pane/split-pane.ts";
import { Tree, type TreeNode } from "../tree/tree.ts";

/** The words an `Explorer` prints of its own. */
export type ExplorerLabels = {
  /** Heading of the name column. @default "Name" */
  name: string;
  /** Accessible name of the list / grid switch. @default "View" */
  view: string;
  /** The list option of the switch. @default "List" */
  list: string;
  /** The grid option of the switch. @default "Grid" */
  grid: string;
  /** Accessible name of the search box. @default "Search" */
  search: string;
  /** Placeholder of the search box. @default "Search…" */
  searchPlaceholder: string;
  /** Accessible name of the folder panel's tree. @default "Folders" */
  folders: string;
  /** Accessible name of the folder panel's divider. @default "Resize the folder panel" */
  resize: string;
  /** Accessible name of a row's ⋮ menu; `{name}` is the row's label. @default "Actions for {name}" */
  actions: string;
  /** Shown when a client-side search matches nothing. @default "Nothing matches your search." */
  noMatches: string;
  /** The phone folder picker's caption, before the current folder. @default "Folder" */
  folder: string;
};

export const EXPLORER_LABELS: ExplorerLabels = {
  name: "Name",
  view: "View",
  list: "List",
  grid: "Grid",
  search: "Search",
  searchPlaceholder: "Search…",
  folders: "Folders",
  resize: "Resize the folder panel",
  actions: "Actions for {name}",
  noMatches: "Nothing matches your search.",
  folder: "Folder",
};

/** What a row is: a folder opens into another listing, an item is the thing itself. */
export type ExplorerKind = "folder" | "item";

/** How the listing is laid out: rows of columns, or tiles. */
export type ExplorerView = "list" | "grid";

/**
 * What the folder panel becomes below 768px, where there is no room beside
 * the listing: `picker` (a disclosure listing every folder as a link,
 * indented by depth) or `hidden` (the breadcrumb alone says where you are).
 */
export type ExplorerTreePhone = "picker" | "hidden";

/** Where a long name may break: between any two letters, or only between words. */
export type ExplorerWrap = "anywhere" | "word";

/**
 * How a row's ⋮ actions open. `menu`: a dropdown, everywhere. `strip`: the
 * in-row strip (`RowActions`' default) in a list from 768px, which grows
 * over the row's values. `icons`: the `menu` items as icon buttons
 * (`RowActions` `icons`, each item's `icon`) in a list from 768px, beside
 * the quick actions — fold them behind a ⋮ with `actionsCollapse`. A tile
 * and a phone card keep the menu in both, since a strip spans a table row.
 */
export type ExplorerActionsDisplay = "menu" | "strip" | "icons";

/** The tint of a row's icon square. */
export type ExplorerTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

/**
 * One row. Extend it with whatever your columns read
 * (`type Link = ExplorerItem & { clicks: number }`).
 */
export type ExplorerItem = {
  kind: ExplorerKind;
  /** Unique within the listing: the row key, the checkbox value, part of ids. */
  id: string;
  /**
   * The name, the first column, as plain text. It also names the row's ⋮
   * menu, its checkbox and the folder picker, so it stays text even when
   * `labelHtml` draws the name.
   */
  label: string;
  /**
   * The name as drawn, in place of `label`: trusted markup with the same
   * text, such as a short link with a `<wbr>` after the host
   * (`go.example.com/<wbr>q3-launch`) so a narrow column breaks there.
   * Accessible names keep using `label`.
   */
  labelHtml?: Html;
  /** Where the name goes: a folder's listing, an item's own page. */
  href?: string;
  /**
   * An item opens this `Sheet` (its id) instead of a page: the name becomes
   * a `[data-sheet-open]` button. The caller renders the sheet.
   */
  sheet?: string;
  /** The leading icon: any `Html` (an `Icon`, a favicon `<img>`). Default: a folder or a file. */
  icon?: Html;
  /** The icon square's tint. Default: `accent` for a folder, `neutral` for an item. */
  tone?: ExplorerTone;
  /** A second line under the name in list view (a short link above its destination). */
  sub?: string | Html;
  /** Small marks after the name: starred, shared, locked, a status. */
  marks?: Html;
};

export type ExplorerColumn<T> = {
  key: string;
  label: string;
  sortable?: boolean;
  /** Right-aligned, tabular figures. */
  numeric?: boolean;
  /** Monospace. */
  mono?: boolean;
  /**
   * The cell. It gets the whole row, so a column can show different things
   * for a folder and an item (a folder's link count, a link's clicks).
   * Default: the row's `key` property as text.
   */
  cell?: (row: T) => Html | string;
  /** Also shown on a grid tile, under the name (a size, a click count). */
  tile?: boolean;
  /** Attributes on the column heading; a `class` merges. */
  headAttrs?: Attrs;
  /** Attributes on every cell of the column; a `class` merges. */
  cellAttrs?: Attrs | ((row: T) => Attrs);
};

/**
 * An action shown on the row itself, as an icon button: the thing people
 * do most (copy a short link, show its QR code, open it). It is also put
 * at the top of the row's ⋮ menu unless `menu: false`, so the grid view,
 * a phone and the right-click menu still have it.
 */
export type ExplorerQuickAction = {
  /** The button's accessible name and tooltip, and the menu item's text. */
  label: string;
  icon: IconName | Html;
  /** A link (Open). */
  href?: string;
  /** Copy this value to the clipboard (shared/js/copy.js). */
  copy?: string;
  /** Any other button: its behaviour comes from attributes (`data-sheet-open`, `data-modal-open`). */
  attrs?: Attrs;
  /** Also in the ⋮ menu. @default true */
  menu?: boolean;
};

export type ExplorerActions = {
  /** Icon buttons on the row (list view, from 768px). */
  quick?: ExplorerQuickAction[];
  /** The ⋮ menu, after the quick actions; the right-click menu is this same menu. */
  menu?: RowAction[];
};

export type ExplorerTree = {
  /** The folders. Mark the open one `selected`; give a node a `badge` for a count or a lock. */
  nodes: TreeNode[];
  /** Under the tree: a "New folder" link, a usage meter, a plan limit, Trash. */
  footer?: Html;
  /** The panel's share of the width, in percent. @default 24 */
  initial?: number;
  /** @default 16 */
  min?: number;
  /** @default 40 */
  max?: number;
  /** Remember a dragged width under this `localStorage` key. */
  storageKey?: string;
  /** Below 768px. @default "picker" */
  phone?: ExplorerTreePhone;
};

/**
 * A search the server runs: a GET form (`<action>?<name>=…`) that works
 * without script and, with rAPId's runtime, swaps the explorer in place
 * and pushes the URL.
 */
export type ExplorerSearch = {
  action: string;
  /** The query parameter. @default "q" */
  name?: string;
  /** The current search, so a reload shows it. */
  value?: string;
  /** Other parameters to keep (the view, a status filter), as hidden fields. */
  fields?: Readonly<Record<string, string>>;
};

export type ExplorerSelection<T extends ExplorerItem = ExplorerItem> = {
  /** The POST target of the bulk bar's buttons (each a submit with `name="op"`). */
  action: string;
  /** The bulk bar's buttons. */
  actions: Html;
  /** The checkboxes' name. @default "selected" */
  name?: string;
  /** Row ids rendered checked (a reply after a failed bulk action). */
  selected?: string[];
  /** "Select all N matching": the filters it applies to travel as `fields`. */
  selectAll?: DataTableSelectAll;
  /** Which rows carry a checkbox (bulk actions for links only, not folders). Every row when unset. */
  rowSelectable?: (row: T) => boolean;
  /**
   * The bulk form's CSRF field.
   * @deprecated Set `csrfToken` on the Explorer, which the row menus' `post` items need as well. Still honoured, and wins.
   */
  csrfToken?: string;
  /** @deprecated Set `csrfField` on the Explorer. Still honoured, and wins. */
  csrfField?: string;
};

export type ExplorerProps<T extends ExplorerItem> = {
  /** Required and stable: every id inside derives from it, and a swap targets `#<id>`. */
  id: string;
  /** The listing's accessible name ("Links in Campaigns"). */
  ariaLabel: string;
  items: T[];
  /** The columns after the name. Leave out any the viewer may not see: a column is never shown empty. */
  columns?: ExplorerColumn<T>[];
  /** The name column: its heading and whether it sorts. */
  name?: { label?: string; sortable?: boolean };
  /** The current sort, and the URL of each sort (a server sort, like `DataTable`). */
  sort?: { key: string; dir: "asc" | "desc" };
  buildSortHref?: (key: string, dir: "asc" | "desc") => string;
  /** A folder panel beside the listing (hidden below 768px). Leave it out for none. */
  tree?: ExplorerTree;
  /** Where the listing is, as a breadcrumb at the start of its top row. Leave it out for none. */
  path?: BreadcrumbItem[];
  /** `true` filters the rows on the page as you type; an object is a server search. Leave it out for none. */
  search?: boolean | ExplorerSearch;
  /** The view it renders in. @default "list" */
  view?: ExplorerView;
  /**
   * The URL of each view, which makes the switch two links (`?show=grid`):
   * the choice survives a reload, and works without script. Without it the
   * switch flips the view on the page and is hidden without script.
   */
  viewHref?: (view: ExplorerView) => string;
  /** The list / grid switch. @default true */
  switcher?: boolean;
  /** More controls in the top row, before the switch: status segments, filter pickers. */
  toolbar?: Html;
  /** A full-width strip under the top row, above the rows (the open folder's settings). */
  above?: Html;
  /** Row checkboxes and a bulk bar. */
  selection?: ExplorerSelection<T>;
  /** Each row's quick actions and ⋮ menu. */
  actions?: (row: T) => ExplorerActions;
  /** Right-clicking a row (or Shift+F10 in it) opens its ⋮ menu. @default true when there are actions */
  contextMenu?: boolean;
  /** Extra content on a grid tile, under the name (a badge, a preview). */
  tile?: (row: T) => Html;
  /** Text at the end of the listing ("2 folders · 7 links"). */
  footer?: string | Html;
  /** A `Pagination` (or `LoadMore`) at the end of the listing. */
  pagination?: Html;
  /** What an empty folder shows (an `Empty`). */
  empty?: Html;
  /**
   * Where a long name may break. `"anywhere"` breaks between any two letters
   * when it must, so the column can always narrow; `"word"` breaks only at
   * spaces, hyphens and `<wbr>`s, and a longer word widens the column (the
   * table scrolls sideways if it has to). @default "anywhere"
   */
  wrap?: ExplorerWrap;
  /** How a row's ⋮ actions open. @default "menu" */
  actionsDisplay?: ExplorerActionsDisplay;
  /**
   * `actionsDisplay: "icons"`: fold each row's icons behind one ⋮ that
   * slides them out over the row — see `ActionStripCollapse`. A right-click
   * or Shift+F10 on the row expands the folded strip, focus on its first icon.
   */
  actionsCollapse?: boolean | ActionStripCollapse;
  /**
   * `view.csrfToken`: the hidden CSRF field of the bulk form and of every
   * row menu item that `post`s, for a submit without the runtime (which
   * sends the header instead).
   */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  labels?: Partial<ExplorerLabels>;
  /** Words of the underlying `DataTable` (the bulk bar's count, "Select all"). */
  tableLabels?: Partial<DataTableLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const TONES: Record<ExplorerKind, ExplorerTone> = { folder: "accent", item: "neutral" };

/** The icon square, tinted. Exported for a tile or a sheet that shows the same icon. */
export function ExplorerIcon(icon: IconName | Html, tone: ExplorerTone = "neutral"): Html {
  return html`<span class="explorer__icon explorer__icon--${tone}" aria-hidden="true">${
    typeof icon === "string" ? Icon(icon, { size: 18 }) : icon
  }</span>`;
}

function nameCell<T extends ExplorerItem>(row: T, tile: ExplorerProps<T>["tile"]): Html {
  const text = html`<span class="explorer__label">${row.labelHtml ?? row.label}</span>`;
  const open = row.kind === "item" && row.sheet
    ? html`<button type="button" class="explorer__open" data-sheet-open="#${row.sheet}">${text}</button>`
    : row.href
    ? html`<a class="explorer__open" href="${row.href}">${text}</a>`
    : html`<span class="explorer__open">${text}</span>`;
  return html`
    <span
      class="explorer__name">${ExplorerIcon(
        row.icon ?? (row.kind === "folder" ? "folder" : "file"),
        row.tone ?? TONES[row.kind],
      )}<span class="explorer__text"><span class="explorer__title">${open}${row.marks
        ? html`<span class="explorer__marks">${row.marks}</span>`
        : ""}</span>${row.sub ? html`<span class="explorer__sub">${row.sub}</span>` : ""}${tile
        ? html`<span class="explorer__tile">${tile(row)}</span>`
        : ""}</span></span>
  `;
}

/** Every node in document order, with its depth. */
function flatten(nodes: TreeNode[], depth = 0, out: { node: TreeNode; depth: number }[] = []) {
  for (const node of nodes) {
    out.push({ node, depth });
    if (node.children?.length) flatten(node.children, depth + 1, out);
  }
  return out;
}

/**
 * The folder panel on a phone: a `<details>` whose summary names the
 * current folder and whose list is every node as a link, indented by depth
 * (five levels, deeper ones stay at the fifth), the current one marked.
 * Links and a native disclosure, so it works without script.
 */
function folderPicker(tree: ExplorerTree, l: ExplorerLabels): Html {
  const flat = flatten(tree.nodes);
  const current = flat.find(({ node }) => node.selected)?.node;
  return html`
    <details class="explorer__picker">
      <summary class="explorer__picker-trigger"><span
        class="explorer__picker-caption">${l.folder}</span><span class="explorer__picker-current">${current
          ? current.label
          : l.folders}</span>${Icon("chevronDown", { size: 14 })}</summary>
      <ul class="explorer__picker-list" aria-label="${l.folders}">${flat.map(({ node, depth }) => {
        const inner = html`
          ${node.icon ? html`<span class="explorer__pick-icon">${node.icon}</span>` : ""}<span
            class="explorer__pick-text">${node.label}</span>${node.badge !== undefined && node.badge !== ""
              ? html`<span class="explorer__pick-badge">${node.badge}</span>`
              : ""}
        `;
        return html`<li class="explorer__pick explorer__pick--l${Math.min(depth, 5)}">${
          node.href
            ? html`<a${
              classAttrs("explorer__pick-link", {
                href: node.href,
                "aria-current": node.selected ? "page" : undefined,
              })
            }>${inner}</a>`
            : html`<span class="explorer__pick-link explorer__pick-link--group">${inner}</span>`
        }</li>`;
      })}</ul>
    </details>
  `;
}

function quickButton(action: ExplorerQuickAction): Html {
  const icon = typeof action.icon === "string" ? Icon(action.icon, { size: 15 }) : action.icon;
  if (action.copy !== undefined) {
    return CopyButton({
      value: action.copy,
      label: false,
      icon,
      ariaLabel: action.label,
      attrs: mergeAttrs(action.attrs, { title: action.label }),
    });
  }
  return Button({
    href: action.href,
    iconOnly: true,
    variant: "ghost",
    size: "sm",
    label: icon,
    attrs: mergeAttrs(action.attrs, { "aria-label": action.label, title: action.label }),
  });
}

/** A quick action as a ⋮ menu item: the same link, copy or attributes. */
function menuItem(action: ExplorerQuickAction): RowAction {
  if (action.copy !== undefined) return { label: action.label, attrs: { ...action.attrs, "data-copy": action.copy } };
  return { label: action.label, href: action.href, attrs: action.attrs };
}

function viewSwitch<T extends ExplorerItem>(props: ExplorerProps<T>, view: ExplorerView, l: ExplorerLabels): Html {
  const option = (value: ExplorerView, icon: IconName, label: string) => {
    const on = value === view;
    const inner = html`${Icon(icon, { size: 15 })}<span class="sr-only">${label}</span>`;
    return props.viewHref
      ? html`<a${
        classAttrs("explorer__view", {
          href: props.viewHref(value),
          title: label,
          "aria-current": on ? "true" : undefined,
          "data-action": props.viewHref(value),
          "data-target": `#${props.id}`,
          "data-swap": "outer",
          "data-push": "",
        })
      }>${inner}</a>`
      : html`
        <button type="button" ${classAttrs("explorer__view", {
          title: label,
          "aria-pressed": on ? "true" : "false",
          "data-explorer-view": value,
        })}>${inner}</button>
      `;
  };
  return html`<div${
    classAttrs(cx("explorer__views", !props.viewHref && "js-only"), {
      role: "group",
      "aria-label": l.view,
    })
  }>${option("list", "list", l.list)}${option("grid", "dashboard", l.grid)}</div>`;
}

function searchBox<T extends ExplorerItem>(props: ExplorerProps<T>, l: ExplorerLabels): Html {
  const field = (attrs: Attrs, name?: string, value?: string) =>
    InputIcon({
      icon: Icon("search", { size: 16 }),
      control: Input({
        type: "search",
        name,
        value,
        placeholder: l.searchPlaceholder,
        attrs: { "aria-label": l.search, ...attrs },
      }),
    });
  const search = props.search;
  if (!search) return html``;
  if (search === true) return html`<div class="explorer__search">${field({ "data-table-search": "" })}</div>`;
  return html`<form${
    classAttrs("explorer__search", {
      method: "get",
      action: search.action,
      role: "search",
      "data-action": search.action,
      "data-method": "get",
      "data-target": `#${props.id}`,
      "data-swap": "outer",
      "data-push": "",
    })
  }>${
    Object.entries(search.fields ?? {}).map(([name, value]) =>
      html`<input type="hidden" ${renderAttrs({ name, value })}>`
    )
  }${field({}, search.name ?? "q", search.value)}</form>`;
}

/**
 * A browser for folders of things — files, links, media, documents. The
 * listing is one `DataTable` in both views: grid lays the same rows out as
 * tiles, so selection with its bulk bar, sorting, the ⋮ menu and the
 * right-click menu work the same in each. Everything around it is
 * optional: a folder panel (`tree`), a breadcrumb (`path`), a search, the
 * list / grid switch, a slot in the top row (`toolbar`) and one under it
 * (`above`).
 *
 * Server first: folder names are links, sorting and the view switch are
 * links (`buildSortHref`, `viewHref`), a server `search` is a GET form, the
 * bulk bar posts, and every one of them swaps the explorer in place under
 * rAPId's runtime. explorer.js adds only the client view switch and the
 * right-click menu.
 */
export function Explorer<T extends ExplorerItem>(props: ExplorerProps<T>): Html {
  const l = resolveLabels(EXPLORER_LABELS, props.labels);
  const view = props.view ?? "list";
  const name = props.name ?? {};
  const contextMenu = props.contextMenu ?? Boolean(props.actions);

  const columns: DataTableColumn<T>[] = [
    {
      key: "name",
      label: name.label ?? l.name,
      sortable: name.sortable,
      render: (row) => nameCell(row, props.tile),
      cellAttrs: { class: "explorer__name-cell" },
    },
    ...(props.columns ?? []).map((column): DataTableColumn<T> => ({
      key: column.key,
      label: column.label,
      sortable: column.sortable,
      numeric: column.numeric,
      mono: column.mono,
      headAttrs: column.headAttrs,
      render: column.cell ?? ((row) => String((row as Record<string, unknown>)[column.key] ?? "")),
      cellAttrs: (row) => {
        const own = typeof column.cellAttrs === "function" ? column.cellAttrs(row) : column.cellAttrs;
        return mergeAttrs(own, { class: cx("explorer__cell", column.tile && "explorer__cell--tile", own?.class) });
      },
    })),
  ];

  const picker = props.tree && props.tree.phone !== "hidden" ? folderPicker(props.tree, l) : undefined;
  const top = picker || props.path || props.search || props.toolbar || props.switcher !== false
    ? html`${picker ?? ""}${
      props.path ? html`<div class="explorer__path">${Breadcrumb({ items: props.path, collapse: true })}</div>` : ""
    }${searchBox(props, l)}${props.toolbar ?? ""}${
      props.switcher !== false ? html`<div class="explorer__end">${viewSwitch(props, view, l)}</div>` : ""
    }${props.above ? html`<div class="explorer__above">${props.above}</div>` : ""}`
    : props.above
    ? html`<div class="explorer__above">${props.above}</div>`
    : undefined;

  const end = props.footer || props.pagination
    ? html`<div class="explorer__footer">${
      props.footer ? html`<span class="explorer__summary">${props.footer}</span>` : ""
    }${props.pagination ?? ""}</div>`
    : undefined;

  const actions = props.actions;
  const strip = props.actionsDisplay === "strip";
  const icons = props.actionsDisplay === "icons";
  // The menu always (tiles, phones, right-click); with "strip" or "icons"
  // the strip beside it, and CSS shows the one the view and the width call
  // for. The icons strip holds the menu's own items: the quick actions are
  // already on show beside it.
  const rowMenus = (id: string, ariaLabel: string, items: RowAction[], own: RowAction[]) => {
    const shared = { id, ariaLabel, items, csrfToken: props.csrfToken, csrfField: props.csrfField };
    const menu = RowActions({ ...shared, display: "menu" });
    const beside = strip
      ? RowActions({ ...shared, display: "strip" })
      : icons && own.length
      ? RowActions({ ...shared, items: own, display: "icons", collapse: props.actionsCollapse })
      : undefined;
    return beside
      ? html`
        <span class="explorer__strip">${beside}</span><span
          class="explorer__menu">${menu}</span>
      `
      : menu;
  };
  const selection = props.selection;
  const listing = html`<div class="explorer__panel">${
    DataTable<T>({
      id: `${props.id}-table`,
      ariaLabel: props.ariaLabel,
      responsive: "cards",
      columns,
      rows: props.items,
      rowKey: (row) => row.id,
      rowLabel: (row) => row.label,
      rowAttrs: (row) => ({ "data-explorer-kind": row.kind }),
      sort: props.sort,
      buildSortHref: props.buildSortHref,
      selectable: Boolean(selection),
      selectName: selection?.name,
      selected: selection?.selected,
      bulkAction: selection?.action,
      bulkActions: selection?.actions,
      selectAll: selection?.selectAll,
      rowSelectable: selection?.rowSelectable,
      // The table swaps the whole explorer: the server cannot tell which
      // region asked, and answers with the explorer.
      swapTarget: `#${props.id}`,
      csrfToken: selection?.csrfToken ?? props.csrfToken,
      csrfField: selection?.csrfField ?? props.csrfField,
      rowActions: actions
        ? (row) => {
          const { quick = [], menu = [] } = actions(row);
          const items = [...quick.filter((action) => action.menu !== false).map(menuItem), ...menu];
          return html`<div class="explorer__actions">${
            quick.length ? html`<span class="explorer__quick">${quick.map(quickButton)}</span>` : ""
          }${
            items.length
              ? rowMenus(`${props.id}-act-${row.id}`, l.actions.replace("{name}", row.label), items, menu)
              : ""
          }</div>`;
        }
        : undefined,
      toolbar: top,
      footer: end,
      empty: props.empty,
      labels: props.tableLabels,
    })
  }${
    props.search === true
      ? html`<div class="explorer__no-match" data-filter-empty hidden>${
        Empty({ variant: "inline", icon: "search", title: l.noMatches })
      }</div>`
      : ""
  }</div>`;

  const tree = props.tree;
  return html`<div${
    classAttrs(
      cx(
        "explorer",
        !tree && "explorer--flat",
        strip && "explorer--strip",
        icons && "explorer--icons",
        props.wrap === "word" && "explorer--wrap-word",
      ),
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-view": view,
        "data-explorer": "",
        "data-filter-scope": props.search === true ? "" : undefined,
        "data-explorer-context": contextMenu ? "" : undefined,
      }),
    )
  }>${
    tree
      ? SplitPane({
        id: `${props.id}-split`,
        initial: tree.initial ?? 24,
        min: tree.min ?? 16,
        max: tree.max ?? 40,
        storageKey: tree.storageKey,
        labels: { separator: l.resize },
        start: html`<div class="explorer__nav">${
          Tree({ id: `${props.id}-tree`, ariaLabel: l.folders, items: tree.nodes })
        }${tree.footer ? html`<div class="explorer__nav-footer">${tree.footer}</div>` : ""}</div>`,
        end: listing,
      })
      : listing
  }</div>`;
}
