import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** The text `ScrollSpy` prints of its own. */
export type ScrollSpyLabels = {
  /** The nav's accessible name when `ariaLabel` is not given. Default "On this page". */
  name: string;
};

/** English defaults of `ScrollSpyLabels`. */
export const SCROLL_SPY_LABELS: ScrollSpyLabels = { name: "On this page" };

/** One link of the spy; `href` is a hash to a section on the page. */
export type ScrollSpyItem = {
  /** The link's text. */
  label: string | Html;
  /** `"#section-id"` — the element the link follows and the spy watches. */
  href: string;
  /** Sub-sections, drawn as a nested list. */
  children?: ScrollSpyItem[];
};

export type ScrollSpyProps = {
  /** The `<nav>`'s id. */
  id: string;
  /** The links, in page order; their `children` nest under them. */
  items: ScrollSpyItem[];
  /** The nav's accessible name. @default `labels.name` ("On this page") */
  ariaLabel?: string;
  /** Built-in text; see `ScrollSpyLabels`. */
  labels?: Partial<ScrollSpyLabels>;
  /**
   * Pixels under a sticky header where a section counts as "current".
   * @default the `--scroll-padding-top` token (the sticky navbar's height)
   */
  offset?: number;
  /** Stick to the top of the viewport (under the sticky header) while its column scrolls. */
  sticky?: boolean;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function renderItems(items: ScrollSpyItem[]): Html {
  return html`<ul class="scrollspy__list">${
    items.map((item) =>
      html`<li class="scrollspy__item"><a class="scrollspy__link" href="${item.href}">${item.label}</a>${
        item.children?.length ? renderItems(item.children) : ""
      }</li>`
    )
  }</ul>`;
}

/**
 * "On this page" links that follow the reader: scrollspy.js marks the link
 * of the section nearest the top (`aria-current="true"`, `.is-active`) and
 * the parent of an active sub-section. Any other element can opt in with
 * `data-scrollspy` around its own `a[href^="#"]` links — the DocsLayout
 * table of contents does. Without the script it is a plain list of links.
 */
export function ScrollSpy(props: ScrollSpyProps): Html {
  const l = resolveLabels(SCROLL_SPY_LABELS, props.labels, { name: props.ariaLabel });
  return html`<nav${
    classAttrs(
      "scrollspy",
      mergeAttrs(props.attrs, { id: props.id, "aria-label": l.name }),
      props.sticky && "scrollspy--sticky",
    )
  }${
    renderAttrs({
      "data-scrollspy": "",
      "data-scrollspy-offset": props.offset === undefined ? undefined : String(props.offset),
    })
  }>${renderItems(props.items)}</nav>`;
}
