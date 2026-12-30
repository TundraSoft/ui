import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { iconOf } from "../../shared/icons.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { badgeOf, type BadgeTone } from "../badge/badge.ts";
import { type SwipeLabels, SwipeRow } from "../effects/effects.ts";

/** `flush` drops the outer border and radius — for a list inside a card. */
export type ListGroupVariant = "default" | "flush";
export type ListGroupSize = "sm" | "md" | "lg";

export type ListGroupItem = {
  /** The row's main text. */
  label: string | Html;
  /** A second, muted line under the label. */
  text?: string | Html;
  /** Makes the row a link. */
  href?: string;
  /** Makes the row a `<button type="button">` (give it `attrs`); ignored with `href`. */
  action?: boolean;
  /**
   * The selected row: accent bar and tint (the navigation components'
   * current look), `aria-current="true"`. A ListGroup is a list of rows
   * where one may be selected; for the site's navigation use `Menu` (or a
   * `Sidebar`), which marks the page with `aria-current="page"`.
   */
  active?: boolean;
  /** Muted and inert (`aria-disabled`; a link loses its href). */
  disabled?: boolean;
  /** Leading icon: markup, or an icon by name (built in or registered, drawn at 16px). */
  icon?: IconSlot;
  /** At the row's end: a string or number is drawn as a `Badge` in `badgeTone`; `Html` goes in as it is. */
  badge?: string | number | Html;
  /** The tone of a text or number `badge`; an `Html` one keeps its own. @default "neutral" */
  badgeTone?: BadgeTone;
  /** Small muted text at the end of the row — a time, a size. */
  meta?: string | Html;
  /**
   * Controls at the row's end, beside a whole-row link or button (`href`
   * or `action`): a `Button`, a `Dropdown`, a `CopyButton`. The row then
   * renders as a stretched link: the label is the `<a>` (or `<button>`)
   * and its hit area covers the whole row, hover included, while the
   * actions sit above it and take their own clicks. Nothing interactive
   * is nested inside the link.
   */
  actions?: Html;
  /**
   * Extra attributes on the row's link/button (or the `<li>` for a plain
   * row). With `actions`, on the label's link/button. A `data-filter-*`
   * mark (`data-filter-item`) goes on the `<li>` of any row, so a filter
   * hides the whole row and not only what is in it.
   */
  attrs?: Attrs;
  /** This row can be dismissed (see `ListGroupProps.dismissible`); overrides the list's setting. */
  dismissible?: boolean;
  /**
   * Where this row's dismissal is posted (a dismissible row): its × is a
   * real submit, and the reply replaces the row (`#<rowId>`).
   */
  dismissAction?: string;
  /** The `<li>`'s id — needed with `dismissAction`. */
  rowId?: string;
};

export type ListGroupProps = {
  /** The list's `id`, on its root. */
  id?: string;
  /** The rows, in order. */
  items: ListGroupItem[];
  /** `flush` drops the outer border and radius, for a list inside a card. @default "default" */
  variant?: ListGroupVariant;
  /** Renders an `<ol>` with a counter in front of each row. */
  numbered?: boolean;
  /** The rows' size: `sm` has smaller text and padding, `lg` the height of a large control. @default "md" */
  size?: ListGroupSize;
  /**
   * Every row can be dismissed (shared/js/swipe.js, see `SwipeRow`): drag
   * or flick it sideways past a third of its width — the layer behind it
   * fills in and turns the danger colour — hover it for a × with a mouse,
   * or press Delete on it; it flies off and folds away, and
   * `swipe:dismiss` bubbles from it. With `dismissAction` on a row the
   * dismissal is posted. Without the script the rows are plain rows.
   */
  dismissible?: boolean;
  /** The CSRF token for the rows' `dismissAction` forms. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Built-in text of dismissible rows (see `SwipeLabels`). */
  labels?: Partial<SwipeLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function trailingBadge(item: ListGroupItem): Html | "" {
  const badge = badgeOf(item.badge, item.badgeTone);
  return badge && html`<span class="list-group__badge">${badge}</span>`;
}

/** A link or button row with `actions`: the label is the control, stretched over the row (CSS). */
function stretched(item: ListGroupItem, cls: string, state: Attrs): Html {
  const label = item.href
    ? html`<a${
      classAttrs(
        "list-group__link",
        mergeAttrs(item.attrs, { ...state, href: item.disabled ? undefined : item.href }),
      )
    }>${item.label}</a>`
    : html`
      <button type="button" ${classAttrs(
        "list-group__link",
        mergeAttrs(item.attrs, { ...state, disabled: item.disabled ? "" : undefined }),
      )}>${item.label}</button>
    `;
  return html`
    <div
      class="${cx(cls, "list-group__item--stretched")}">${item.icon
        ? html`<span class="list-group__icon" aria-hidden="true">${iconOf(item.icon, 16)}</span>`
        : ""}<span class="list-group__body"><span class="list-group__label">${label}</span>${item.text
        ? html`<span class="list-group__text">${item.text}</span>`
        : ""}</span>${item.meta ? html`<span class="list-group__meta">${item.meta}</span>` : ""}${trailingBadge(
          item,
        )}<span class="list-group__actions">${item.actions}</span></div>
  `;
}

/** The attributes for the row's own element, and its `data-filter-*` marks for the `<li>`. */
function splitAttrs(attrs: Attrs = {}): { own: Attrs; marks: Attrs } {
  const own: Attrs = {};
  const marks: Attrs = {};
  for (const [name, value] of Object.entries(attrs)) (name.startsWith("data-filter-") ? marks : own)[name] = value;
  return { own, marks };
}

function row(given: ListGroupItem, list: ListGroupProps): Html {
  const { own, marks } = splitAttrs(given.attrs);
  const item = { ...given, attrs: own };
  const body = html`
    ${item.icon && html`<span class="list-group__icon" aria-hidden="true">${iconOf(item.icon, 16)}</span>`}<span
      class="list-group__body"><span class="list-group__label">${item.label}</span>${item.text &&
        html`<span class="list-group__text">${item.text}</span>`}</span>${item.meta &&
        html`<span class="list-group__meta">${item.meta}</span>`}${trailingBadge(item)}
  `;
  const cls = cx(
    "list-group__item",
    item.active && "list-group__item--active",
    item.disabled && "list-group__item--disabled",
  );
  const state: Attrs = {
    "aria-current": item.active ? "true" : undefined,
    "aria-disabled": item.disabled ? "true" : undefined,
  };
  const withActions = item.actions !== undefined && (item.href !== undefined || item.action === true);
  if (item.dismissible ?? list.dismissible) {
    // The row's own element moves inside the swipe row: a link or a
    // button keeps the focus (and Delete), a plain row is focused itself.
    const content = withActions
      ? stretched(item, cls, state)
      : item.href
      ? html`<a${
        classAttrs(cls, mergeAttrs(item.attrs, { ...state, href: item.disabled ? undefined : item.href }))
      }>${body}</a>`
      : item.action
      ? html`
        <button type="button" ${classAttrs(
          cls,
          mergeAttrs(item.attrs, { ...state, disabled: item.disabled ? "" : undefined }),
        )}>${body}</button>
      `
      : html`<div${classAttrs(cls, mergeAttrs(item.attrs, state))}>${body}</div>`;
    return SwipeRow({
      id: item.rowId,
      attrs: marks,
      content,
      item: typeof item.label === "string" ? item.label : undefined,
      focusable: !item.href && !item.action,
      action: item.dismissAction,
      csrfToken: list.csrfToken,
      csrfField: list.csrfField,
      labels: list.labels,
    });
  }
  const li = renderAttrs(marks);
  if (withActions) return html`<li${li}>${stretched(item, cls, state)}</li>`;
  if (item.href) {
    return html`
      <li${li}>
        <a${classAttrs(
          cls,
          mergeAttrs(item.attrs, { ...state, href: item.disabled ? undefined : item.href }),
        )}>${body}</a></li>
    `;
  }
  if (item.action) {
    return html`<li${li}><button type="button"${
      classAttrs(cls, mergeAttrs(item.attrs, { ...state, disabled: item.disabled ? "" : undefined }))
    }>${body}</button></li>`;
  }
  return html`<li${classAttrs(cls, mergeAttrs(given.attrs, state))}>${body}</li>`;
}

/**
 * A vertical list of rows — links, buttons or plain text — with an
 * active row, disabled rows, icons, badges and trailing meta. A real
 * `<ul>` (or `<ol>` when `numbered`), so it needs no script. Rows with
 * `href` are links to pick from (a settings section, a search result);
 * the site's navigation belongs in `Menu` / `Sidebar`.
 */
export function ListGroup(props: ListGroupProps): Html {
  const tag = props.numbered ? "ol" : "ul";
  const attrs = classAttrs(
    "list-group",
    mergeAttrs(props.attrs, { id: props.id, role: "list" }),
    props.variant === "flush" && "list-group--flush",
    props.size === "sm" && "list-group--sm",
    props.size === "lg" && "list-group--lg",
    props.numbered && "list-group--numbered",
  );
  return tag === "ol"
    ? html`<ol${attrs}>${props.items.map((item) => row(item, props))}</ol>`
    : html`<ul${attrs}>${props.items.map((item) => row(item, props))}</ul>`;
}
