/** Usage examples for components/action-strip — merged into examples/docs/usage.ts. */
import { ActionStrip } from "../../../components/action-strip/action-strip.ts";
import { DataTable, RowActions } from "../../../components/data-table/data-table.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/action-strip": [
    {
      title: "A link's actions: icons on a desktop, one sheet on a phone",
      render: () =>
        ActionStrip({
          id: "link-spring-sale-actions",
          ariaLabel: "Actions for spring-sale",
          csrfToken: "token-from-view",
          items: [
            { label: "Open", icon: "externalLink", href: "/links/spring-sale" },
            { label: "Copy link", icon: "copy", attrs: { "data-copy": "https://lnk.test/spring-sale" } },
            {
              label: "Delete link",
              icon: "trash",
              danger: true,
              post: "/links/spring-sale/delete",
              target: "#links",
              confirm: "It stops redirecting at once.",
              confirmTitle: "Delete spring-sale?",
              confirmType: "spring-sale",
            },
          ],
        }),
    },
    {
      title: "Folded behind the ⋮ on a desktop too (collapse), in a data table's rows",
      render: () =>
        DataTable({
          id: "domains",
          columns: [{ key: "host", label: "Domain" }, { key: "links", label: "Links", numeric: true }],
          rows: [{ host: "lnk.test", links: 412 }, { host: "go.acme.com", links: 37 }],
          rowKey: (row) => row.host,
          rowActions: (row) =>
            RowActions({
              id: `domains-${row.host.replaceAll(".", "-")}`,
              display: "icons",
              // Starts folded; a pointer resting on the row opens it too.
              collapse: { start: "collapsed", open: "hover" },
              ariaLabel: `Actions for ${row.host}`,
              items: [
                { label: "Settings", icon: "settings", href: `/domains/${row.host}` },
                { label: "Verify DNS", icon: "refresh", post: `/domains/${row.host}/verify`, target: "#domains" },
                {
                  label: "Remove",
                  icon: "trash",
                  danger: true,
                  post: `/domains/${row.host}/remove`,
                  confirm: "Its links stop redirecting.",
                },
              ],
            }),
        }),
    },
    {
      title: "In a data table's rows (RowActions display: icons)",
      render: () =>
        DataTable({
          id: "links",
          columns: [{ key: "slug", label: "Link" }, { key: "clicks", label: "Clicks", numeric: true }],
          rows: [{ slug: "spring-sale", clicks: 1204 }],
          rowKey: (row) => row.slug,
          rowActions: (row) =>
            RowActions({
              id: `links-${row.slug}`,
              display: "icons",
              ariaLabel: `Actions for ${row.slug}`,
              items: [
                { label: "Edit", icon: "edit", href: `/links/${row.slug}` },
                { label: "Delete", icon: "trash", danger: true, post: `/links/${row.slug}/delete`, confirm: "" },
              ],
            }),
        }),
    },
  ],
};
