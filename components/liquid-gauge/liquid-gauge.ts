import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Liquid } from "../../shared/liquid.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";

/** The vessel a `LiquidGauge` fills. */
export type LiquidGaugeShape = "circle" | "jug" | "drop";

export type LiquidGaugeSize = "sm" | "md" | "lg";

export type LiquidGaugeProps = {
  /** Needed: the liquid's clip path is `<id>-liquid-clip`. */
  id: string;
  /** How full, 0–`max`. */
  value: number;
  /** The value that fills the vessel; `value` is held between 0 and it. @default 100 */
  max?: number;
  /** What it measures: the visible caption and the meter's name ("Storage used"). */
  label: string;
  /** A second line under the label ("6.4 of 10 GB"). */
  detail?: string | Html;
  /**
   * The meter's spoken value ("6.4 of 10 GB"). It describes `value`: when a
   * script or a push moves the level, send the new words with it
   * (`uiLiquidGauge.set(el, value, valueText)`, or `valueText` in the push), or
   * the percentage is spoken. @default the percentage
   */
  valueText?: string;
  /** The shape of the vessel. @default "circle" */
  shape?: LiquidGaugeShape;
  /** The vessel's height: `sm` 3rem, `md` 4.5rem, `lg` 6.5rem. @default "md" */
  size?: LiquidGaugeSize;
  /** Hide the big percentage (the label still shows). */
  hideValue?: boolean;
  /**
   * Follow a live channel: a `rapid:push` on it whose data has a numeric
   * `value` (and optionally `detail` and `valueText` as text) moves the
   * level.
   */
  channel?: string;
  /** Extra attributes on the root; a `class` merges, and the meter's own attributes win. */
  attrs?: Attrs;
};

/**
 * A meter drawn as a vessel of liquid — storage used, a goal reached, a
 * battery. The surface rolls gently; a new value pours in with an
 * overshoot or drains, and the percentage rolls to match. It changes when
 * its `data-value` changes, through `uiLiquidGauge.set(el, value, valueText?)`, a push on
 * `channel`, or a swap that keeps its `id` (it pours from the old level).
 * It is a `role="meter"`; without the script it is drawn at its level.
 *
 * An effect skin over the same meaning as `Meter`: prefer `Meter` for a
 * plain dashboard figure, and reach for this one when the liquid is the
 * point (a hero figure, a playful goal).
 */
export function LiquidGauge(props: LiquidGaugeProps): Html {
  const max = props.max ?? 100;
  const value = Math.max(0, Math.min(max, props.value));
  const fraction = max > 0 ? value / max : 0;
  const percent = Math.round(fraction * 100);
  const shape = props.shape ?? "circle";
  const labelId = `${props.id}-label`;
  return html`
    <div
      ${classAttrs(
        "liquid-gauge",
        mergeAttrs(props.attrs, {
          id: props.id,
          role: "meter",
          "aria-valuenow": String(value),
          "aria-valuemin": "0",
          "aria-valuemax": String(max),
          "aria-valuetext": props.valueText ?? `${percent}%`,
          "aria-labelledby": labelId,
          "data-liquid-gauge": "",
          "data-value": String(value),
          "data-max": String(max),
          "data-live-channel": props.channel,
        }),
        `liquid-gauge--${props.size ?? "md"}`,
        `liquid-gauge--${shape}`,
      )}><span class="liquid-gauge__vessel" aria-hidden="true">${Liquid({
        id: `${props.id}-liquid`,
        shape,
        fraction,
        className: "is-rolling",
      })}</span><span class="liquid-gauge__text">${props.hideValue
        ? ""
        : html`<span class="liquid-gauge__value" aria-hidden="true">${
          RollingNumber({
            id: `${props.id}-value`,
            value: fraction,
            format: { style: "percent", maximumFractionDigits: 0 },
          })
        }</span>`}<span class="liquid-gauge__label" id="${labelId}">${props.label}</span>${props.detail === undefined
        ? ""
        : html`<span class="liquid-gauge__detail" data-gauge-detail>${props.detail}</span>`}</span></div>
  `;
}
