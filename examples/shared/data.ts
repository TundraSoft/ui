/**
 * Sample data and the server-driven builders the catalogue and the rAPId
 * example app share: the projects table (sort + pagination), the invoices
 * table (sort), the reviewer combobox, the command palette and the period
 * picker. `routes` decides where their links point — inert query strings
 * on a static page, real routes in the app — so the same markup is both
 * the demo and the integration bed.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { DropzoneProps } from "../../components/dropzone/dropzone.ts";
import { Badge } from "../../components/badge/badge.ts";
import { Alert } from "../../components/alert/alert.ts";
import { Button } from "../../components/button/button.ts";
import { Form } from "../../components/form/form.ts";
import { FormActions, FormField, FormGrid } from "../../components/form-field/form-field.ts";
import type { ComboboxOption } from "../../components/combobox/combobox.ts";
import type { CommandItem } from "../../components/command/command.ts";
import { DataTable, RowActions } from "../../components/data-table/data-table.ts";
import type { DatePickerProps } from "../../components/datepicker/datepicker.ts";
import { Input } from "../../components/input/input.ts";
import { Pagination } from "../../components/pagination/pagination.ts";
import { Select } from "../../components/select/select.ts";

export type Dir = "asc" | "desc";

/** Where the server-driven pieces point. */
export type DemoRoutes = {
  /** The "Show toast" button's `data-action` — the server answers with a `Toast`. */
  toast: string;
  /** Combobox `action` — the server answers `?q=` with a `ComboboxList`. */
  reviewers: string;
  /** Command palette `action` — the server answers `?q=` with a `CommandList`. */
  commands: string;
  /** Sort / page links of the projects table (outer-swap `#projects`). */
  projectsSort: (key: string, dir: Dir) => string;
  projectsPage: (page: number) => string;
  /** Sort link of the invoices table (outer-swap `#invoices`). */
  invoiceSort: (key: string, dir: Dir) => string;
  /** Where the invoices bulk form posts (`op` + the checked `selected` ids); carries the current sort. */
  invoiceBulk: (sort: { key: string; dir: Dir }) => string;
  /**
   * The orders table (`#orders`): where its filter form and its Columns
   * form GET. Empty on a static page — there the filters run in the
   * browser and the Columns menu needs no server.
   */
  ordersFilter: string;
  /** Sort link of the orders table (outer-swap `#orders`); the app's carries the filters and columns along. */
  ordersSort: (key: string, dir: Dir, state: OrdersState) => string;
  /**
   * One order's detail fragment (`rowDetailAction`). Not set on a static
   * page, where every detail is rendered with the table.
   */
  orderDetail?: (id: string) => string;
  /** The editor's Markdown preview route — receives `text`, answers with an HTML fragment. */
  preview: string;
  /**
   * The editor's `mentionAction` for the editor `id` — answers `?q=` with an
   * `EditorMentionList`. Empty on a static page: the rendered people are
   * filtered in the browser there.
   */
  mentions: (editorId: string) => string;
  /** The html editor's `sanitizeAction` — receives `html`, answers with the cleaned fragment; empty on a static page (the editor's own whitelist cleans there). */
  sanitize: string;
  /**
   * Where the tag picker's create form saves (`Combobox.createAction`);
   * the server answers `ComboboxCreated` or the fields again. Empty on a
   * static page — there the typed text is added in the browser.
   */
  createTag: string;
  /** The dropzone's upload form posts here (multipart); the server answers with the re-rendered `Dropzone`. */
  upload: string;
  /** The editor's `autosave` route — receives the draft as a form field, answers 2xx when stored. */
  autosave: string;
  /** Removes one stored file of the `#cat-dz-3` dropzone (POST); the server answers with that `Dropzone` re-rendered. */
  removeUpload: (name: string) => string;
  /** `Input.validateAction` for the handle field — answers a message (taken) or nothing; empty on a static page. */
  checkHandle: string;
  /** `Input({ action })` for the address field: `?slug=` added, answers whether that address is free. */
  address: string;
  /** The invite form (email domains, tel countries, url scheme) posts here; the server joins the parts. */
  invite: string;
  /**
   * The unlock sequence and lock screen cases post here: the password
   * "letmein" answers `UnlockOpen()` (200), anything else the form again
   * with its error (422).
   */
  unlock: string;
  /** Where a LockScreen tells the server it locked (`lockAction`); empty on a static page. */
  lock: string;
  /** Month navigation / day pick / preset links of the period picker (outer-swap `#period`). */
  month: (year: number, month: number) => string;
  day: (iso: string) => string;
  preset: (name: string) => string;
  /** A stand-in analytics loader the consent banner runs after Accept (`consentSampleScript`). */
  consentLoader: string;
  /** LoadMore: the next page of a sample list (`list` names it) — a swap gets its items, then the next LoadMore. */
  more: (list: string, page: number) => string;
  /** LiveFeed `action`: one feed item, for the `{n}` a push carries. */
  feedItem: string;
  /** A fragment that takes about a second — what the loading bar is for. */
  slow: string;
  /**
   * The card that edits in place (`#cat-card-edit`): `view` is the card,
   * `edit` its CardEdit form (both GET, outer-swapped over each other),
   * `save` where the form posts (the card again, or the form with errors).
   */
  cardEdit: (mode: "view" | "edit" | "save") => string;
  /** Where an editable cell of the links grid posts (`DataTableColumn.edit`); the server answers with the cell's editor. */
  gridCell: (id: string) => string;
  /** The links grid's `live.action`: one row, for the `{key}` a push carries. */
  gridRow: string;
  /** A request that fails on purpose (a progress button's Failed face). */
  fail: string;
  /**
   * `view.csrfToken`, for every form and posting control that posts: the
   * app fills it in per request. Unset on a static page, so no field.
   */
  csrfToken?: string;
  /** Deletes one sample file (POST); answers with nothing, so the row's outer swap removes it. One URL for every row on a static page. */
  deleteFile: (id: string) => string;
  /** Dismisses one sample notification (POST); answers with nothing. One URL for every row on a static page. */
  dismissNote: (id: string) => string;
  /** A dismissed alert's POST route: a swap is answered with nothing. */
  dismissAlert: string;
  /** Where the server Kanban board posts a move (`card`, `from`, `column`, `index`); the app answers with the board. */
  kanbanMove: string;
  /**
   * What that post replaces instead of the board: a static page has no
   * server to re-render the board, so it swaps a line echoing the posted
   * fields. Unset in the app (the board itself).
   */
  kanbanTarget?: string;
  /** Inbox `itemAction` of the inbox `inbox`: one pushed notification, for the `{id}` a push carries. */
  inboxItem: (inbox: string) => string;
  /** Inbox `action` (POST): marks the row `{id}` read and answers with it, read. */
  inboxRead: (inbox: string) => string;
  /** Inbox `markAllAction` (POST): answers with every row of that inbox, read. */
  inboxReadAll: (inbox: string) => string;
};

/**
 * The consent banner's sample loader — what a tracker's loader would be.
 * It only counts its runs (`window.consentSample`,
 * `<html data-consent-sample>`) so a test can tell it ran, and how often.
 */
export const consentSampleScript =
  `window.consentSample = (window.consentSample || 0) + 1;\ndocument.documentElement.dataset.consentSample = String(window.consentSample);\n`;

/** Inert links for a static page: they render, but go nowhere. */
export const staticRoutes: DemoRoutes = {
  toast: "#",
  reviewers: "/reviewers",
  commands: "/commands",
  projectsSort: (key, dir) => `?psort=${key}&pdir=${dir}&page=1`,
  projectsPage: (p) => `?page=${p}`,
  invoiceSort: (key, dir) => `?sort=${key}&dir=${dir}`,
  invoiceBulk: () => "?bulk",
  ordersFilter: "",
  ordersSort: (key, dir) => `?osort=${key}&odir=${dir}`,
  preview: "/preview",
  mentions: () => "",
  sanitize: "",
  createTag: "",
  upload: "?upload",
  autosave: "?autosave",
  removeUpload: (name) => `?remove=${name}`,
  checkHandle: "",
  address: "?address&kind=page",
  invite: "?invite",
  unlock: "?unlock",
  lock: "",
  month: (y, m) => `?month=${y}-${String(m + 1).padStart(2, "0")}`,
  day: (iso) => `?day=${iso}`,
  preset: (name) => `?preset=${name}`,
  consentLoader: "consent-sample.js",
  more: (list, page) => `?more=${list}&page=${page}`,
  feedItem: "?feed-item={n}",
  slow: "?slow",
  cardEdit: (mode) => `?card-${mode}`,
  gridCell: (id) => `?cell=${id}`,
  gridRow: "?grid-row={key}",
  fail: "?fail",
  deleteFile: () => "?delete-file",
  dismissNote: () => "?dismiss-note",
  dismissAlert: "?dismiss-alert",
  kanbanMove: "?kanban-move",
  kanbanTarget: "#cat-kanban-posted",
  inboxItem: (inbox) => `?inbox=${inbox}&item={id}`,
  inboxRead: (inbox) => `?inbox=${inbox}&read={id}`,
  inboxReadAll: (inbox) => `?inbox=${inbox}&read-all`,
};

/**
 * What an editor's image upload "stores" in the demos: one placeholder
 * picture (the demos keep no files). The example app serves it at
 * `/uploads/placeholder.svg`; the static site has a copy at
 * `demo/uploads/placeholder.svg`.
 */
export const uploadedImageSvg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" rx="12" fill="#e7e2d8"/><circle cx="96" cy="72" r="22" fill="#b8ae9e"/><path d="M40 150l70-60 50 40 40-30 80 50z" fill="#9d9282"/></svg>`;

/** Case-insensitive contains — what a server would do with `?q=`. */
export const matches = (text: string, query: string): boolean =>
  text.toLowerCase().includes(query.trim().toLowerCase());

/* ----------------------------------------------------------- projects */

export type Project = { id: string; name: string; status: string };
export const projects: Project[] = Array.from({ length: 40 }, (_, i) => ({
  id: `${i + 1}`,
  name: `Project ${i + 1}`,
  status: i % 2 === 0 ? "Active" : "Archived",
}));
export const PAGE_SIZE = 5;
export type ProjectsState = { page: number; sort?: { key: string; dir: Dir } };

/** The projects table + pagination — the catalogue renders it, and so do the sort/page routes. */
export function projectsTable(routes: DemoRoutes, state?: ProjectsState): Html {
  state ??= { page: 2 };
  const sorted = state.sort
    ? [...projects].sort((a, b) => {
      const key = state.sort!.key as keyof Project;
      const cmp = key === "id" ? Number(a.id) - Number(b.id) : String(a[key]).localeCompare(String(b[key]));
      return state.sort!.dir === "asc" ? cmp : -cmp;
    })
    : projects;
  const totalPages = Math.ceil(projects.length / PAGE_SIZE);
  const page = Math.min(Math.max(1, state.page), totalPages);
  const rows = sorted.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return DataTable({
    id: "projects",
    columns: [
      { key: "name", label: "Name", sortable: true },
      {
        key: "status",
        label: "Status",
        sortable: true,
        render: (row) => Badge({ label: row.status as string, tone: row.status === "Active" ? "success" : "neutral" }),
      },
    ],
    rows,
    rowKey: (row) => row.id as string,
    sort: state.sort,
    buildSortHref: routes.projectsSort,
    toolbar: Input({
      placeholder: "Search projects...",
      type: "search",
      size: "sm",
      attrs: { "data-table-search": "", "aria-label": "Search projects" },
    }),
    footer: Pagination({ page, totalPages, buildHref: routes.projectsPage, target: "#projects" }),
    attrs: { "data-filter-scope": "" },
  });
}

/* ------------------------------------------------------------- invite */

/** What `/forms/invite` joined from the parts the composite fields posted. */
export type InviteResult = { email: string; phone: string; website: string };

/**
 * The invite form: an email restricted to the company's domains, a phone
 * with a country code, a website with a fixed scheme — each posts two
 * parts the server joins with `emailFrom` / `telFrom` / `urlFrom`. With a
 * `result`, the form re-renders with what the server received.
 */
export function inviteForm(routes: DemoRoutes, result?: InviteResult): Html {
  return Form({
    id: "cat-invite",
    csrfToken: routes.csrfToken,
    action: routes.invite,
    validate: true,
    guard: true,
    attrs: { "data-action": routes.invite, "data-target": "#cat-invite", "data-swap": "outer" },
    content: html`${
      result
        ? Alert({
          tone: "success",
          title: "Received",
          body: html`<code>${result.email}</code> · <code>${result.phone}</code> · <code>${result.website}</code>`,
          id: "cat-invite-result",
        })
        : ""
    }${
      FormGrid({
        fields: [
          FormField({
            id: "inv-email",
            label: "Work email",
            required: true,
            help: "Only company addresses.",
            control: (a) =>
              Input({
                id: a.id,
                name: "email",
                type: "email",
                required: true,
                domains: ["acme.com", "acme.io", "acme.dev"],
                requiredMessage: "Enter the part before the @.",
                messages: { pattern: "Just the part before the @." },
                attrs: { "aria-describedby": a.describedBy },
              }),
          }),
          FormField({
            id: "inv-phone",
            label: "Phone",
            control: (a) =>
              Input({
                id: a.id,
                name: "phone",
                type: "tel",
                countries: [{ code: "+1", label: "US" }, { code: "+44", label: "UK" }, { code: "+91", label: "IN" }, {
                  code: "+49",
                  label: "DE",
                }],
                messages: { pattern: "Digits, spaces and dashes only." },
              }),
          }),
          FormField({
            id: "inv-website",
            label: "Website",
            control: (a) =>
              Input({ id: a.id, name: "website", type: "url", scheme: "https://", placeholder: "acme.com/team" }),
          }),
        ],
      })
    }${FormActions({ content: Button({ label: "Send invite", type: "submit" }) })}`,
  });
}

/* ----------------------------------------------------------- invoices */

export type Invoice = { id: string; client: string; status: string; total: string };
export const invoices: Invoice[] = [
  { id: "INV-2048", client: "Northwind Traders", status: "Paid", total: "$12,400.00" },
  { id: "INV-2047", client: "Contoso Ltd", status: "Open", total: "$3,120.00" },
  { id: "INV-2046", client: "Fabrikam Inc", status: "Overdue", total: "$18,960.00" },
  { id: "INV-2045", client: "Tailspin Toys", status: "Draft", total: "$742.50" },
  { id: "INV-2044", client: "Wide World Imports", status: "Paid", total: "$9,300.00" },
  { id: "INV-2043", client: "Alpine Ski House", status: "Open", total: "$1,050.00" },
  { id: "INV-2042", client: "Adventure Works", status: "Paid", total: "$27,800.00" },
];
export const statusVariant = (s: string) =>
  s === "Paid" ? "success" : s === "Open" ? "info" : s === "Overdue" ? "danger" : "neutral";

/** Sort invoices the way the table's sort links ask for. */
export function sortInvoices(sort?: { key: string; dir: Dir }): Invoice[] {
  if (!sort) return invoices;
  const key = sort.key as keyof Invoice;
  const num = (v: string) => Number(v.replace(/[^0-9.]/g, ""));
  return [...invoices].sort((a, b) => {
    const cmp = key === "total"
      ? num(a.total) - num(b.total)
      : String(a[key] ?? "").localeCompare(String(b[key] ?? ""));
    return sort.dir === "asc" ? cmp : -cmp;
  });
}

/** What the bulk form has done so far — the app keeps one per process, a static page none. */
export type InvoiceEdits = { deleted?: string[]; assigned?: string[] };

/**
 * The invoices table — selectable with a bulk bar whose buttons post the
 * selection (`op=assign|delete`) to `routes.invoiceBulk`; the sort route
 * and the bulk route both re-render it.
 */
export function invoicesTable(
  routes: DemoRoutes,
  sort: { key: string; dir: Dir } = { key: "id", dir: "desc" },
  edits: InvoiceEdits = {},
): Html {
  const deleted = new Set(edits.deleted ?? []);
  const assigned = new Set(edits.assigned ?? []);
  const rows = sortInvoices(sort).filter((row) => !deleted.has(row.id));
  return DataTable<Invoice>({
    id: "invoices",
    title: "Invoices",
    selectable: true,
    maxHeight: "sm",
    sort,
    buildSortHref: routes.invoiceSort,
    bulkAction: routes.invoiceBulk(sort),
    csrfToken: routes.csrfToken,
    columns: [
      { key: "id", label: "Invoice", pinned: true, mono: true, sortable: true },
      { key: "client", label: "Client", sortable: true },
      {
        key: "status",
        label: "Status",
        render: (row) =>
          html`${Badge({ label: row.status, tone: statusVariant(row.status), dot: row.status !== "Draft" })}${
            assigned.has(row.id)
              ? html`
                ${Badge({ label: "Assigned to you", tone: "accent" })}
              `
              : ""
          }`,
      },
      { key: "total", label: "Total", numeric: true, sortable: true },
    ],
    rows,
    rowKey: (row) => row.id,
    bulkActions: html`${
      Button({ label: "Assign", size: "sm", type: "submit", attrs: { name: "op", value: "assign" } })
    }${
      Button({
        label: "Delete",
        size: "sm",
        variant: "danger",
        type: "submit",
        attrs: { name: "op", value: "delete", "data-confirm": "Delete the selected invoices?" },
      })
    }${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}`,
    rowActions: (row) =>
      RowActions({
        id: `inv-row-${row.id}`,
        csrfToken: routes.csrfToken,
        ariaLabel: `Actions for ${row.id}`,
        items: [
          { label: "View", href: "#" },
          { label: "Duplicate", href: "#" },
          { label: "Send reminder", href: "#" },
          {
            label: "Delete",
            post: routes.invoiceBulk(sort),
            fields: { op: "delete", selected: row.id },
            target: "#invoices",
            danger: true,
            confirm: `Delete ${row.id}?`,
          },
        ],
      }),
    labels: { empty: "Every invoice is gone. Reload the app to get them back." },
    footer: html`<span>Showing ${rows.length} of 1,204 · scroll the body, the header stays</span>`,
  });
}

/* -------------------------------------------------------------- orders */

export type Order = {
  id: string;
  customer: string;
  status: string;
  region: string;
  total: string;
  lines: { item: string; qty: number }[];
};
export const orders: Order[] = [
  { id: "SO-1041", customer: "Northwind Traders", status: "Shipped", region: "EMEA", total: "$1,240.00" },
  { id: "SO-1042", customer: "Contoso Ltd", status: "Open", region: "AMER", total: "$318.50" },
  { id: "SO-1043", customer: "Fabrikam Inc", status: "Unshipped", region: "APAC", total: "$2,905.00" },
  { id: "SO-1044", customer: "Tailspin Toys", status: "Open", region: "AMER", total: "$74.25" },
  { id: "SO-1045", customer: "Northwind Foods", status: "Shipped", region: "EMEA", total: "$930.00" },
  { id: "SO-1046", customer: "Alpine Ski House", status: "Open", region: "EMEA", total: "$105.00" },
  { id: "SO-1047", customer: "Adventure Works", status: "Shipped", region: "APAC", total: "$2,780.00" },
  { id: "SO-1048", customer: "Wide World Imports", status: "Unshipped", region: "AMER", total: "$640.00" },
].map((order, i) => ({
  ...order,
  lines: [{ item: "Field kit", qty: 1 + (i % 3) }, { item: "Spare filter", qty: 2 + (i % 4) }],
}));
export const orderStatuses = ["Open", "Shipped", "Unshipped"] as const;

/**
 * What the orders table's URL carries in the app: the sort, the two
 * column filters, the Columns form's entries (`ocols`, none = no choice
 * made), the orders whose detail a no-script visitor asked for (`oopen`:
 * rendered open, detail and all) and those a link wants shown (`oload`:
 * rendered open, their detail fetched by the runtime as the page mounts).
 */
export type OrdersState = {
  sort?: { key: string; dir: Dir };
  customer?: string;
  status?: string;
  cols?: string[];
  open?: string[];
  load?: string[];
};

/** One order's detail — what the detail route answers, and what a static page renders with the table. */
export function orderDetail(order: Order): Html {
  return html`
    <div class="stack" data-order-detail="${order.id}">
      <p><strong>${order.id}</strong> for ${order.customer}, ${order.region}.</p>
      <ul>${order.lines.map((line) => html`<li>${String(line.qty)} × ${line.item}</li>`)}</ul>
    </div>
  `;
}

/** The orders the state's filters keep, in its sort order — what a server does with the query. */
export function filterOrders(state: OrdersState): Order[] {
  const num = (v: string) => Number(v.replace(/[^0-9.]/g, ""));
  const customer = (state.customer ?? "").trim().toLowerCase();
  const kept = orders.filter((order) =>
    (!customer || order.customer.toLowerCase().includes(customer)) && (!state.status || order.status === state.status)
  );
  const sort = state.sort;
  if (!sort) return kept;
  const key = sort.key as "id" | "customer" | "total";
  return [...kept].sort((a, b) => {
    const cmp = key === "total"
      ? num(a.total) - num(b.total)
      : String(a[key] ?? "").localeCompare(String(b[key] ?? ""));
    return sort.dir === "asc" ? cmp : -cmp;
  });
}

/**
 * The orders table: detail rows, a Columns menu and a filter row. With
 * `routes.ordersFilter` (the app) all three are the server's: the filters
 * are a GET form the runtime swaps into the table, a detail is fetched
 * from `routes.orderDetail` the first time its row opens, and the Columns
 * form's query is honoured for a visitor without the script. On a static
 * page the same table filters its rendered rows in the browser and carries
 * every detail with it.
 */
export function ordersTable(routes: DemoRoutes, state: OrdersState = {}): Html {
  const server = routes.ordersFilter !== "";
  const rows = server ? filterOrders(state) : filterOrders({ sort: state.sort });
  const open = new Set(state.open ?? []);
  const load = new Set(state.load ?? []);
  const detailUrl = routes.orderDetail;
  // What every form and link of the region must keep.
  const kept = {
    ...(state.sort ? { osort: state.sort.key, odir: state.sort.dir } : {}),
    ...(open.size ? { oopen: [...open] } : {}),
  };
  return DataTable<Order>({
    id: "orders",
    title: "Orders",
    sort: state.sort,
    buildSortHref: (key, dir) => routes.ordersSort(key, dir, state),
    columnToggle: server
      ? {
        action: routes.ordersFilter,
        name: "ocols",
        visible: state.cols,
        fields: { ...kept, ocustomer: state.customer ?? "", ostatus: state.status ?? "" },
      }
      : true,
    filterAction: server ? routes.ordersFilter : undefined,
    filterFields: { ...kept, ...(state.cols?.length ? { ocols: state.cols } : {}) },
    // A detail the server already has to hand (a static page; a row a
    // no-script visitor opened) is rendered with the table; the rest are
    // fetched when their row first opens.
    rowDetail: (order) => (!detailUrl || open.has(order.id) ? orderDetail(order) : undefined),
    rowDetailAction: (order) => (detailUrl && !open.has(order.id) ? detailUrl(order.id) : undefined),
    expanded: (order) => open.has(order.id) || load.has(order.id),
    rowLabel: (order) => `${order.id}, ${order.customer}`,
    columns: [
      { key: "id", label: "Order", mono: true, sortable: true },
      {
        key: "customer",
        label: "Customer",
        sortable: true,
        filter: { type: "text", name: "ocustomer", value: state.customer, placeholder: "Any customer" },
      },
      {
        key: "status",
        label: "Status",
        filter: {
          type: "select",
          name: "ostatus",
          value: state.status,
          options: orderStatuses.map((value) => ({ value })),
        },
        render: (order) =>
          Badge({
            label: order.status,
            tone: order.status === "Shipped" ? "success" : order.status === "Open" ? "info" : "neutral",
          }),
      },
      { key: "region", label: "Region" },
      { key: "total", label: "Total", numeric: true, sortable: true },
    ],
    rows,
    rowKey: (order) => order.id,
    labels: { empty: "No order matches these filters." },
    // The server knows how many it kept; a static page's rows are filtered in the browser.
    footer: server
      ? html`<span data-orders-count>${String(rows.length)} of ${String(orders.length)} orders</span>`
      : undefined,
  });
}

/* ------------------------------------------------ reviewers / commands */

/** The people an editor's `@` list offers (`Editor({ mentions })`, and the app's mention route). */
export const mentionPeople: { id: string; name: string; hint: string; initials: string }[] = [
  { id: "maya", name: "Maya Patel", hint: "maya@acme.test", initials: "MP" },
  { id: "jon", name: "Jon Reyes", hint: "jon@acme.test", initials: "JR" },
  { id: "priya", name: "Priya Nair", hint: "priya@acme.test", initials: "PN" },
  { id: "sam", name: "Sam Ortiz", hint: "sam@acme.test", initials: "SO" },
  { id: "ada", name: "Ada Lovelace", hint: "ada@acme.test", initials: "AL" },
];

export const reviewerOptions: ComboboxOption[] = [
  { value: "gh", label: "Grace Hopper", group: "Your team" },
  { value: "gb", label: "Graham Bell", group: "Your team" },
  { value: "ag", label: "Ada Grant", group: "Elsewhere", meta: "Contractor" },
  { value: "al", label: "Ada Lovelace", group: "Elsewhere" },
  { value: "kt", label: "Katherine Johnson", group: "Elsewhere", meta: "Advisor" },
];

export const commandItems: CommandItem[] = [
  { label: "New invoice", group: "Actions", icon: "invoice", shortcut: "mod+N" },
  { label: "Export invoices as CSV", group: "Actions", icon: "table" },
  { label: "Invite a teammate", group: "Actions", icon: "users" },
  { label: "INV-2048 · Northwind", group: "Recent", mark: "IN", meta: "$12,400", href: "#invoices" },
  { label: "INV-2046 · Fabrikam", group: "Recent", mark: "IN", meta: "$18,960", href: "#invoices" },
];

/* -------------------------------------------------------------- period */

export type PeriodState = { start?: string; end?: string; year?: number; month?: number };

/** The period picker's props — the catalogue renders it; the month/day routes re-render it. */
export function periodPicker(routes: DemoRoutes, state: PeriodState = {}): DatePickerProps {
  return {
    id: "period",
    name: "period",
    range: true,
    value: state.start ?? "2026-09-14",
    valueEnd: state.end ?? "2026-09-22",
    year: state.year,
    month: state.month,
    today: "2026-09-14",
    open: true,
    inline: true,
    buildMonthHref: routes.month,
    buildDayHref: routes.day,
    presets: [
      { label: "Last 7d", href: routes.preset("7d") },
      { label: "Last 30d", href: routes.preset("30d") },
      { label: "This quarter", href: routes.preset("q") },
    ],
  };
}

/** The files the `#cat-dz-3` dropzone shows as already stored. */
export const storedFileNames = ["contract.pdf", "logo.png"] as const;

/** Props of the catalogue's dropzone with stored files (`#cat-dz-3`), for the page and for the route that re-renders it. */
export function storedDropzone(routes: DemoRoutes, names: readonly string[] = storedFileNames): DropzoneProps {
  const sizes: Record<string, string> = { "contract.pdf": "1.2 MB", "logo.png": "64 KB" };
  return {
    id: "cat-dz-3",
    name: "files",
    multiple: true,
    files: names.map((name) => ({
      name,
      kind: name.split(".").pop(),
      size: sizes[name],
      removeHref: routes.removeUpload(name),
    })),
  };
}

/* ----------------------------------------------------- tag picker (createForm) */

/** The kinds a tag can be, and the chip each shows. */
export const tagKinds = [
  { value: "custom", label: "Custom" },
  { value: "person", label: "Person" },
  { value: "company", label: "Company" },
  { value: "campaign", label: "Campaign" },
] as const;

const TAG_KIND_VARIANT = { custom: "neutral", person: "info", company: "success", campaign: "warning" } as const;

/** A tag's kind chip — the option's `lead`, and its token's with `tokenLead`. */
export const tagKindChip = (kind: string): Html =>
  Badge({
    label: tagKinds.find((k) => k.value === kind)?.label ?? kind,
    tone: TAG_KIND_VARIANT[kind as keyof typeof TAG_KIND_VARIANT] ?? "neutral",
  });

/** The tags the picker starts with, grouped by kind. */
export const tagOptions: ComboboxOption[] = [
  ["custom", "launch"],
  ["custom", "newsletter"],
  ["person", "Maya Chen"],
  ["person", "Jon Ortiz"],
  ["company", "Acme"],
  ["campaign", "Spring 26"],
].map(([kind, label]) => ({
  value: `${kind}:${label.toLowerCase().replace(/\s+/g, "-")}`,
  label,
  group: tagKinds.find((k) => k.value === kind)!.label,
  lead: tagKindChip(kind),
}));

/**
 * The create form's fields: the name (it gets what was typed) and a kind.
 * Rendered by the page, and again by the route with an error (§6).
 */
export function tagCreateFields(
  id: string,
  o: { name?: string; kind?: string; error?: string } = {},
): Html {
  return html`${
    FormField({
      id: `${id}-name`,
      label: "Name",
      error: o.error,
      control: (a) =>
        Input({
          id: `${id}-name`,
          name: "name",
          value: o.name,
          required: true,
          invalid: a.invalid,
          attrs: { "data-combobox-create-text": "", "aria-describedby": a.describedBy, autocomplete: "off" },
        }),
    })
  }${
    FormField({
      id: `${id}-kind`,
      label: "Category",
      control: Select({
        id: `${id}-kind`,
        name: "kind",
        searchable: false,
        value: o.kind ?? "custom",
        options: tagKinds.map((k) => ({ value: k.value, label: k.label })),
      }),
    })
  }`;
}
