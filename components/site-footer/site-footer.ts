import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";

export type SiteFooterColumn = {
  /** The column's heading, which also names its list. */
  title: string;
  /** The column's links, in order. */
  links: { label: string; href: string }[];
};

export type SiteFooterSocial = {
  /** The link's accessible name — "Acme on GitHub". The link shows only its icon, so it is required. */
  ariaLabel: string;
  /** Where the icon links to. */
  href: string;
  /** An icon's name, or markup of your own (a brand's logo). */
  icon: IconSlot;
};

/** The root element: `div` when something around it is already the `<footer>`. */
export type SiteFooterTag = "footer" | "div";

/**
 * The footer's ground — a Section's vocabulary: its own surface, the
 * sunken one, or the inverse surface (every colour token re-mapped, as an
 * inverse Section does, so a newsletter form inside follows).
 */
export type SiteFooterGround = "default" | "sunken" | "inverse";

/** The heading level of the columns' titles. */
export type SiteFooterHeadingLevel = 2 | 3 | 4 | 5 | 6;

/** The text `SiteFooter` prints of its own. */
export type SiteFooterLabels = {
  /** Accessible name of the one navigation landmark around the link columns. Default "Footer". */
  nav: string;
};

/** English defaults of `SiteFooterLabels`. */
export const SITE_FOOTER_LABELS: SiteFooterLabels = { nav: "Footer" };

export type SiteFooterProps = {
  /** The footer's id; the columns' titles derive theirs from it (`<id>-col-<n>`; `attrs.id` serves too). @default "site-footer" */
  id?: string;
  /** The mark and name, first column. */
  brand?: Html;
  /** A line under the brand. */
  tagline?: string | Html;
  /** The columns of links, in one navigation landmark; an empty list renders none. */
  columns: SiteFooterColumn[];
  /** The legal line in the bottom bar — "© 2026 Acme". */
  bottom?: Html;
  /** Icon links in the bottom bar. */
  social?: SiteFooterSocial[];
  /** A form slot beside the brand — a newsletter sign-up. */
  newsletter?: Html;
  /**
   * Pass `"div"` in a layout's `footer` slot: the layout already wraps it in
   * a `<footer>`, and one may not hold another. @default "footer"
   */
  tag?: SiteFooterTag;
  /** The footer's background (see {@link SiteFooterGround}). @default "default" */
  ground?: SiteFooterGround;
  /** The columns' titles' heading level. @default 3 */
  headingLevel?: SiteFooterHeadingLevel;
  /** Built-in text; see `SiteFooterLabels`. */
  labels?: Partial<SiteFooterLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function title(level: SiteFooterHeadingLevel, id: string, text: string): Html {
  if (level === 2) return html`<h2 class="site-footer__title" id="${id}">${text}</h2>`;
  if (level === 4) return html`<h4 class="site-footer__title" id="${id}">${text}</h4>`;
  if (level === 5) return html`<h5 class="site-footer__title" id="${id}">${text}</h5>`;
  if (level === 6) return html`<h6 class="site-footer__title" id="${id}">${text}</h6>`;
  return html`<h3 class="site-footer__title" id="${id}">${text}</h3>`;
}

/**
 * The site's foot: brand and tagline, columns of links, and a bottom bar
 * with the legal line and social icons. The columns are one navigation
 * landmark (`labels.nav`), each a titled list labelled by its title, and
 * fit as many across as there is room for. Links are muted until hovered,
 * so the page ends quietly.
 */
export function SiteFooter(props: SiteFooterProps): Html {
  const l = resolveLabels(SITE_FOOTER_LABELS, props.labels);
  const fromAttrs = props.attrs?.id;
  const base = props.id ?? (typeof fromAttrs === "string" && fromAttrs ? fromAttrs : "site-footer");
  const level = props.headingLevel ?? 3;
  const column = (c: SiteFooterColumn, i: number) => {
    const titleId = `${base}-col-${i + 1}`;
    return html`
      <div class="site-footer__column">
        ${title(level, titleId, c.title)}
        <ul class="site-footer__links" aria-labelledby="${titleId}">${c.links.map((link) =>
          html`<li><a class="site-footer__link" href="${link.href}">${link.label}</a></li>`
        )}</ul>
      </div>
    `;
  };
  const hasBrand = props.brand || props.tagline || props.newsletter;
  // A boolean, not `social?.length`: an empty list would print its "0".
  const hasSocial = Boolean(props.social?.length);
  const columns = props.columns.length
    ? html`<nav class="site-footer__columns" aria-label="${l.nav}">${props.columns.map(column)}</nav>`
    : "";
  const ground = props.ground ?? "default";
  // The inverse ground's token re-map hangs off data-ground (styles/base.css).
  const inverse = ground === "inverse"
    ? html`
      data-ground="inverse"
    `
    : "";
  const inner = html`
    <div class="container site-footer__inner" ${inverse}>
        <div class="site-footer__top">${hasBrand &&
          html`<div class="site-footer__brand-column">${
            props.brand &&
            html`<div class="site-footer__brand">${props.brand}</div>`
          }${
            props.tagline &&
            html`<p class="site-footer__tagline">${props.tagline}</p>`
          }${
            props.newsletter &&
            html`<div class="site-footer__newsletter">${props.newsletter}</div>`
          }</div>`}${columns}</div>${(props.bottom || hasSocial) &&
          html`<div class="site-footer__bottom">${
            props.bottom && html`<div class="site-footer__legal">${props.bottom}</div>`
          }${
            hasSocial &&
            html`<ul class="site-footer__social">${
              props.social!.map((s) =>
                html`<li><a class="site-footer__social-link" href="${s.href}" aria-label="${s.ariaLabel}">${
                  iconOf(s.icon, 18)
                }</a></li>`
              )
            }</ul>`
          }</div>`}
      </div>
  `;
  const attrs = classAttrs(
    cx("site-footer", ground !== "default" && `site-footer--${ground}`),
    mergeAttrs(props.attrs, { id: props.id }),
  );
  return props.tag === "div" ? html`<div${attrs}>${inner}</div>` : html`<footer${attrs}>${inner}</footer>`;
}
