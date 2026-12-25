import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** Slides per view from 768px up (always one on a phone); `auto` keeps each slide's own width. */
export type CarouselPerView = "1" | "2" | "3" | "auto";
/** Space between slides. */
export type CarouselGap = "sm" | "md" | "lg";
/** Where the prev/next buttons sit: in the bar under the slides, or at the slides' middle edges. */
export type CarouselControls = "bar" | "sides";
/**
 * How the slides look as they move. `"depth"`: the slide in the middle
 * faces you; the ones beside it turn away and shrink with their
 * distance from the middle, so the row reads as a curved shelf.
 * `"coverflow"`: the same middle slide, with its neighbours tucked in
 * behind it — overlapping, turned away, smaller and out of focus the
 * further they are (see {@link CarouselCoverflow} for the three looks).
 */
export type CarouselEffect = "none" | "depth" | "coverflow";
/**
 * The look of `effect: "coverflow"`. `"tilt"`: the neighbours overlap the
 * middle slide, turned away and blurred. `"overlap"`: they overlap it,
 * flat, smaller and blurred. `"side"`: they stand side by side with it,
 * smaller and blurred.
 */
export type CarouselCoverflow = "tilt" | "overlap" | "side";
/** Stack the slides into a plain list below this breakpoint: 576 / 768 / 992px. */
export type CarouselStack = "sm" | "md" | "lg";

/** The words a `Carousel` prints of its own (all of them for screen readers). */
export type CarouselLabels = {
  /** What the region is called (`aria-roledescription`). @default "carousel" */
  carousel: string;
  /** What each slide is called (`aria-roledescription`). @default "slide" */
  slide: string;
  /** Accessible name of the row that scrolls, inside the region. @default "Slides" */
  track: string;
  /** Accessible name of the previous button. @default "Previous slide" */
  prev: string;
  /** Accessible name of the next button. @default "Next slide" */
  next: string;
  /** Accessible name of a dot; `{n}` is the slide's number. @default "Go to slide {n}" */
  goTo: string;
  /** Accessible name of a slide, and what is announced when the slide changes: `{n}` its number, `{total}` how many there are. @default "{n} of {total}" */
  position: string;
  /** Accessible name of the autoplay control while the slides rotate. @default "Stop the slides" */
  stop: string;
  /** Accessible name of the autoplay control once stopped. @default "Start the slides" */
  start: string;
};

/** English defaults of {@link CarouselLabels}. */
export const CAROUSEL_LABELS: CarouselLabels = {
  carousel: "carousel",
  slide: "slide",
  track: "Slides",
  prev: "Previous slide",
  next: "Next slide",
  goTo: "Go to slide {n}",
  position: "{n} of {total}",
  stop: "Stop the slides",
  start: "Start the slides",
};

export type CarouselProps = {
  /** Only needed to refer to the carousel; carousel.js finds its parts without it. */
  id?: string;
  /** Accessible name of the region — "Customer stories". Every carousel needs one. */
  ariaLabel: string;
  /** Built-in text, any subset replaced (see {@link CarouselLabels}). */
  labels?: Partial<CarouselLabels>;
  items: Html[];
  /** @default "1" */
  perView?: CarouselPerView;
  /** @default "md" */
  gap?: CarouselGap;
  /** Next from the last slide goes back to the first. */
  loop?: boolean;
  /**
   * Advance every this many ms; pauses while hovered, focused or off
   * screen. A stop / start button leads the bar (WCAG 2.2.2): once
   * pressed the slides stay put until it is pressed again, whatever the
   * pointer does. Never under reduced motion.
   */
  autoplay?: number;
  /**
   * Prev/next buttons: `true` / `"bar"` in the bar under the slides,
   * `"sides"` one at each middle edge (44px, outside the slides when the
   * page has room beside them, inside the edge when it does not), or
   * `false` for none. @default "bar"
   */
  controls?: boolean | CarouselControls;
  /** One dot per slide. @default true */
  dots?: boolean;
  /** The next slide peeks in at the edge, a hint there is more. */
  peek?: boolean;
  /**
   * `"depth"`: slides snap to the middle (one at a time, each
   * `--carousel-depth-width` wide, `perView` aside), the middle one faces
   * you and the others turn away and shrink as they leave it — by the
   * script, on every scroll frame. Without the script it is a strip of
   * slides snapping to the middle; under reduced motion they sit flat.
   * `"coverflow"` snaps the same way and pulls the neighbours in behind
   * the middle slide (`--carousel-coverflow-pull`), turns them
   * (`--carousel-coverflow-turn`) and blurs them with their distance
   * (`--carousel-coverflow-blur`). Under reduced motion they sit flat
   * and side by side, still blurred.
   * @default "none"
   */
  effect?: CarouselEffect;
  /** Which coverflow look (with `effect: "coverflow"`). @default "tilt" */
  coverflow?: CarouselCoverflow;
  /**
   * Below this breakpoint the track becomes a plain list (a grid of the
   * slides, no buttons, no dots, no autoplay) — what a narrow screen
   * reads best.
   */
  stack?: CarouselStack;
  /** Stack whenever the reader asks for reduced motion (`prefers-reduced-motion: reduce`). */
  stackReducedMotion?: boolean;
  /** Stack on a page without the script, instead of the hand-scrolled strip. */
  stackNoScript?: boolean;
  /**
   * `"page"`: the slides move sideways as the page scrolls down. The
   * carousel pins (sticky under `--scroll-padding-top`, slides filling
   * the frame) in a band of that screen plus one more per slide, each
   * slide holding for `hold` of its screen; buttons, dots and arrow keys
   * scroll the page to a slide's place, so page and track never disagree.
   * Only with the script, never under reduced motion, never while
   * stacked, and only when the tallest slide fits the frame — otherwise it
   * is a plain carousel (pair it with `stack` to get a list).
   * @default "track"
   */
  scroll?: "track" | "page";
  /**
   * With `scroll: "page"`, the share of each slide's screen it stays
   * still (0–0.95); the rest is the move to the next, during which the
   * outgoing slide fades. The first and last slides get half of it at the
   * band's ends. @default 0.8
   */
  hold?: number;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A row of slides that snaps as it scrolls — cards, screenshots, quotes.
 * The track is a plain scroll container (`scroll-snap-type: x
 * mandatory`), so it scrolls by hand with no script and on any touch
 * screen; carousel.js adds the buttons, the dots, the keys (Left/Right,
 * Home/End) and the autoplay, and announces each change. Buttons and dots
 * are hidden without it, and while every slide fits.
 */
export function Carousel(props: CarouselProps): Html {
  const l = resolveLabels(CAROUSEL_LABELS, props.labels);
  const sides = props.controls === "sides";
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-carousel": "",
    "data-carousel-loop": props.loop ? "" : undefined,
    "data-carousel-autoplay": props.autoplay ? String(props.autoplay) : undefined,
    "data-carousel-scroll": props.scroll === "page" ? "page" : undefined,
    "data-carousel-hold": props.scroll === "page" && props.hold !== undefined ? String(props.hold) : undefined,
    "aria-roledescription": l.carousel,
    "aria-label": props.ariaLabel,
    ...labelAttrs({ position: l.position, stop: l.stop, start: l.start }),
  });
  const cls = cx(
    "carousel",
    `carousel--per-${props.perView ?? "1"}`,
    props.gap && props.gap !== "md" && `carousel--gap-${props.gap}`,
    props.peek && "carousel--peek",
    sides && "carousel--sides",
    props.stack && `carousel--stack-${props.stack}`,
    props.stackReducedMotion && "carousel--stack-reduced",
    props.stackNoScript && "carousel--stack-noscript",
    props.scroll === "page" && "carousel--page",
    (props.effect === "depth" || props.effect === "coverflow") && "carousel--depth",
    props.effect === "coverflow" && `carousel--coverflow carousel--coverflow-${props.coverflow ?? "tilt"}`,
  );
  const iconSize = sides ? 20 : 16;
  const controls = props.controls !== false &&
    html`
      <div class="${cx("carousel__controls", sides && "carousel__controls--sides")}"><button type="button" class="${cx(
        "btn btn--outline btn--icon carousel__button",
        sides && "carousel__side carousel__side--prev",
      )}"
          data-carousel-prev aria-label="${l.prev}">${Icon("chevronLeft", { size: iconSize })}</button><button
          type="button" class="${cx(
            "btn btn--outline btn--icon carousel__button",
            sides && "carousel__side carousel__side--next",
          )}" data-carousel-next
          aria-label="${l.next}">${Icon("chevronRight", { size: iconSize })}</button></div>
    `;
  const dots = props.dots !== false &&
    html`
      <div class="carousel__dots" data-carousel-dots>${props.items.map((_, i) =>
        html`
          <button type="button" class="carousel__dot" data-carousel-to="${String(i)}" aria-label="${fillLabel(l.goTo, {
            n: i + 1,
          })}"
            ${renderAttrs({ "aria-current": i === 0 ? "true" : undefined })}></button>
        `
      )}</div>
    `;
  // The stop / start control of an autoplaying carousel; carousel.js
  // swaps its name and icon.
  const rotate = props.autoplay
    ? html`
      <button type="button" class="btn btn--ghost btn--icon btn--sm carousel__rotate" data-carousel-rotate
        aria-label="${l
          .stop}"><span class="carousel__rotate-icon carousel__rotate-icon--stop" aria-hidden="true">${Icon("pause", {
            size: 16,
          })}</span><span class="carousel__rotate-icon carousel__rotate-icon--start" aria-hidden="true">${Icon("play", {
            size: 16,
          })}</span></button>
    `
    : "";
  const track =
    html`<div class="carousel__track" data-carousel-track role="group" aria-label="${l.track}" tabindex="0">${
      props.items.map((item, i) =>
        html`
          <div class="carousel__slide" role="group" aria-roledescription="${l.slide}" aria-label="${fillLabel(
            l.position,
            { n: i + 1, total: props.items.length },
          )}"
            data-carousel-slide>${item}</div>
        `
      )
    }</div>`;
  // Side buttons sit in a frame around the track, so they centre on the
  // slides, not on slides + bar; a pinned carousel's frame and bar share
  // the sticky `.carousel__pin`.
  const frame = sides ? html`<div class="carousel__frame">${track}${controls}</div>` : track;
  const bar = sides
    ? (dots || rotate ? html`<div class="carousel__bar">${rotate}${dots}</div>` : "")
    : html`<div class="carousel__bar">${rotate}${dots}${controls}</div>`;
  return props.scroll === "page"
    ? html`
      <section${classAttrs(cls, attrs)}>
        <div class="carousel__pin" data-carousel-pin>${frame}${bar}</div>
        </section>
    `
    : html`<section${classAttrs(cls, attrs)}>${frame}${bar}</section>`;
}
