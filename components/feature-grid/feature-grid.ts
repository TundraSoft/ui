import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";

/** Columns from 992px up (one below 576, two between). */
export type FeatureGridColumns = "2" | "3" | "4";
/** Plain items on the page ground, or each in its own bordered card. */
export type FeatureGridVariant = "plain" | "cards";
/** Text alignment inside each item. */
export type FeatureGridAlign = "start" | "center";
/** The heading level of each item's title. */
export type FeatureGridHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type FeatureItem = {
  /** An icon's name or markup of your own, drawn in a chip above the title. */
  icon?: IconSlot;
  /** The item's title, a heading of `headingLevel`; with `href` it is the link's text. */
  title: string | Html;
  /** The sentence under the title. */
  text: string | Html;
  /** Makes the whole item a link (stretched over the card), marked by an arrow after the title. */
  href?: string;
};

export type FeatureGridProps = {
  /** The features, in order. */
  items: FeatureItem[];
  /** How many columns the items sit in from 992px up (one below 576px, two between). @default "3" */
  columns?: FeatureGridColumns;
  /** `cards` draws each item in its own bordered panel; `plain` leaves it on the page ground. @default "plain" */
  variant?: FeatureGridVariant;
  /** How each item's icon and text are aligned. @default "start" */
  align?: FeatureGridAlign;
  /** The items' titles' heading level — one below the heading the grid sits under. @default 3 */
  headingLevel?: FeatureGridHeadingLevel;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

function heading(level: FeatureGridHeadingLevel, content: Html): Html {
  if (level === 2) return html`<h2 class="feature-grid__title">${content}</h2>`;
  if (level === 4) return html`<h4 class="feature-grid__title">${content}</h4>`;
  if (level === 5) return html`<h5 class="feature-grid__title">${content}</h5>`;
  if (level === 6) return html`<h6 class="feature-grid__title">${content}</h6>`;
  return html`<h3 class="feature-grid__title">${content}</h3>`;
}

/**
 * "Why us" in three columns: an icon chip, a short title, a sentence.
 * One column on a phone, two from 576px, `columns` from 992px. A linked
 * item is clickable as a whole (its title link stretches over it) and
 * says so — an arrow after the title, an underline on hover or focus —
 * so a card never carries a second "Learn more".
 *
 * The grid has no heading of its own: put it in a `Section` (its title,
 * eyebrow, lead and actions) and give the items' titles the level under
 * the section's (`headingLevel`).
 */
export function FeatureGrid(props: FeatureGridProps): Html {
  const cls = cx(
    "feature-grid",
    `feature-grid--${props.columns ?? "3"}`,
    props.variant === "cards" && "feature-grid--cards",
    props.align === "center" && "feature-grid--center",
  );
  const level = props.headingLevel ?? 3;
  const item = (f: FeatureItem) =>
    html`
      <div class="${cx("feature-grid__item", f.href && "feature-grid__item--link")}">${f.icon &&
        html`<span class="feature-grid__icon" aria-hidden="true">${iconOf(f.icon, 20)}</span>`}${heading(
          level,
          f.href
            ? html`<a class="feature-grid__link" href="${f.href}">${f.title}<span class="feature-grid__arrow"
              aria-hidden="true">${Icon("arrowRight", { size: 16 })}</span></a>`
            : html`${f.title}`,
        )}<p class="feature-grid__text">${f.text}</p></div>
    `;
  return html`
    <div${classAttrs(cls, props.attrs)}>
      <div class="feature-grid__items">${props.items.map(item)}</div>
      </div>
  `;
}
