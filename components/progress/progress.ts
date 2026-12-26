import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import type { ControlSize, Tone } from "../../shared/vocabulary.ts";

/** Status colour of a Progress bar or ring; without one the fill is the primary colour. */
export type ProgressTone = Tone;

/** Thickness of a bar or a Meter, diameter of a ring. */
export type ProgressSize = "sm" | "md" | "lg";

/**
 * The text `Progress` and `ProgressRing` print of their own: the value,
 * where `format` gives no words for it. (`Meter` prints its number bare.)
 */
export type ProgressLabels = {
  /**
   * The value as a percentage — beside the bar or in the ring's centre
   * with `showValue`, and inside `<progress>` for a browser that does not
   * draw it; `{n}` is the rounded number. @default "{n}%"
   */
  percent: string;
};

/** English defaults of {@link ProgressLabels}. */
export const PROGRESS_LABELS: ProgressLabels = { percent: "{n}%" };

/** The text `Spinner` carries of its own. */
export type SpinnerLabels = {
  /** The spinner's accessible name when `ariaLabel` gives none. @default "Loading…" */
  loading: string;
};

/** English defaults of {@link SpinnerLabels}. */
export const SPINNER_LABELS: SpinnerLabels = { loading: "Loading…" };

export type ProgressProps = {
  /** How far along, from 0 to `max`. Leave it out for an indeterminate bar. */
  value?: number;
  /** The `value` at which the work is complete. @default 100 */
  max?: number;
  /** Status colour of the fill. */
  tone?: ProgressTone;
  /** The bar's thickness. @default "md" */
  size?: ProgressSize;
  /** Visible label, above the bar (beside it with `inline`). It names the bar. */
  label?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Show the value as text: the percentage, or what `format` returns. */
  showValue?: boolean;
  /**
   * The value in words (`(value, max) => "7.2 of 10 GB"`): the text
   * `showValue` shows and the bar's `aria-valuetext`.
   */
  format?: (value: number, max: number) => string;
  /** Label, bar and value on one line instead of the label above the bar. */
  inline?: boolean;
  /**
   * Work of unknown length: no `value`, and the fill travels the track.
   * It keeps moving, slowly, under reduced motion. Implied when `value`
   * is left out.
   */
  indeterminate?: boolean;
  /** Diagonal stripes on the fill. */
  striped?: boolean;
  /** Id of the `<progress>` element. */
  id?: string;
  /** Built-in text — see {@link ProgressLabels}. */
  labels?: Partial<ProgressLabels>;
  /**
   * Attributes for the root element: the `<progress>` itself, or the
   * wrapper once a `label` or `showValue` adds one. `class` merges.
   */
  attrs?: Attrs;
};

/** `value` as a share of `max`, 0–100, to one decimal (the arc's length; the text rounds it). */
const percent = (value: number, max: number) =>
  max > 0 ? Math.min(100, Math.max(0, Math.round((value / max) * 1000) / 10)) : 0;

/** A share as the words `labels.percent` gives it: 62.4 → "62%". */
const percentText = (pct: number, l: ProgressLabels) => fillLabel(l.percent, { n: Math.round(pct) });

/** `[label] [value]` over a bar, or label · bar · value on one line. */
function field(
  bar: Html,
  props: { label?: string; inline?: boolean; attrs?: Attrs },
  text: string | undefined,
): Html {
  const label = props.label ? html`<span class="progress-field__label">${props.label}</span>` : "";
  // The bar says its own value to assistive technology; the text is for the eye.
  const value = text === undefined ? "" : html`<span class="progress-field__value" aria-hidden="true">${text}</span>`;
  const body = props.inline
    ? html`${label}${bar}${value}`
    : html`<span class="progress-field__head">${label}${value}</span>${bar}`;
  const attrs = classAttrs("progress-field", props.attrs, props.inline && "progress-field--inline");
  // A <label> around the bar names it with no id to wire up.
  return props.label ? html`<label${attrs}>${body}</label>` : html`<span${attrs}>${body}</span>`;
}

/**
 * A native `<progress>`: how far a task has come. Alone it is the bare
 * element; a `label` or `showValue` wraps it in a `.progress-field` with
 * the text beside it. Without a `value` it is indeterminate. The value
 * text is rendered here, so a script that moves the bar (`el.value = n`)
 * updates `.progress-field__value` too, or swaps the component in again.
 */
export function Progress(props: ProgressProps): Html {
  const l = resolveLabels(PROGRESS_LABELS, props.labels);
  const max = props.max ?? 100;
  const busy = props.indeterminate || props.value === undefined;
  const value = busy ? undefined : props.value;
  const words = value !== undefined && props.format ? props.format(value, max) : undefined;
  // The value as text: beside the bar with `showValue`, and always inside
  // the element, where a browser that does not draw <progress> shows it.
  const reading = value === undefined ? "" : words ?? percentText(percent(value, max), l);
  const text = value !== undefined && props.showValue ? reading : undefined;
  const wrapped = Boolean(props.label) || text !== undefined;
  const own: Attrs = {
    id: props.id,
    value: value === undefined ? undefined : String(value),
    max: String(max),
    "aria-label": props.ariaLabel,
    "aria-valuetext": words,
  };
  const attrs = classAttrs(
    "progress",
    wrapped ? own : mergeAttrs(props.attrs, own),
    props.tone && `progress--${props.tone}`,
    props.size && props.size !== "md" && `progress--${props.size}`,
    props.striped && "progress--striped",
  );
  const bar = html`<progress${attrs}>${reading}</progress>`;
  return inline(wrapped ? field(bar, props, text) : bar);
}

export type ProgressRingProps = {
  /** How far along, from 0 to `max`. Leave it out for an indeterminate ring. */
  value?: number;
  /** The `value` at which the work is complete. @default 100 */
  max?: number;
  /** Status colour of the arc. */
  tone?: ProgressTone;
  /** Diameter. @default "md" */
  size?: ProgressSize;
  /** Visible label beside the ring. It names the ring. */
  label?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Show the value in the centre: the percentage, or what `format` returns. */
  showValue?: boolean;
  /**
   * The value in words (`(value, max) => "3 of 5"`): the centre text with
   * `showValue`, and the ring's `aria-valuetext`. Keep it short: the centre
   * is as wide as the ring allows.
   */
  format?: (value: number, max: number) => string;
  /** Work of unknown length: a short arc that turns. Implied when `value` is left out. */
  indeterminate?: boolean;
  /** Stroke width, in hundredths of the diameter. @default 8 */
  thickness?: number;
  /** Id of the element that carries `role="progressbar"`. */
  id?: string;
  /** Built-in text — see {@link ProgressLabels}. */
  labels?: Partial<ProgressLabels>;
  /** Attributes for the root element; `class` merges. */
  attrs?: Attrs;
};

/**
 * Circular progress, drawn with SVG: the arc's length is its
 * `stroke-dasharray` against `pathLength="100"`, both attributes, so there
 * is no inline style. The root is the `role="progressbar"` with the value
 * in `aria-valuenow`; to move it from a script, set that attribute and the
 * arc's `stroke-dasharray` (`"<percent> 100"`) together, or swap it in again.
 */
export function ProgressRing(props: ProgressRingProps): Html {
  const l = resolveLabels(PROGRESS_LABELS, props.labels);
  const max = props.max ?? 100;
  const busy = props.indeterminate || props.value === undefined;
  const value = busy ? undefined : Math.min(max, Math.max(0, props.value!));
  const pct = value === undefined ? 0 : percent(value, max);
  const words = value !== undefined && props.format ? props.format(value, max) : undefined;
  const thickness = Math.min(50, Math.max(1, props.thickness ?? 8));
  const circle: Attrs = {
    cx: "50",
    cy: "50",
    r: String(50 - thickness / 2),
    fill: "none",
    "stroke-width": String(thickness),
  };
  const trackAttrs = renderAttrs({ class: "progress-ring__track", ...circle });
  const arcAttrs = renderAttrs({
    class: "progress-ring__arc",
    ...circle,
    pathLength: "100",
    "stroke-dasharray": `${busy ? 25 : pct} 100`,
    "stroke-linecap": "round",
  });
  // A zero-length dash with a round cap still paints a dot: at 0 there is no arc at all.
  const arc = busy || pct > 0 ? html`<circle${arcAttrs} />` : "";
  const svgAttrs = renderAttrs({
    class: "progress-ring__svg",
    viewBox: "0 0 100 100",
    "aria-hidden": "true",
    focusable: "false",
  });
  const centre = value !== undefined && props.showValue
    ? html`<span class="progress-ring__value" aria-hidden="true">${words ?? percentText(pct, l)}</span>`
    : "";
  const dial = html`<svg${svgAttrs}><circle${trackAttrs} />${arc}</svg>${centre}`;
  // The label's words are the ring's accessible name too, so the visible copy stays out of the tree.
  const label = props.label ? html`<span class="progress-ring__label" aria-hidden="true">${props.label}</span>` : "";
  const attrs = classAttrs(
    "progress-ring",
    mergeAttrs(props.attrs, {
      id: props.id,
      role: "progressbar",
      "aria-valuemin": busy ? undefined : "0",
      "aria-valuemax": busy ? undefined : String(max),
      "aria-valuenow": value === undefined ? undefined : String(value),
      "aria-valuetext": words,
      "aria-label": props.ariaLabel ?? props.label,
    }),
    `progress-ring--${props.size ?? "md"}`,
    props.tone && `progress-ring--${props.tone}`,
    busy && "progress-ring--indeterminate",
  );
  return inline(html`<span${attrs}><span class="progress-ring__dial">${dial}</span>${label}</span>`);
}

export type MeterProps = {
  /** The measurement, from `min` to `max`. */
  value: number;
  /** The lowest end of the range. @default 0 */
  min?: number;
  /** The highest end of the range. @default 100 */
  max?: number;
  /** Below this the value is in the low part of the range. */
  low?: number;
  /** Above this the value is in the high part of the range. */
  high?: number;
  /**
   * The best value. The part of the range it lies in is the good one
   * (drawn in the success colour); the part next to it is the warning
   * colour and the part beyond that the danger colour. Without `low`,
   * `high` and `optimum` every value is good.
   */
  optimum?: number;
  /** The gauge's thickness. @default "md" */
  size?: ProgressSize;
  /** Visible label, above the gauge (beside it with `inline`). It names the gauge. */
  label?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Show the value as text: the number, or what `format` returns. */
  showValue?: boolean;
  /**
   * The value in words (`(value, min, max) => "62 of 100 GB"`): the text
   * `showValue` shows and the gauge's `aria-valuetext`. The colour says
   * good or bad to the eye only, so say it here when it matters.
   */
  format?: (value: number, min: number, max: number) => string;
  /** Label, gauge and value on one line instead of the label above the gauge. */
  inline?: boolean;
  /** Id of the `<meter>` element. */
  id?: string;
  /**
   * Attributes for the root element: the `<meter>` itself, or the wrapper
   * once a `label` or `showValue` adds one. `class` merges.
   */
  attrs?: Attrs;
};

/**
 * A native `<meter>`: a measurement within a known range (disk used, a
 * score, a password's strength), not the progress of a task. `low`,
 * `high` and `optimum` split the range, and the browser picks the fill's
 * colour from the part the value is in. Wraps like {@link Progress} once
 * it has a `label` or `showValue`.
 */
export function Meter(props: MeterProps): Html {
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const number = (n: number | undefined) => (n === undefined ? undefined : String(n));
  const words = props.format?.(props.value, min, max);
  // The value as text: beside the gauge with `showValue`, and always inside
  // the element, where a browser that does not draw <meter> shows it.
  const reading = words ?? String(props.value);
  const text = props.showValue ? reading : undefined;
  const wrapped = Boolean(props.label) || text !== undefined;
  const own: Attrs = {
    id: props.id,
    value: String(props.value),
    min: String(min),
    max: String(max),
    low: number(props.low),
    high: number(props.high),
    optimum: number(props.optimum),
    "aria-label": props.ariaLabel,
    "aria-valuetext": words,
  };
  const attrs = classAttrs(
    "meter",
    wrapped ? own : mergeAttrs(props.attrs, own),
    props.size && props.size !== "md" && `meter--${props.size}`,
  );
  const gauge = html`<meter${attrs}>${reading}</meter>`;
  return inline(wrapped ? field(gauge, props, text) : gauge);
}

/** A spinner's diameter: 1rem beside text, 1.5rem, or 2.5rem alone in a region. */
export type SpinnerSize = ControlSize;

export type SpinnerProps = {
  /** The ring's diameter: `sm` 1rem, `md` 1.5rem, `lg` 2.5rem. @default "md" */
  size?: SpinnerSize;
  /** The spinner's accessible name (it has no visible text) — say what is loading. @default `labels.loading` */
  ariaLabel?: string;
  /** Built-in text — see {@link SpinnerLabels}. */
  labels?: Partial<SpinnerLabels>;
  /** Attributes for the element; `class` merges. */
  attrs?: Attrs;
};

/**
 * A turning ring for "something is loading", with `role="status"`. It
 * keeps turning, slowly, under reduced motion.
 */
export function Spinner(props: SpinnerProps = {}): Html {
  const l = resolveLabels(SPINNER_LABELS, props.labels);
  const attrs: Attrs = mergeAttrs(props.attrs, {
    role: "status",
    "aria-label": props.ariaLabel ?? l.loading,
  });
  return inline(html`
    <span ${classAttrs("spinner", attrs, props.size && props.size !== "md" && `spinner--${props.size}`)}></span>
  `);
}
