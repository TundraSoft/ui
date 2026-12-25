import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { InputSize } from "../input/input.ts";

/** How the value is shown in the field and posted: `#rrggbb`, `rgb(r g b)`, `hsl(h s% l%)` (with `/ a` when `alpha`). */
export type ColorFormat = "hex" | "rgb" | "hsl";

/** The words a `ColorPicker` prints of its own (all of them for screen readers and tooltips). */
export type ColorPickerLabels = {
  /** Accessible name of the trigger, the panel and the native input, when `ariaLabel` gives none. @default "Colour" */
  label: string;
  /** Accessible name of the saturation/brightness square. @default "Saturation and brightness" */
  area: string;
  /** What the square reads as its value: `{s}` saturation, `{b}` brightness, both 0–100. @default "Saturation {s}%, brightness {b}%" */
  areaValue: string;
  /** Label of the hue slider. @default "Hue" */
  hue: string;
  /** Label of the alpha slider. @default "Alpha" */
  alpha: string;
  /** Accessible name of the text field. @default "Colour value" */
  value: string;
  /** Tooltip of the contrast ratio. @default "Contrast against the page surface" */
  contrast: string;
  /** Accessible name of the group of preset swatches. @default "Presets" */
  presets: string;
};

/** English defaults of {@link ColorPickerLabels}. */
export const COLOR_PICKER_LABELS: ColorPickerLabels = {
  label: "Colour",
  area: "Saturation and brightness",
  areaValue: "Saturation {s}%, brightness {b}%",
  hue: "Hue",
  alpha: "Alpha",
  value: "Colour value",
  contrast: "Contrast against the page surface",
  presets: "Presets",
};

export type ColorPickerProps = {
  /** Required: the trigger carries it (the root when `inline`); the panel is `<id>-panel`, the native input `<id>-native`. */
  id: string;
  name?: string;
  /**
   * Any CSS colour the script can parse: `#rgb`, `#rrggbb[aa]`, `rgb()`,
   * `hsl()`. It is shown and posted as given until the colour is changed;
   * a change is written in `format`. @default "#3b82f6"
   */
  value?: string;
  /** @default "hex" */
  format?: ColorFormat;
  /**
   * An alpha slider. The posted value then carries the alpha (`#rrggbbaa`,
   * `rgb(… / a)`); a no-JS page posts the native input's opaque colour.
   */
  alpha?: boolean;
  /** Swatches under the picker, any parseable colour each. */
  presets?: string[];
  /** Draw the panel in the flow, always open, with no trigger. */
  inline?: boolean;
  /** Accessible name when no visible label names the picker; wins over `labelledBy`. @default `labels.label`, "Colour" */
  ariaLabel?: string;
  /**
   * Id of the visible label that names the field (a FormField passes it):
   * the trigger, which adds the colour shown ("Accent #3b82f6"), the
   * panel and the no-script native input take it as `aria-labelledby`.
   */
  labelledBy?: string;
  /** Id(s) of the text that describes the field (a `FormField`'s help or error): `aria-describedby` on the trigger and the native input. */
  describedBy?: string;
  /** Built-in text, any subset replaced (see {@link ColorPickerLabels}). */
  labels?: Partial<ColorPickerLabels>;
  disabled?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /**
   * Goes on the native input, as on every other field. A colour field
   * always holds a colour (HTML has no empty one), so it is always met.
   */
  required?: boolean;
  /** Shown if `required` ever fails (a page that empties the field itself). */
  requiredMessage?: string;
  /** The trigger's height and type, as `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A colour picker: a swatch button that opens a panel with a
 * saturation/brightness square, a hue slider, an alpha slider when asked
 * for, a text field in the chosen `format`, the contrast ratio of the
 * colour against the page surface, and preset swatches. The form control
 * is a native `<input type="color">` with `name` — what a no-JS page
 * shows and posts — kept in step by color-picker.js (`change` fires on
 * it; `color-picker:change` with `{ hex, rgb, hsl, alpha, value }` fires on
 * the root). Square: drag or arrow keys (Shift: 10 steps). Escape closes
 * and returns focus to the trigger.
 */
export function ColorPicker(props: ColorPickerProps): Html {
  const id = props.id;
  const format = props.format ?? "hex";
  const value = props.value ?? "#3b82f6";
  const l = resolveLabels(COLOR_PICKER_LABELS, props.labels, { label: props.ariaLabel });
  const label = l.label;
  const labelledBy = props.ariaLabel ? undefined : props.labelledBy;
  const scope = `${id}-search-scope`;
  const root = classAttrs(
    "color-picker",
    mergeAttrs(props.attrs, {
      // The trigger carries the id; an inline picker has none, so the root does.
      id: props.inline ? id : undefined,
      "data-color-picker": "",
      "data-color": value,
      "data-format": format,
      "data-alpha": props.alpha ? "" : undefined,
      "data-color-picker-disabled": props.disabled ? "" : undefined,
      ...labelAttrs({ areaValue: l.areaValue }),
    }),
    props.inline && "color-picker--inline",
    props.size === "sm" && "color-picker--sm",
    props.size === "lg" && "color-picker--lg",
  );
  const native = html`<input type="color" ${
    classAttrs("color-picker__native", {
      id: `${id}-native`,
      name: props.name,
      value: value.startsWith("#") && value.length === 7 ? value : undefined,
      disabled: props.disabled ? "" : undefined,
      required: props.required ? "" : undefined,
      "data-msg-required": props.required ? props.requiredMessage : undefined,
      "aria-label": label,
      "aria-labelledby": labelledBy,
      "aria-invalid": props.invalid ? "true" : undefined,
      "aria-describedby": props.describedBy,
    })
  }>`;
  const trigger = props.inline ? "" : html`
    <button type="button"
      ${classAttrs("color-picker__trigger", {
        id,
        "data-color-picker-trigger": "",
        "aria-haspopup": "dialog",
        "aria-expanded": "false",
        "aria-controls": `${id}-panel`,
        "aria-label": label,
        // The name (the visible label, else its own aria-label), then the colour shown.
        "aria-labelledby": `${labelledBy ?? id} ${id}-text`,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
        disabled: props.disabled ? "" : undefined,
      })}><span class="color-picker__swatch" aria-hidden="true"></span><span class="color-picker__text" id="${id}-text" data-color-picker-text>${value}</span></button>
  `;
  const alpha = props.alpha
    ? html`<label class="color-picker__slider"><span class="sr-only">${l.alpha}</span><input type="range" ${
      classAttrs("color-picker__alpha", {
        "data-color-picker-alpha": "",
        min: "0",
        max: "100",
        step: "1",
        value: "100",
        disabled: props.disabled ? "" : undefined,
        form: scope,
        "data-validate-skip": "",
      })
    }></label>`
    : "";
  const presets = props.presets?.length
    ? html`<div class="color-picker__presets" role="group" aria-label="${l.presets}">${
      props.presets.map((c) =>
        html`<button type="button" ${
          classAttrs("color-picker__preset", {
            "data-color-picker-preset": "",
            "data-color": c,
            disabled: props.disabled ? "" : undefined,
            "aria-label": c,
            title: c,
          })
        }></button>`
      )
    }</div>`
    : "";
  const panel = html`<div ${
    classAttrs("color-picker__panel", {
      id: `${id}-panel`,
      role: props.inline ? "group" : "dialog",
      "aria-label": label,
      "aria-labelledby": labelledBy,
      hidden: props.inline ? undefined : "",
    })
  }>
    <div ${
    classAttrs("color-picker__area", {
      "data-color-picker-area": "",
      tabindex: props.disabled ? undefined : "0",
      role: "slider",
      "aria-disabled": props.disabled ? "true" : undefined,
      "aria-label": l.area,
      "aria-valuemin": "0",
      "aria-valuemax": "100",
      "aria-valuenow": "100",
    })
  }><span class="color-picker__thumb"></span></div>
    <div class="color-picker__sliders">
      <label class="color-picker__slider"><span class="sr-only">${l.hue}</span><input type="range" ${
    classAttrs("color-picker__hue", {
      "data-color-picker-hue": "",
      min: "0",
      max: "360",
      step: "1",
      value: "0",
      disabled: props.disabled ? "" : undefined,
      form: scope,
      "data-validate-skip": "",
    })
  }></label>
      ${alpha}
    </div>
    <div class="color-picker__fields">
      <input type="text" ${
    classAttrs("input input--sm color-picker__field", {
      "data-color-picker-field": "",
      value,
      disabled: props.disabled ? "" : undefined,
      form: scope,
      "data-validate-skip": "",
      "aria-label": l.value,
      autocomplete: "off",
      spellcheck: "false",
    })
  }>
      <span class="color-picker__contrast" data-color-picker-contrast title="${l.contrast}"></span>
    </div>
    ${presets}
  </div>`;

  return html`
    <div ${root}>
      ${native}
      <div class="color-picker__ui">${trigger}${panel}</div>
    </div>
  `;
}
