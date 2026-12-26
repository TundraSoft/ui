import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";

/**
 * The text a range slider carries besides its own label. (A single slider
 * prints none: its readout is the number, `format`'s words or `unit`.)
 */
export type SliderLabels = {
  /** Name of the lower thumb, and its visible label on a page without the script. @default "From" */
  from: string;
  /** Name of the upper thumb, and its visible label on a page without the script. @default "To" */
  to: string;
  /**
   * The live value of a range, here and as slider.js rewrites it:
   * `{from}` and `{to}` are replaced with the two values. @default "{from} – {to}"
   */
  range: string;
};

/** English defaults of {@link SliderLabels}. */
export const SLIDER_LABELS: SliderLabels = { from: "From", to: "To", range: "{from} – {to}" };

export type SliderProps = {
  /** Id of the range input; a range slider's second input is `<id>-end`. */
  id: string;
  /** Field name; a range slider's second input posts as `<name>_end`. */
  name: string;
  /** The slider's own label; it also turns on the live value readout. */
  label?: string;
  /**
   * Accessible name when nothing visible names the slider: of the input,
   * or of the pair of thumbs when `range` is set. Wins over `labelledBy`.
   */
  ariaLabel?: string;
  /**
   * Id of the visible label that names the slider (a FormField passes it).
   * A range takes it on the pair, and each thumb is that label followed by
   * its own word ("Price From").
   */
  labelledBy?: string;
  /**
   * Show the live value without a label of the slider's own — for a
   * Slider inside a `FormField`, whose label already names it. The value
   * sits at the end of the row above the track. @default true when
   * `label` is set
   */
  showValue?: boolean;
  /** The lowest value of the track. @default 0 */
  min?: number;
  /** The highest value of the track. @default 100 */
  max?: number;
  /** The distance between the values a thumb can take. @default 1 */
  step?: number;
  /** The value; the lower one of a range. @default min */
  value?: number;
  /**
   * Two thumbs on one track: a second native range input (`<id>-end`,
   * posted as `<name>_end`) holds the upper value, and the fill is painted
   * between the two. Each thumb is a real input, so keyboard, touch and
   * form submission are the browser's own. Without the script the page
   * shows the two inputs as labelled rows.
   */
  range?: boolean;
  /** The upper value of a range. @default max */
  valueEnd?: number;
  /**
   * The least distance the two thumbs of a range keep, in value units.
   * At 0 they can meet; they never cross. @default 0
   */
  minGap?: number;
  /** Built-in text of a range, any subset replaced — see {@link SliderLabels}. */
  labels?: Partial<SliderLabels>;
  /**
   * `(v) => "12 workers"`. Pluralise here, not in the template. Its text
   * is the input's `aria-valuetext` too; a range formats each value.
   */
  format?: (value: number) => string;
  /**
   * Unit word appended to the live value by slider.js as the thumb moves
   * (`"workers"`), with an optional singular form (`"worker"`). Without
   * it the script shows the bare number — `format` only runs server-side.
   */
  unit?: string;
  /** The unit's singular form, used at exactly 1. */
  unitOne?: string;
  /** Tick labels under the track; implies the stepped treatment. The
   * live output shows the matching label as the thumb moves. */
  scale?: string[];
  /** Disables the input (both inputs of a range): it does not move and is not posted. */
  disabled?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field): danger thumbs and `aria-invalid`. */
  invalid?: boolean;
  /** Id(s) of the text that describes the slider (a FormField's help or error) → `aria-describedby`. */
  describedBy?: string;
  /** Goes on the input, as on every other field. A slider always holds a value, so it is always met. */
  required?: boolean;
  /** Shown if `required` ever fails (a page that replaces the input's rules itself). */
  requiredMessage?: string;
  /** Attributes for the root element; `class` merges. */
  attrs?: Attrs;
};

/** The field contract's attributes, on every input of a slider. */
const fieldAttrs = (props: SliderProps): Attrs => ({
  disabled: props.disabled ? "" : undefined,
  required: props.required ? "" : undefined,
  "data-msg-required": props.required ? props.requiredMessage : undefined,
  "aria-invalid": props.invalid ? "true" : undefined,
  "aria-describedby": props.describedBy,
});

/** What the readout shows for one value, the way slider.js writes it as a thumb moves. */
function valueText(props: SliderProps, value: number, min: number, step: number): string {
  if (props.format) return props.format(value);
  if (props.scale?.length) return props.scale[Math.round((value - min) / step)] ?? String(value);
  if (props.unit) return `${value} ${value === 1 ? props.unitOne ?? props.unit : props.unit}`;
  return String(value);
}

/**
 * A native range input under a painted track. CSP-clean: the painted
 * track's position is `--slider-pct`, which slider.js sets from the input
 * on load and on every `input` event. No inline style is emitted. Without
 * JS the painted track is hidden by CSS (`html:not(.js)`) and the native
 * range control shows instead, so the value is never misrepresented.
 *
 * `range: true` renders two inputs over one track (`--slider-from` /
 * `--slider-to`): `name` and `<name>_end`, `value` and `valueEnd`.
 */
export function Slider(props: SliderProps): Html {
  if (props.range) return rangeSlider(props);
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step ?? 1;
  const value = props.value ?? min;
  const stepped = !!props.scale?.length;
  const activeIndex = Math.round((value - min) / step);
  const initial = valueText(props, value, min, step);
  const { class: className, ...rest } = props.attrs ?? {};

  const ticks = stepped
    ? html`
      <span class="slider__ticks">${props.scale!.map(() =>
        html`
          <span class="slider__tick"></span>
        `
      )}</span>
    `
    : "";

  return html`
    <div${classAttrs(
      "slider",
      { class: className },
      stepped && "slider--stepped",
      !props.label && props.showValue && "slider--value-only",
    )} data-slider${renderAttrs(mergeAttrs(rest, {
      "data-slider-unit": props.unit,
      "data-slider-unit-one": props.unitOne,
      "data-slider-labels": stepped ? JSON.stringify(props.scale) : undefined,
    }))}>
      ${props.label || props.showValue
        ? html`
          <div class="slider__head">${props.label &&
            html`
              <label class="slider__label" for="${props.id}">${props.label}</label>
            `}${props.showValue === false ? "" : html`
            <output class="slider__value" for="${props.id}" data-slider-output>${initial}</output>
          `}</div>
        `
        : ""}<div class="slider__control">
        <input
          class="slider__input"
          id="${props.id}"
          name="${props
            .name}"
          type="range"
          min="${min}"
          max="${max}"
          step="${step}"
          value="${value}"
          ${renderAttrs({
            // Only when the words say more than the number the browser reads out anyway.
            "aria-valuetext": initial === String(value) ? undefined : initial,
            ...fieldAttrs(props),
            // Its own `label` already reaches the input, beside a FormField's.
            ...nameAttrs({ ariaLabel: props.ariaLabel, labelledBy: props.label ? undefined : props.labelledBy }),
          })}
        ><span class="slider__track"></span><span class="slider__fill"></span>${ticks}<span class="slider__thumb"></span>
      </div>${props
          .scale?.length
        ? html`
          <div class="slider__scale">${props.scale.map((s, i) =>
            html`
              <span class="${cx("slider__scale-item", i === activeIndex && "slider__scale-item--active")}">${s}</span>
            `
          )}</div>
        `
        : html`
          <div class="slider__scale"><span>${min}</span><span>${max}</span></div>
        `}
    </div>
  `;
}

/** The two-thumb form of {@link Slider}. */
function rangeSlider(props: SliderProps): Html {
  const labels = resolveLabels(SLIDER_LABELS, props.labels);
  const min = props.min ?? 0;
  const max = props.max ?? 100;
  const step = props.step ?? 1;
  const gap = Math.min(Math.max(props.minGap ?? 0, 0), max - min);
  const within = (value: number) => Math.min(max, Math.max(min, value));
  let from = within(props.value ?? min);
  let to = within(props.valueEnd ?? max);
  // Values that arrive crossed, or closer than the gap, are pulled apart the way the script would hold them.
  if (to - from < gap) {
    to = Math.min(max, from + gap);
    from = Math.min(from, to - gap);
  }
  const stepped = !!props.scale?.length;
  const active = [from, to].map((value) => Math.round((value - min) / step));
  const texts = [from, to].map((value) => valueText(props, value, min, step));
  const readout = fillLabel(labels.range, { from: texts[0], to: texts[1] });
  const endId = `${props.id}-end`;
  // (Beside a FormField's label, `<id>-label`, the slider's own is only text.)
  const labelId = props.label && !props.labelledBy ? `${props.id}-label` : undefined;
  const labelledBy = props.ariaLabel ? undefined : props.labelledBy ?? labelId;

  const thumb = (which: "from" | "to", id: string, name: string, value: number, text: string) =>
    html`<label class="slider__thumb-label" id="${id}-thumb-label" for="${id}">${labels[which]}</label><input${
      renderAttrs({
        class: `slider__input slider__input--${which}`,
        id,
        name,
        type: "range",
        min: String(min),
        max: String(max),
        step: String(step),
        value: String(value),
        "aria-labelledby": labelledBy ? `${labelledBy} ${id}-thumb-label` : `${id}-thumb-label`,
        // Only when the words say more than the number the browser reads out anyway.
        "aria-valuetext": text === String(value) ? undefined : text,
        [`data-slider-${which}`]: "",
        ...fieldAttrs(props),
      })
    }>`;

  return html`<div${
    classAttrs(
      "slider slider--range",
      mergeAttrs(props.attrs, {
        "data-slider": "",
        "data-slider-range": "",
        "data-slider-min-gap": gap ? String(gap) : undefined,
        "data-slider-unit": props.unit,
        "data-slider-unit-one": props.unitOne,
        "data-slider-labels": stepped ? JSON.stringify(props.scale) : undefined,
        ...labelAttrs({ range: labels.range }),
      }),
      stepped && "slider--stepped",
      !props.label && props.showValue && "slider--value-only",
    )
  }>${
    props.label || props.showValue
      ? html`<div class="slider__head">${
        props.label &&
        html`<label${renderAttrs({ class: "slider__label", id: labelId, for: props.id })}>${props.label}</label>`
      }${
        props.showValue === false
          ? ""
          : html`<output class="slider__value" for="${props.id} ${endId}" data-slider-output>${readout}</output>`
      }</div>`
      : ""
  }<div${
    renderAttrs({
      class: "slider__control",
      role: labelledBy || props.ariaLabel ? "group" : undefined,
      "aria-labelledby": labelledBy,
      "aria-label": props.ariaLabel,
    })
  }>${thumb("from", props.id, props.name, from, texts[0])}${
    thumb("to", endId, `${props.name}_end`, to, texts[1])
  }<span class="slider__track"></span><span class="slider__fill"></span>${
    stepped
      ? html`<span class="slider__ticks">${props.scale!.map(() => html`<span class="slider__tick"></span>`)}</span>`
      : ""
  }<span class="slider__thumb slider__thumb--from"></span><span class="slider__thumb slider__thumb--to"></span></div>${
    stepped
      ? html`<div class="slider__scale">${
        props.scale!.map((s, i) =>
          html`<span class="${
            cx("slider__scale-item", active.includes(i) && "slider__scale-item--active")
          }">${s}</span>`
        )
      }</div>`
      : html`<div class="slider__scale"><span>${min}</span><span>${max}</span></div>`
  }</div>`;
}
