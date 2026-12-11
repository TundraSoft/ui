/** Usage examples for components/explorer — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { Explorer, type ExplorerItem } from "../../../components/explorer/explorer.ts";
import { Pagination } from "../../../components/pagination/pagination.ts";
import { Icon } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

type File = ExplorerItem & { size: string; modified: string };
type Link = ExplorerItem & { clicks: number; status: "Active" | "Disabled" };

const files: File[] = [
  { kind: "folder", id: "brand", label: "Brand assets", href: "/files/brand", size: "24 items", modified: "Dec 8" },
  {
    kind: "item",
    id: "brief",
    label: "Brief.pdf",
    sheet: "file-brief",
    tone: "danger",
    size: "2.4 MB",
    modified: "Dec 10",
  },
];

const links: Link[] = [
  {
    kind: "item",
    id: "pricing",
    label: "Pricing page",
    href: "/links/pricing",
    icon: Icon("link", { size: 16 }),
    sub: "brv.ly/pricing → acme.test/pricing",
    clicks: 4812,
    status: "Active",
  },
];

export const usage: Record<string, UsageExample[]> = {
  "components/explorer": [
    {
      title: "A file browser with a folder panel",
      note:
        "Search filters the rows on the page; a file opens its `Sheet`, a folder its `href`. Right-click opens the row's ⋮ menu.",
      render: () =>
        Explorer<File>({
          id: "files",
          ariaLabel: "Files in Marketing",
          items: files,
          columns: [
            { key: "modified", label: "Modified" },
            { key: "size", label: "Size", numeric: true, tile: true },
          ],
          tree: {
            nodes: [{ label: "Marketing", href: "/files/marketing", selected: true, badge: 2 }],
            footer: Button({ label: "New folder", variant: "ghost", size: "sm", href: "/files/new" }),
          },
          path: [{ label: "Workspace", href: "/files" }, { label: "Marketing" }],
          search: true,
          actions: (row) => ({
            quick: row.kind === "item"
              ? [{ label: "Download", icon: "download", href: `/files/${row.id}/download` }]
              : [],
            menu: [{ label: "Rename", href: `/files/${row.id}/rename` }, {
              label: "Delete",
              post: `/files/${row.id}/delete`,
              danger: true,
            }],
          }),
        }),
    },
    {
      title: "Links, driven by the server",
      note:
        "The view switch, sorting, search and paging are URLs, so every state survives a reload and works without script; under rAPId's runtime each swaps `#links` in place and pushes the URL.",
      render: () =>
        Explorer<Link>({
          id: "links",
          ariaLabel: "Links",
          items: links,
          name: { label: "Link", sortable: true },
          columns: [
            { key: "status", label: "Status", cell: (row) => Badge({ label: row.status, variant: "success" }) },
            { key: "clicks", label: "Clicks", numeric: true, sortable: true, tile: true },
          ],
          sort: { key: "clicks", dir: "desc" },
          buildSortHref: (key, dir) => `/links?sort=${key}:${dir}`,
          view: "list",
          viewHref: (view) => `/links?show=${view}`,
          search: { action: "/links", name: "q", value: "", fields: { show: "list" } },
          csrfToken: "token-from-view",
          selection: {
            action: "/links/bulk",
            actions: html`${
              Button({ label: "Disable", size: "sm", type: "submit", attrs: { name: "op", value: "disable" } })
            }`,
            selectAll: { total: 128 },
            rowSelectable: (row) => row.kind === "item",
          },
          actions: (row) => ({
            quick: [
              { label: "Copy short link", icon: "copy", copy: `https://brv.ly/${row.id}` },
              { label: "Open", icon: "externalLink", href: `/links/${row.id}` },
            ],
            menu: [{ label: "Edit", href: `/links/${row.id}/edit` }],
          }),
          pagination: Pagination({ page: 1, totalPages: 4, buildHref: (page) => `/links?page=${page}` }),
        }),
    },
  ],
};
