# Components: Data

Tables, figures and the states between them. Charts have [a guide of their own](./UI-Charts.md). Part of
[Components](./UI-Components.md#data), which lists every component and says what they have in common.

---

## Tables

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

Over a table with group headings (`rowGroup`, `groups`) a heading is never matched or counted: it and its subtotal hide
while none of the group's rows matches. A folded group stays folded, its heading shows while a row in it matches, and
unfolding it shows the rows that do. A subtotal and the table's totals keep the server's figures. Rows a swap or a push
brings into a scope that has been filtered are filtered as they land.

The same scope filters anything that is not a table: mark each entry `data-filter-item` (a `CardGrid`'s cards carry it
already, and a card that is filtered out is unticked). Wrap a set of entries and their heading (an FAQ section) in
`data-filter-group`: the group is hidden while none of its entries matches and comes back as soon as one does. The
announced count is still the number of entries.

**Long text.** Cells do not wrap, so one long value (a URL, a description) widens the whole table. Mark that column
`fill: true`: from 768px it takes the row's spare width and cuts its text short with an ellipsis, and a plain string
value carries the whole text as the cell's `title` (with `render`, pass a `title` through `cellAttrs`). Use one fill
column per table. Below 768px it is a plain column again (the table scrolls sideways or turns into cards). A theme puts
a shadow on the frame with `--data-table-shadow` (default `none`).

A text that must be read whole (a note, a reason) gets `wrap: true` instead: it wraps in lines of at most
`--data-table-wrap-max-width` (28rem), in a column of at least `--data-table-wrap-min-width` (14rem). `wrap` and `fill`
together take the spare width and wrap in it. A cell that holds two lines keeps `--data-table-cell-padding-block` above
and below them; a one-line row is as tall without it.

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

A column hidden at some widths carries its class in both `headAttrs` and `cellAttrs`
(`headAttrs: { class: "hide-md" }, cellAttrs: { class: "hide-md" }`), and the totals and subtotal rows hide its figure
with it, so every total stays under its heading. They know the kit's `hide-*` classes, not one of your own.

**A row that grows into its page.** `rowGrow: true` with `rowHref`: the row becomes the card of the page it opens, its
link the heading there, and Back shrinks it into the row again. These are two real pages, so the browser does it between
them, and both opt in with one line in your own stylesheet (the kit never ships it, since it is for the whole page):

```css
@view-transition {
  navigation: auto;
  types: ui-grow;
}
```

Serve that stylesheet so the browser may cache it (`view.asset()` does): the page being opened must know the line before
its first frame. When it still has to be fetched, the browser may drop the transition and just open the page.

The page it opens marks its parts with `effectAttrs({ grow: "record" })` on the card, `"title"` on the heading and
`"status"` on a status, each once; a status in the list's rows carries `"status"` too. Leave `types` out and pages only
cross-fade. A browser without page transitions, and one asked for reduced motion, just opens the page.

**Row header.** `rowHeader: true` on the column that names a row makes its cells `<th scope="row">`, so a screen reader
says the name while moving down another column. It looks the same. An `Explorer`'s name column has it.

**On a phone.** The cards take the place of the header row, so a table with sortable columns gets a "Sort by" `Select`
above them: each sortable column, ascending and descending, going to the same `buildSortHref` URLs the header links use
(which are out of the tab order while hidden). Without the script it is a disclosure of the same URLs as links. With
`responsive: "cards"` a selectable table keeps a visible "Select all rows" above the cards, every checkbox has a 40px
touch target, a selected card is tinted, values start at the same line, and a card without a checkbox starts its title
where the labels do. The first cell is the card's title: its name is semibold, and a second line in it (`text-muted`,
`text-subtle`, `<small>`) keeps the regular weight. The table's own frame goes, so the cards are not a box inside a box:
they line up with the column, and the toolbar and footer are plain rows. A flush table, a table in a flush `Card` body
and a table in an `Explorer` keep their inset, because there something else is the frame. In scroll mode below 576px the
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
takes its detail with it, and a detail is never matched or counted. A control of your own outside the table does the
same: put both in one `data-filter-scope`, mark the column `filterable: true` and the control
`data-table-filter data-filter-col="status"`. A control whose column no row carries is ignored, with one warning in the
console. On a page without the script this filter row is not shown, since nothing there could run it.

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
client-side filter hides a group, heading and subtotal with it, while none of its rows matches.

**Tiny charts.** `chart: { type: "bar" }` on a numeric column draws the value as a bar against the column's largest (or
`max`), with the number beside it; `chart: { type: "bars" }` draws a short series (`week: [3, 5, 4, 8]`) as tiny columns
and writes the series out for screen readers (`labels.chartSeries`). Every figure beside a bar takes the width of the
column's longest one (up to 16 characters), so the bars start on one line. Both are SVG sized by their own attributes —
no inline style — retuned through `--data-table-chart-*` / `--data-table-bars-*`, mirrored in a right-to-left page and
drawn in system colours in a Windows contrast theme.

**Cells edited in place.** `edit: { action: (row) => url }` makes a column's cells `InlineEdit`s: each is a small form
of its own (the row checkboxes join the bulk form by `form=`, so nothing nests) that posts `name` (the column's key by
default) and swaps the reply in place. Enter or a click on the value edits, so does F2 anywhere in the cell, Escape
cancels. The route answers with `DataTableCellEditor(props, columnKey, row)` — the saved value — or with
`{ error, value }` to come back open with the message; `editable(row)` leaves some cells read-only, `editLabels` words
the editor.

**Rows the server pushes.** `live: { channel, action }` asks rAPId's live bridge for the channel (never a socket of its
own). Each `rapid:push` on it fills `action`'s `{field}`s from the push and fetches the row the server renders —
`DataTableRows(props, [row])`, the same cells the table draws; the script never builds markup. Give `props` the page's
`rows`: a `bar` column's full length and the room for its longest figure are worked out from them, and with the pushed
row alone its bar is measured against itself and may start off the others' line. A row already showing with the pushed
key (`key`, default `"key"`) is replaced in place, a new one lands at the start (`insert: "append"` for the end), `max`
drops the oldest. Every row that arrives — by a push, or by any swap that replaces a row — glows for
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
  selectable: true, // the selection props are DataTable's
  bulkAction: "/links/bulk",
  bulkActions: bulkButtons,
  selectAll: { total, fields: filters },
  rowSelectable: (row) => row.kind === "item", // folders get no checkbox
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
rows out as tiles, so selection, the bulk bar, sorting and the ⋮ menu work in each. Tiles have no header row, so "Select
all rows" and a "Sort by" `Select` stand above them. A column marked `tile` shows under the name on a tile. Every part
around it is optional, and a viewer who may not see a column simply gets columns without it.

It is server first: folder names, sort and the view switch are links, a server `search` is a GET form, the bulk bar
posts, and under rAPId's runtime each swaps `#<id>` in place and pushes the URL (the table's own sort links and bulk
form too, so the server answers every swap with the whole explorer), so a reload shows the same state. With
`search: true` and no `viewHref` it works on the page instead (the rows it holds; hidden without script for the switch).
A quick action is an icon button on the row and the first item of its ⋮ menu (a dropdown; with `actionsDisplay: "strip"`
the in-row strip in a list from 768px, a tile and a phone card keeping the dropdown; with `actionsDisplay: "icons"` the
menu's own items as icon buttons beside the quick actions, which `actionsCollapse` folds behind a ⋮, and the ⋮ of a tile
or a phone card opens the page's `ActionSheet` when it has one, as in a `DataTable`); right-clicking a row, or Shift+F10
in it, opens that same menu, or expands the folded strip with focus on its first icon. An item with `sheet` opens that
`Sheet` instead of a page. A row's `label` is plain text and names its menu and checkbox; `labelHtml` draws the name
instead when it needs markup, such as a short link with a `<wbr>` after the host, and `wrap: "word"` keeps a narrow
column from breaking a name inside a word. Below 768px quick actions move into the menu and list rows become cards.

The folder panel takes `tree.initial` percent of the explorer but never less than `--explorer-tree-min` (14rem), and
`tree.search` puts a search box above the folders ([Tree](./UI-Components-Navigation.md#tree)'s `search`). Below 768px,
and in an explorer narrower than 40rem on any screen (beside a sidebar, in a pane), it becomes a folder picker: a
`<details>` listing every folder as a link, indented by depth, the current one marked, badges kept, so it works without
script (`tree.phone: "hidden"` leaves the breadcrumb alone). An explorer with a folder panel is a CSS size container, so
it fills the width it is given; in a flex row, let it grow. `ExplorerIcon(icon, tone)` draws the tinted icon square
elsewhere (a sheet's preview); `Tree` nodes take a `badge` for a count or a lock.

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

---

## Editing

### [Sortable](./reference/components-sortable.md)

```ts
// A list: every item carries a hidden `order` input, so the form posts the ids in DOM order.
SortableList({
  id: "checklist",
  ariaLabel: "Launch checklist",
  form: "checklist-form", // or put the list inside the form
  fallback: true, // the Move up / Move down buttons also work without the script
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
Escape or leaving the handle puts the item back. By a tap or a click: every item has "Move up" and "Move down" buttons
("back" and "forward" in a row or a grid), disabled at the ends. They are on by default because dragging may not be the
only way to do something with a pointer (WCAG 2.5.7); `moveButtons: false` leaves them out where the page offers another
way. `SortableHandle` brings its own pair (give it the container's `orientation`), so table rows and `CardGrid` have
them too. A click on a handle lifts and drops the same way (voice control and a screen reader's virtual cursor press a
button with a click). Every step is announced through a polite live region; the wording, the handle names and the
instructions are `labels` (`{item}`, `{position}`, `{total}`).

The script builds no request. The hidden inputs travel with their items, so the order is whatever the form posts;
`sortable:change` (`detail: { id, from, to, fromIndex, toIndex, ids }`) fires on the container after a drop that changed
the order: the item, the list it left and the one it is in (the same list, by its id), its place before and after, and
the whole new order. It is cancelable: `preventDefault()` puts the item back and nothing is submitted. Otherwise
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
(`detail: { id, from, to, fromIndex, toIndex }`, the same five fields as `sortable:change`: here `from` and `to` are the
columns); refused, the card goes back. With an `action` the board then fills its hidden form and calls
`requestSubmit()`: with rAPId's runtime a swap of the board (`swapTarget`, default `#<id>` — the server answers with
`Kanban(props)`; the runtime swaps one target per reply, so the board, not only the two columns that changed), without
it a plain post.

The ⋮ in a card's corner is its Move menu: the other columns, and the top and bottom of its own. It moves the card the
way a drop does (`kanban:move`, then the post), with focus back on the ⋮. It is on by default because dragging may not
be the only way to move a card with a pointer (WCAG 2.5.7); `moveMenu: false` leaves it out for a board that offers
another way. Without the script the menu is a `<details>` in the card whose buttons post by themselves, so a board with
an `action` works with no script at all (`kanbanMove` reads those posts too). Without an action the board is client-only
and `kanban:move` is the app's hook. Ids are stable (`<id>-col-<column>`, `<id>-card-<card>`), focus returns to a moved
card after the swap, and `KanbanColumn` / `KanbanCard` render one column or one card as a self-contained fragment. A
card's `content` replaces its body for an app's own layout (`title` still names it); `locked` cards do not move. On a
phone the board scrolls sideways a column at a time (scroll snap), and a quick swipe over a card scrolls the page; only
a 300ms press lifts it.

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

---

## Display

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
Stat({
  label: "Storage",
  value: "62 GB",
  note: "of 100 GB",
  meter: Meter({ value: 62, size: "sm", ariaLabel: "Storage used" }), // under the note, across the tile
});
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
`uiRollingNumber.set(el, n)`, on a `rapid:push` on its `channel` (the number is `data[key]`, `value` by default), or
when a swap brings in one with the same `id`, which rolls from the value the old one showed. Screen readers read the
plain number; the columns are hidden decoration. Without the script, or under reduced motion, the number just changes.

`effect: "odometer"` turns each wheel as far as its place travelled instead of the short way: from 1,280 to 1,337 the
ones spin several laps, the tens five steps and the hundreds one, the fast wheels blurred at their edges. A turn is held
to four laps (still landing on the right digit), the longer wheels take longer, and when the number changes length (999
→ 1,000) it rolls as usual.

A `LiquidGauge` is a `role="meter"` drawn as a vessel of liquid: storage used, a goal, a battery. Its surface rolls
gently, a new value pours in with a small overshoot or drains away, and the percentage rolls with it. It moves on a
`data-value` change, `uiLiquidGauge.set(el, value, valueText?)`, a push on `channel` (`{ value, detail?, valueText? }`)
or a swap that keeps its `id`; `aria-valuenow` and `aria-valuetext` follow (your own `valueText` describes the value it
was rendered with: send new words with a new value, or the percentage is spoken). `shape` is `circle`, `jug` or `drop`.
The same liquid drawing fills `Rating({ effect: "liquid" })` and `LikeButton`, in a star or a heart: one SVG per vessel,
its level a server-rendered `transform` attribute, so without the script every vessel is drawn at its level, and under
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

For "when does it happen", give `hours` in place of `days` (one or the other; `end` and `weeks` belong to `days`):

```ts
ActivityHeatmap({
  id: "clicks-by-hour",
  title: "Clicks by hour",
  hours: [{ weekday: 1, hour: 14, count: 41 }, { weekday: 7, hour: 20, count: 6 }], // missing hours are zero
  labels: {
    hour: "{count} clicks on {weekday} at {time}",
    hourOne: "{count} click on {weekday} at {time}",
    hourNone: "No clicks on {weekday} at {time}",
    summary: "{count} clicks",
  },
});
```

That is a row per day and a column per hour. `weekday` is 1 for Monday to 7 for Sunday, and 0 is Sunday too, so
`Date#getDay()` works as it is. An hour given twice adds up. The component knows no time zone: move each moment into the
reader's before you count it. The 24 columns share the width there is, so the grid fits a phone without scrolling, and
on a wide screen a cell grows to twice as wide as it is tall. `--heatmap-cell` is the height of a row here. Every
weekday is captioned, and every sixth hour. `labels.hours` holds the 24 names of an hour ("00:00" to "23:00"; pass your
own for "2 pm") and `labels.weekdayNames` the full names of the days. ←/→ move an hour, past midnight into the next day,
and ↑/↓ a day; Home and End go to the first and last hour. Tab lands on the busiest hour, the answer most people came
for. Levels, legend, detail line and the rest work as they do for days.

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
have events below 768px, each with its weekday and every event (nothing folds there); on a touch screen an event there
is 44px high. A day's accessible name includes the weekday (`labels.weekdayNames`); `headingLevel` sets the month
heading's level (default 2).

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
words them) and the current step is `aria-current="step"`, drawn in the accent colour; leave `status` unset in an
activity feed. `tone` changes only the marker's colour.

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
line (never during an IME composition). After a tap in the composer Enter breaks the line and the Send button sends,
since an on-screen keyboard has no Shift+Enter; the keys reminder is not shown on a touch screen. An empty message is
not sent, and the list starts at its newest message and stays pinned to it only while the reader is at the bottom —
scrolled up, they are left where they are and a "New messages" button jumps down. The script never builds a message: new
ones are fragments the server rendered, appended by rAPId or by the page's own code, and one `MutationObserver` on the
list sees them arrive. `action` + `target` wire the form for rAPId (`data-action`, `data-target`, `data-swap="append"`):
the field empties once the request is on its way, a second send waits for the first, and a failed one puts the text back
under an error line. For a page that delivers the text itself (an assistant streaming its answer), `mode: "event"` never
submits the form: the composer dispatches `chat:send` (`detail: { text, list }`) and clones its `echo` — the sender's
message as the server rendered it, kept in a `<template>` — into the log with the text. Without script the composer is a
form that posts.

---

## Realtime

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
