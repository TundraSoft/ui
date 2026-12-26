/** Usage examples for components/kanban — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Badge } from "../../../components/badge/badge.ts";
import { Kanban, KanbanColumn, type KanbanProps } from "../../../components/kanban/kanban.ts";
import type { UsageExample } from "../usage.ts";

/** A board a rAPId route renders, and posts each move to. */
const board: KanbanProps = {
  id: "sprint",
  label: "Sprint 42",
  action: "/sprint/move",
  csrfToken: "token-from-ctx",
  columns: [
    {
      id: "todo",
      title: "To do",
      cards: [
        { id: "t1", title: "Write the migration guide", meta: html`${Badge({ label: "Docs", tone: "info" })}` },
        { id: "t2", title: "Pin ApexCharts 7.5", href: "/tasks/t2" },
      ],
    },
    {
      id: "doing",
      title: "In progress",
      limit: 3,
      cards: [{ id: "t3", title: "Coverflow carousel looks" }],
    },
    { id: "done", title: "Done", count: 128, cards: [] },
  ],
};

export const usage: Record<string, UsageExample[]> = {
  "components/kanban": [
    {
      title: "A board that saves each move",
      note:
        "A drop, or a pick in a card's ⋮ menu, posts `card`, `from`, `column` and `index` to `action`; with rAPId the reply (the board re-rendered) is swapped in. Read the post with `kanbanMove(ctx.payload)`; answer a non-swap with a redirect back.",
      render: () => Kanban(board),
    },
    {
      title: "A client-only board",
      note:
        "No `action`: a move stays in the page. Listen for `kanban:move` (cancelable, `detail: { id, from, to, fromIndex, toIndex }`) to save it your own way, or to refuse it.",
      render: () =>
        Kanban({
          id: "ideas",
          ariaLabel: "Ideas",
          columns: [
            { id: "new", title: "New", cards: [{ id: "i1", title: "Dark mode wipe" }] },
            { id: "kept", title: "Kept", cards: [] },
          ],
        }),
    },
    {
      title: "One column, for a swap",
      note:
        "The fragment a route answers when one column changed (a live update, a page of more cards): same props as the board, and the column.",
      render: () => KanbanColumn(board, "doing"),
    },
  ],
};
