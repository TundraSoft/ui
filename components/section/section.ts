import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";

/** Where the header's text sits: the start edge, or centred. */
export type SectionAlign = "start" | "center";
/** The block padding: fluid between a phone and a desktop. */
export type SectionSpacing = "sm" | "md" | "lg";
/**
 * The band's ground: none of its own, the sunken surface, a soft accent
 * tint, or the inverse surface (text, surface, border, button and link
 * tokens re-mapped for everything inside).
 */
export type SectionGround = "default" | "sunken" | "accent" | "inverse";
/**
 * The container: the page column, a reading measure, the wide frame, or
 * none (the content runs edge to edge; the header keeps the page column).
 */
export type SectionWidth = "default" | "narrow" | "wide" | "bleed";
/**
 * The title's heading level: 2–6 as on every kit component that prints a
 * title, plus 1 for a section that is the page's opening band.
 */
export type SectionHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type SectionProps = {
  /**
   * The section's id — what an anchor link (`#pricing`) points at. The
   * title's id is derived from it (`<id>-title`), and the `<section>` is
   * labelled by that title.
   */
  id?: string;
  /** A short line above the title — a category, a step. */
  eyebrow?: string | Html;
  /** The section's heading. */
  title?: string | Html;
  /**
   * The title's heading level; its size follows the level, a step under
   * the page's `Hero` (5 and 6 are set like 4). @default 2
   */
  headingLevel?: SectionHeadingLevel;
  /** A sentence or two under the title. */
  lead?: string | Html;
  /** Buttons or links: beside the title from 768px when `align` is `start`, under the lead otherwise. */
  actions?: Html;
  /** What the section holds: a grid, a table, prose. */
  content?: Html;
  /** Where the header's text sits, and so where `actions` go. @default "start" */
  align?: SectionAlign;
  /** The space above and below the band's contents. @default "md" */
  spacing?: SectionSpacing;
  /** The band's background (see {@link SectionGround}). @default "default" */
  ground?: SectionGround;
  /** How wide the content runs (see {@link SectionWidth}). @default "default" */
  width?: SectionWidth;
  /** A hairline along the section's top edge. */
  divider?: boolean;
  /**
   * The title's id, when it should not be `<id>-title` (or when the
   * section has no `id` and still needs its accessible name).
   */
  titleId?: string;
  /**
   * Extra attributes on the `<section>`; a `class` merges, and a set `id` and
   * the title's `aria-labelledby` win.
   */
  attrs?: Attrs;
};

function heading(level: SectionHeadingLevel, id: string | undefined, title: string | Html): Html {
  const attrs = renderAttrs({ class: "section__title", id });
  if (level === 1) return html`<h1${attrs}>${title}</h1>`;
  if (level === 3) return html`<h3${attrs}>${title}</h3>`;
  if (level === 4) return html`<h4${attrs}>${title}</h4>`;
  if (level === 5) return html`<h5${attrs}>${title}</h5>`;
  if (level === 6) return html`<h6${attrs}>${title}</h6>`;
  return html`<h2${attrs}>${title}</h2>`;
}

/**
 * One band of a page: an optional header (eyebrow, title, lead, actions)
 * over its content, with the vertical room, the container and the ground
 * every marketing page otherwise hand-writes. Full-bleed friendly: put it
 * in a `StackedLayout({ width: "bleed" })` and its own container keeps the
 * content on the page column while the ground runs edge to edge.
 *
 * A section with a title is a labelled landmark (`aria-labelledby`). An
 * `inverse` section re-maps the text, surface, border, primary, accent and
 * focus-ring tokens, so buttons, links, cards and inputs placed inside
 * follow without a rule of their own; status colours are left alone.
 *
 * The section's header is the one to use for a block inside it: a
 * `FeatureGrid`, `PricingTable` or `TestimonialGrid` placed in `content`
 * takes no title of its own (its `title` would print a second header and
 * nest a landmark), and its items' headings take `headingLevel` one
 * below this section's.
 *
 * Anchor links land under the sticky header through the page's own
 * `scroll-padding-top`; `--section-scroll-margin` adds to it where the
 * scroller is not the page.
 */
export function Section(props: SectionProps): Html {
  const hasTitle = props.title !== undefined && props.title !== "";
  const titleId = hasTitle ? props.titleId ?? (props.id ? `${props.id}-title` : undefined) : undefined;
  const cls = cx(
    "section",
    props.align === "center" && "section--center",
    props.spacing && props.spacing !== "md" && `section--${props.spacing}`,
    props.ground && props.ground !== "default" && `section--${props.ground}`,
    props.width && props.width !== "default" && `section--${props.width}`,
    props.divider && "section--divider",
  );
  const text = (props.eyebrow || hasTitle || props.lead) &&
    html`<div class="section__heading">${props.eyebrow && html`<p class="section__eyebrow">${props.eyebrow}</p>`}${
      hasTitle && heading(props.headingLevel ?? 2, titleId, props.title!)
    }${props.lead && html`<p class="section__lead">${props.lead}</p>`}</div>`;
  const header = (text || props.actions) &&
    html`<header class="section__header">${text}${
      props.actions && html`<div class="section__actions">${props.actions}</div>`
    }</header>`;
  const attrs = mergeAttrs(props.attrs, { id: props.id, "aria-labelledby": titleId });
  // The inverse ground's token re-map hangs off data-ground (styles/base.css).
  const ground = props.ground === "inverse"
    ? html`
      data-ground="inverse"
    `
    : "";
  return html`
    <section${classAttrs(cls, attrs)}>
      <div class="section__inner" ${ground}>${header}${props.content !== undefined &&
        html`<div class="section__content">${props.content}</div>`}</div>
      </section>
  `;
}
