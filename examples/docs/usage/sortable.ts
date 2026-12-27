/** Usage examples for components/sortable — merged into examples/docs/usage.ts. */
import { DataTable } from "../../../components/data-table/data-table.ts";
import {
  sortableAttrs,
  SortableHandle,
  sortableItemAttrs,
  SortableList,
} from "../../../components/sortable/sortable.ts";
import type { UsageExample } from "../usage.ts";

type Step = { id: string; name: string; owner: string };
const steps: Step[] = [
  { id: "freeze", name: "Freeze the branch", owner: "Ada" },
  { id: "migrate", name: "Run the migration", owner: "Grace" },
  { id: "announce", name: "Announce", owner: "Margaret" },
];

export const usage: Record<string, UsageExample[]> = {
  "components/sortable": [
    {
      title: "A checklist whose order is a form field",
      note:
        "Put the list in a `<form>` (or point `form` at one): every item carries a hidden `order` input, so the values arrive in DOM order — `sortableOrder(body)` reads them in a handler and also applies a Move up / Move down press from a page without the script (`fallback`; with the script those buttons move the item in place).",
      render: () =>
        SortableList({
          id: "checklist",
          ariaLabel: "Launch checklist",
          form: "checklist-form",
          fallback: true,
          items: [
            { id: "brief", label: "Write the brief" },
            { id: "review", label: "Design review" },
            { id: "launch", label: "Launch" },
          ],
        }),
    },
    {
      title: "A list whose items lift when picked up",
      note:
        "`lift` grows the dragged item a little from where it is held and hangs it from the pointer: the held end leads, the far end trails at a slight angle and settles level when the pointer stops, and the held end tips up towards you. Reduced motion keeps the plain drag.",
      render: () =>
        SortableList({
          id: "release",
          ariaLabel: "Release checklist",
          name: "step",
          lift: true,
          items: [
            { id: "freeze", label: "Freeze the branch" },
            { id: "suites", label: "Run the suites" },
            { id: "notes", label: "Write the notes" },
          ],
        }),
    },
    {
      title: "Dashboard tiles that save as they are dropped",
      note:
        "`autosubmit` calls `requestSubmit()` on the form after a drop that changed the order; with `data-action` on that form rAPId swaps the reply in. `sortable:change` (`detail: { id, from, to, fromIndex, toIndex, ids }`) fires either way, and cancelling it puts the item back and submits nothing.",
      render: () =>
        SortableList({
          id: "tiles",
          ariaLabel: "Dashboard tiles",
          orientation: "grid",
          name: "tile",
          form: "tiles-form",
          autosubmit: true,
          items: [
            { id: "revenue", label: "Revenue" },
            { id: "signups", label: "Signups" },
            { id: "churn", label: "Churn" },
            { id: "uptime", label: "Uptime" },
          ],
        }),
    },
    {
      title: "The rows of a table",
      note:
        "No table component to learn: `sortableAttrs()` makes the `DataTable` the container, `sortableItemAttrs()` marks each row through `rowAttrs`, and a `SortableHandle` cell is the grip (with `value`, it also renders the row's hidden order input). The same three helpers work on a hand-written `<tbody>`.",
      render: () =>
        DataTable<Step>({
          id: "release-steps",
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
                  id: `release-steps-handle-${row.id}`,
                  label: row.name,
                  value: row.id,
                  form: "release-steps-form",
                }),
            },
            { key: "name", label: "Step" },
            { key: "owner", label: "Owner" },
          ],
        }),
    },
  ],
};
