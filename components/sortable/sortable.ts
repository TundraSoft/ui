import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";

/**
 * How the items flow, which decides how a drag is read: `vertical` (a
 * stack — the dragged item keeps to the vertical axis), `horizontal` (a
 * row that scrolls inside itself — keeps to the horizontal axis) or `grid`
 * (a wrapping grid of tiles of similar size — moves freely and takes the
 * nearest place).
 */
export type SortableOrientation = "vertical" | "horizontal" | "grid";

/**
 * Every piece of text the sortable speaks or shows, for translation.
 * `{item}` is the item's label, `{position}` its place counted from 1 and
 * `{total}` the number of items.
 */
export type SortableLabels = {
  /** Accessible name of an item's drag handle. @default "Reorder {item}" */
  handle: string;
  /**
   * Read as the handle's description: how the keyboard reorders (sortable.js).
   * @default "Press Space or Enter to lift, the arrow keys to move (Home and End to the start and end), Space or Enter to drop, Escape to cancel."
   */
  instructions: string;
  /** Announced when Space or Enter lifts an item. @default "{item} lifted. Position {position} of {total}." */
  lifted: string;
  /** Announced after each arrow-key move. @default "{item} moved to position {position} of {total}." */
  moved: string;
  /** Announced when the item is dropped, by key or pointer. @default "{item} dropped at position {position} of {total}." */
  dropped: string;
  /**
   * Announced when Escape (or focus leaving) puts the item back, a drag too.
   * @default "Reorder cancelled. {item} is back at position {position} of {total}."
   */
  cancelled: string;
  /** Accessible name of an item's "one place up" button in a vertical list. @default "Move {item} up" */
  moveUp: string;
  /** Accessible name of its "one place down" button. @default "Move {item} down" */
  moveDown: string;
  /** The same button in a row or a grid, where one place back is not up. @default "Move {item} back" */
  moveBack: string;
  /** The other one in a row or a grid. @default "Move {item} forward" */
  moveForward: string;
};

/** English defaults of {@link SortableLabels}. */
export const SORTABLE_LABELS: SortableLabels = {
  handle: "Reorder {item}",
  instructions:
    "Press Space or Enter to lift, the arrow keys to move (Home and End to the start and end), Space or Enter to drop, Escape to cancel.",
  lifted: "{item} lifted. Position {position} of {total}.",
  moved: "{item} moved to position {position} of {total}.",
  dropped: "{item} dropped at position {position} of {total}.",
  cancelled: "Reorder cancelled. {item} is back at position {position} of {total}.",
  moveUp: "Move {item} up",
  moveDown: "Move {item} down",
  moveBack: "Move {item} back",
  moveForward: "Move {item} forward",
};

export type SortableOptions = {
  /** How the items flow — see {@link SortableOrientation}. @default "vertical" */
  orientation?: SortableOrientation;
  /** After a drop that changed the order, submit the form the order inputs belong to (`requestSubmit()`). */
  autosubmit?: boolean;
  /** Nothing drags and no key lifts. */
  disabled?: boolean;
  /**
   * Drag lift: the picked-up item grows a little from where it is held,
   * its shadow eases in, and it hangs from the pointer — the held end
   * leads a move and tips up towards you, the far end trails at a slight
   * angle and settles level when the pointer slows, like a card lifted
   * off a table by one end. Off under reduced motion.
   */
  lift?: boolean;
  /** Wording of the announcements and instructions, any subset replaced (see {@link SortableLabels}). */
  labels?: Partial<SortableLabels>;
};

/**
 * The attributes that make any element a sortable container — spread them
 * onto a `<tbody>`, a `<table>`, or a `DataTable`'s `attrs`. The items are
 * the elements carrying {@link sortableItemAttrs} inside it; they must
 * share one parent (the rows of one `<tbody>`). sortable.js reads the
 * `data-label-*` wording from here.
 */
export function sortableAttrs(options: SortableOptions = {}): Attrs {
  const labels = resolveLabels(SORTABLE_LABELS, options.labels);
  return {
    "data-sortable": "",
    "data-sortable-orientation": options.orientation ?? "vertical",
    "data-sortable-autosubmit": options.autosubmit ? "" : undefined,
    "data-sortable-disabled": options.disabled ? "" : undefined,
    "data-sortable-lift": options.lift ? "" : undefined,
    ...labelAttrs({
      instructions: labels.instructions,
      lifted: labels.lifted,
      moved: labels.moved,
      dropped: labels.dropped,
      cancelled: labels.cancelled,
    }),
  };
}

/** What one item's pair of move buttons needs. */
type MoveButtons = {
  item: string;
  labels: Pick<SortableLabels, "moveUp" | "moveDown" | "moveBack" | "moveForward">;
  orientation?: SortableOrientation;
  /** Ids are `<id>-up` and `<id>-down`. */
  id?: string;
  disabled?: boolean;
  first?: boolean;
  last?: boolean;
  /** Submit buttons, for a page without the script: `<name>-up` / `<name>-down` with this value. */
  submit?: { name: string; value: string; form?: string };
  /** Only a page without the script shows them. */
  scriptless?: boolean;
};

/**
 * One place back, one place on. sortable.js takes the click (a submit
 * button too) and keeps `disabled` right at both ends as items move.
 */
function moveButtons(p: MoveButtons): Html {
  const sideways = p.orientation !== undefined && p.orientation !== "vertical";
  const button = (dir: "up" | "down", end?: boolean) => {
    const label = dir === "up"
      ? (sideways ? p.labels.moveBack : p.labels.moveUp)
      : (sideways ? p.labels.moveForward : p.labels.moveDown);
    return html`<button ${
      classAttrs("btn btn--ghost btn--sm btn--icon", {
        type: p.submit ? "submit" : "button",
        id: p.id === undefined ? undefined : `${p.id}-${dir}`,
        name: p.submit && `${p.submit.name}-${dir}`,
        value: p.submit?.value,
        form: p.submit?.form,
        "aria-label": fillLabel(label, { item: p.item }),
        "data-sortable-move": dir,
        disabled: end || p.disabled ? "" : undefined,
      })
    }>${
      Icon(dir === "up" ? (sideways ? "arrowLeft" : "arrowUp") : sideways ? "arrowRight" : "arrowDown", { size: 14 })
    }</button>`;
  };
  return html`<span class="${
    cx(
      "sortable__moves",
      sideways && "sortable__moves--sideways",
      !p.submit && "js-only",
      p.scriptless && "sortable__moves--no-script",
    )
  }">${button("up", p.first)}${button("down", p.last)}</span>`;
}

/**
 * The attributes of one sortable item — a `<tr>` (`DataTable`'s
 * `rowAttrs`), a card, anything. `id` is what `sortable:change` reports;
 * `label` is how the announcements name the item.
 */
export function sortableItemAttrs(item: { id: string; label: string }): Attrs {
  return { "data-sortable-item": item.id, "data-sortable-label": item.label };
}

export type SortableHandleProps = {
  /** The item's label: the handle is named "Reorder {item}". */
  label: string;
  /** An id for the button. Give one when the list can be swapped: rAPId keeps focus by id. */
  id?: string;
  /**
   * The item's id. With it the handle also renders the item's hidden order
   * input (`name`), so the form posts the ids in DOM order. Leave it out
   * when the row already carries a field that says which row it is.
   */
  value?: string;
  /** Name of the hidden order input. @default "order" */
  name?: string;
  /** `form` attribute of the hidden input: the id of a form elsewhere on the page. */
  form?: string;
  /** The handle cannot be pressed or focused (its container is `disabled`). */
  disabled?: boolean;
  /**
   * "Move up" and "Move down" buttons beside the handle, so the item can
   * be moved with a tap or a click and not only by dragging it (WCAG
   * 2.5.7). They move it the way the keyboard does and are disabled at the
   * ends. @default true
   */
  moveButtons?: boolean;
  /** The container's orientation: in a row or a grid the buttons point sideways. @default "vertical" */
  orientation?: SortableOrientation;
  /** Wording of the handle's and the buttons' accessible names (see {@link SortableLabels}). */
  labels?: Partial<Pick<SortableLabels, "handle" | "moveUp" | "moveDown" | "moveBack" | "moveForward">>;
  /** Extra attributes on the button. */
  attrs?: Attrs;
};

/**
 * The drag handle on its own — a real `<button type="button">` with a grip
 * icon — for an item you build yourself (a table row's first cell). It is
 * script-only (`js-only`): a page without the script cannot drag, so it
 * shows no handle. Move up and Move down buttons come with it (see
 * `moveButtons`). Only the handle sets `touch-action: none`, so a finger
 * anywhere else on the row still scrolls the page.
 */
export function SortableHandle(props: SortableHandleProps): Html {
  const labels = resolveLabels(SORTABLE_LABELS, props.labels);
  const button = html`<button type="button" ${
    classAttrs(
      "sortable__handle js-only",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-sortable-handle": "",
        "aria-label": fillLabel(labels.handle, { item: props.label }),
        disabled: props.disabled ? "" : undefined,
      }),
    )
  }>${Icon("grip", { size: 16 })}</button>`;
  const field = props.value === undefined ? "" : html`
    <input type="hidden" ${renderAttrs({
      name: props.name ?? "order",
      value: props.value,
      form: props.form,
      "data-sortable-value": "",
    })}>
  `;
  const moves = props.moveButtons === false ? "" : moveButtons({
    item: props.label,
    labels,
    orientation: props.orientation,
    id: props.id,
    disabled: props.disabled,
  });
  return inline(html`${button}${field}${moves}`);
}

export type SortableItem = {
  /** What the form posts for this item, and what `sortable:change` reports. */
  id: string;
  /** The item's text, and its name in the handle and the announcements. */
  label: string;
  /** Richer content shown instead of `label` (the label still names the item). */
  content?: Html;
  /** Extra attributes on the item's `<li>`. */
  attrs?: Attrs;
};

export type SortableListProps = {
  /** Required: handles are `<id>-handle-<item id>`, so focus survives a swap of the list. */
  id: string;
  /** The items, in their current order. */
  items: SortableItem[];
  /** Name of each item's hidden input: the form posts one value per item, in DOM order. @default "order" */
  name?: string;
  /**
   * The id of the form the order belongs to, when the list is not inside
   * it (`form` attribute on the hidden inputs and the fallback buttons).
   */
  form?: string;
  /** How the items flow — see {@link SortableOrientation}. @default "vertical" */
  orientation?: SortableOrientation;
  /**
   * A grip button per item (default). `false`: the whole item drags — by
   * mouse at once, by touch after a short press-and-hold so a swipe still
   * scrolls — and the item itself takes focus for the keyboard.
   */
  handle?: boolean;
  /**
   * "Move up" and "Move down" buttons on every item, so it can be moved
   * with a tap or a click and not only by dragging it (WCAG 2.5.7). They
   * move it the way the keyboard does (`sortable:change`, `autosubmit`)
   * and are disabled at the ends. @default true
   */
  moveButtons?: boolean;
  /**
   * Make those buttons work on a page without the script: submit buttons
   * named `<name>-up` / `<name>-down` with the item's id as value
   * ({@link sortableOrder} applies them). With `moveButtons: false` they
   * show on such a page only.
   */
  fallback?: boolean;
  /** After a drop that changed the order, submit the form (`requestSubmit()`). */
  autosubmit?: boolean;
  /** Nothing drags; the handles are disabled. The order still posts. */
  disabled?: boolean;
  /** Drag lift: the picked-up item grows and hangs from where it is held (see {@link SortableOptions.lift}). */
  lift?: boolean;
  /** Names the list when no visible heading does. */
  ariaLabel?: string;
  /** Id of the element that labels the list. */
  labelledBy?: string;
  /** Wording of handles, announcements and the move buttons, any subset replaced (see {@link SortableLabels}). */
  labels?: Partial<SortableLabels>;
  /** Extra attributes on the `<ol>`. */
  attrs?: Attrs;
};

/**
 * A list whose items are dragged into a new order. Pointer events, not
 * HTML5 drag and drop, so it works by touch: the dragged item follows the
 * pointer, the others slide out of its way, the box (or the page) scrolls
 * when the pointer nears an edge, and the drop commits real DOM order.
 * From the keyboard: focus a handle, Space or Enter lifts, the arrow keys
 * move (Home / End jump), Space or Enter drops, Escape puts it back — each
 * step announced through a polite live region in the wording of `labels`.
 * A click on a handle lifts and drops the same way, which is how voice
 * control and a screen reader's virtual cursor reach it. By a tap or a
 * click: each item's Move up and Move down buttons (`moveButtons`).
 *
 * The order reaches the server as plain form fields: every item holds a
 * hidden `<input name>` (default `order`), so the submitted values arrive
 * in DOM order — put the list in a form (or point `form` at one) and read
 * them with {@link sortableOrder}. `sortable:change` (`detail: { id,
 * from, to, fromIndex, toIndex, ids }`) fires on the list after a drop that
 * changed the order: `from` and `to` are both the list's own id, `fromIndex`
 * and `toIndex` the item's place before and after, `ids` the whole new
 * order. It is cancelable: `preventDefault()` puts the item back.
 * `autosubmit` submits the form after it, unless it was cancelled. With `fallback`, the Move
 * up and Move down buttons also work on a page without the script.
 * Supports `vertical`, `horizontal` and `grid` (see
 * {@link SortableOrientation}). For table rows use {@link sortableAttrs},
 * {@link sortableItemAttrs} and {@link SortableHandle}.
 */
export function SortableList(props: SortableListProps): Html {
  const labels = resolveLabels(SORTABLE_LABELS, props.labels);
  const orientation = props.orientation ?? "vertical";
  const name = props.name ?? "order";
  const withHandle = props.handle !== false;
  const last = props.items.length - 1;
  const withMoves = props.moveButtons !== false;

  const items = props.items.map((item, index) => {
    const handle = withHandle
      ? SortableHandle({
        label: item.label,
        id: `${props.id}-handle-${item.id}`,
        disabled: props.disabled,
        moveButtons: false, // at the item's end, below
        labels,
      })
      : "";
    const moves = withMoves || props.fallback
      ? moveButtons({
        item: item.label,
        labels,
        orientation,
        id: `${props.id}-move-${item.id}`,
        disabled: props.disabled,
        first: index === 0,
        last: index === last,
        submit: props.fallback ? { name, value: item.id, form: props.form } : undefined,
        scriptless: !withMoves,
      })
      : "";
    return html`
      <li
        ${classAttrs(
          "sortable__item",
          mergeAttrs(item.attrs, sortableItemAttrs(item)),
        )}>${handle}<span class="sortable__content">${item.content ??
          item.label}</span><input type="hidden"${renderAttrs({
            name,
            value: item.id,
            form: props.form,
            "data-sortable-value": "",
          })}>${moves}</li>
    `;
  });

  return html`
    <ol ${classAttrs(
      "sortable",
      mergeAttrs(props.attrs, {
        id: props.id,
        ...sortableAttrs({
          orientation,
          autosubmit: props.autosubmit,
          disabled: props.disabled,
          lift: props.lift,
          labels,
        }),
        "aria-label": props.ariaLabel,
        "aria-labelledby": props.labelledBy,
      }),
      `sortable--${orientation}`,
      !withHandle && "sortable--whole",
    )}>${items}</ol>
  `;
}

/**
 * The order a sortable posted, for a handler: the `name` values in the
 * order they arrived (DOM order), with a Move up / Move down button a page
 * without the script submitted (`<name>-up` / `<name>-down`, see `SortableList({ fallback })`)
 * applied. Takes a `FormData`, a
 * `URLSearchParams` or a parsed body object whose repeated field is an
 * array (a single value may be a plain string).
 */
export function sortableOrder(
  body: FormData | URLSearchParams | Readonly<Record<string, unknown>>,
  name = "order",
): string[] {
  const all = (key: string): string[] => {
    if (body instanceof FormData || body instanceof URLSearchParams) {
      return body.getAll(key).filter((v): v is string => typeof v === "string");
    }
    const value = (body as Readonly<Record<string, unknown>>)[key];
    if (value === undefined || value === null) return [];
    return (Array.isArray(value) ? value : [value]).map(String);
  };
  const ids = all(name);
  const up = all(`${name}-up`)[0];
  const down = all(`${name}-down`)[0];
  const moved = up ?? down;
  if (moved === undefined) return ids;
  const from = ids.indexOf(moved);
  const to = from + (up !== undefined ? -1 : 1);
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  return ids;
}
