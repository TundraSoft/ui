import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { RatioValue } from "../ratio/ratio.ts";

/** The text `BeforeAfter` prints of its own. */
export type BeforeAfterLabels = {
  /** The visible tag on the before picture, when there is no `beforeLabel`. @default "Before" */
  before: string;
  /** The visible tag on the after picture, when there is no `afterLabel`. @default "After" */
  after: string;
  /** The slider's accessible name, when there is no `ariaLabel`. @default "Comparison" */
  slider: string;
  /**
   * What a screen reader hears as the slider's value: `{after}` is the
   * share of the after picture showing, `{before}` the before's.
   * @default "{after}% after"
   */
  value: string;
};

/** English defaults of `BeforeAfterLabels`. */
export const BEFORE_AFTER_LABELS: BeforeAfterLabels = {
  before: "Before",
  after: "After",
  slider: "Comparison",
  value: "{after}% after",
};

/** Which way the divider runs: `horizontal` moves it sideways (before at the start), `vertical` up and down (before on top). */
export type BeforeAfterOrientation = "horizontal" | "vertical";

export type BeforeAfterProps = {
  /** Gives the range `<id>-range`, so a `<label for>` elsewhere can name it. */
  id?: string;
  /** The before picture: an `<img>` (with `loading="lazy"` below the fold), a `<picture>`, any markup. */
  before: Html;
  /** The after picture, drawn over the before and uncovered by the divider. */
  after: Html;
  /** The before tag's text. @default `labels.before` */
  beforeLabel?: string;
  /** The after tag's text. @default `labels.after` */
  afterLabel?: string;
  /**
   * Where the divider starts, as a percentage of the width (or height)
   * from the start edge: the share of the before picture showing.
   * Rounded to a whole number and kept within 0–100. @default 50
   */
  value?: number;
  /**
   * A fixed shape, both pictures covering it. Without one the before
   * picture's own size sets the box and the after picture covers it.
   */
  ratio?: RatioValue;
  /** @default "horizontal" */
  orientation?: BeforeAfterOrientation;
  /** The slider's accessible name. @default `labels.slider` */
  ariaLabel?: string;
  /** Built-in text; see `BeforeAfterLabels`. */
  labels?: Partial<BeforeAfterLabels>;
  attrs?: Attrs;
};

const clamp = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

/** The slider's spoken value for a divider position (`labels.value`). */
const valueText = (template: string, at: number) =>
  template.replace("{after}", String(100 - at)).replace("{before}", String(at));

/**
 * Two pictures of the same thing, one over the other, and a divider to
 * drag between them. The control is a native `<input type="range">`
 * stretched invisibly over both pictures: Tab reaches it, the arrow keys,
 * Page Up/Down and Home/End move it, and a screen reader hears its name
 * and "50% after". The after picture is uncovered with `clip-path` from
 * `--before-after-pos`, which before-after.js keeps in step with the
 * range; pressing anywhere on the pictures moves the divider there and a
 * drag follows (a touch drag only once it moves along the divider's axis,
 * so the page still scrolls). The divider's grip shows the range's focus
 * ring. Without script nothing can read the range, so the two pictures
 * sit side by side (stacked when vertical), each with its tag, and the
 * range is not shown. In a right-to-left page the before picture is on
 * the right, where the range starts.
 */
export function BeforeAfter(props: BeforeAfterProps): Html {
  const l = resolveLabels(BEFORE_AFTER_LABELS, props.labels);
  const at = clamp(props.value ?? 50);
  const vertical = props.orientation === "vertical";
  const step = Math.round(at / 5) * 5;
  const before = props.beforeLabel ?? l.before;
  const after = props.afterLabel ?? l.after;
  return html`<div${
    classAttrs(
      "before-after",
      mergeAttrs(props.attrs, { id: props.id, "data-before-after": "" }),
      vertical ? "before-after--vertical" : "before-after--horizontal",
      props.ratio && `before-after--${props.ratio}`,
      `before-after--at-${step}`,
    )
  }><div class="before-after__layer before-after__layer--before"><div class="before-after__media">${props.before}</div><span class="before-after__tag before-after__tag--before">${before}</span></div><div class="before-after__layer before-after__layer--after"><div class="before-after__media">${props.after}</div><span class="before-after__tag before-after__tag--after">${after}</span></div><span class="before-after__handle" aria-hidden="true"><span class="before-after__grip">${
    Icon(vertical ? "chevronUp" : "chevronLeft", { size: 14 })
  }${Icon(vertical ? "chevronDown" : "chevronRight", { size: 14 })}</span></span><input${
    renderAttrs({
      class: "before-after__range",
      type: "range",
      id: props.id ? `${props.id}-range` : undefined,
      min: "0",
      max: "100",
      step: "1",
      value: String(at),
      "aria-label": props.ariaLabel ?? l.slider,
      "aria-valuetext": valueText(l.value, at),
      "aria-orientation": vertical ? "vertical" : undefined,
      ...labelAttrs({ value: l.value }),
    })
  }></div>`;
}
