import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type BreadcrumbItem = {
  /** The crumb's text. */
  label: string;
  /** The crumb's page. Without it, and on the last crumb (the current page), the crumb is plain text. */
  href?: string;
  /** Extra attributes on the crumb's link (a rAPId swap: `data-action`, `data-target`, `data-push`); `class` merges. */
  attrs?: Attrs;
};

/** The words a `Breadcrumb` prints of its own. */
export type BreadcrumbLabels = {
  /** Accessible name of the `<nav>` landmark. @default "Breadcrumb" */
  nav: string;
  /** Accessible name of the "…" disclosure that holds the folded crumbs (`collapse`). @default "Show the path" */
  more: string;
};

/** English defaults of {@link BreadcrumbLabels}. */
export const BREADCRUMB_LABELS: BreadcrumbLabels = { nav: "Breadcrumb", more: "Show the path" };

export type BreadcrumbProps = {
  /** The crumbs, from the top level to the current page, which is the last one. */
  items: BreadcrumbItem[];
  /** The `<nav>`'s accessible name. @default `labels.nav` ("Breadcrumb") */
  ariaLabel?: string;
  /**
   * When the trail does not fit its container, fold the middle crumbs into
   * a "…" disclosure listing them, and keep the trail on one line: a
   * current page too long for it is cut with an ellipsis. A container query, no script: give the breadcrumb a width to
   * measure (it is a block; in a flex row, let it grow).
   */
  collapse?: boolean;
  /** Built-in text, any subset replaced (see {@link BreadcrumbLabels}). */
  labels?: Partial<BreadcrumbLabels>;
  /** Extra attributes on the `<nav>` landmark (the root); `class` merges. */
  attrs?: Attrs;
};

/**
 * The path to the current page. The separators are drawn by CSS and read
 * as nothing; with `collapse`, the folded "…" menu closes on an outside
 * press, Escape (focus back on the "…") or a pick (shared/js/details.js).
 */
export function Breadcrumb(props: BreadcrumbProps): Html {
  const l = resolveLabels(BREADCRUMB_LABELS, props.labels, { nav: props.ariaLabel });
  const last = props.items.length - 1;
  const middle = props.items.slice(1, -1);
  const fold = props.collapse && middle.length > 0;
  const items = props.items.map((item, index) => {
    const isCurrent = index === last;
    const content = item.href && !isCurrent
      ? html`<a ${classAttrs("breadcrumb__link", mergeAttrs(item.attrs, { href: item.href }))}>${item.label}</a>`
      : item.label;
    const mid = fold && index > 0 && index < last;
    return html`${
      fold && index === 1
        ? html`
          <li class="breadcrumb__item breadcrumb__more">
            <details class="breadcrumb__menu" data-dismissible>
              <summary class="breadcrumb__more-button" aria-label="${l.more}">${Icon("more", {
                size: 14,
              })}</summary>
              <ul class="breadcrumb__menu-list">${middle.map((m) =>
                html`<li>${
                  m.href
                    ? html`<a ${
                      classAttrs("breadcrumb__menu-link", mergeAttrs(m.attrs, { href: m.href }))
                    }>${m.label}</a>`
                    : m.label
                }</li>`
              )}</ul>
            </details>
          </li>
        `
        : ""
    }<li class="breadcrumb__item${mid ? " breadcrumb__item--mid" : ""}" ${
      isCurrent
        ? html`
          aria-current="page"
        `
        : ""
    }>${content}</li>`;
  });

  return html`
    <nav ${classAttrs(
      props.collapse ? "breadcrumb-nav breadcrumb-nav--collapse" : "breadcrumb-nav",
      mergeAttrs(props.attrs, { "aria-label": l.nav }),
    )}>
      <ol class="breadcrumb">${items}</ol>
    </nav>
  `;
}
