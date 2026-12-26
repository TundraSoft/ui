import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { iconOf } from "../../shared/icons.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import type { InputSize } from "../input/input.ts";
import { Count } from "../badge/badge.ts";

export type SegmentedOption = {
  /** What the form posts when this option is checked. */
  value: string;
  /** Text, or markup (an icon and words); escaped like any `Html`. */
  label?: string | Html;
  /** A kit icon's name, or any markup. Alone (no `label`) it needs an `ariaLabel`. */
  icon?: IconSlot;
  /** Accessible name of the option's radio; an option with an `icon` and no `label` needs it. */
  ariaLabel?: string;
  /** This option cannot be picked. */
  disabled?: boolean;
  /** A number after the label (how many rows the option would show): plain, or markup (a compact figure). */
  count?: number | string | Html;
  /** The exact figure as a tooltip when `count` is rounded ("48.2k" → "48,213"). */
  countTitle?: string;
  /** Paint `count` in the danger tone (a queue that needs attention). */
  alert?: boolean;
};

/**
 * How the checked option is shown changing. `"glide"`: the thumb glides
 * to it and its text changes colour on its own. `"clip"`: a copy of the
 * labels in the checked style is clipped to the thumb and slides with it,
 * so the text changes colour exactly at the thumb's edge (segmented.js;
 * without the script both look the same and the radios still submit).
 */
export type SegmentedIndicator = "glide" | "clip";

export type SegmentedProps = {
  /** The group's id; the radios are `<id>-0`, `<id>-1`, … */
  id: string;
  /** The field name the checked option is posted under. */
  name: string;
  /** The options, in order. */
  options: SegmentedOption[];
  /** The `value` of the checked option; without it none is checked. */
  value?: string;
  /** The control's height, as `Input({ size })`: exactly `--control-height-<size>`. @default "md" */
  size?: InputSize;
  /** Fills the container's width, the options sharing it equally; without it the control is as wide as its options. */
  block?: boolean;
  /**
   * One option must be picked: every radio carries `required`, so the
   * browser (or `Form({ validate: true })`) reports an empty group. Give
   * the group no `value` for it to mean anything.
   */
  required?: boolean;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field): a danger edge and `aria-invalid`. */
  invalid?: boolean;
  /** Id of the text that describes the group (a `FormField`'s help or error) → `aria-describedby`. */
  describedBy?: string;
  /** How the checked option is shown changing (see {@link SegmentedIndicator}). @default "glide" */
  indicator?: SegmentedIndicator;
  /** The group's accessible name when no visible label names it; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names the group (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** Disables every option: nothing can be picked and nothing is posted. */
  disabled?: boolean;
  /** Extra attributes on every radio, e.g. `data-table-filter` for filter.js
   * or `data-view-target` for view-switch.js. */
  inputAttrs?: Attrs;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A real radiogroup with visually-hidden inputs — it submits inside a
 * form and works with no JS. Never rebuild this out of <button>s.
 *
 * When to use: one choice out of two to five short options that all fit
 * on a line (a view, a period, a filter). A longer list, or options that
 * need a sentence each, is a `ChoiceGroup` of radios or a
 * `ChoiceCardGroup`; toolbar state that is not a form value (bold, a
 * panel shown) is a `ToggleGroup`.
 *
 * To submit-on-change through rAPId, wrap it in a
 * `<form data-action data-target method="get">`; the runtime intercepts
 * the form's submit, not clicks on the radios (which it would cancel).
 */
export function Segmented(props: SegmentedProps): Html {
  const iconOnly = props.options.every((o) => o.icon && !o.label);

  return html`
    <div${classAttrs(
      "segmented",
      mergeAttrs(props.attrs, {
        role: "radiogroup",
        id: props.id,
        "data-segmented": "",
        ...nameAttrs(props, props.attrs),
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
        "aria-required": props.required ? "true" : undefined,
        "aria-disabled": props.disabled ? "true" : undefined,
      }),
      props.size === "sm" && "segmented--sm",
      props.size === "lg" && "segmented--lg",
      props.invalid && "segmented--invalid",
      iconOnly && "segmented--icon",
      props.block && "segmented--block",
      props.indicator === "clip" && "segmented--clip",
    )}>${props.options
      .map(
        (opt, i) => {
          const optId = `${props.id}-${i}`;
          return html`
            <span
              class="segmented__item"><input${classAttrs(
                "segmented__input",
                mergeAttrs(props.inputAttrs, {
                  type: "radio",
                  id: optId,
                  name: props.name,
                  value: opt.value,
                  checked: opt.value === props.value ? "" : undefined,
                  disabled: props.disabled || opt.disabled ? "" : undefined,
                  required: props.required ? "" : undefined,
                  "data-msg-required": props.required ? props.requiredMessage : undefined,
                  "aria-label": opt.ariaLabel,
                }),
              )}><label class="segmented__label" for="${optId}">${opt.icon ? iconOf(opt.icon, 16) : ""}${opt.label ??
                ""}${opt.count === undefined ? "" : html`
                ${Count({
                  value: typeof opt.count === "number" ? String(opt.count) : opt.count,
                  title: opt.countTitle,
                  // The alert tone is the soft danger pill, also on the checked option.
                  tone: opt.alert ? "danger" : undefined,
                  attrs: { class: cx("segmented__count", opt.alert && "segmented__count--alert") },
                })}
              `}</label></span>
          `;
        },
      )}</div>
  `;
}
