import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Card, CARD_LABELS, type CardProps } from "../card/card.ts";
import { CsrfField } from "../form/form.ts";
import type { GridGap } from "../grid/grid.ts";
import { sortableAttrs, SortableHandle, sortableItemAttrs, type SortableLabels } from "../sortable/sortable.ts";

/** The words a `CardGrid` prints of its own. */
export type CardGridLabels = {
  /** The bulk bar's count with one card ticked (card-grid.js writes it too). @default "1 selected" */
  countOne: string;
  /** The count otherwise; `{n}` is the number. @default "{n} selected" */
  countOther: string;
  /** The bar's button that ticks every card on the page; `{n}` is how many. @default "Select {n} on this page" */
  selectAll: string;
  /** Accessible name of the bar's clear button. @default "Clear selection" */
  clear: string;
  /** Name of the bulk bar. @default "Bulk actions" */
  bar: string;
};

/** English defaults of {@link CardGridLabels}. */
export const CARD_GRID_LABELS: CardGridLabels = {
  countOne: "1 selected",
  countOther: "{n} selected",
  selectAll: "Select {n} on this page",
  clear: "Clear selection",
  bar: "Bulk actions",
};

/** One card of a {@link CardGrid}: a `Card`'s props plus the key it posts and the name it goes by. */
export type CardGridItem = Omit<CardProps, "select" | "handle"> & {
  /** What the card's checkbox and its order field post. */
  key: string;
  /** The card's name in plain text: its checkbox, its drag handle and the reorder announcements use it. */
  label: string;
  /** `false`: this card gets no checkbox (nothing in bulk acts on it). @default true when the grid is `selectable` */
  selectable?: boolean;
};

/** `CardGrid({ sortable })`: how the order posts. */
export type CardGridSortable = {
  /** Name of each card's hidden order field, posted in DOM order. @default "order" */
  name?: string;
  /** Id of the form the order belongs to, when the grid is not inside it. */
  form?: string;
  /** Submit that form after a drop that changed the order. */
  autosubmit?: boolean;
  /** Buttons beside each handle that move the card one place back or on (`SortableHandle.moveButtons`). @default true */
  moveButtons?: boolean;
  /** Wording of the handles and the announcements (see `SortableLabels`). */
  labels?: Partial<SortableLabels>;
};

export type CardGridProps = {
  /**
   * Required (§4): the grid is the swap target of its bulk form (`#<id>`),
   * the form is `<id>-bulk`, a card without an `id` of its own is
   * `<id>-<key>`, a handle `<id>-handle-<key>`.
   */
  id: string;
  /** The cards, in order, each drawn as a `Card` in a list item. */
  items: CardGridItem[];
  /** Names the list of cards. */
  ariaLabel?: string;
  /** A checkbox on every card (but those with `selectable: false`). */
  selectable?: boolean;
  /** Keys rendered ticked (a reply that keeps a selection). */
  selected?: readonly string[];
  /** Name of the checkboxes. @default "selected" */
  selectName?: string;
  /**
   * The bulk bar's buttons: with `bulkAction`, submit buttons naming the
   * operation (`name="op" value="archive"`), which the selection posts
   * with. Without them the grid draws no bar.
   */
  bulkActions?: Html;
  /**
   * URL the selection posts to. The bar sits in `<form method="post"
   * id="<id>-bulk">` (a rAPId swap of `swapTarget`, `outer`); the cards
   * are in no form — their checkboxes join it by their `form` attribute —
   * so a card's own posting menu item keeps a form of its own. Without
   * it the bar is a view concern and its buttons need their own wiring.
   */
  bulkAction?: string;
  /** What the bulk form's reply replaces. @default `#<id>` */
  swapTarget?: string;
  /** `view.csrfToken`: a hidden field in the bulk form, for a submit without the runtime. */
  csrfToken?: string;
  /** The name of the hidden CSRF field in the bulk form, sent with `csrfToken`. @default "_csrf" */
  csrfField?: string;
  /**
   * Drag the cards into a new order (components/sortable, grid
   * orientation): a grip in each card's header, by pointer or from the
   * keyboard (Space lifts, the arrow keys move across and between rows).
   */
  sortable?: boolean | CardGridSortable;
  /**
   * The gutter between cards, the `Grid`'s steps: `--space-2`, the
   * `--card-grid-gap` token (default) or `--space-6`. @default "md"
   */
  gap?: GridGap;
  /** Built-in text, any subset replaced — see {@link CardGridLabels}. */
  labels?: Partial<CardGridLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const fmtCount = (n: number) => n.toLocaleString("en-US");

/**
 * Cards that behave like rows: a responsive grid (`--card-grid-min` wide
 * at least), each card optionally ticked for a bulk operation, dragged into
 * a new order, and opening its own menu on a right-click (`Card({ menu })`).
 *
 * Selection is the DataTable's idiom: every card's checkbox posts `key` as
 * `selectName` through the bulk form, the bar above the grid turns to ink
 * with the count, the operations (`bulkActions`) and Clear once anything is
 * ticked, and offers "Select N on this page" at rest — its room is kept, so nothing
 * below it moves when the first card is ticked. A card that is no link is
 * its checkbox's label (a click anywhere on it ticks it). Shift+click (or
 * Shift+Space on a checkbox) ticks or unticks the whole run from the card
 * toggled last, as a table's rows do. Every card's cell is a
 * `data-filter-item`, so a `[data-table-search]` in a `data-filter-scope`
 * around the grid filters it; a card that is filtered out is unticked and
 * never posts. Without the script the bar shows its
 * operations and the checkboxes still post.
 *
 * CardGrid is for a collection of cards a person browses, selects or
 * reorders; laying out a page (a main column beside an aside, a row of
 * stat tiles) is the 12-column `Grid`.
 */
export function CardGrid(props: CardGridProps): Html {
  const l = resolveLabels(CARD_GRID_LABELS, props.labels);
  const selectable = Boolean(props.selectable);
  const picked = new Set(props.selected ?? []);
  const selectName = props.selectName ?? "selected";
  const bulkFormId = selectable && props.bulkAction ? `${props.id}-bulk` : undefined;
  const sortable = props.sortable === true ? {} : props.sortable || undefined;
  const orderName = sortable?.name ?? "order";
  const canSelect = (item: CardGridItem) => selectable && item.selectable !== false;
  const total = props.items.filter(canSelect).length;
  const ticked = props.items.filter((i) => canSelect(i) && picked.has(i.key)).length;

  const cards = props.items.map((item) => {
    const { key, label, selectable: _selectable, ...card } = item;
    const rendered = Card({
      ...card,
      id: card.id ?? `${props.id}-${key}`,
      select: canSelect(item)
        ? {
          value: key,
          name: selectName,
          form: bulkFormId,
          checked: picked.has(key),
          // Named by the plain-text label, whatever markup the title is.
          ariaLabel: fillLabel(card.labels?.select ?? CARD_LABELS.select, { title: label }),
        }
        : undefined,
      handle: sortable
        ? SortableHandle({
          label,
          id: `${props.id}-handle-${key}`,
          value: key,
          name: orderName,
          form: sortable.form,
          orientation: "grid",
          moveButtons: sortable.moveButtons,
          labels: sortable.labels,
        })
        : undefined,
    });
    // The cell is what a search or filter around the grid (filter.js) hides, so no gap stays.
    const li = classAttrs("card-grid__item", {
      ...(sortable ? sortableItemAttrs({ id: key, label }) : undefined),
      "data-filter-item": "",
    });
    return html`<li ${li}>${rendered}</li>`;
  });

  const list = sortable
    ? html`<ol ${
      classAttrs("card-grid__items", {
        ...sortableAttrs({ orientation: "grid", autosubmit: sortable.autosubmit, labels: sortable.labels }),
        "aria-label": props.ariaLabel,
      })
    }>${cards}</ol>`
    : html`<ul ${classAttrs("card-grid__items", { role: "list", "aria-label": props.ariaLabel })}>${cards}</ul>`;

  const count = ticked === 1 ? l.countOne : fillLabel(l.countOther, { n: fmtCount(ticked) });
  const bar = selectable && props.bulkActions
    ? html`
      <div
        ${classAttrs(
          "card-grid__bar",
          { role: "group", "aria-label": l.bar, "data-card-grid-bar": "" },
          ticked > 0 && "is-active",
        )}><span class="card-grid__count js-only" data-card-grid-count>${count}</span><button type="button" class="btn btn--ghost btn--sm card-grid__all js-only" data-card-grid-all${ticked ===
            total
          ? html`
            hidden
          `
          : ""}>${fillLabel(l.selectAll, { n: fmtCount(total) })}</button><span class="card-grid__actions">${props
          .bulkActions}</span><button
              type="button" class="btn btn--ghost btn--sm btn--icon card-grid__clear js-only" data-card-grid-clear aria-label="${l
                .clear}">${Icon("x", { size: 14 })}</button></div>
    `
    : "";

  const head = bulkFormId
    ? html`
      <form class="card-grid__form" id="${bulkFormId}" method="post" action="${props.bulkAction!}" data-action="${props
        .bulkAction!}"
        data-target="${props.swapTarget ?? `#${props.id}`}" data-swap="outer">${CsrfField({
          token: props.csrfToken,
          name: props.csrfField,
        })}${bar}</form>
    `
    : bar;

  const root = classAttrs(
    "card-grid",
    mergeAttrs(props.attrs, {
      id: props.id,
      "data-card-grid": "",
      ...(bar ? labelAttrs({ countOne: l.countOne, countOther: l.countOther, selectAll: l.selectAll }) : {}),
    }),
    props.gap && props.gap !== "md" && `card-grid--gap-${props.gap}`,
  );
  return html`<div ${root}>${head}${list}</div>`;
}
