import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type BreadcrumbItem = {
  label: string;
  href?: string;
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
  items: BreadcrumbItem[];
  /**
   * When the trail does not fit its container, fold the middle crumbs into
   * a "…" disclosure listing them, keeping the first and the current page
   * whole. A container query, no script: give the breadcrumb a width to
   * measure (it is a block; in a flex row, let it grow).
   */
  collapse?: boolean;
  /** Built-in text, any subset replaced (see {@link BreadcrumbLabels}). */
  labels?: Partial<BreadcrumbLabels>;
  attrs?: Attrs;
};

export function Breadcrumb(props: BreadcrumbProps): Html {
  const l = resolveLabels(BREADCRUMB_LABELS, props.labels);
  const last = props.items.length - 1;
  const middle = props.items.slice(1, -1);
  const fold = props.collapse && middle.length > 0;
  const items = props.items.map((item, index) => {
    const isCurrent = index === last;
    const content = item.href && !isCurrent
      ? html`<a class="breadcrumb__link" href="${item.href}">${item.label}</a>`
      : item.label;
    const mid = fold && index > 0 && index < last;
    return html`${
      fold && index === 1
        ? html`
          <li class="breadcrumb__item breadcrumb__more">
            <details class="breadcrumb__menu">
              <summary class="breadcrumb__more-button" aria-label="${l.more}">${Icon("more", {
                size: 14,
              })}</summary>
              <ul class="breadcrumb__menu-list">${middle.map((m) =>
                html`<li>${
                  m.href ? html`<a class="breadcrumb__menu-link" href="${m.href}">${m.label}</a>` : m.label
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
    <nav aria-label="${l.nav}" ${renderAttrs({
      class: fold ? "breadcrumb-nav breadcrumb-nav--collapse" : undefined,
    })}>
      <ol ${classAttrs("breadcrumb", props.attrs ?? {})}>${items}</ol>
    </nav>
  `;
}
