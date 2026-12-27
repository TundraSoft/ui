import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";

/** The level of a `PageHeader`'s title: `1` for the page, deeper for a section's own header. */
export type PageHeaderHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type PageHeaderProps = {
  /** The heading's text. */
  title: string | Html;
  /** A line under the title. */
  subtitle?: string | Html;
  /** Usually a `Breadcrumb`. */
  breadcrumb?: Html;
  /** Buttons, a Segmented, a search… */
  actions?: Html;
  /**
   * The title's heading level: `1` for the page; `2` or deeper for a
   * section's own header under the page's (a settings sub-page) — the
   * same layout with a smaller title (`page-header--sub`).
   * @default 1
   */
  headingLevel?: PageHeaderHeadingLevel;
  /** Beside the title: a status or plan `Badge`, a count. */
  badge?: Html;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** `<hN class="page-header__title">`: fixed templates, never a level spliced into markup. */
function titleTag(level: PageHeaderHeadingLevel, title: string | Html): Html {
  switch (level) {
    case 2:
      return html`<h2 class="page-header__title">${title}</h2>`;
    case 3:
      return html`<h3 class="page-header__title">${title}</h3>`;
    case 4:
      return html`<h4 class="page-header__title">${title}</h4>`;
    case 5:
      return html`<h5 class="page-header__title">${title}</h5>`;
    case 6:
      return html`<h6 class="page-header__title">${title}</h6>`;
    default:
      return html`<h1 class="page-header__title">${title}</h1>`;
  }
}

/**
 * The title row at the top of a page: breadcrumb, heading, actions. It has
 * no outer margin: the content column's gap, a `.stack` around it or
 * the page's own CSS spaces it from what follows.
 */
export function PageHeader(props: PageHeaderProps): Html {
  const level = props.headingLevel ?? 1;
  const title = titleTag(level, props.title);
  return html`<div${classAttrs("page-header", props.attrs, level > 1 && "page-header--sub")}><div
    class="page-header__heading">${props.breadcrumb ?? ""}${
    props.badge ? html`<div class="page-header__title-row">${title}${props.badge}</div>` : title
  }${props.subtitle && html`<p class="page-header__subtitle">${props.subtitle}</p>`}</div>${
    props.actions && html`<div class="page-header__actions">${props.actions}</div>`
  }</div>`;
}
