/** Catalogue cases for components/sortable — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Button } from "../../../components/button/button.ts";
import { DataTable } from "../../../components/data-table/data-table.ts";
import { ScrollArea } from "../../../components/scroll-area/scroll-area.ts";
import { CsrfField } from "../../../components/form/form.ts";
import {
  sortableAttrs,
  SortableHandle,
  type SortableItem,
  sortableItemAttrs,
  SortableList,
  type SortableOrientation,
} from "../../../components/sortable/sortable.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** Items of different heights: a drag has to cope with a tall one passing a short one. */
const tasks: SortableItem[] = [
  { id: "brief", label: "Write the brief" },
  {
    id: "review",
    label: "Design review",
    content: html`<span class="stack stack--sm"><strong>Design review</strong><span class="text-muted">Two rounds with
        the product team, then sign-off from legal before anything ships.</span></span>`,
  },
  { id: "build", label: "Build" },
  {
    id: "launch",
    label: "Launch",
    content: html`<span class="cluster">Launch ${Badge({ label: "Friday", tone: "accent" })}</span>`,
  },
  { id: "retro", label: "Retrospective" },
];

const plain = (prefix: string, labels: string[]): SortableItem[] =>
  labels.map((label, i) => ({ id: `${prefix}${i + 1}`, label }));

const stages = ["Backlog", "In progress", "In review", "Done"];
const tiles = ["Revenue", "Signups", "Churn", "Latency", "Errors", "Uptime", "Tickets", "NPS"];
const cities = [
  "Accra",
  "Bergen",
  "Cusco",
  "Dakar",
  "Esbjerg",
  "Fukuoka",
  "Galway",
  "Hobart",
  "Izmir",
  "Jaipur",
  "Kigali",
  "Lima",
  "Malmö",
  "Nairobi",
];

type Step = { id: string; name: string; owner: string; due: string };
const steps: Step[] = [
  { id: "s1", name: "Freeze the branch", owner: "Ada", due: "Mon" },
  { id: "s2", name: "Run the migration", owner: "Grace", due: "Tue" },
  { id: "s3", name: "Smoke test", owner: "Linus", due: "Wed" },
  { id: "s4", name: "Announce", owner: "Margaret", due: "Thu" },
];

/** The layouts other than the default stack. */
const flows: { orientation: SortableOrientation; id: string; items: SortableItem[]; note: string }[] = [
  {
    orientation: "horizontal",
    id: "cat-sortable-row",
    items: plain("col", stages),
    note: "a row that scrolls inside itself",
  },
  { orientation: "grid", id: "cat-sortable-grid", items: plain("tile", tiles), note: "a wrapping grid of tiles" },
];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "sortable",
    cases: [
      caseOf(
        "orientation vertical — handles, items of different heights; the hidden inputs post in DOM order; Move up / Move down buttons on every item, with fallback also without the script (#cat-sortable-list in #cat-sortable-form)",
        html`
          <form class="stack" id="cat-sortable-form" method="post" action="?reorder">${CsrfField({
            token: routes.csrfToken,
          })}
            ${SortableList({
              id: "cat-sortable-list",
              ariaLabel: "Launch checklist",
              orientation: "vertical",
              items: tasks,
              fallback: true,
            })}
            <div>${Button({ label: "Save order", type: "submit", size: "sm" })}</div>
          </form>
        `,
      ),
      caseOf(
        "lift — drag lift: the picked-up item grows a little and hangs from where it is held, the held end leading and tipping up, the far end trailing at a slight angle (#cat-sortable-lift)",
        html`
          <div class="cat-narrow">${SortableList({
            id: "cat-sortable-lift",
            ariaLabel: "Release checklist",
            lift: true,
            name: "lifted",
            items: plain("l", ["Freeze the branch", "Run the suites", "Write the notes", "Tag the release"]),
          })}</div>
        `,
      ),
      caseOf(
        "handle: false — the whole item drags (press and hold with a finger); the item itself takes the keyboard (#cat-sortable-whole)",
        html`
          <div class="cat-narrow">${SortableList({
            id: "cat-sortable-whole",
            ariaLabel: "Priorities",
            handle: false,
            name: "priority",
            items: plain("p", ["Reliability", "Speed", "Polish", "Reach"]),
          })}</div>
        `,
      ),
      ...flows.map((flow) =>
        caseOf(
          `orientation ${flow.orientation} — ${flow.note} (#${flow.id})`,
          SortableList({
            id: flow.id,
            ariaLabel: flow.orientation === "grid" ? "Dashboard tiles" : "Board columns",
            orientation: flow.orientation,
            name: flow.orientation,
            items: flow.items,
          }),
        )
      ),
      caseOf(
        'orientation horizontal under dir="rtl" — the row runs right to left and the arrow keys follow (#cat-sortable-rtl)',
        html`
          <div dir="rtl">${SortableList({
            id: "cat-sortable-rtl",
            ariaLabel: "Board columns, right to left",
            orientation: "horizontal",
            name: "rtl",
            items: plain("rtl", stages),
          })}</div>
        `,
      ),
      caseOf(
        "table rows — DataTable with attrs: sortableAttrs(), rowAttrs: sortableItemAttrs() and a SortableHandle cell; the inputs point at a form elsewhere (#cat-sortable-rows, #cat-sortable-rows-form)",
        DataTable<Step>({
          id: "cat-sortable-rows",
          title: "Release steps",
          attrs: sortableAttrs(),
          rows: steps,
          rowKey: (row) => row.id,
          rowAttrs: (row) => sortableItemAttrs({ id: row.id, label: row.name }),
          columns: [
            {
              key: "order",
              label: "Order",
              render: (row) =>
                SortableHandle({
                  id: `cat-sortable-rows-handle-${row.id}`,
                  label: row.name,
                  name: "step",
                  value: row.id,
                  form: "cat-sortable-rows-form",
                }),
            },
            { key: "name", label: "Step" },
            { key: "owner", label: "Owner" },
            { key: "due", label: "Due" },
          ],
          footer: html`<form id="cat-sortable-rows-form" method="post" action="?reorder">${
            CsrfField({ token: routes.csrfToken })
          }${Button({ label: "Save order", type: "submit", size: "sm", variant: "outline" })}</form>`,
        }),
      ),
      caseOf(
        "inside a scroll box — dragging near its edge scrolls it (#cat-sortable-scroll in #cat-sortable-box)",
        html`
          <div class="cat-narrow">${ScrollArea({
            maxHeight: "sm",
            attrs: { id: "cat-sortable-box" },
            content: SortableList({
              id: "cat-sortable-scroll",
              ariaLabel: "Stops",
              name: "stop",
              items: plain("stop", cities),
            }),
          })}</div>
        `,
      ),
      caseOf(
        "autosubmit — a drop that changes the order submits the form (#cat-sortable-auto in #cat-sortable-auto-form)",
        html`
          <form class="cat-narrow" id="cat-sortable-auto-form" method="post" action="?reorder">${CsrfField({
            token: routes.csrfToken,
          })}${SortableList({
            id: "cat-sortable-auto",
            ariaLabel: "Favourites",
            autosubmit: true,
            name: "favourite",
            items: plain("fav", ["Inbox", "Reports", "Billing"]),
          })}</form>
        `,
      ),
      caseOf(
        "labels — every announcement, the instructions and the handle names reworded (#cat-sortable-labels)",
        html`
          <div class="cat-narrow">${SortableList({
            id: "cat-sortable-labels",
            ariaLabel: "Playlist",
            name: "track",
            items: plain("track", ["Intro", "Verse", "Chorus"]),
            labels: {
              handle: "Move {item}",
              instructions: "Space picks up, arrows move, Space puts down, Escape undoes.",
              lifted: "Picked up {item}, {position} of {total}.",
              moved: "{item} is now {position} of {total}.",
              dropped: "Put down {item} at {position} of {total}.",
              cancelled: "{item} went back to {position} of {total}.",
              moveUp: "{item}: earlier",
              moveDown: "{item}: later",
            },
          })}</div>
        `,
      ),
      caseOf(
        "moveButtons: false — the handle alone, for a list with another way to reorder (#cat-sortable-drag-only)",
        html`
          <div class="cat-narrow">${SortableList({
            id: "cat-sortable-drag-only",
            ariaLabel: "Drag-only order",
            moveButtons: false,
            name: "dragged",
            items: plain("drag", ["North", "East", "South"]),
          })}</div>
        `,
      ),
      caseOf(
        "disabled — nothing drags, the order still posts (#cat-sortable-off)",
        html`
          <div class="cat-narrow">${SortableList({
            id: "cat-sortable-off",
            ariaLabel: "Locked order",
            disabled: true,
            name: "locked",
            items: plain("lock", ["First", "Second", "Third"]),
          })}</div>
        `,
      ),
    ],
  };
}
