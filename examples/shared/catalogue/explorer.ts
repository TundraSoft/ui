/** Catalogue cases for components/explorer — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { ActionSheet } from "../../../components/action-strip/action-strip.ts";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { Empty } from "../../../components/empty/empty.ts";
import { Modal } from "../../../components/modal/modal.ts";
import {
  Explorer,
  type ExplorerActions,
  type ExplorerColumn,
  ExplorerIcon,
  type ExplorerItem,
  type ExplorerKind,
  type ExplorerTone,
  type ExplorerView,
} from "../../../components/explorer/explorer.ts";
import { Pagination } from "../../../components/pagination/pagination.ts";
import { TabLinks } from "../../../components/tabs/tabs.ts";
import type { TreeNode } from "../../../components/tree/tree.ts";
import { Icon, type IconName } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const kinds: ExplorerKind[] = ["folder", "item"];
const views: ExplorerView[] = ["list", "grid"];
const tones: ExplorerTone[] = ["neutral", "accent", "success", "warning", "danger", "info"];

/* ------------------------------------------------------------- files */

type Doc = ExplorerItem & { owner: string; modified: string; size: string };

const doc = (
  id: string,
  label: string,
  icon: IconName,
  tone: ExplorerTone,
  size: string,
  extra: Partial<Doc> = {},
): Doc => ({
  kind: icon === "folder" ? "folder" : "item",
  id,
  label,
  href: "#",
  icon: Icon(icon, { size: 18 }),
  tone,
  owner: "Jamie Sun",
  modified: "Dec 9, 2026",
  size,
  ...extra,
});

const docs: Doc[] = [
  doc("brand", "Brand assets", "folder", "accent", "24 items", { owner: "Priya N." }),
  doc("social", "Social posts", "folder", "accent", "12 items"),
  doc("budget", "Budget 2026.xlsx", "table", "success", "96 KB", { owner: "Marcus T." }),
  doc("hero", "Hero banner.png", "image", "warning", "3.1 MB", {
    marks: html`${Icon("star", { size: 13 })}<span class="sr-only">Starred</span>`,
  }),
  doc("brief", "Q1 campaign brief.pdf", "file", "danger", "2.4 MB", { modified: "Dec 10, 2026" }),
  doc("landing", "landing-page.tsx", "code", "info", "12 KB", { owner: "Priya N." }),
  doc("press", "Press kit.zip", "tag", "neutral", "42 MB", { owner: "Robin D." }),
];

const docColumns: ExplorerColumn<Doc>[] = [
  { key: "owner", label: "Owner" },
  { key: "modified", label: "Modified", sortable: true },
  { key: "size", label: "Size", numeric: true, sortable: true, tile: true },
];

const docActions = (row: Doc): ExplorerActions => ({
  quick: row.kind === "folder" ? [] : [{ label: "Download", icon: "download", href: "#" }],
  menu: [
    { label: row.kind === "folder" ? "Open" : "Details", href: "#" },
    { label: "Rename", href: "#" },
    { label: "Move to…", href: "#" },
    {
      label: "Delete",
      post: "?delete",
      fields: { id: row.id },
      danger: true,
      confirm: `Delete ${row.label}?`,
    },
  ],
});

/** docActions with an icon on every menu item, for actionsDisplay "icons". */
const iconActions = (row: Doc): ExplorerActions => ({
  quick: row.kind === "folder" ? [] : [{ label: "Download", icon: "download", href: "#" }],
  menu: [
    { label: row.kind === "folder" ? "Open" : "Details", icon: row.kind === "folder" ? "folder" : "file", href: "#" },
    { label: "Rename", icon: "edit", href: "#" },
    { label: "Move to…", icon: "send", href: "#" },
    {
      label: "Delete",
      icon: "trash",
      post: "?delete",
      fields: { id: row.id },
      danger: true,
      confirm: `Delete ${row.label}?`,
    },
  ],
});

const folderTree: TreeNode[] = [
  {
    label: "Workspace",
    icon: Icon("home", { size: 16 }),
    expanded: true,
    children: [
      { label: "Brand assets", href: "#", icon: Icon("folder", { size: 16 }), badge: 24 },
      {
        label: "Finance",
        href: "#",
        icon: Icon("folder", { size: 16 }),
        badge: html`${Icon("lock", { size: 12 })}<span class="sr-only">Restricted</span>`,
      },
      {
        label: "Marketing",
        icon: Icon("folder", { size: 16 }),
        expanded: true,
        children: [
          {
            label: "Campaigns 2026",
            href: "#",
            icon: Icon("folder", { size: 16 }),
            expanded: true,
            active: true,
            badge: "7 here · 40 in all",
            children: [
              {
                label: "EU",
                href: "#",
                icon: Icon("folder", { size: 16 }),
                children: [{
                  label: "Germany",
                  href: "#",
                  icon: Icon("folder", { size: 16 }),
                  children: [{ label: "Berlin", href: "#", icon: Icon("folder", { size: 16 }), badge: 2 }],
                }],
              },
              { label: "US", href: "#", icon: Icon("folder", { size: 16 }) },
            ],
          },
          {
            label: "Events",
            href: "#",
            icon: Icon("folder", { size: 16 }),
            children: [{ label: "EU", href: "#", icon: Icon("folder", { size: 16 }) }],
          },
        ],
      },
    ],
  },
  { label: "Trash", href: "#", icon: Icon("trash", { size: 16 }), badge: 3 },
];

const bulk = (...ops: [string, string][]) =>
  html`${
    ops.map(([label, op]) =>
      Button({
        label,
        size: "sm",
        variant: op === "delete" ? "danger" : "outline",
        type: "submit",
        attrs: {
          name: "op",
          value: op,
          "data-confirm": op === "delete" ? "Delete the selected rows?" : undefined,
        },
      })
    )
  }`;

/* ------------------------------------------------------------- links */

type Link = ExplorerItem & { status?: "Active" | "Disabled" | "Expired"; clicks: number; created: string };

const STATUS = { Active: "success", Disabled: "neutral", Expired: "warning" } as const;

const link = (id: string, label: string, slug: string, to: string, extra: Partial<Link>): Link => ({
  kind: "item",
  id,
  label,
  href: "#",
  icon: Icon("link", { size: 16 }),
  sub: html`<span class="text-mono">lnk.test/${slug}</span> → ${to}`,
  clicks: 0,
  created: "Dec 2",
  ...extra,
});

const links: Link[] = [
  {
    kind: "folder",
    id: "spring",
    label: "Spring launch",
    href: "#",
    tone: "accent",
    clicks: 18_420,
    created: "Nov 30",
    marks: html`${Icon("lock", { size: 13 })}<span class="sr-only">Restricted</span>`,
  },
  link("pricing", "Pricing page", "pricing", "acme.test/pricing", { status: "Active", clicks: 4_812 }),
  link("webinar", "Webinar sign-up", "live", "acme.test/webinar?ref=mail", { status: "Active", clicks: 1_207 }),
  link("beta", "Beta waitlist", "beta", "acme.test/beta", { status: "Disabled", clicks: 96 }),
  link("bf", "Black Friday", "bf26", "acme.test/sale", { status: "Expired", clicks: 22_031 }),
];

/** Short links named by their address: `labelHtml` lets the address break after the host. */
const shortLink = (id: string, host: string, slug: string, to: string, extra: Partial<Link>): Link => ({
  ...link(id, `${host}/${slug}`, slug, to, extra),
  labelHtml: html`${host}/<wbr>${slug}`,
  sub: to,
});

const shortLinks: Link[] = [
  shortLink("q3", "go.northwind.com", "q3-launch", "northwind.com/launch/q3", { status: "Active", clicks: 3_904 }),
  shortLink("careers", "go.northwind.com", "careers-engineering-2027", "jobs.northwind.com", {
    status: "Active",
    clicks: 611,
  }),
  shortLink("press", "lnk.test", "press-kit", "northwind.com/press", { status: "Disabled", clicks: 48 }),
];

const linkColumns: ExplorerColumn<Link>[] = [
  {
    key: "status",
    label: "Status",
    render: (row) => row.status ? Badge({ label: row.status, tone: STATUS[row.status] }) : "",
  },
  {
    key: "clicks",
    label: "Clicks",
    numeric: true,
    sortable: true,
    tile: true,
    render: (row) => row.clicks.toLocaleString("en-US"),
  },
  { key: "created", label: "Created", sortable: true },
];

const linkActions = (row: Link): ExplorerActions =>
  row.kind === "folder" ? { menu: [{ label: "Open", href: "#" }, { label: "Rename", href: "#" }] } : {
    quick: [
      { label: "Copy short link", icon: "copy", copy: `https://lnk.test/${row.id}` },
      { label: "QR code", icon: "image", attrs: { "data-modal-open": "#cat-explorer-qr" } },
      { label: "Open", icon: "externalLink", href: "#" },
    ],
    menu: [
      { label: "Edit", href: "#" },
      { label: "Move to…", href: "#" },
      { label: "Disable", post: "?disable", fields: { id: row.id } },
      { label: "Delete", post: "?delete", fields: { id: row.id }, danger: true, confirm: "Delete this link?" },
    ],
  };

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "explorer",
    cases: [
      caseOf(
        "everything: folder panel (a search box, badges, a footer slot), breadcrumb, search on the page, selection with a bulk bar, quick actions, ⋮ menu, right-click (on a phone a folder picker of links, five levels deep — tree.phone: picker) (#cat-explorer-files)",
        Explorer<Doc>({
          id: "cat-explorer-files",
          csrfToken: routes.csrfToken,
          ariaLabel: "Files in Campaigns 2026",
          items: docs,
          columns: docColumns,
          name: { sortable: true },
          sort: { key: "name", dir: "asc" },
          buildSortHref: (key, dir) => `?sort=${key}&dir=${dir}`,
          tree: {
            nodes: folderTree,
            search: true,
            footer: Button({
              label: "New folder",
              variant: "ghost",
              size: "sm",
              iconStart: Icon("plus", { size: 14 }),
            }),
          },
          path: [{ label: "Workspace", href: "#" }, { label: "Marketing", href: "#" }, { label: "Campaigns 2026" }],
          search: true,
          selectable: true,
          bulkAction: "?bulk",
          bulkActions: bulk(["Download", "download"], ["Move", "move"], ["Delete", "delete"]),
          actions: docActions,
          footer: "2 folders · 5 files",
        }),
      ),
      caseOf(
        "the same rows as tiles (view: grid) — a column with tile: true shows under the name; tree.phone: hidden leaves the breadcrumb alone on a phone (#cat-explorer-grid)",
        Explorer<Doc>({
          id: "cat-explorer-grid",
          csrfToken: routes.csrfToken,
          ariaLabel: "Files as tiles",
          items: docs,
          tree: { nodes: folderTree, phone: "hidden" },
          columns: docColumns,
          view: "grid",
          selectable: true,
          bulkAction: "?bulk",
          bulkActions: bulk(["Move", "move"], ["Delete", "delete"]),
          actions: docActions,
        }),
      ),
      caseOf(
        "server-driven links: viewHref (the switch is links), a server search form, status links in the toolbar, a strip above the rows, quick Copy / QR / Open, links alone selectable (rowSelectable), select all matching, a CSRF field on every post (csrfToken), pagination (#cat-explorer-links)",
        html`${
          Explorer<Link>({
            id: "cat-explorer-links",
            ariaLabel: "Links in Spring launch",
            items: links,
            columns: linkColumns,
            name: { label: "Link", sortable: true },
            sort: { key: "clicks", dir: "desc" },
            buildSortHref: (key, dir) => `?sort=${key}:${dir}`,
            path: [{ label: "Links", href: "#" }, { label: "Spring launch" }],
            search: { action: "?", name: "q", value: "", fields: { show: "list" } },
            viewHref: (view) => `?show=${view}`,
            toolbar: TabLinks({
              ariaLabel: "Status",
              variant: "pills",
              items: [
                { label: "All", href: "?", active: true, count: 4 },
                { label: "Active", href: "?status=eq:active", count: 2 },
                { label: "Disabled", href: "?status=eq:disabled", count: 1 },
                { label: "Expired", href: "?status=eq:expired", count: 1 },
              ],
            }),
            above: html`<div class="cluster">${Badge({ label: "UTM: spring-launch", mono: true })}${
              Badge({ label: "Domain: lnk.test", mono: true })
            }${Badge({ label: "QR: styled", mono: true })}</div>`,
            csrfToken: routes.csrfToken ?? "demo-token",
            selectable: true,
            bulkAction: "?bulk",
            bulkActions: bulk(["Enable", "enable"], ["Disable", "disable"], ["Delete", "delete"]),
            selectAll: { total: 128, fields: { status: "eq:active" } },
            rowSelectable: (row) => row.kind === "item",
            actions: linkActions,
            footer: "1 folder · 4 links",
            pagination: Pagination({ page: 1, totalPages: 32, buildHref: (page) => `?page=${page}` }),
          })
        }${
          Modal({
            id: "cat-explorer-qr",
            title: "QR code",
            body: html`<p>The link's QR code would show here.</p>`,
          })
        }`,
      ),
      caseOf(
        'short links as the names: labelHtml draws each with a <wbr> after the host, wrap: "word" breaks a narrow column only there, and the ⋮ menu is still named from the plain label (#cat-explorer-short)',
        Explorer<Link>({
          id: "cat-explorer-short",
          csrfToken: routes.csrfToken,
          ariaLabel: "Short links",
          items: shortLinks,
          columns: linkColumns.filter((column) => column.key !== "created"),
          name: { label: "Short link" },
          wrap: "word",
          actions: linkActions,
        }),
      ),
      caseOf(
        "in a narrow place on a wide screen, below 40rem of its own width: the folder picker instead of the panel, as on a phone (#cat-explorer-narrow)",
        html`<div class="cat-explorer-narrow">${
          Explorer<Doc>({
            id: "cat-explorer-narrow",
            csrfToken: routes.csrfToken,
            ariaLabel: "Files beside a sidebar",
            items: docs.slice(0, 4),
            tree: { nodes: folderTree },
            path: [{ label: "Workspace", href: "#" }, { label: "Marketing", href: "#" }, { label: "Campaigns 2026" }],
            search: true,
            actions: docActions,
          })
        }</div>`,
      ),
      caseOf(
        "nothing around it: no folder panel, no breadcrumb, no search, no switch (switcher: false); the name as a plain label that breaks anywhere when it must (wrap: anywhere, the default)",
        Explorer<Doc>({
          id: "cat-explorer-bare",
          wrap: "anywhere",
          ariaLabel: "Recent files",
          items: docs.slice(2, 5),
          columns: docColumns,
          switcher: false,
        }),
      ),
      caseOf(
        'row actions as the in-row strip (actionsDisplay: "strip"): from 768px in a list the ⋮ opens a strip over the row, a tile or a phone card keeps the menu (#cat-explorer-strip)',
        Explorer<Doc>({
          id: "cat-explorer-strip",
          csrfToken: routes.csrfToken,
          ariaLabel: "Files with strip actions",
          items: docs.slice(0, 4),
          columns: docColumns,
          actionsDisplay: "strip",
          actions: docActions,
        }),
      ),
      caseOf(
        'row actions as collapsed icons (actionsDisplay: "icons", actionsCollapse: true): from 768px in a list the quick actions stay out and the rest fold behind a ⋮ that slides them out over the row; right-click or Shift+F10 expands it; on a tile or a phone card the ⋮ opens the ActionSheet of the page, or the menu when the page has none (#cat-explorer-icons)',
        Explorer<Doc>({
          id: "cat-explorer-icons",
          csrfToken: routes.csrfToken,
          ariaLabel: "Files with folded icon actions",
          items: docs.slice(0, 4),
          columns: docColumns,
          actionsDisplay: "icons",
          actionsCollapse: true,
          actions: iconActions,
        }),
      ),
      caseOf("ActionSheet — the page's one sheet, for the ⋮ above on a tile or a phone card", ActionSheet()),
      caseOf(
        "an empty folder (empty)",
        Explorer<Doc>({
          id: "cat-explorer-empty",
          ariaLabel: "Files in Events",
          items: [],
          columns: docColumns,
          path: [{ label: "Workspace", href: "#" }, { label: "Events" }],
          empty: Empty({
            variant: "inline",
            icon: "folder",
            title: "This folder is empty",
            text: "Upload files or create a folder.",
          }),
        }),
      ),
      caseOf(
        `kinds ${kinds.join(" / ")}, views ${views.join(" / ")} — ExplorerIcon tones`,
        caseRow(...tones.map((tone) => html`<span class="cluster">${ExplorerIcon("folder", tone)}${tone}</span>`)),
      ),
    ],
  };
}
