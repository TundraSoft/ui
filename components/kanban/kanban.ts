import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Count } from "../badge/badge.ts";
import { Dropdown } from "../dropdown/dropdown.ts";
import { CsrfField } from "../form/form.ts";

/**
 * Every piece of text the board prints or speaks, for translation.
 * `{card}` is a card's title, `{column}` a column's title, `{position}` a
 * place counted from 1, `{total}` the cards in that column, `{count}` and
 * `{limit}` a column's count and WIP limit.
 */
export type KanbanLabels = {
  /**
   * How the keyboard moves a card: the description of every card (kanban.js).
   * @default "Press Space or Enter to lift the card, the arrow keys to move it (left and right between columns, up and down within one, Home and End to its top and bottom), Space or Enter to drop it, Escape to cancel."
   */
  instructions: string;
  /** Announced when Space or Enter lifts a card. @default "{card} lifted. {column}, position {position} of {total}." */
  lifted: string;
  /** Announced after each arrow-key move. @default "Moved {card} to {column}, position {position} of {total}." */
  moved: string;
  /** Announced when a card is dropped, by key or pointer. @default "{card} dropped in {column}, position {position} of {total}." */
  dropped: string;
  /**
   * Announced when Escape (or focus leaving, or a `kanban:move` listener
   * refusing the move) puts the card back.
   * @default "Move cancelled. {card} is back in {column}, position {position} of {total}."
   */
  cancelled: string;
  /** A column's count for a screen reader (the visible figure is the number alone). @default "Cards: {count}" */
  count: string;
  /** The same with a WIP limit (visible as "3 / 5"). @default "Cards: {count} of {limit}" */
  countLimit: string;
  /** Shown beside the count while a column holds more cards than its limit. @default "Over limit" */
  over: string;
  /** What an empty column says when it has no `empty` of its own. @default "Nothing to show." */
  empty: string;
  /** Name of a card's Move menu: its ⋮ button, and the disclosure a page without the script shows. @default "Move {card}" */
  move: string;
  /** The Move menu's item for another column (`{card}` is filled too). @default "Move to {column}" */
  moveTo: string;
  /** The Move menu's item for the first place in the card's own column. @default "Move to the top" */
  moveTop: string;
  /** The Move menu's item for the last place in the card's own column. @default "Move to the bottom" */
  moveBottom: string;
};

/** English defaults of {@link KanbanLabels}. */
export const KANBAN_LABELS: KanbanLabels = {
  instructions:
    "Press Space or Enter to lift the card, the arrow keys to move it (left and right between columns, up and down within one, Home and End to its top and bottom), Space or Enter to drop it, Escape to cancel.",
  lifted: "{card} lifted. {column}, position {position} of {total}.",
  moved: "Moved {card} to {column}, position {position} of {total}.",
  dropped: "{card} dropped in {column}, position {position} of {total}.",
  cancelled: "Move cancelled. {card} is back in {column}, position {position} of {total}.",
  count: "Cards: {count}",
  countLimit: "Cards: {count} of {limit}",
  over: "Over limit",
  empty: "Nothing to show.",
  move: "Move {card}",
  moveTo: "Move to {column}",
  moveTop: "Move to the top",
  moveBottom: "Move to the bottom",
};

/** One card. Only `id` and `title` are needed; the rest are slots. */
export type KanbanCardData = {
  /** What a move posts as `card`, and what `kanban:move` reports. Unique on the board. */
  id: string;
  /** The card's title: shown, and its name in every announcement and in its Move menu. */
  title: string;
  /** The title links here (the card's own page). */
  href?: string;
  /** Under the title: badges, an avatar, a due date. */
  meta?: Html;
  /**
   * The card's whole body, drawn by the app, in place of the title and
   * `meta` (the `title` still names the card).
   */
  content?: Html;
  /** The card cannot be moved: no drag, no keyboard lift, no move menu. */
  locked?: boolean;
  /** Extra attributes on the card's `<li>`. */
  attrs?: Attrs;
};

/** One column. */
export type KanbanColumnData = {
  /** What a move posts as `column` (and `from`), and what `kanban:move` reports. */
  id: string;
  /** The column's heading. */
  title: string;
  /** The cards, in order. */
  cards: KanbanCardData[];
  /**
   * The column's total when `cards` is only a page of it. kanban.js moves
   * it by one on each move in or out. @default cards.length
   */
  count?: number;
  /**
   * A work-in-progress limit: the header shows "count / limit", and a
   * column over it is marked (`data-over`) in the danger tone with
   * `labels.over` beside the count — words, not colour alone. A move into
   * a full column is not refused; a `kanban:move` listener may refuse it.
   */
  limit?: number;
  /** What the column shows while it holds no card. @default `labels.empty` */
  empty?: Html;
  /** In the header after the count: a menu, an add button. */
  actions?: Html;
  /** Under the list: an "add a card" form, a "show more" link. */
  footer?: Html;
  /** Extra attributes on the column's `<section>`. */
  attrs?: Attrs;
};

/** The heading level of the column titles. */
export type KanbanHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type KanbanProps = {
  /**
   * Required. The board is `#<id>`, a column `#<id>-col-<column id>`, a
   * card `#<id>-card-<card id>` — stable, so a swap keeps focus and a
   * single column can be swapped alone.
   */
  id: string;
  /** The columns, in order. */
  columns: KanbanColumnData[];
  /** A visible heading above the board; it also names the board. */
  label?: string;
  /** The board's accessible name when no `label` shows. */
  ariaLabel?: string;
  /** Level of the column titles; `label` is one level above. @default 3 */
  headingLevel?: KanbanHeadingLevel;
  /**
   * Where a move posts (`card`, `from`, `column`, `index`; read them with
   * {@link kanbanMove}). With the rAPId runtime the post is a swap of
   * `swapTarget`, so the server answers with the board re-rendered;
   * without it, a plain form post (answer with a redirect back). Without
   * an action the board is client-only: a move stays in the page and
   * `kanban:move` is the app's hook.
   */
  action?: string;
  /** What the move posts replace. @default `#<id>` (the server answers with `Kanban(props)`) */
  swapTarget?: string;
  /** CSRF token for the move forms. */
  csrfToken?: string;
  /** Name of the CSRF field. @default "_csrf" */
  csrfField?: string;
  /** More hidden fields every move posts (the board's own id on the server, a filter). */
  fields?: Readonly<Record<string, string>>;
  /**
   * Live updates (§5): a `rapid:push` on `channel` re-fetches the board from
   * `action` (a GET route answering `Kanban(props)`) and swaps it `outer`,
   * so moves other people make show up. A push that lands while a card is
   * being dragged or is lifted waits until it is put down. Needs rAPId's
   * live module (`ui.live: true`); the board never opens a socket itself.
   */
  live?: { channel: string; action: string };
  /**
   * The ⋮ in each card's corner: a menu of the other columns and the top
   * and bottom of its own, so a card can be moved with a tap or a click
   * and not only by dragging it (WCAG 2.5.7). `false` leaves it out while
   * the script runs, for a board that offers another way; a board with an
   * `action` keeps it for a page without the script. @default true
   */
  moveMenu?: boolean;
  /** Wording of the announcements, counts and the Move menu, any subset replaced (see {@link KanbanLabels}). */
  labels?: Partial<KanbanLabels>;
  /** Extra attributes on the board's `<section>`. */
  attrs?: Attrs;
};

const columnId = (board: KanbanProps, column: KanbanColumnData) => `${board.id}-col-${column.id}`;

/**
 * The card's Move menu: the kit's Dropdown behind a ⋮ in the card's corner.
 * One form of submit buttons, so a page without the script posts the same
 * moves (there it is a `<details>` under the card). Every column is listed
 * and the ones that would move nothing are `hidden`, so kanban.js can keep
 * the list right as cards move without building anything.
 */
function moveMenu(board: KanbanProps, column: KanbanColumnData, card: KanbanCardData, l: KanbanLabels): Html {
  const on = board.moveMenu !== false;
  if (card.locked || (!on && !board.action)) return html``;
  const id = `${board.id}-card-${card.id}-move`;
  const name = fillLabel(l.move, { card: card.title });
  const at = column.cards.findIndex((c) => c.id === card.id);
  const inPlace = at >= 0;
  const button = (text: string, attrs: Attrs, off: boolean) =>
    html`
      <li${renderAttrs({ hidden: off ? "" : undefined })}>
        <button${classAttrs("menu__link", {
          type: board.action ? "submit" : "button",
          ...attrs,
        })}><span class="menu__link-label">${text}</span></button></li>
    `;
  // In its own column a move is a place: `index` 0, or `end`, which is no
  // number, so kanbanMove() leaves the index out ("put it at the end").
  const list = html`<ul class="menu__list menu__list--sm">${
    board.columns.map((c) =>
      button(
        fillLabel(l.moveTo, { card: card.title, column: c.title }),
        { name: board.action ? "column" : undefined, value: board.action ? c.id : undefined, "data-kanban-to": c.id },
        c.id === column.id,
      )
    )
  }${
    button(
      fillLabel(l.moveTop, { card: card.title }),
      { name: board.action ? "index" : undefined, value: board.action ? "0" : undefined, "data-kanban-edge": "first" },
      inPlace && at === 0,
    )
  }${
    button(
      fillLabel(l.moveBottom, { card: card.title }),
      { name: board.action ? "index" : undefined, value: board.action ? "end" : undefined, "data-kanban-edge": "last" },
      inPlace && at === column.cards.length - 1,
    )
  }</ul>`;
  const content = board.action
    ? html`
      <details class="kanban__move-fold" data-kanban-move-fold>
        <summary class="kanban__move-toggle">${name}${Icon("chevronDown", { size: 14 })}</summary>
        <form class="kanban__move-form" method="post"
          action="${board.action}">${CsrfField({ token: board.csrfToken, name: board.csrfField })}${Object.entries(
            board.fields ?? {},
          ).map(([field, value]) =>
            html`<input type="hidden" name="${field}" value="${value}">`
          )}<input type="hidden" name="card" value="${card.id}"><input type="hidden" name="from" value="${column
            .id}">${list}</form>
      </details>
    `
    : list;
  return Dropdown({
    id,
    trigger: html`${Icon("kebab", { size: 16 })}<span class="sr-only">${name}</span>`,
    triggerClass: "btn btn--ghost btn--sm btn--icon",
    triggerAttrs: { id: `${id}-toggle`, "data-kanban-move": "" },
    panelAttrs: { role: "group", "aria-label": name, "data-noscript-open": board.action ? "" : undefined },
    align: "end",
    searchable: false,
    focusFirst: true,
    content,
    attrs: {
      class: cx("kanban__move", !on && "kanban__move--no-script", !board.action && "js-only"),
      "data-kanban-ignore": "",
    },
  });
}

/**
 * One card on its own — the fragment a server answers with when one card
 * changed (`rapid.swap(url, "#<board>-card-<id>", { swap: "outer" })`).
 * Takes the same props the board took, and the column it sits in.
 */
export function KanbanCard(board: KanbanProps, column: KanbanColumnData, card: KanbanCardData): Html {
  const l = resolveLabels(KANBAN_LABELS, board.labels);
  const title = card.href
    ? html`<a class="kanban__card-title" href="${card.href}">${card.title}</a>`
    : html`<span class="kanban__card-title">${card.title}</span>`;
  const body = card.content ??
    html`${title}${card.meta ? html`<div class="kanban__card-meta">${card.meta}</div>` : ""}`;
  return html`
    <li ${classAttrs(
      "kanban__card",
      mergeAttrs(card.attrs, {
        id: `${board.id}-card-${card.id}`,
        "data-kanban-card": card.id,
        "data-kanban-title": card.title,
        "data-kanban-locked": card.locked ? "" : undefined,
      }),
      board.moveMenu !== false && !card.locked && "kanban__card--menu",
    )}>${body}${moveMenu(board, column, card, l)}</li>
  `;
}

/**
 * One column on its own — a complete swap fragment (§3): heading, count,
 * cards, empty note, footer and the Move menus. A server
 * answers a lazy column, a live update or a "show more" with it
 * (`rapid.swap(url, "#<board>-col-<id>", { swap: "outer" })`); kanban.js
 * picks it up wherever it lands inside the board. Takes the board's props
 * (the move menus list the other columns) and the column, or its id.
 */
export function KanbanColumn(board: KanbanProps, column: KanbanColumnData | string): Html {
  const col = typeof column === "string" ? board.columns.find((c) => c.id === column) : column;
  if (!col) throw new Error(`KanbanColumn: no column "${String(column)}" on board "${board.id}"`);
  const l = resolveLabels(KANBAN_LABELS, board.labels);
  const id = columnId(board, col);
  const level = board.headingLevel ?? 3;
  const count = col.count ?? col.cards.length;
  const over = col.limit !== undefined && count > col.limit;
  const figure = col.limit === undefined ? String(count) : `${count} / ${col.limit}`;
  const spoken = fillLabel(col.limit === undefined ? l.count : l.countLimit, { count, limit: col.limit ?? "" });
  const heading = html`<h${level} class="kanban__title" id="${id}-title">${col.title}</h${level}>`;
  return html`
    <section ${classAttrs(
      "kanban__column",
      mergeAttrs(col.attrs, {
        id,
        "data-kanban-column": col.id,
        "data-kanban-column-title": col.title,
        "aria-labelledby": `${id}-title`,
        "data-over": over ? "" : undefined,
      }),
    )}>
      <header class="kanban__head">${heading}${Count({
        value: html`
          <span aria-hidden="true" data-kanban-count-text>${figure}</span><span class="sr-only"
            data-kanban-count-spoken>${spoken}</span>
        `,
        attrs: {
          class: "kanban__count",
          "data-kanban-count": String(count),
          "data-kanban-limit": col.limit === undefined ? undefined : String(col.limit),
        },
      })}${col.limit === undefined
        ? ""
        : html`<span class="kanban__over">${Icon("warning", { size: 14 })}${l.over}</span>`}${col.actions
        ? html`<span class="kanban__actions">${col.actions}</span>`
        : ""}</header>
      <ul class="kanban__list" role="list" aria-labelledby="${id}-title" data-kanban-list data-dropdown-clip>${col.cards
        .map((card) => KanbanCard(board, col, card))}<li ${renderAttrs({
          class: "kanban__empty",
          "data-kanban-empty": "",
          hidden: col.cards.length ? "" : undefined,
        })}>${col.empty ?? l.empty}</li></ul>${col.footer ? html`<div class="kanban__footer">${col.footer}</div>` : ""}
    </section>
  `;
}

/**
 * A Kanban board: columns of cards moved between and within columns.
 *
 * By pointer: a press becomes a drag after a few pixels (a click still
 * clicks; a finger rests on the card for a moment first, so a swipe still
 * scrolls the page or the board); the card follows the pointer with a
 * slight tilt from its speed, a placeholder shows where it will land, the
 * column under it is highlighted, a column list and the board scroll when
 * the pointer nears their edge, and the card settles into place. By
 * keyboard: focus a card, Space or Enter lifts it, ←/→ move it between
 * columns, ↑/↓ within one, Space or Enter drops it, Escape puts it back —
 * every step announced through a polite live region in the wording of
 * `labels`. Column counts follow every move; a column over its `limit` is
 * marked.
 *
 * A move is a cancelable `kanban:move` event on the card (`detail: { id,
 * from, to, fromIndex, toIndex }`: the card, the columns it left and
 * landed in, its place before and after); refused, the card goes back. With an
 * `action` the board then posts `card`, `from`, `column` and `index` from
 * its hidden form (`requestSubmit()` — with rAPId a swap of the board,
 * without it a plain post). By a tap or a click: the ⋮ in each card's
 * corner lists the other columns and the top and bottom of its own; it
 * goes the same way (`kanban:move`, then the post), and without the script
 * its buttons post by themselves, so the board works with no script at all. {@link KanbanColumn} and
 * {@link KanbanCard} render one column or one card alone.
 */
export function Kanban(props: KanbanProps): Html {
  const l = resolveLabels(KANBAN_LABELS, props.labels);
  const level = props.headingLevel ?? 3;
  const labelId = `${props.id}-label`;
  const label = props.label
    ? html`<h${level - 1} class="kanban__label" id="${labelId}">${props.label}</h${level - 1}>`
    : "";
  const form = props.action
    ? html`
      <form ${renderAttrs({
        class: "kanban__form",
        id: `${props.id}-move`,
        method: "post",
        action: props.action,
        "data-action": props.action,
        "data-target": props.swapTarget ?? `#${props.id}`,
        "data-swap": "outer",
        "data-kanban-form": "",
        hidden: "",
      })}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${Object.entries(props.fields ?? {}).map((
        [name, value],
      ) => html`<input type="hidden" name="${name}" value="${value}">`)}<input type="hidden" name="card"
          data-kanban-field="card"><input type="hidden" name="from" data-kanban-field="from"><input type="hidden"
          name="column" data-kanban-field="column"><input type="hidden" name="index" data-kanban-field="index"></form>
    `
    : "";
  return html`
    <section ${classAttrs(
      "kanban",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-kanban": "",
        "data-live-channel": props.live?.channel,
        "data-live-action": props.live?.action,
        "aria-labelledby": props.label ? labelId : undefined,
        "aria-label": props.label ? undefined : props.ariaLabel,
        ...labelAttrs({
          lifted: l.lifted,
          moved: l.moved,
          dropped: l.dropped,
          cancelled: l.cancelled,
          count: l.count,
          countLimit: l.countLimit,
        }),
      }),
    )}>${label}<span id="${props.id}-help" hidden data-kanban-help>${l.instructions}</span>
      <div class="kanban__columns" data-kanban-columns>${props.columns.map((col) => KanbanColumn(props, col))}</div>
      ${form}
    </section>
  `;
}

/** A move as a handler reads it — see {@link kanbanMove}. */
export type KanbanMove = {
  /** The card's id. */
  card: string;
  /** The column it came from (absent from a hand-written form that left it out). */
  from?: string;
  /** The column it goes to. */
  column: string;
  /**
   * Its place in that column, from 0, counted without the card itself.
   * Absent from most posts of the Move menu without the script: put it at the end.
   */
  index?: number;
};

/**
 * The move a board posted, for a handler: `card`, `from`, `column` and
 * `index` (a whole number ≥ 0, else absent). "Move to the top" and "Move
 * to the bottom" on a page without the script post an `index` and no
 * `column`: the column is then `from`. `undefined` when the body is not a
 * move. Takes a `FormData`, a `URLSearchParams` or a parsed body.
 */
export function kanbanMove(
  body: FormData | URLSearchParams | Readonly<Record<string, unknown>>,
): KanbanMove | undefined {
  const get = (key: string): string | undefined => {
    if (body instanceof FormData || body instanceof URLSearchParams) {
      const value = body.get(key);
      return typeof value === "string" ? value : undefined;
    }
    const value = (body as Readonly<Record<string, unknown>>)[key];
    if (Array.isArray(value)) return value.length ? String(value[0]) : undefined;
    return value === undefined || value === null ? undefined : String(value);
  };
  const card = get("card");
  const raw = get("index");
  const column = get("column") || (raw ? get("from") : undefined);
  if (!card || !column) return undefined;
  const index = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : undefined;
  const from = get("from") || undefined;
  return { card, column, ...(from ? { from } : {}), ...(index === undefined ? {} : { index }) };
}
