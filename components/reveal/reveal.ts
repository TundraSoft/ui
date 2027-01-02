import { type Html, html, raw, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { ChartFormat } from "../chart/chart.ts";

/**
 * How a revealed block arrives: fade in place, rise from below, grow from
 * 96%, sharpen from a blur, or uncover from an edge (`clip`: a
 * `clip-path` opening from `from`, an image directly inside settling
 * from a slight zoom).
 */
export type RevealEffect = "fade" | "rise" | "scale" | "blur" | "clip";
/** The edge a `clip` reveal uncovers from (physical sides), or `center` to open outwards. */
export type RevealFrom = "bottom" | "top" | "left" | "right" | "center";
/** A delay before the reveal plays, in steps of 80 ms (classes, never an inline style). */
export type RevealDelay = "0" | "1" | "2" | "3";
/** The element the reveal renders as. */
export type RevealTag = "div" | "section" | "li" | "span";

export type RevealProps = {
  /** What arrives. */
  content: Html;
  /** How it arrives (see {@link RevealEffect}). @default "rise" */
  effect?: RevealEffect;
  /** Where a `clip` reveal uncovers from; ignored by the other effects. @default "bottom" */
  from?: RevealFrom;
  /**
   * How long it waits after it comes into view, in steps of 80 ms. Inside a
   * staggered group its place in the group decides instead. @default "0"
   */
  delay?: RevealDelay;
  /**
   * Reveal once and stay (default). `false` hides it again when it
   * scrolls out, so it replays on the way back.
   */
  once?: boolean;
  /** The element it renders as. @default "div" */
  tag?: RevealTag;
  /**
   * Start the block transparent until it is in view. Off by default, so
   * text wrapped in a reveal is always readable — a fast scroll can pass a
   * heading before it arrives; `rise` and `scale` only move it. Turn it on
   * for media and decoration. (`fade` and `blur` always hide: that is all
   * they do.) @default false
   */
  hide?: boolean;
  /** Extra attributes on the element; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Content that arrives as it scrolls into view. Moved only under
 * `html.js` (a page without the script shows everything at once), and
 * never transparent unless `hide` (or a `fade` / `blur` effect) says so;
 * reveal.js adds `is-revealed` when the block enters the viewport, so the
 * effect never costs a plain page anything. Blocks already on screen at
 * load reveal immediately.
 */
export function Reveal(props: RevealProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    "data-reveal": props.effect ?? "rise",
    "data-reveal-repeat": props.once === false ? "" : undefined,
    "data-reveal-hide": props.hide ? "" : undefined,
    "data-reveal-from": props.effect === "clip" && props.from && props.from !== "bottom" ? props.from : undefined,
  });
  const cls = cx("reveal", props.delay && props.delay !== "0" && `reveal--delay-${props.delay}`);
  switch (props.tag) {
    case "section":
      return html`<section${classAttrs(cls, attrs)}>${props.content}</section>`;
    case "li":
      return html`<li${classAttrs(cls, attrs)}>${props.content}</li>`;
    case "span":
      return html`<span${classAttrs(cls, attrs)}>${props.content}</span>`;
    default:
      return html`<div${classAttrs(cls, attrs)}>${props.content}</div>`;
  }
}

export type RevealGroupProps = {
  /** Each item becomes its own `Reveal`. */
  items: Html[];
  /** How each item arrives. @default "rise" */
  effect?: RevealEffect;
  /** Where each item of a `clip` group uncovers from. @default "bottom" */
  from?: RevealFrom;
  /**
   * Stagger the items: reveal.js numbers each child (`--reveal-index`,
   * through the CSSOM) and the stylesheet delays it by that many steps.
   * @default true
   */
  stagger?: boolean;
  /**
   * Reveals each item once and keeps it; `false` hides it again when it scrolls
   * out, so it replays. @default true
   */
  once?: boolean;
  /** Each item starts transparent (see `RevealProps.hide`). @default false */
  hide?: boolean;
  /** The group element. @default "div" */
  tag?: "div" | "ul";
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A row or list of blocks that reveal one after another. */
export function RevealGroup(props: RevealGroupProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    "data-reveal-group": "",
    "data-reveal-stagger": props.stagger === false ? undefined : "",
  });
  const tag = props.tag === "ul" ? "li" : "div";
  const items = props.items.map((content) =>
    Reveal({ content, effect: props.effect, from: props.from, once: props.once, hide: props.hide, tag })
  );
  return props.tag === "ul"
    ? html`<ul${classAttrs("reveal-group", attrs)}>${items}</ul>`
    : html`<div${classAttrs("reveal-group", attrs)}>${items}</div>`;
}

/** How far a parallax block drifts against the scroll: a tenth, a fifth or a third of the distance. */
export type ParallaxSpeed = "slow" | "medium" | "fast";

const PARALLAX_FACTOR: Record<ParallaxSpeed, string> = { slow: "0.1", medium: "0.2", fast: "0.35" };

/**
 * Which way a parallax block may drift: either way, or only down from
 * where it rests (it never rises over what sits above it).
 */
export type ParallaxDirection = "both" | "down";

export type ParallaxProps = {
  /** What drifts. */
  content: Html;
  /** How far it drifts against the scroll (see {@link ParallaxSpeed}). @default "medium" */
  speed?: ParallaxSpeed;
  /**
   * The narrowest viewport, in px, the block drifts at; below it it rests
   * (a picture that sits beside text only from 992px, say).
   */
  minWidth?: number;
  /** Which way it may drift (see {@link ParallaxDirection}). @default "both" */
  direction?: ParallaxDirection;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A block that drifts against the scroll — a hero image, a decorative
 * panel. reveal.js moves it with a transform while it is on screen,
 * throttled to animation frames. It stays still under reduced motion and
 * on coarse pointers (phones): a transform per scroll frame on a phone
 * fights the browser's own scroll compositing and judders. Overflow is
 * the caller's to clip: give the parent `overflow: hidden` or let the
 * block bleed.
 */
export function Parallax(props: ParallaxProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    "data-parallax": PARALLAX_FACTOR[props.speed ?? "medium"],
    "data-parallax-min": props.minWidth === undefined ? undefined : String(props.minWidth),
    "data-parallax-dir": props.direction === "down" ? "down" : undefined,
  });
  return html`<div${classAttrs("parallax", attrs)}>${props.content}</div>`;
}

export type LazySectionProps = {
  /** Required: the swapped region keeps this id. */
  id: string;
  /** The fragment URL rAPId fetches once the section nears the viewport. */
  action: string;
  /** What shows until then — a Skeleton, or static content a plain page keeps. */
  placeholder: Html;
  /** How far ahead of the viewport to fetch. @default "200px 0px" */
  rootMargin?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A section that loads when it is about to be seen, not on page load — a
 * long landing page's lower bands. With the rAPId runtime on the page
 * reveal.js calls `window.rapid.swap(action, section)` as it nears the
 * viewport (unlike `data-load`, which fetches on mount). On a plain page
 * there is no runtime: the section keeps its placeholder, so give it
 * content worth keeping (static sections need no loading at all) —
 * reveal.js marks it `data-lazy-inert` and moves on.
 */
export function LazySection(props: LazySectionProps): Html {
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-lazy-section": "",
    "data-action": props.action,
    "data-lazy-margin": props.rootMargin,
  });
  return html`<section${classAttrs("lazy-section", attrs)}>${props.placeholder}</section>`;
}

/** Which edge of the viewport the reading-progress bar sits on. */
export type ScrollProgressPosition = "top" | "bottom";

export type ScrollProgressProps = {
  /** The bar's id. */
  id?: string;
  /** Which edge of the screen the bar sits on. @default "top" */
  position?: ScrollProgressPosition;
  /**
   * A selector for the element whose reading the bar tracks — an article.
   * Without it the bar tracks the whole page, and a browser with
   * scroll-driven animations draws it with no script at all.
   */
  target?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A thin reading-progress bar fixed to the viewport's edge, filling as
 * the page (or `target`) scrolls past. Pure CSS where
 * `animation-timeline: scroll()` exists and no target is set; reveal.js
 * otherwise writes `--scroll-progress` on each scroll frame. Decorative:
 * `aria-hidden`, and a screen reader never hears it.
 */
export function ScrollProgress(props: ScrollProgressProps = {}): Html {
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-scroll-progress": props.target ?? "",
    "aria-hidden": "true",
  });
  const cls = cx("scroll-progress", props.position === "bottom" && "scroll-progress--bottom");
  return html`
    <div${classAttrs(cls, attrs)}>
      <div class="scroll-progress__bar"></div>
      </div>
  `;
}

/** How long a counted number takes to arrive: 600 / 1200 / 2000 ms. */
export type CountUpDuration = "fast" | "base" | "slow";
/**
 * How a counted number is written — the same vocabulary as a `Chart`'s
 * `format` (`ChartFormat`): with a locale's grouping (`number`), whole
 * (`integer`), compacted (`compact`, 1.2K), as a percent of a fraction
 * (`percent`, 0.42 → 42%), as money (`currency:EUR`), with a unit
 * (`unit:kilometer`), or `{ intl, prefix, suffix }` — `Intl.NumberFormat`
 * options plus text either side.
 */
export type CountUpFormat = ChartFormat;
/** The element a counted number renders as. */
export type CountUpTag = "span" | "strong" | "b";

export type CountUpProps = {
  /** The figure the number arrives at — rendered in full in the markup. */
  value: number;
  /** Where the count starts. @default 0 */
  from?: number;
  /**
   * How long the count runs once the number is first seen: `fast` 0.6 s, `base`
   * 1.2 s, `slow` 2 s. @default "base"
   */
  duration?: CountUpDuration;
  /** How the number is written (see {@link CountUpFormat}). @default "number" */
  format?: CountUpFormat;
  /**
   * `Intl` locale for grouping and currency, in the markup and (as
   * `data-count-locale`) while it counts. @default "en"
   */
  locale?: string;
  /**
   * Decimal places. Unset, the figure shows the ones it has, two at most:
   * 4.8 as "4.8", a percent of 0.42 as "42%", and money that is not whole
   * with its cents.
   */
  decimals?: number;
  /** The element it renders as. @default "span" */
  tag?: CountUpTag;
  /** Extra attributes on the element; a `class` merges. */
  attrs?: Attrs;
};

const COUNT_MS: Record<CountUpDuration, string> = { fast: "600", base: "1200", slow: "2000" };

/** The decimal places a figure shows when `decimals` is unset. */
function decimalsOf(value: number, format: CountUpFormat): number {
  if (format === "integer") return 0;
  const style = typeof format === "object" ? format.intl?.style : format.split(":")[0];
  const shown = Number((style === "percent" ? value * 100 : value).toFixed(2));
  if (Number.isInteger(shown)) return 0;
  return style === "currency" || !Number.isInteger(Number((shown * 10).toFixed(2))) ? 2 : 1;
}

/** `Intl.NumberFormat` options for a format (reveal.js builds the same). */
function intlOptions(format: CountUpFormat, decimals: number): Intl.NumberFormatOptions {
  const base: Intl.NumberFormatOptions = { maximumFractionDigits: decimals, minimumFractionDigits: decimals };
  if (typeof format === "object") {
    // An intl object's own maximum wins over the inferred minimum.
    const merged = { ...base, ...format.intl };
    const max = merged.maximumFractionDigits ?? decimals;
    if ((merged.minimumFractionDigits ?? 0) > max) merged.minimumFractionDigits = max;
    return merged;
  }
  if (format === "integer") return { maximumFractionDigits: 0, minimumFractionDigits: 0 };
  if (format === "compact") return { ...base, notation: "compact", maximumFractionDigits: 1, minimumFractionDigits: 0 };
  if (format === "percent") return { ...base, style: "percent" };
  if (format.startsWith("currency:")) return { ...base, style: "currency", currency: format.slice(9) };
  if (format.startsWith("unit:")) return { ...base, style: "unit", unit: format.slice(5) };
  return base;
}

/**
 * A figure that counts up to its value as it scrolls into view — a stat on
 * a landing page. The markup carries the final, formatted number (a plain
 * page, a crawler and a reduced-motion user all read the figure itself);
 * reveal.js animates from `from` once on first sight, writing the same
 * `Intl.NumberFormat` output each frame, and ends on the exact text it
 * was given. `format: "percent"` takes a fraction (0.42 → 42%).
 *
 * It never shows the answer and then snaps down: a figure the script
 * finds off screen is set to `from` at once and counts on its first
 * pixel in view, one already on screen counts straight away. While it
 * counts it keeps the final figure's width (tabular figures, the width
 * reserved), so nothing beside it moves, and a screen reader reads the
 * final figure, never the running one.
 *
 * CountUp or `RollingNumber`? CountUp is a landing-page figure that
 * arrives once, on first sight. RollingNumber is a live value that rolls
 * from one figure to the next whenever it changes (a price, a count
 * pushed by the server).
 */
export function CountUp(props: CountUpProps): Html {
  const format = props.format ?? "number";
  const decimals = props.decimals ?? decimalsOf(props.value, format);
  const affix = typeof format === "object" ? format : undefined;
  const locale = props.locale ?? "en";
  const text = `${affix?.prefix ?? ""}${
    new Intl.NumberFormat(locale, intlOptions(format, decimals)).format(props.value)
  }${affix?.suffix ?? ""}`;
  const attrs = mergeAttrs(props.attrs, {
    "data-count-up": String(props.value),
    "data-count-from": props.from === undefined ? undefined : String(props.from),
    "data-count-duration": COUNT_MS[props.duration ?? "base"],
    "data-count-format": format === "number" ? undefined : typeof format === "object" ? JSON.stringify(format) : format,
    "data-count-locale": locale,
    "data-count-decimals": String(decimals),
  });
  switch (props.tag) {
    case "strong":
      return html`<strong${classAttrs("count-up", attrs)}>${text}</strong>`;
    case "b":
      return html`<b${classAttrs("count-up", attrs)}>${text}</b>`;
    default:
      return html`<span${classAttrs("count-up", attrs)}>${text}</span>`;
  }
}

/** How tall each step's scroll band is: 60 / 80 / 100 vh. */
export type ScrollStepsHeight = "sm" | "md" | "lg";

/**
 * How the stage changes picture. `crossfade`: the outgoing and incoming
 * pictures fade together. `fade-in`: the outgoing one is hidden at once and
 * the incoming one fades in — for pictures of different sizes or shapes,
 * which would otherwise show through each other mid-fade.
 */
export type ScrollStepsTransition = "crossfade" | "fade-in";

export type ScrollStep = {
  /** The step's text — a heading and a paragraph. */
  content: Html;
  /**
   * What the sticky stage shows while this step is current. It renders
   * twice, in the step and on the stage, with only one displayed at any
   * width: ids (and what refers to them) get a prefix on the stage copy.
   * Fields would post twice, so a form does not belong here.
   */
  media?: Html;
};

/** The text `ScrollSteps` prints of its own. */
export type ScrollStepsLabels = {
  /** The step list's accessible name when `ariaLabel` is not given. Default "Steps". */
  name: string;
};

/** English defaults of `ScrollStepsLabels`. */
export const SCROLL_STEPS_LABELS: ScrollStepsLabels = { name: "Steps" };

export type ScrollStepsProps = {
  /** Required: the step ids derive from it. */
  id: string;
  /** The steps, in reading order; the first is current to begin with. */
  steps: ScrollStep[];
  /** How tall each step's scroll band is from 768px: 60, 80 or 100 vh for `sm`, `md`, `lg`. @default "md" */
  height?: ScrollStepsHeight;
  /** Which side the stage sits on at ≥ 768. @default "end" */
  stage?: "start" | "end";
  /** Accessible name of the step list. @default `labels.name` ("Steps") */
  ariaLabel?: string;
  /** Built-in text; see `ScrollStepsLabels`. */
  labels?: Partial<ScrollStepsLabels>;
  /**
   * Mute the text of the steps that are not current. `false` keeps every
   * step at full text colour — only the stage's picture changes. @default true
   */
  dim?: boolean;
  /** How the stage changes picture. See {@link ScrollStepsTransition}. @default "crossfade" */
  transition?: ScrollStepsTransition;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** Attributes whose whole value is one or more ids; any other value refers to an id as `#id`. */
const ID_REFS = new Set([
  "for",
  "form",
  "list",
  "headers",
  "popovertarget",
  "commandfor",
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
]);

/**
 * Already-rendered media with every id it declares prefixed, and every
 * reference to one of them with it. A prefix, not a suffix: scripts derive
 * ids from a root's (`<id>-list`), which still line up.
 */
function withIdPrefix(media: Html, prefix: string): Html {
  const markup = render(media);
  const ids = new Set(Array.from(markup.matchAll(/<[^>]*?\sid="([^"]+)"/g), (m) => m[1]));
  if (ids.size === 0) return media;
  const own = (id: string) => (ids.has(id) ? prefix + id : id);
  return raw(
    markup.replace(
      /<[a-z][^>]*>/gi,
      (tag) =>
        tag.replace(/\s([\w:-]+)="([^"]*)"/g, (_, name: string, value: string) => {
          const next = name === "id"
            ? prefix + value
            : ID_REFS.has(name)
            ? value.split(/\s+/).map(own).join(" ")
            : value.replace(/#([\w-]+)/g, (ref, id: string) => (ids.has(id) ? `#${prefix}${id}` : ref));
          return ` ${name}="${next}"`;
        }),
    ),
  );
}

/**
 * Scrollytelling: a column of steps beside a sticky stage whose media
 * cross-fades as each step scrolls through the middle of the viewport.
 * The first step is current in the markup; reveal.js makes the step whose
 * text is nearest the viewport's middle current (`aria-current="step"`,
 * `is-active`), so the stage and the text on screen always agree. A
 * heading that opens a step is drawn at `--scroll-steps-title-size`.
 * Below 768, and on a screen lower than 480px (a phone held sideways),
 * the stage is hidden and each step shows its own media in
 * flow — the story reads top to bottom with nothing sticky. Only the
 * current media on the stage is visible, so only its controls take focus;
 * focus inside a picture moves to the new picture as the step changes.
 */
export function ScrollSteps(props: ScrollStepsProps): Html {
  const l = resolveLabels(SCROLL_STEPS_LABELS, props.labels, { name: props.ariaLabel });
  const attrs = mergeAttrs(props.attrs, { id: props.id, "data-scroll-steps": "" });
  const cls = cx(
    "scroll-steps",
    `scroll-steps--${props.height ?? "md"}`,
    props.stage === "start" && "scroll-steps--stage-start",
    props.dim === false && "scroll-steps--no-dim",
    props.transition === "fade-in" && "scroll-steps--fade-in",
  );
  const steps = props.steps.map((step, i) =>
    html`<li ${
      renderAttrs({
        class: cx("scroll-steps__step", i === 0 && "is-active"),
        id: `${props.id}-step-${i + 1}`,
        "data-scroll-step": String(i),
        "aria-current": i === 0 ? "step" : undefined,
      })
    }><div class="scroll-steps__text">${step.content}</div>${
      step.media ? html`<div class="scroll-steps__inline-media">${step.media}</div>` : ""
    }</li>`
  );
  const media = props.steps.map((step, i) =>
    html`<div ${
      renderAttrs({
        class: cx("scroll-steps__media", i === 0 && "is-active"),
        "data-scroll-step-media": String(i),
      })
    }>${step.media ? withIdPrefix(step.media, `${props.id}-stage-`) : ""}</div>`
  );
  return html`
    <section${classAttrs(cls, attrs)}>
      <ol class="scroll-steps__list" aria-label="${l.name}">${steps}</ol>
      <div class="scroll-steps__stage">${media}</div>
      </section>
  `;
}
