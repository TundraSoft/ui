import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Button, type ButtonSize, type ButtonVariant } from "../button/button.ts";
import { Spinner } from "../progress/progress.ts";

/** The element a LoadMore is: the last child of a block, a list or a table body. */
export type LoadMoreTag = "div" | "li" | "tr";

/** LoadMore's own words; `{n}` is how many items a load brought. */
export type LoadMoreLabels = {
  /** The link's text. */
  more: string;
  /** The spinner's accessible name while a load is in flight. */
  loading: string;
  /** Announced when a load brings items. */
  loaded: string;
  /** Announced when a load brings nothing: the list has ended. */
  end: string;
  /** Shown and announced when a load fails; the link stays to try again. */
  failed: string;
};

const LABELS: LoadMoreLabels = {
  more: "Load more",
  loading: "Loading more",
  loaded: "{n} more loaded",
  end: "No more to load",
  failed: "Could not load more. Try again.",
};

export type LoadMoreProps = {
  /**
   * Required, and a plain identifier (it is used as `#id`): the element a
   * load replaces. The next LoadMore the server renders takes the same id.
   */
  id: string;
  /**
   * The next page's URL — `withQuery(view.path, view.query, { page: next })`
   * keeps the sort and filters the page already has. Without script it is
   * an ordinary link to that page.
   */
  href: string;
  /** What a swap fetches, when that is not `href` (a route that only renders fragments). @default `href` */
  action?: string;
  /** @default "div" */
  as?: LoadMoreTag;
  /** For `as: "tr"`: how many columns the row spans. */
  colspan?: number;
  /** Load as it nears the viewport, without a click (needs the rAPId runtime). */
  auto?: boolean;
  /**
   * How many loads in a row may be automatic. After that it waits for a
   * click, so whatever is under the list stays reachable; a click starts
   * the count again. @default 3
   */
  autoLimit?: number;
  /** The link's visible text, instead of `labels.more`. */
  label?: string | Html;
  /** The link's button look. @default "outline" */
  variant?: ButtonVariant;
  /** The link's button size. @default "md" */
  size?: ButtonSize;
  /** The words used, each optional. */
  labels?: Partial<LoadMoreLabels>;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

/**
 * The last child of a list that brings the next page in place of itself:
 * "load more" on a click, or infinite scroll with `auto`.
 *
 * It is a real link to the next page that also carries rAPId's swap
 * attributes: `data-action` (the same URL, or `action`),
 * `data-target="#<id>"` and `data-swap="outer"`. The route answers a swap
 * with the next items followed by the next `LoadMore` — or with just the
 * items, or nothing, at the end; rAPId's outer swap takes a fragment of
 * several elements, and each new one may be a lazy region of its own.
 * That reply replaces this element, so the list grows where it stood.
 * Without script, or without the runtime, the link navigates to the page.
 *
 * While a load is in flight the runtime marks the element `aria-busy` and
 * the spinner shows. After the swap load-more.js moves focus to the first
 * new item when it was on the link (it would otherwise fall to the page),
 * announces `labels.loaded` or `labels.end` politely, and dispatches
 * `load-more:loaded` (`detail: { count, end }`) on the list. A failed
 * load shows `labels.failed` beside the link. The link carries no `id`
 * on purpose: the runtime re-focuses the element that has the focused
 * one's id after a swap, which would put focus on the next LoadMore.
 */
export function LoadMore(props: LoadMoreProps): Html {
  const labels = { ...LABELS, ...props.labels };
  const as = props.as ?? "div";
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-load-more": "",
    "data-load-more-auto": props.auto ? "" : undefined,
    "data-load-more-limit": props.auto ? String(Math.max(0, Math.floor(props.autoLimit ?? 3))) : undefined,
    "data-label-loaded": labels.loaded,
    "data-label-end": labels.end,
  });
  const link = Button({
    label: props.label ?? labels.more,
    href: props.href,
    variant: props.variant ?? "outline",
    size: props.size,
    attrs: {
      class: "load-more__link",
      "data-action": props.action ?? props.href,
      "data-target": `#${props.id}`,
      "data-swap": "outer",
      "data-load-more-link": "",
    },
  });
  const spinner = Spinner({ label: labels.loading, attrs: { class: "load-more__spinner" } });
  const failed = html`<span class="load-more__error" data-load-more-error hidden>${labels.failed}</span>`;
  const inner = html`<div class="load-more__inner">${link}${spinner}${failed}</div>`;
  if (as === "tr") {
    const cell = html`
      <td class="load-more__cell" ${renderAttrs({
        colspan: props.colspan ? String(props.colspan) : undefined,
      })}>${inner}</td>
    `;
    return html`<tr${classAttrs("load-more load-more--row", attrs)}>${cell}</tr>`;
  }
  if (as === "li") return html`<li${classAttrs("load-more load-more--item", attrs)}>${inner}</li>`;
  return html`<div${classAttrs("load-more", attrs)}>${inner}</div>`;
}
