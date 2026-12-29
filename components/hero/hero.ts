import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import type { SectionGround } from "../section/section.ts";

/** Where the text sits: the start edge, or centred. */
export type HeroAlign = "start" | "center";
/** Stacked puts the media under the text; split puts it beside, from 992px. */
export type HeroLayout = "stacked" | "split";
/** The title's scale. */
export type HeroSize = "md" | "lg";
/**
 * The band's ground — the same vocabulary as `Section({ ground })`: the
 * page's, the sunken surface, a soft accent wash, or the inverse surface
 * (every colour token re-mapped for what is inside, exactly as an
 * inverse Section does).
 */
export type HeroGround = SectionGround;
/** The title's heading level. A hero further down a page (a second one) takes 2. */
export type HeroHeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

export type HeroProps = {
  /** A short line above the title — a product name, a launch tag. */
  eyebrow?: string | Html;
  /** The headline, a heading of `headingLevel`. */
  title: string | Html;
  /** The paragraph under the title, as `Section`'s `lead`. */
  lead?: string | Html;
  /** Buttons, usually a primary and an outline one. */
  actions?: Html;
  /** A small muted line under the buttons ("Free for 14 days. No card needed."). */
  note?: string | Html;
  /** An `<img>`, a `<video>`, an illustration — anything that fills a box. */
  media?: Html;
  /**
   * Draw the media in a frame: rounded, shadowed and clipped. `false`
   * places it as it is — a transparent product render, an illustration,
   * a device mockup that brings its own edge. @default true
   */
  mediaFrame?: boolean;
  /** Where the text and actions sit; a `split` hero centres them only below 992px. @default "start" */
  align?: HeroAlign;
  /** `split` puts the media beside the text from 992px; `stacked` puts it under. @default "stacked" */
  layout?: HeroLayout;
  /** The title's scale: `lg` is larger than `md`. @default "lg" */
  size?: HeroSize;
  /** The band's background (see {@link HeroGround}). @default "default" */
  ground?: HeroGround;
  /** The title's heading level. @default 1 */
  headingLevel?: HeroHeadingLevel;
  /**
   * The media drifts against the scroll (see `Parallax`); still under
   * reduced motion and on touch screens. It never covers the actions:
   * a split hero drifts only from 992px (where media and text sit side by
   * side), a stacked one only downwards, away from the text above it.
   */
  parallax?: boolean;
  /**
   * Fill the first screen: at least the small viewport's height (`svh`,
   * so a phone's collapsing toolbar never pushes the bottom off) minus
   * `--hero-fill-offset` (default: the room the layout's header takes,
   * `--layout-header-room`, sticky or not; outside a layout,
   * `--scroll-padding-top`), the text centred in the room. With a
   * `footer`, hero and footer together are exactly that first screen.
   */
  fill?: boolean;
  /** A strip at the hero's foot — a facts row, logos — inside the band, so `fill` counts it. */
  footer?: Html;
  /** Extra attributes on the `<section>`; a `class` merges. */
  attrs?: Attrs;
};

function title(level: HeroHeadingLevel, content: string | Html): Html {
  if (level === 2) return html`<h2 class="hero__title">${content}</h2>`;
  if (level === 3) return html`<h3 class="hero__title">${content}</h3>`;
  if (level === 4) return html`<h4 class="hero__title">${content}</h4>`;
  if (level === 5) return html`<h5 class="hero__title">${content}</h5>`;
  if (level === 6) return html`<h6 class="hero__title">${content}</h6>`;
  return html`<h1 class="hero__title">${content}</h1>`;
}

/**
 * The opening band of a landing page. Full-bleed friendly: put it in a
 * `StackedLayout({ width: "bleed" })` and its own `.container` keeps the
 * text on the page column. The title balances its lines; the vertical
 * padding is `--hero-padding-block`, a theme's to retune. Its `ground`
 * is a Section's: an inverse hero re-maps every colour token (the shared
 * `inverse-remap` rule), so a primary button inside reads as the
 * strongest shape on the dark band, not a hole in it.
 */
export function Hero(props: HeroProps): Html {
  const ground = props.ground ?? "default";
  const cls = cx(
    "hero",
    props.align === "center" && "hero--center",
    props.layout === "split" && "hero--split",
    props.size === "md" && "hero--md",
    ground !== "default" && `hero--${ground}`,
    props.fill && "hero--fill",
  );
  const mediaCls = cx("hero__media", props.mediaFrame === false && "hero__media--plain");
  // Split: media and text sit side by side only from 992px, so the drift
  // waits for that width. Stacked: the media sits under the actions, so it
  // only ever drifts down, away from them.
  const media = props.media &&
    (props.parallax
      ? props.layout === "split"
        ? html`<div class="${mediaCls} parallax" data-parallax="0.15" data-parallax-min="992">${props.media}</div>`
        : html`<div class="${mediaCls} parallax" data-parallax="0.15" data-parallax-dir="down">${props.media}</div>`
      : html`<div class="${mediaCls}">${props.media}</div>`);
  // The inverse ground's token re-map hangs off data-ground (styles/base.css).
  const inverse = ground === "inverse"
    ? html`
      data-ground="inverse"
    `
    : "";
  return html`
    <section${classAttrs(cls, props.attrs)}>
      <div class="container hero__inner"${inverse}>
        <div class="hero__body">${props.eyebrow && html`<p class="hero__eyebrow">${props.eyebrow}</p>`}${title(
          props.headingLevel ?? 1,
          props.title,
        )}${props.lead && html`<p class="hero__lead">${props.lead}</p>`}${props
          .actions && html`<div class="hero__actions">${props.actions}</div>`}${props.note &&
          html`<p class="hero__note">${props.note}</p>`}</div>${media}
      </div>${props.footer && html`
        <div class="container hero__footer" ${inverse}>${props.footer}</div>
      `}
      </section>
  `;
}
