/**
 * More cases for components/data-table — the opt-in features: expandable
 * detail rows, the Columns menu and the filter row. `cases()` is spread
 * into the data-table entry of examples/shared/catalogue.ts, which holds
 * the component's other cases.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilterType,
  RowActions,
} from "../../../components/data-table/data-table.ts";
import { Input } from "../../../components/input/input.ts";
import { Segmented } from "../../../components/segmented/segmented.ts";
import { caseOf, type CatalogueCase, type CatalogueState } from "../catalogue.ts";
import { type DemoRoutes, ordersTable } from "../data.ts";
import { gridCases } from "./data-grid.ts";

type Account = Record<string, unknown> & {
  id: string;
  name: string;
  status: string;
  plan: string;
  owner: string;
  seats: string;
};
const accounts: Account[] = [
  { id: "a1", name: "Northwind", status: "Active", plan: "Team", owner: "Ada Grant", seats: "24" },
  { id: "a2", name: "Contoso", status: "Inactive", plan: "Free", owner: "Grace Hopper", seats: "3" },
  { id: "a3", name: "Fabrikam", status: "Active", plan: "Scale", owner: "Graham Bell", seats: "112" },
  { id: "a4", name: "Northwind Labs", status: "Trial", plan: "Team", owner: "Ada Lovelace", seats: "8" },
];
/** Rows with a remark to read whole. */
const notes = [
  { id: "n1", ref: "REQ-104", note: "Replace the reception chairs", amount: "$1,240" },
  {
    id: "n2",
    ref: "REQ-105",
    note:
      "Two laptops for the new designers. The first one is needed before Monday, the second can wait for the next order if that saves the delivery fee.",
    amount: "$3,980",
  },
  { id: "n3", ref: "REQ-106", note: "Renew the parking permits", amount: "$310" },
];
/** The same rows with the active ones first — the order a table with group headings is given. */
const grouped = [...accounts].sort((a, b) => Number(b.status === "Active") - Number(a.status === "Active"));
const statusBadge = (row: Account) =>
  Badge({
    label: row.status,
    tone: row.status === "Active" ? "success" : row.status === "Trial" ? "info" : "neutral",
    dot: true,
  });

/** What a row's detail holds here: a line of facts and a control, so focus has somewhere to be. */
const detail = (row: Account, id: string): Html =>
  html`
    <div class="stack">
      <p><strong>${row.name}</strong> is on the ${row.plan} plan with ${row.seats} seats, owned by ${row.owner}.</p>
      <p>${Button({ label: "Open account", size: "sm", variant: "outline", href: `#${id}-${row.id}` })}</p>
    </div>
  `;

const rowActions = (routes: DemoRoutes, table: string) => (row: Account) =>
  RowActions({
    id: `${table}-row-${row.id}`,
    csrfToken: routes.csrfToken,
    ariaLabel: `Actions for ${row.name}`,
    items: [{ label: "Edit", href: "#" }, { label: "Duplicate", href: "#" }, {
      label: "Remove",
      post: "?remove",
      danger: true,
      confirm: `Remove ${row.name}?`,
    }],
  });

/** Enough hideable columns that the Columns menu grows its search box. */
const manyColumns: DataTableColumn<Account>[] = [
  { key: "name", label: "Name" },
  ...["Region", "Plan", "Owner", "Renewal", "Billing", "Usage", "Seats", "Invoices", "Tickets", "Notes"].map((
    label,
  ) => ({ key: label.toLowerCase(), label, render: () => `${label}: a value with some length` })),
];

const filterTypes: DataTableFilterType[] = ["text", "select"];
const statusOptions = ["Active", "Inactive", "Trial"].map((value) => ({ value }));

export function cases(routes: DemoRoutes, state: CatalogueState): CatalogueCase[] {
  return [
    caseOf(
      "orders — detail rows, a Columns menu and a filter row: driven by the server in the app, by the browser here (#orders)",
      ordersTable(routes, state.orders),
    ),
    caseOf(
      "rowDetail — a chevron per row opens its detail; one rendered open (expanded), one row without a detail (#cat-dt-detail)",
      DataTable<Account>({
        id: "cat-dt-detail",
        columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status", render: statusBadge }, {
          key: "seats",
          label: "Seats",
          numeric: true,
        }],
        rows: accounts,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => (r.id === "a3" ? undefined : detail(r, "cat-dt-detail")),
        expanded: (r) => r.id === "a2",
      }),
    ),
    caseOf(
      "rowDetail with selection, the bulk bar, row actions, a pinned column and group headings (#cat-dt-detail-all)",
      DataTable<Account>({
        id: "cat-dt-detail-all",
        csrfToken: routes.csrfToken,
        title: "Accounts",
        selectable: true,
        selected: ["a2"],
        bulkAction: "?bulk",
        bulkActions: html`${
          Button({ label: "Archive", size: "sm", type: "submit", attrs: { name: "op", value: "archive" } })
        }${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}`,
        columns: [
          { key: "name", label: "Name", pinned: true },
          {
            key: "status",
            label: "Status",
            render: statusBadge,
          },
          { key: "plan", label: "Plan" },
          { key: "seats", label: "Seats", numeric: true },
        ],
        rows: grouped,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowGroup: (r) => (r.status === "Active" ? "Active" : "Everything else"),
        rowDetail: (r) => detail(r, "cat-dt-detail-all"),
        expanded: (r) => r.id === "a2",
        rowActions: rowActions(routes, "cat-dt-detail-all"),
      }),
    ),
    caseOf(
      "rowDetailAction — a detail the server renders on first open; with no runtime to fetch it (this page) the row shows a link (#cat-dt-lazy)",
      DataTable<Account>({
        id: "cat-dt-lazy",
        columns: [{ key: "name", label: "Name" }, { key: "plan", label: "Plan" }],
        rows: accounts.slice(0, 3),
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetailAction: (r) => `?account=${r.id}`,
        labels: { detailLink: "Open the account's details" },
      }),
    ),
    caseOf(
      "rowDetail in a wide table with pinEnd — the detail stays in view while the columns scroll (#cat-dt-detail-wide)",
      DataTable<Account>({
        id: "cat-dt-detail-wide",
        pinEnd: true,
        selectable: true,
        columns: [
          { key: "name", label: "Name", pinned: true },
          ...["Region", "Plan", "Owner", "Renewal", "Billing contact", "Usage this month", "Notes"].map((label) => ({
            key: label,
            label,
            render: () => `${label}: a value long enough to need room`,
          })),
        ],
        rows: accounts.slice(0, 3),
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-detail-wide"),
        expanded: (r) => r.id === "a1",
        rowActions: rowActions(routes, "cat-dt-detail-wide"),
      }),
    ),
    caseOf(
      'rowDetail in a right-to-left table (dir="rtl") — the sticky cells are at the right, the chevron points left (#cat-dt-detail-rtl)',
      DataTable<Account>({
        id: "cat-dt-detail-rtl",
        selectable: true,
        columns: [
          { key: "name", label: "Name", pinned: true },
          ...["Region", "Plan", "Owner", "Renewal", "Billing contact"].map((label) => ({
            key: label,
            label,
            render: () => `${label}: a value long enough to need room`,
          })),
        ],
        rows: accounts.slice(0, 2),
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-detail-rtl"),
        expanded: (r) => r.id === "a1",
        attrs: { dir: "rtl" },
      }),
    ),
    caseOf(
      "rowDetail with responsive: cards — the detail hangs under its card below 768 (#cat-dt-detail-cards)",
      DataTable<Account>({
        id: "cat-dt-detail-cards",
        responsive: "cards",
        selectable: true,
        columns: [{ key: "name", label: "Name" }, { key: "status", label: "Status", render: statusBadge }, {
          key: "seats",
          label: "Seats",
          numeric: true,
        }],
        rows: accounts.slice(0, 3),
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-detail-cards"),
        expanded: (r) => r.id === "a1",
        rowActions: rowActions(routes, "cat-dt-detail-cards"),
      }),
    ),
    caseOf(
      "columnToggle — a Columns menu; Owner starts hidden, Status cannot be hidden, the first column never is (#cat-dt-cols)",
      DataTable<Account>({
        id: "cat-dt-cols",
        title: "Accounts",
        columnToggle: true,
        selectable: true,
        columns: [
          { key: "name", label: "Name", pinned: true },
          { key: "status", label: "Status", hideable: false, render: statusBadge },
          { key: "plan", label: "Plan" },
          { key: "owner", label: "Owner", hidden: true },
          { key: "seats", label: "Seats", numeric: true },
        ],
        rows: grouped,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowGroup: (r) => (r.status === "Active" ? "Active" : "Everything else"),
        rowDetail: (r) => detail(r, "cat-dt-cols"),
        toolbar: Input({
          type: "search",
          placeholder: "Search",
          size: "sm",
          attrs: { "data-table-search": "", "aria-label": "Search accounts" },
        }),
        attrs: { "data-filter-scope": "" },
      }),
    ),
    caseOf(
      "columnToggle with many columns — the menu gains a search box; pinEnd keeps the last column (#cat-dt-cols-many)",
      DataTable<Account>({
        id: "cat-dt-cols-many",
        columnToggle: true,
        pinEnd: true,
        columns: manyColumns,
        rows: accounts.slice(0, 2),
        rowKey: (r) => r.id,
      }),
    ),
    ...filterTypes.map((type) =>
      caseOf(
        `filter type ${type} — one column filtered in the browser (#cat-dt-filter-${type})`,
        DataTable<Account>({
          id: `cat-dt-filter-${type}`,
          columns: [
            {
              key: "name",
              label: "Name",
              filter: type === "text" ? { type, placeholder: "Any name" } : undefined,
            },
            {
              key: "status",
              label: "Status",
              filter: type === "select" ? { type, options: statusOptions } : undefined,
              render: statusBadge,
            },
            { key: "owner", label: "Owner" },
          ],
          rows: accounts,
          rowKey: (r) => r.id,
        }),
      )
    ),
    caseOf(
      "filters, the Columns menu, detail rows, selection + bulk bar and row actions together, with a search box (#cat-dt-all)",
      DataTable<Account>({
        id: "cat-dt-all",
        csrfToken: routes.csrfToken,
        title: "Accounts",
        selectable: true,
        bulkAction: "?bulk",
        bulkActions: html`${
          Button({ label: "Archive", size: "sm", type: "submit", attrs: { name: "op", value: "archive" } })
        }${Button({ label: "Clear", size: "sm", attrs: { "data-bulk-clear": "" } })}`,
        columnToggle: true,
        columns: [
          { key: "name", label: "Name", pinned: true, filter: { type: "text", placeholder: "Any name" } },
          {
            key: "status",
            label: "Status",
            filter: { type: "select", options: statusOptions },
            render: statusBadge,
          },
          {
            key: "plan",
            label: "Plan",
            filter: {
              type: "select",
              options: [{ value: "Free" }, { value: "Team" }, {
                value: "Scale",
              }],
              placeholder: "Any plan",
            },
          },
          { key: "owner", label: "Owner", filter: { type: "text", ariaLabel: "Filter by owner" } },
          { key: "seats", label: "Seats", numeric: true },
        ],
        rows: accounts,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-all"),
        rowActions: rowActions(routes, "cat-dt-all"),
        toolbar: Input({
          type: "search",
          placeholder: "Search",
          size: "sm",
          attrs: { "data-table-search": "", "aria-label": "Search every column" },
        }),
      }),
    ),
    caseOf(
      "filters and details as cards below 768 — the filter row lays out above the cards; Status arrives filtered (#cat-dt-filter-cards)",
      DataTable<Account>({
        id: "cat-dt-filter-cards",
        responsive: "cards",
        columns: [
          { key: "name", label: "Name", filter: { type: "text", placeholder: "Any name" } },
          {
            key: "status",
            label: "Status",
            filter: { type: "select", options: statusOptions, value: "Active" },
            render: statusBadge,
          },
          { key: "seats", label: "Seats", numeric: true },
        ],
        rows: accounts,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-filter-cards"),
      }),
    ),
    caseOf(
      "filterAction + columnToggle.action — the forms a page without the script submits; a filter value and a column choice from the request (#cat-dt-server)",
      DataTable<Account>({
        id: "cat-dt-server",
        csrfToken: routes.csrfToken,
        title: "Server-driven",
        selectable: true,
        bulkAction: "?bulk",
        bulkActions: Button({ label: "Archive", size: "sm", type: "submit", attrs: { name: "op", value: "archive" } }),
        sort: { key: "name", dir: "asc" },
        buildSortHref: (key, dir) => `?sort=${key}&dir=${dir}`,
        filterAction: "?filtered",
        filterFields: { sort: "name", dir: "asc", cols: ["", "status", "plan"] },
        columnToggle: { action: "?columns", visible: ["", "status", "plan"], fields: { sort: "name", dir: "asc" } },
        columns: [
          { key: "name", label: "Name", sortable: true, filter: { type: "text", name: "q", value: "north" } },
          { key: "status", label: "Status", filter: { type: "select", options: statusOptions }, render: statusBadge },
          // A second text filter: with two, a browser submits on Enter only through a rendered default button.
          { key: "plan", label: "Plan", filter: { type: "text", placeholder: "Any plan" } },
          { key: "owner", label: "Owner" },
        ],
        rows: accounts.filter((r) => r.name.toLowerCase().includes("north")),
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowDetail: (r) => detail(r, "cat-dt-server"),
        rowActions: (row) =>
          RowActions({
            id: `cat-dt-server-row-${row.id}`,
            ariaLabel: `Actions for ${row.name}`,
            csrfToken: routes.csrfToken ?? "demo-token",
            items: [{ label: "Open", href: "#" }, { label: "Lock", post: "?lock", fields: { id: row.id } }],
          }),
      }),
    ),
    caseOf(
      "UI review — a titled table (its name), rowHref (the whole row opens it), totals in the foot, shift-click range selection, sortable hints, a failed swap's notice (#cat-dt-review)",
      DataTable<Account>({
        id: "cat-dt-review",
        csrfToken: routes.csrfToken,
        title: "Accounts",
        selectable: true,
        bulkAction: "?bulk",
        bulkActions: Button({ label: "Archive", size: "sm", type: "submit", attrs: { name: "op", value: "archive" } }),
        buildSortHref: (key, dir) => `?sort=${key}&dir=${dir}`,
        sort: { key: "name", dir: "asc" },
        columns: [
          { key: "name", label: "Name", sortable: true },
          { key: "status", label: "Status", render: statusBadge },
          { key: "plan", label: "Plan", sortable: true },
          { key: "seats", label: "Seats", numeric: true, sortable: true },
        ],
        rows: accounts,
        rowKey: (r) => r.id,
        rowLabel: (r) => r.name,
        rowHref: (r) => `#account-${r.id}`,
        totals: { seats: String(accounts.reduce((sum, r) => sum + Number(r.seats), 0)) },
        responsive: "cards",
      }),
    ),
    caseOf(
      "fill — from 768px the destination column takes the spare width and ellipsizes (whole text in its title); a frame shadow from --data-table-shadow (#cat-dt-fill)",
      DataTable<Record<string, unknown>>({
        id: "cat-dt-fill",
        attrs: { class: "cat-dt-shadow" },
        columns: [
          { key: "slug", label: "Short link", mono: true },
          { key: "destination", label: "Destination", fill: true },
          { key: "clicks", label: "Clicks", numeric: true },
        ],
        rows: [
          {
            id: "l1",
            slug: "lnk.test/spring",
            destination:
              "https://example.com/campaigns/2026/spring-launch/landing-page?utm_source=newsletter&utm_medium=email&utm_campaign=spring",
            clicks: 1240,
          },
          { id: "l2", slug: "lnk.test/docs", destination: "https://example.com/docs", clicks: 87 },
        ],
        rowKey: (r) => String(r.id),
      }),
    ),
    caseOf(
      "wrap — a note reads whole, in lines between two widths (--data-table-wrap-min-width / -max-width); each row's last icon lines up, and a danger action alone has no separator (#cat-dt-wrap)",
      DataTable<Record<string, unknown>>({
        id: "cat-dt-wrap",
        columns: [
          { key: "ref", label: "Request", mono: true },
          { key: "note", label: "Note", wrap: true },
          { key: "amount", label: "Amount", numeric: true },
        ],
        rows: notes,
        rowKey: (r) => String(r.id),
        rowActions: (r) =>
          RowActions({
            id: `cat-dt-wrap-${r.id}`,
            display: "icons",
            csrfToken: routes.csrfToken,
            ariaLabel: `Actions for ${r.ref}`,
            items: [
              ...(r.id === "n2" ? [] : [{ label: "Edit", icon: "edit" as const, href: "#" }]),
              { label: "Delete", icon: "trash" as const, danger: true, post: "#" },
            ],
          }),
      }),
    ),
    caseOf(
      "wrap with fill — the column takes the spare width and wraps instead of cutting its text (#cat-dt-wrap-fill)",
      DataTable<Record<string, unknown>>({
        id: "cat-dt-wrap-fill",
        density: "compact",
        columns: [
          { key: "ref", label: "Request", mono: true, pinned: true },
          { key: "note", label: "Note", wrap: true, fill: true },
          { key: "amount", label: "Amount", numeric: true },
        ],
        rows: notes,
        rowKey: (r) => String(r.id),
      }),
    ),
    caseOf(
      "filterable — a filter that stands outside the table works on one of its columns (#cat-dt-filterable)",
      html`
        <div class="stack" data-filter-scope>
          ${Segmented({
            id: "cat-dt-status",
            name: "cat-dt-status",
            ariaLabel: "Status",
            value: "",
            inputAttrs: { "data-table-filter": "", "data-filter-col": "status" },
            options: [
              { value: "", label: "All" },
              { value: "Active", label: "Active" },
              { value: "Trial", label: "Trial" },
            ],
          })}${DataTable<Account>({
            id: "cat-dt-filterable",
            columns: [
              { key: "name", label: "Account" },
              { key: "status", label: "Status", filterable: true, render: statusBadge },
              { key: "plan", label: "Plan" },
            ],
            rows: accounts,
            rowKey: (r) => r.id,
          })}
        </div>
      `,
    ),
    caseOf(
      "rowGrow — with the page transition line in the app's CSS, a row grows into the page it opens and back (effectAttrs({ grow }) marks that page; the example app's /records shows it) (#cat-dt-grow)",
      DataTable<Account>({
        id: "cat-dt-grow",
        columns: [{ key: "name", label: "Account" }, { key: "plan", label: "Plan" }],
        rows: accounts.slice(0, 2),
        rowKey: (r) => r.id,
        rowHref: (r) => `#account-${r.id}`,
        rowGrow: true,
      }),
    ),
    // Sections, tiny charts, cells edited in place, pushed rows: ./data-grid.ts.
    ...gridCases(routes, state),
  ];
}
