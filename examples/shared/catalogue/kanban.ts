/** Catalogue cases for components/kanban — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Badge, type BadgeTone } from "../../../components/badge/badge.ts";
import {
  Kanban,
  KanbanCard,
  KanbanColumn,
  type KanbanColumnData,
  type KanbanMove,
  type KanbanProps,
} from "../../../components/kanban/kanban.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const meta = (tag: string, tone?: BadgeTone, who?: string) =>
  html`${Badge({ label: tag, tone })}${who ? Avatar({ initials: who, size: "sm" }) : ""}`;

/** The release board every case starts from. */
export const releaseColumns = (): KanbanColumnData[] => [
  {
    id: "todo",
    title: "To do",
    cards: [
      { id: "c1", title: "Write the migration guide", meta: meta("Docs", "info", "AV") },
      { id: "c2", title: "Audit focus rings in forced colours", meta: meta("A11y", undefined, "MK") },
      { id: "c3", title: "Pin ApexCharts 7.5", meta: meta("Deps", "warning") },
    ],
  },
  {
    id: "doing",
    title: "In progress",
    cards: [
      {
        id: "c4",
        title: "Coverflow carousel looks",
        href: "#cat-kanban-client",
        meta: meta("Motion", "success", "AV"),
      },
      { id: "c5", title: "Otp result states", meta: meta("Forms", "success", "JR") },
    ],
  },
  {
    id: "done",
    title: "Done",
    cards: [
      { id: "c6", title: "Release 0.38.0", meta: meta("Release"), locked: true },
      { id: "c7", title: "Rail phone tab bar", meta: meta("Layouts", "success", "MK") },
    ],
  },
];

/** A move applied to a board's columns — what the demo app's route does with `kanbanMove(body)`. */
export function applyKanbanMove(columns: KanbanColumnData[], move: KanbanMove): KanbanColumnData[] {
  const next = columns.map((c) => ({ ...c, cards: [...c.cards] }));
  const from = next.find((c) => c.cards.some((card) => card.id === move.card));
  const to = next.find((c) => c.id === move.column);
  if (!from || !to) return columns;
  const at = from.cards.findIndex((card) => card.id === move.card);
  const [card] = from.cards.splice(at, 1);
  to.cards.splice(Math.min(move.index ?? to.cards.length, to.cards.length), 0, card!);
  return next;
}

/** The server board: posts each move, the reply replaces the board (or, on a static page, the echo line). */
export const serverBoard = (
  routes: Pick<DemoRoutes, "kanbanMove" | "kanbanTarget" | "csrfToken">,
  columns: KanbanColumnData[] = releaseColumns(),
): KanbanProps => ({
  id: "cat-kanban-server",
  ariaLabel: "Release board (server)",
  columns,
  action: routes.kanbanMove,
  swapTarget: routes.kanbanTarget,
  csrfToken: routes.csrfToken,
  fields: { board: "release" },
});

export function entry(routes: DemoRoutes, state: CatalogueState): CatalogueEntryInput {
  const echo = routes.kanbanTarget
    ? html`
      <p class="text-sm text-muted cat-followup" id="cat-kanban-posted" aria-live="polite">Nothing posted yet.</p>
      <template
        data-demo-fragment="${routes.kanbanMove}" data-demo-delay="150">
        <p class="text-sm text-muted cat-followup" id="cat-kanban-posted"
          aria-live="polite">Posted card=<code data-demo-field="card"></code> from=<code data-demo-field="from"></code>
                column=<code data-demo-field="column"></code> index=<code data-demo-field="index"></code></p>
      </template>
    `
    : "";
  const fragmentBoard: KanbanProps = {
    id: "cat-kanban-fragment",
    columns: releaseColumns(),
    moveMenu: false, // no board around them here, so nothing to move within
  };
  const lone = fragmentBoard.columns[1]!;
  return {
    name: "kanban",
    cases: [
      caseOf(
        "client-only — no action: a move stays in the page and fires a cancelable kanban:move; drag a card (a finger holds first), use the ⋮ in its corner, or focus it and use Space, the arrows and Escape; “Release 0.38.0” is locked (#cat-kanban-client)",
        Kanban({ id: "cat-kanban-client", label: "Release board", columns: releaseColumns() }),
      ),
      caseOf(
        "server board — each move posts card, from, column and index from the board's form (requestSubmit, so rAPId swaps); without the script each Move menu posts by itself (#cat-kanban-server)",
        html`<div data-demo-runtime>${Kanban(serverBoard(routes, state.kanban))}${echo}</div>`,
      ),
      caseOf(
        "WIP limits — “Review” holds 4 against a limit of 3 and is marked over (an edge, the danger tone and words); moving a card out clears it (#cat-kanban-wip)",
        Kanban({
          id: "cat-kanban-wip",
          ariaLabel: "Review board",
          columns: [
            {
              id: "ready",
              title: "Ready",
              limit: 5,
              cards: [
                { id: "w1", title: "Pricing page copy" },
                { id: "w2", title: "Status page uptime bars" },
              ],
            },
            {
              id: "review",
              title: "Review",
              limit: 3,
              cards: [
                { id: "w3", title: "Kanban board", meta: meta("Data", "info") },
                { id: "w4", title: "Pull to refresh" },
                { id: "w5", title: "Heatmap" },
                { id: "w6", title: "Shortcut sheet" },
              ],
            },
            { id: "shipped", title: "Shipped", count: 41, cards: [{ id: "w7", title: "Resend button" }] },
          ],
        }),
      ),
      caseOf(
        "moveMenu: false — no ⋮ on the cards: a drag and the keyboard only (#cat-kanban-drag-only)",
        Kanban({
          id: "cat-kanban-drag-only",
          ariaLabel: "Drag-only board",
          moveMenu: false,
          columns: releaseColumns(),
        }),
      ),
      caseOf(
        "an empty column — its own empty note, header actions and a footer slot; column titles at level 4 under a visible label (#cat-kanban-empty-col)",
        Kanban({
          id: "cat-kanban-empty-col",
          label: "Hiring",
          headingLevel: 4,
          columns: [
            {
              id: "applied",
              title: "Applied",
              cards: [{
                id: "h1",
                title: "Mina Kaur",
                content: html`
                  <strong class="kanban__card-title">Mina Kaur</strong><span
                    class="kanban__card-meta">Frontend · applied 2 days ago</span>
                `,
              }],
              actions: html`
                <button type="button" class="btn btn--ghost btn--sm btn--icon" aria-label="Add to Applied"
                >+</button>
              `,
            },
            {
              id: "interview",
              title: "Interview",
              cards: [],
              empty: html`Drop a candidate here to book an interview.`,
              footer: html`<a class="btn btn--ghost btn--sm" href="#cat-kanban-empty-col">Interview guide</a>`,
            },
            { id: "offer", title: "Offer", cards: [] },
          ],
        }),
      ),
      caseOf(
        "fragments — KanbanColumn and KanbanCard render one column or one card alone, for a swap (§3)",
        html`<div class="cat-row">${KanbanColumn(fragmentBoard, lone)}<ul class="kanban__list" role="list"
            aria-label="One card">${
          KanbanCard(fragmentBoard, lone, {
            id: "c9",
            title: "Rolling number odometer",
            meta: meta("Motion", "success"),
          })
        }</ul></div>`,
      ),
    ],
  };
}
