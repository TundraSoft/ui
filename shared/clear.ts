import type { Html } from "@tundralibs/rapid/ui";
import { html } from "@tundralibs/rapid/ui";
import { renderAttrs } from "./attrs.ts";
import { Icon } from "./icons.ts";
import { inline } from "./inline.ts";

/**
 * The × that empties a field: one markup, and one rule for when it shows,
 * for every field that has one (Select, Combobox, the date, month, time and
 * colour pickers, the search Input). It shows while the field holds a value
 * and is not disabled; the component's script keeps `hidden` current after
 * that, and styles/shared.css draws it. `hook` is the `data-*` attribute the
 * script finds it by. Used inside the kit; not exported.
 */
export function ClearButton(props: {
  label: string;
  class: string;
  hook: string;
  filled: boolean;
  disabled?: boolean;
  controls?: string;
}): Html {
  return inline(html`<button${
    renderAttrs({
      type: "button",
      class: props.class,
      "aria-label": props.label,
      [props.hook]: "",
      "aria-controls": props.controls,
      hidden: props.filled && !props.disabled ? undefined : "",
      disabled: props.disabled ? "" : undefined,
    })
  }>${Icon("x", { size: 14 })}</button>`);
}
