import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";

/** The text `NumberInput` prints of its own. */
export type NumberInputLabels = {
  /** Accessible name of the − stepper. Default "Decrease". */
  decrement: string;
  /** Accessible name of the + stepper. Default "Increase". */
  increment: string;
};

/** English defaults of `NumberInputLabels`. */
export const NUMBER_INPUT_LABELS: NumberInputLabels = { decrement: "Decrease", increment: "Increase" };

export type NumberInputSize = "sm" | "md" | "lg";

/** Messages the validator shows instead of the browser's (form.js reads them as `data-msg-*`). */
export type NumberInputMessages = {
  /** Not a number. */
  type?: string;
  /** A value below `min`. */
  min?: string;
  /** A value above `max`. */
  max?: string;
  /** Off the grid, with `snap`. */
  step?: string;
};

/**
 * `plain` shows the value as typed; `group` shows thousands separators
 * (number-input.js formats the field on blur with `Intl.NumberFormat` and
 * restores the raw value on focus — what submits is always the raw
 * number, and without JS the field is plain).
 */
export type NumberInputFormat = "plain" | "group";

export type NumberInputProps = {
  /** The id of the native `<input>`, so a label's `for` reaches it. */
  id: string;
  /** The field name the number is posted under. */
  name: string;
  /**
   * The value. A string is rendered as given, so a stored `"19.00"` keeps
   * its zeros; a number prints the way JavaScript prints it (`19`).
   */
  value?: number | string;
  /**
   * Always show this many decimal places: the rendered value, every step
   * and a typed value once the field is left (`decimals: 2` turns 19 into
   * 19.00 and 19.5 into 19.50) — for money and other fixed-point amounts.
   * Without it a stepped value keeps the places of the step or the value,
   * whichever has more.
   */
  decimals?: number;
  /** The lowest value accepted; the − stepper stops there. */
  min?: number;
  /** The highest value accepted; the + stepper stops there. */
  max?: number;
  /**
   * How far − / + and ArrowDown / ArrowUp move the value: from the value
   * that is there, clamped to `min`/`max` (with `min: 1, step: 1000`, 600
   * and + gives 1600). PageUp / PageDown move ten steps. Any value can be
   * typed: the native field carries `step="any"`, so a typed 600 is not
   * refused. `snap: true` makes `step` a grid instead (see there).
   * `"any"` steps by 1. @default 1
   */
  step?: number | "any";
  /**
   * Make `step` the native grid, counted from `min` (the browser's rule):
   * a value off it is refused (`stepMismatch`) and the steppers land on
   * it (600 + with `min: 1, step: 1000` gives 1001). For quantities sold
   * in packs, not for amounts. @default false
   */
  snap?: boolean;
  /** Hint text while the field is empty; not a replacement for a label. */
  placeholder?: string;
  /** Disables the field and both steppers; nothing is posted. */
  disabled?: boolean;
  /** The value is shown, not edited: the steppers are disabled and the field is read-only. */
  readonly?: boolean;
  /** Native constraint: the field cannot be empty. */
  required?: boolean;
  /** Shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Reported invalid by the server — draws the danger frame. */
  invalid?: boolean;
  /** Ids for the field's `aria-describedby` (a FormField's help or error). */
  describedBy?: string;
  /** Id of the visible label that names the field (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** Accessible name when no visible label names the field; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Per-rule messages for the validator (`min`, `max`, `step`, `type`), as `Input({ messages })`. */
  messages?: NumberInputMessages;
  /** The native `autocomplete` token, so the browser can fill the field. */
  autocomplete?: string;
  /** Attributes on the native `<input>` (`attrs` goes on the root); a `class` merges. */
  inputAttrs?: Attrs;
  /** The control's height, `--control-height-<size>`. @default "md" */
  size?: NumberInputSize;
  /** A suffix addon after the field: `"kg"`, `"%"`, `"seats"`. */
  unit?: string;
  /** `group` shows thousands separators while the field is not focused; the raw number is what posts. @default "plain" */
  format?: NumberInputFormat;
  /**
   * Drag left or right on the field's label (a `FormField` label, or any
   * `<label for>` naming it) or on the unit to change the value, like a
   * design tool: one step per `scrub` pixels (`true` = 4), Shift for ten
   * steps. Typing, the steppers and the arrow keys still work; without the
   * script the label is a plain label.
   */
  scrub?: boolean | number;
  /** Built-in text — the accessible names of the two steppers; see `NumberInputLabels`. */
  labels?: Partial<NumberInputLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A whole number of places between 0 and 20 (what `toFixed` takes), else none. */
function places(decimals: number | undefined): string | undefined {
  return decimals !== undefined && Number.isInteger(decimals) && decimals >= 0 && decimals <= 20
    ? String(decimals)
    : undefined;
}

/** The value as the field shows it: padded to `decimals` when it is a number. */
function shownValue(value: number | string | undefined, decimals: number | undefined): string | undefined {
  if (value === undefined) return undefined;
  const fixed = places(decimals);
  const n = typeof value === "number" ? value : value.trim() === "" ? NaN : Number(value);
  if (fixed === undefined || !Number.isFinite(n)) return String(value);
  return n.toFixed(Number(fixed));
}

/**
 * A native `<input type="number">` between a − and a + stepper. The
 * browser's own spin buttons are hidden; the steppers (and ArrowUp /
 * ArrowDown in the field) add or take away `step` from the current value,
 * clamped to `min`/`max` (number-input.js), hold to repeat, and grey out
 * at a bound. Without JS the input is still a number field the browser
 * steps from the keyboard (by its own rule).
 */
export function NumberInput(props: NumberInputProps): Html {
  const size = props.size ?? "md";
  const labels = resolveLabels(NUMBER_INPUT_LABELS, props.labels);
  const stepper = (dir: "down" | "up", label: string, icon: "minus" | "plus") =>
    html`
      <button
        type="button"
        class="number-input__step"
        data-number-step="${dir}"
        aria-label="${label}"
        tabindex="-1"
        ${renderAttrs({ disabled: props.disabled || props.readonly ? "" : undefined })}
      >
        ${Icon(icon, { size: 14 })}
      </button>
    `;
  return html`
    <div ${classAttrs(
      "number-input",
      props.attrs,
      size !== "md" && `number-input--${size}`,
      props.invalid && "number-input--invalid",
      props.disabled && "number-input--disabled",
      props.readonly && "number-input--readonly",
    )} data-number-input${renderAttrs({
      "data-number-group": props.format === "group" ? "" : undefined,
      "data-number-scrub": props.scrub ? String(props.scrub === true ? 4 : props.scrub) : undefined,
      "data-number-snap": props.snap ? "" : undefined,
      "data-number-decimals": places(props.decimals),
    })}>
      ${stepper("down", labels.decrement, "minus")}<input ${classAttrs(
        cx("input", "number-input__field", size !== "md" && `input--${size}`),
        mergeAttrs(props.inputAttrs, {
          type: "number",
          inputmode: props.inputAttrs?.inputmode ?? "decimal",
          id: props.id,
          name: props.name,
          value: shownValue(props.value, props.decimals),
          min: props.min === undefined ? undefined : String(props.min),
          max: props.max === undefined ? undefined : String(props.max),
          // Without `snap`, number-input.js moves this to data-number-step-by
          // and lets the field take any value; without the script it is the
          // browser's own step.
          step: props.step === undefined ? undefined : String(props.step),
          placeholder: props.placeholder,
          autocomplete: props.autocomplete,
          disabled: props.disabled ? "" : undefined,
          readonly: props.readonly ? "" : undefined,
          required: props.required ? "" : undefined,
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-describedby": props.describedBy,
          ...nameAttrs(props, props.inputAttrs),
          "data-msg-required": props.requiredMessage,
          "data-msg-type": props.messages?.type,
          "data-msg-min": props.messages?.min,
          "data-msg-max": props.messages?.max,
          "data-msg-step": props.messages?.step,
        }),
      )}>${props.unit
        ? html`
          <span class="number-input__unit">${props.unit}</span>
        `
        : ""}${stepper("up", labels.increment, "plus")}
    </div>
  `;
}
