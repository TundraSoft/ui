import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { InputSize } from "../input/input.ts";
import { ClearButton } from "../../shared/clear.ts";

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
  /** The same with `contrastWith`; `{colour}` is the other colour as it is written. @default "Contrast against {colour}" */
  contrastWith: string;
  /** Reported while the colour is under `minContrast`; `{ratio}` is its contrast, `{min}` what it needs. @default "Contrast is {ratio}:1. It needs at least {min}:1." */
  lowContrast: string;
  /** Accessible name of the group of preset swatches. @default "Presets" */
  presets: string;
  /** Shown in the field while no colour is picked (`clearable`). @default "Pick a colour" */
  placeholder: string;
  /** Accessible name of the × that empties the field (`clearable`). @default "Clear colour" */
  clear: string;
  /** Reported while a `required` field that can be cleared holds no colour, unless `requiredMessage` words it. @default "Pick a colour." */
  required: string;
  /** Shown under the text field once it was left holding text that is no colour; `{formats}` is what it reads. @default "This is not a colour. Use {formats}." */
  invalid: string;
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
  contrastWith: "Contrast against {colour}",
  lowContrast: "Contrast is {ratio}:1. It needs at least {min}:1.",
  presets: "Presets",
  placeholder: "Pick a colour",
  clear: "Clear colour",
  required: "Pick a colour.",
  invalid: "This is not a colour. Use {formats}.",
};

/** The colour of a field given none, or one it cannot read (color-picker.js falls back to it too). */
const DEFAULT_COLOR = "#3b82f6";

/** What color-picker.js reads as a colour (`parse()`), as the message names it; `rgba()` and `hsla()` are the older spellings of the last two. */
const READS = "#rgb, #rgba, #rrggbb, #rrggbbaa, rgb(), hsl()";

/**
 * A CSS colour the script can parse as the opaque `#rrggbb` a native colour
 * input takes (the alpha is dropped); `undefined` for anything else.
 */
function opaqueHex(value: string): string | undefined {
  const text = value.trim().toLowerCase();
  const hex = /^#(?:([0-9a-f]{3})[0-9a-f]?|([0-9a-f]{6})(?:[0-9a-f]{2})?)$/.exec(text);
  if (hex) return `#${hex[2] ?? hex[1].replace(/./g, "$&$&")}`;
  const of = (channels: number[]) =>
    `#${channels.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("")}`;
  const parts = /^(rgb|hsl)a?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/.exec(
    text,
  );
  if (!parts) return undefined;
  const [a, b, c] = parts.slice(2, 5).map(Number);
  if (parts[1] === "rgb") return of([a, b, c]);
  const [s, l] = [Math.min(100, b) / 100, Math.min(100, c) / 100];
  // The CSS specification's own hsl-to-rgb.
  const channel = (n: number) => {
    const k = (n + a / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return of([channel(0), channel(8), channel(4)]);
}

/** A `ColorPicker`'s own wording for what it reports, over the defaults in its `labels`. */
export type ColorPickerMessages = {
  /** Text typed that is no colour; `{formats}` is filled with what the field reads. @default `labels.invalid` */
  invalid?: string;
};

export type ColorPickerProps = {
  /** Required: the trigger carries it (the root when `inline`); the panel is `<id>-panel`, the native input `<id>-native`. */
  id: string;
  /** The field name the colour is posted under; without it nothing is posted. */
  name?: string;
  /**
   * Any CSS colour the script can parse: `#rgb`, `#rrggbb[aa]`, `rgb()`,
   * `hsl()`. It is shown and posted as given until the colour is changed;
   * a change is written in `format`. @default "#3b82f6", or no colour
   * with `clearable`
   */
  value?: string;
  /** How a changed colour is written in the field and posted (see {@link ColorFormat}). @default "hex" */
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
  /**
   * The colour may be left out: the field starts empty without a `value`,
   * shows a × while it holds one, and posts an empty string when it holds
   * none; with `required` an emptied field is reported. A page without the
   * script shows the native control, which always holds a colour. Ignored
   * when `inline`. @default false
   */
  clearable?: boolean;
  /**
   * A button as small as its swatch and chevron, for a toolbar: the value
   * is not printed (a screen reader still hears it). @default false, the
   * full field
   */
  compact?: boolean;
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
  /** Disables the trigger, the panel's controls and the native input, so nothing is posted. */
  disabled?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /**
   * A colour must be given. Only a `clearable` field can be without one:
   * the validator (and a plain form's own check) then reports on the
   * trigger; any other colour field always holds a colour.
   */
  required?: boolean;
  /** This field's wording while it is `required` and holds no colour. @default `labels.required` */
  requiredMessage?: string;
  /** This field's own wording for its other rule; see {@link ColorPickerMessages}. */
  messages?: ColorPickerMessages;
  /**
   * What the contrast ratio is measured against, instead of the page's
   * surface (which follows the theme): a hex colour (`"#ffffff"` for what
   * is printed on white), or a selector of the field that holds the other
   * colour (`"#card-text"`), a ColorPicker's `id` or a plain input's. The
   * ratio follows that field as it changes, and shows nothing while the
   * field holds no colour. An id that reads as a hex colour (`#add`) is
   * taken as one: write `[id="add"]`. A translucent colour is laid over
   * the other one first, and a translucent other colour over white.
   */
  contrastWith?: string;
  /**
   * The lowest contrast ratio accepted (4.5 for body text, 3 for large
   * text). A colour under it is refused like any other wrong value: a
   * custom validity, reported by the validator or by a plain form, worded
   * by `labels.lowContrast`. Use it with `contrastWith`; without it the
   * page's surface decides, which changes with the theme. This is
   * feedback in the browser: the server must check the colour too.
   */
  minContrast?: number;
  /** The trigger's height and type, as `Input({ size })`. @default "md" */
  size?: InputSize;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A colour picker: a field with the colour's swatch and value that opens a panel with a
 * saturation/brightness square, a hue slider, an alpha slider when asked
 * for, a text field in the chosen `format`, the contrast ratio of the
 * colour against the page surface (or `contrastWith`), and preset swatches. The form control
 * is a native `<input type="color">` with `name` — what a no-JS page
 * shows and posts — kept in step by color-picker.js (`change` fires on
 * it; `color-picker:change` with `{ hex, rgb, hsl, alpha, value }` fires on
 * the root). Typed text that is no colour stays as typed: the field turns
 * invalid, says which formats it reads (`messages.invalid`, else `labels.invalid`) and holds the
 * form back until it is a colour again. Square: drag or arrow keys (Shift: 10 steps). Escape closes
 * and returns focus to the trigger.
 */
export function ColorPicker(props: ColorPickerProps): Html {
  const id = props.id;
  const format = props.format ?? "hex";
  const clearable = Boolean(props.clearable) && !props.inline;
  const value = props.value ?? (clearable ? "" : DEFAULT_COLOR);
  const l = resolveLabels(COLOR_PICKER_LABELS, props.labels, { label: props.ariaLabel });
  const label = l.label;
  const labelledBy = props.ariaLabel ? undefined : props.labelledBy;
  const scope = `${id}-search-scope`;
  const mayLack = clearable && props.required;
  const refusable = mayLack || props.minContrast !== undefined;
  const root = classAttrs(
    "color-picker",
    mergeAttrs(props.attrs, {
      // The trigger carries the id; an inline picker has none, so the root does.
      id: props.inline ? id : undefined,
      "data-color-picker": "",
      "data-color": value,
      "data-format": format,
      "data-alpha": props.alpha ? "" : undefined,
      "data-color-picker-clearable": clearable ? "" : undefined,
      "data-color-picker-required": mayLack ? "" : undefined,
      // Leaving the field, not moving between its trigger and its panel, is its blur.
      "data-validate-group": refusable ? "" : undefined,
      "data-contrast-with": props.contrastWith,
      "data-min-contrast": props.minContrast === undefined ? undefined : String(props.minContrast),
      ...labelAttrs({
        areaValue: l.areaValue,
        placeholder: clearable ? l.placeholder : undefined,
        required: mayLack ? l.required : undefined,
        contrastWith: props.contrastWith === undefined ? undefined : l.contrastWith,
        lowContrast: props.minContrast === undefined ? undefined : l.lowContrast,
      }),
    }),
    props.inline && "color-picker--inline",
    props.disabled && "color-picker--disabled",
    props.size === "sm" && "color-picker--sm",
    props.size === "lg" && "color-picker--lg",
    clearable && "color-picker--clearable",
    clearable && !value && "is-empty",
    props.compact && "color-picker--compact",
  );
  const native = html`<input type="color" ${
    classAttrs("color-picker__native", {
      id: `${id}-native`,
      name: props.name,
      // What a page without the script shows and posts: an opaque colour in one spelling.
      value: value ? opaqueHex(value) ?? DEFAULT_COLOR : undefined,
      disabled: props.disabled ? "" : undefined,
      required: props.required ? "" : undefined,
      "data-msg-required": props.required ? props.requiredMessage : undefined,
      // Hidden once enhanced: form.js reports it on what is seen.
      "data-validate-proxy": props.inline ? `#${id}-field` : `#${id}`,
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
      })}><span class="color-picker__swatch" aria-hidden="true"></span><span class="${cx(
        "color-picker__text",
        !value && "color-picker__text--placeholder",
      )}" id="${id}-text" data-color-picker-text>${value ||
        l.placeholder}</span><span class="color-picker__caret">${Icon("chevronDown", {
          size: 15,
        })}</span></button>${clearable
        ? ClearButton({
          label: l.clear,
          class: "color-picker__clear",
          hook: "data-color-picker-clear",
          filled: Boolean(value),
          disabled: props.disabled,
        })
        : ""}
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
      id: `${id}-field`,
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
    <p class="color-picker__error" id="${id}-field-error" data-color-picker-error hidden>${
    fillLabel(props.messages?.invalid ?? l.invalid, { formats: READS })
  }</p>
    ${presets}
  </div>`;

  return html`
    <div ${root}>
      ${native}
      <div class="color-picker__ui">${trigger}${panel}</div>
    </div>
  `;
}
