/**
 * More cases for components/data-table — the data-grid opt-ins: sections
 * that fold, with subtotals and sticky headings (`groups`), columns of tiny
 * charts (`chart`), cells edited in place (`edit`) and rows the server
 * pushes (`live`). `gridCases()` is spread into the data-table entry by
 * ./data-table.ts; the example app serves the same fragments from real
 * routes (`/fragments/grid-cell`, `/fragments/grid-row`).
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import {
  DataTable,
  DataTableCellEditor,
  type DataTableChartType,
  type DataTableLiveInsert,
  type DataTableProps,
  DataTableRows,
  RowActions,
} from "../../../components/data-table/data-table.ts";
import { caseOf, caseRow, type CatalogueCase, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { fire } from "./live-status.ts";

export type GridLink = Record<string, unknown> & {
  id: string;
  name: string;
  short: string;
  team: string;
  clicks: number;
  /** Clicks on each of the last seven days. */
  week: number[];
};

/** Links by team, in team order: what a table with sections is given. */
export const gridLinks: GridLink[] = [
  {
    id: "spring",
    name: "Spring launch",
    short: "lnk.test/spring",
    team: "Marketing",
    clicks: 4812,
    week: [3, 5, 4, 8, 9, 7, 10],
  },
  {
    id: "n42",
    name: "Newsletter #42",
    short: "lnk.test/n42",
    team: "Marketing",
    clicks: 1930,
    week: [9, 7, 6, 4, 3, 3, 2],
  },
  {
    id: "web26",
    name: "Webinar",
    short: "lnk.test/web26",
    team: "Marketing",
    clicks: 1204,
    week: [1, 2, 2, 5, 8, 6, 4],
  },
  { id: "docs", name: "Docs home", short: "lnk.test/docs", team: "Product", clicks: 6105, week: [6, 6, 7, 7, 8, 8, 9] },
  { id: "log", name: "Changelog", short: "lnk.test/log", team: "Product", clicks: 842, week: [2, 4, 3, 5, 4, 6, 5] },
  {
    id: "pkit",
    name: "Partner kit",
    short: "lnk.test/pkit",
    team: "Partners",
    clicks: 377,
    week: [1, 1, 2, 2, 3, 4, 6],
  },
  {
    id: "ref",
    name: "Referral form",
    short: "lnk.test/ref",
    team: "Partners",
    clicks: 129,
    week: [1, 2, 1, 3, 2, 2, 4],
  },
];

/** The channels the live cases listen on — the example app declares each (`app.channel`). */
export const gridChannels = ["cat-grid-live", "cat-grid-log"] as const;

const chartTypes: DataTableChartType[] = ["bar", "bars"];
const inserts: DataTableLiveInsert[] = ["prepend", "append"];

const sum = (rows: readonly GridLink[]) => rows.reduce((n, row) => n + row.clicks, 0);
const columns = [
  { key: "name", label: "Link" },
  { key: "short", label: "Short URL", mono: true },
  { key: "clicks", label: "Clicks", numeric: true },
];

/** The names the editable cells saved (the app's, per process), else the sample's. */
const withNames = (names: CatalogueState["gridNames"]) =>
  gridLinks.map((row) => (names?.[row.id] ? { ...row, name: names[row.id] } : row));

/** The editable links table: the app's route renders a saved cell's editor from the same props. */
export function gridEditProps(routes: DemoRoutes, names?: CatalogueState["gridNames"]): DataTableProps<GridLink> {
  return {
    id: "cat-grid-edit",
    csrfToken: routes.csrfToken,
    title: "Links — click a name, or focus it and press F2",
    responsive: "cards",
    columns: [
      {
        key: "name",
        label: "Name",
        edit: {
          action: (row) => routes.gridCell(row.id),
          required: true,
          maxLength: 40,
          requiredMessage: "A link needs a name.",
        },
      },
      { key: "short", label: "Short URL", mono: true },
      { key: "clicks", label: "Clicks", numeric: true },
    ],
    rows: withNames(names).slice(0, 4),
    rowKey: (row) => row.id,
    rowLabel: (row) => row.short,
  };
}

/** The live links table: its rows, and the props a pushed row is rendered with. */
export function gridLiveProps(routes: DemoRoutes): DataTableProps<GridLink> {
  return {
    id: "cat-grid-live",
    title: "Links, live",
    columns: [
      { key: "name", label: "Link" },
      { key: "short", label: "Short URL", mono: true },
      { key: "clicks", label: "Clicks", numeric: true, chart: { type: chartTypes[0], max: 8000 } },
    ],
    rows: gridLinks.slice(0, 4),
    rowKey: (row) => row.id,
    live: { channel: gridChannels[0], action: routes.gridRow, insert: inserts[0], max: 6 },
  };
}

/**
 * The row a push names: a link already in the table with more clicks
 * (`bump` pushes so far), or a new one for `n<k>`.
 */
export function gridRowFor(key: string, bump = 1): GridLink {
  const known = gridLinks.find((row) => row.id === key);
  if (known) return { ...known, clicks: known.clicks + 120 * bump };
  const n = Number(key.replace(/\D/g, "")) || 1;
  return {
    id: key,
    name: `New link ${n}`,
    short: `lnk.test/new${n}`,
    team: "Marketing",
    clicks: 40 * n,
    week: [0, 0, 0, 0, 0, 1, n],
  };
}

/** What `live.action` answers with: the pushed row, rendered by the server. */
export function gridRowFragment(routes: DemoRoutes, key: string, bump = 1): Html {
  return DataTableRows(gridLiveProps(routes), [gridRowFor(key, bump)]);
}

type LogEvent = Record<string, unknown> & { id: string; kind: string; link: string; when: string };
const logEvents: LogEvent[] = [
  { id: "e0", kind: "Click", link: "lnk.test/docs", when: "2 min ago" },
  { id: "e-1", kind: "QR scan", link: "lnk.test/spring", when: "5 min ago" },
];
const logProps = (routes: DemoRoutes): DataTableProps<LogEvent> => ({
  id: "cat-grid-log",
  title: "Events, oldest first",
  columns: [
    { key: "kind", label: "Event" },
    { key: "link", label: "Link", mono: true },
    { key: "when", label: "When", numeric: true },
  ],
  rows: [...logEvents].reverse(),
  rowKey: (row) => row.id,
  live: {
    channel: gridChannels[1],
    action: routes.gridRow.replace("{key}", "{id}&log=1"),
    key: "id",
    insert: inserts[1],
    max: 5,
  },
});
/** An event row for the log's pushes (`{ id: "e<n>" }`). */
export function gridLogFragment(routes: DemoRoutes, id: string): Html {
  const n = Number(id.replace(/\D/g, "")) || 1;
  const kinds = ["Click", "QR scan", "Signup"];
  return DataTableRows(logProps(routes), [{ id, kind: kinds[n % 3], link: "lnk.test/spring", when: "just now" }]);
}

/** Stand-in replies for the static page (the demo harness's `data-demo-fragment`). */
const demoFragments = (url: (key: string) => string, render: (key: string) => Html, keys: string[]) =>
  keys.map((key) => html`<template data-demo-fragment="${url(key)}" data-demo-delay="200">${render(key)}</template>`);

export function gridCases(routes: DemoRoutes, state: CatalogueState): CatalogueCase[] {
  const editProps = gridEditProps(routes, state.gridNames);
  const rowUrl = (key: string) => routes.gridRow.replace("{key}", key);
  const logUrl = (key: string) => routes.gridRow.replace("{key}", `${key}&log=1`);
  return [
    caseOf(
      "groups — sections that fold (Partners is rendered folded), a row count, a subtotal per group, headings that stick under the header in a capped box; cards under their headings on a phone (#cat-grid-sections)",
      DataTable<GridLink>({
        id: "cat-grid-sections",
        title: "Links by team",
        responsive: "cards",
        maxHeight: "sm",
        selectable: true,
        bulkActions: Button({ label: "Archive", size: "sm" }),
        columns,
        rows: gridLinks,
        rowKey: (row) => row.id,
        rowGroup: (row) => row.team,
        groups: {
          collapsible: true,
          collapsed: (group) => group === "Partners",
          sticky: true,
          count: true,
          subtotal: (rows) => ({ clicks: sum(rows) }),
        },
      }),
    ),
    caseOf(
      "groups.subtotal as values per group — plain headings, the subtotal row keeps the actions column aligned (#cat-grid-totals)",
      DataTable<GridLink>({
        id: "cat-grid-totals",
        columns,
        rows: gridLinks,
        rowKey: (row) => row.id,
        rowGroup: (row) => row.team,
        rowActions: (row) =>
          RowActions({
            id: `cat-grid-totals-${row.id}`,
            ariaLabel: `Actions for ${row.name}`,
            items: [{ label: "Open", href: "#" }],
          }),
        groups: {
          subtotal: {
            Marketing: { clicks: 7946, short: "3 links" },
            Product: { clicks: 6947, short: "2 links" },
            Partners: { clicks: 506, short: "2 links" },
          },
        },
      }),
    ),
    caseOf(
      `chart ${chartTypes[1]} and ${
        chartTypes[0]
      } — seven days as tiny columns, the total as a bar against the largest on the page; the numbers are text (#cat-grid-charts)`,
      DataTable<GridLink>({
        id: "cat-grid-charts",
        responsive: "cards",
        columns: [
          { key: "name", label: "Link" },
          { key: "week", label: "Last 7 days", chart: { type: chartTypes[1] } },
          { key: "clicks", label: "Clicks", numeric: true, chart: { type: chartTypes[0] } },
        ],
        rows: gridLinks.slice(0, 5),
        rowKey: (row) => row.id,
      }),
    ),
    caseOf(
      "edit — each name is an InlineEdit posting to its row's route and swapping the reply in place; Enter or F2 edits, Escape cancels (#cat-grid-edit)",
      DataTable<GridLink>(editProps),
    ),
    caseOf(
      'density "compact" in a Card({ flush }) — folding sections, bars and an editable column at 28px rows, the table meeting the card\'s edges (#cat-grid-compact)',
      Card({
        title: "Links by team",
        flush: true,
        body: DataTable<GridLink>({
          id: "cat-grid-compact",
          csrfToken: routes.csrfToken,
          density: "compact",
          responsive: "cards",
          columns: [
            { key: "name", label: "Name", edit: { action: (row) => routes.gridCell(row.id), required: true } },
            { key: "week", label: "Last 7 days", chart: { type: chartTypes[1] } },
            { key: "clicks", label: "Clicks", numeric: true, chart: { type: chartTypes[0] } },
          ],
          rows: gridLinks.slice(0, 5),
          rowKey: (row) => row.id,
          rowGroup: (row) => row.team,
          groups: { collapsible: true, count: true, subtotal: (rows) => ({ clicks: sum(rows) }) },
        }),
      }),
    ),
    caseOf(
      "DataTableCellEditor — what a cell's save is answered with; here the server refused the value (#cat-grid-edit-err)",
      DataTableCellEditor<GridLink>({ ...editProps, id: "cat-grid-edit-err" }, "name", editProps.rows[0], {
        error: "A link needs a name.",
        value: "",
      }),
    ),
    caseOf(
      `live, insert ${
        inserts[0]
      } — a push fetches the row the server renders (DataTableRows): a new key lands on top, a known key replaces its row; both glow (#cat-grid-live)`,
      html`<div data-demo-runtime>${
        caseRow(
          fire(
            "Push a new link",
            "rapid:push",
            { channel: gridChannels[0], data: { key: "n{n}" } },
            "cat-grid-live-new",
          ),
          fire("Push clicks for Spring launch", "rapid:push", {
            channel: gridChannels[0],
            data: { key: "spring" },
          }, "cat-grid-live-update"),
        )
      }${DataTable<GridLink>(gridLiveProps(routes))}${
        demoFragments(rowUrl, (key) => gridRowFragment(routes, key), [
          "spring",
          ...Array.from({ length: 8 }, (_, i) => `n${i + 1}`),
        ])
      }</div>`,
    ),
    caseOf(
      `live, insert ${inserts[1]} · key "id" · max 5 — a log that grows at its end (#cat-grid-log)`,
      html`<div data-demo-runtime>${
        caseRow(
          fire("Push an event", "rapid:push", { channel: gridChannels[1], data: { id: "e{n}" } }, "cat-grid-log-push"),
        )
      }${DataTable<LogEvent>(logProps(routes))}${
        demoFragments(logUrl, (key) => gridLogFragment(routes, key), Array.from({ length: 8 }, (_, i) => `e${i + 1}`))
      }</div>`,
    ),
  ];
}
