import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

/**
 * The words that follow a switch's state. The library has no default for
 * them — a switch without `labels` shows none — so both are given.
 */
export type SwitchLabels = {
  /** Shown while the switch is checked ("On", "Shown"). */
  on: string | Html;
  /** Shown while it is not ("Off", "Hidden"). */
  off: string | Html;
};

export type SwitchProps = {
  id?: string;
  name?: string;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  label?: string | Html;
  /**
   * Words that follow the checked state ("On" / "Off", "Shown" /
   * "Hidden"): both are rendered and CSS shows the one that matches, so
   * the word agrees with the control at every moment with no script and
   * no re-render. Alone, the word is the switch's label. Beside a `label`,
   * the label stays the switch's name and the word is a visual echo of the
   * state (hidden from assistive tech, which announces checked/unchecked).
   */
  labels?: SwitchLabels;
  /** Secondary line under the label explaining the consequence. */
  hint?: string | Html;
  attrs?: Attrs;
};

export function Switch(props: SwitchProps): Html {
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    name: props.name,
    value: props.value,
    checked: props.checked ? "" : undefined,
    disabled: props.disabled ? "" : undefined,
  });

  const state = props.labels &&
    html`
      <span class="switch__state switch__state--on">${props.labels.on}</span><span
        class="switch__state switch__state--off">${props.labels.off}</span>
    `;
  const label = props.label
    ? html`<span class="switch__label">${props.label}${
      state && html`<span class="switch__states" aria-hidden="true">${state}</span>`
    }</span>`
    : state && html`<span class="switch__label switch__states">${state}</span>`;
  const text = props.hint
    ? html`<span class="switch__text">${label}<span class="switch__hint">${props.hint}</span></span>`
    : label;

  return inline(html`
    <label
      class="switch"><input type="checkbox"${classAttrs(
        "switch__input",
        attrs,
      )}><span class="switch__track"><span class="switch__thumb"></span></span>${text}</label>
  `);
}
