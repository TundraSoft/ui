import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import type { InputSize } from "../input/input.ts";

/** The state words of a `Switch`, shown with `showState`. */
export type SwitchLabels = {
  /** Shown while the switch is checked. @default "On" */
  on: string;
  /** Shown while it is not. @default "Off" */
  off: string;
};

/** English defaults of {@link SwitchLabels}. */
export const SWITCH_LABELS: SwitchLabels = { on: "On", off: "Off" };

export type SwitchProps = {
  /** The checkbox's id. A `hint` needs it: without one it is shown but not wired to the switch. */
  id?: string;
  /** The form field it submits as while it is on. */
  name?: string;
  /** What it submits while it is on. @default "on" (the browser's) */
  value?: string;
  /** Rendered on. @default false */
  checked?: boolean;
  /** Cannot be used, and is left out of the submit. */
  disabled?: boolean;
  /** The words beside the track; they name the switch. */
  label?: string | Html;
  /**
   * Show a word that follows the checked state (`labels`: "On" / "Off"
   * unless replaced): both are rendered and CSS shows the one that matches, so
   * the word agrees with the control at every moment with no script and
   * no re-render. Alone, the word is the switch's label. Beside a `label`,
   * the label stays the switch's name and the word is a visual echo of the
   * state (hidden from assistive tech, which announces checked/unchecked).
   * @default false
   */
  showState?: boolean;
  /** The state words `showState` shows ("Shown" / "Hidden"), any subset replaced; without `showState` none are drawn. */
  labels?: Partial<SwitchLabels>;
  /** Secondary line under the label explaining the consequence; the switch's description, not part of its name. */
  hint?: string | Html;
  /** The track's size and the label's type, from `--control-height-<size>`. @default "md" */
  size?: InputSize;
  /** The switch must be on to submit (a consent): the checkbox carries `required`. */
  required?: boolean;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the switch (a `FormField`'s help or error) → `aria-describedby`. */
  describedBy?: string;
  /** Accessible name when there is no visible label (a table cell); wins over `label` and `labelledBy`. */
  ariaLabel?: string;
  /**
   * Id of a visible label outside the switch (a FormField passes it) →
   * `aria-labelledby`. The switch's own `label` follows it in the name.
   */
  labelledBy?: string;
  /** Extra attributes on the `<input>`; a `class` merges. */
  attrs?: Attrs;
};

/**
 * An on/off setting: a native checkbox with `role="switch"`, drawn as a track
 * and a thumb. Use a checkbox (`Choice`) for picking items or agreeing to
 * something in a form.
 */
export function Switch(props: SwitchProps): Html {
  // The switch's own words. They need an id of their own beside an outer
  // label (`<id>-label` is a FormField's), and beside a hint: the hint sits
  // in the wrapping <label>, so the words alone have to be named.
  const own = Boolean(props.label || props.showState);
  const hintId = props.hint && props.id ? `${props.id}-switch-hint` : undefined;
  const textId = own && props.id && (props.labelledBy || hintId) ? `${props.id}-text` : undefined;
  const labelledBy = own ? textId && cx(props.labelledBy, textId) : props.labelledBy;
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: "switch",
    name: props.name,
    value: props.value,
    checked: props.checked ? "" : undefined,
    disabled: props.disabled ? "" : undefined,
    required: props.required ? "" : undefined,
    ...nameAttrs({ ariaLabel: props.ariaLabel, labelledBy }, props.attrs),
    "aria-invalid": props.invalid ? "true" : undefined,
    "aria-describedby": cx(props.describedBy, hintId) || undefined,
    "data-msg-required": props.required ? props.requiredMessage : undefined,
  });
  const root = cx(
    "switch",
    props.size === "sm" && "switch--sm",
    props.size === "lg" && "switch--lg",
    props.invalid && "switch--invalid",
  );

  const l = resolveLabels(SWITCH_LABELS, props.labels);
  const state = props.showState &&
    html`
      <span class="switch__state switch__state--on">${l.on}</span><span
        class="switch__state switch__state--off">${l.off}</span>
    `;
  const label = props.label
    ? html`<span${renderAttrs({ class: "switch__label", id: textId })}>${props.label}${
      state && html`<span class="switch__states" aria-hidden="true">${state}</span>`
    }</span>`
    : state && html`<span${renderAttrs({ class: "switch__label switch__states", id: textId })}>${state}</span>`;
  const text = props.hint
    ? html`<span class="switch__text">${label}<span${
      renderAttrs({ class: "switch__hint", id: hintId })
    }>${props.hint}</span></span>`
    : label;

  return inline(html`
    <label
      class="${root}"><input type="checkbox"${classAttrs(
        "switch__input",
        attrs,
      )}><span class="switch__track"><span class="switch__thumb"></span></span>${text}</label>
  `);
}
