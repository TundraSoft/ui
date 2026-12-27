import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { iconOf } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { nameAttrs } from "../form-field/form-field.ts";

/** A toggle's height, padding and type: those of `Button({ size })` of the same name. */
export type ToggleSize = "sm" | "md" | "lg";
/** `subtle` sits on the sunken ground; `outline` has a border like `btn--outline`. */
export type ToggleVariant = "subtle" | "outline";

export type ToggleProps = {
  /** The button's id. */
  id?: string;
  /** The visible label; with `icon` and `iconOnly` it becomes the accessible name. */
  label: string | Html;
  /** Before the label: a kit icon's name, or any markup. */
  icon?: IconSlot;
  /** Hide the label visually (sr-only); the icon stands alone. */
  iconOnly?: boolean;
  /** Starts pressed. */
  pressed?: boolean;
  /** Cannot be pressed, and submits nothing (as a disabled Switch), pressed or not. */
  disabled?: boolean;
  /** The toggle's height, padding and type size. @default "md" */
  size?: ToggleSize;
  /** `outline` gives it a border; without it the toggle is transparent until pressed. @default "subtle" */
  variant?: ToggleVariant;
  /** Submitted as `name=value` while pressed (toggle.js keeps a hidden input in step). */
  value?: string;
  /** With `value`: the field name the pressed state submits under. */
  name?: string;
  /** Extra attributes on the button; a `class` merges, and the toggle's own attributes win. */
  attrs?: Attrs;
};

/**
 * A pressed-state button (`aria-pressed`): bold, italic, grid or list
 * view. Nothing submits by itself; give it `name` + `value` and a hidden
 * input mirrors the pressed state into the form. Works without the
 * script as a plain button that does nothing — pair it with your own
 * behaviour or use it inside a `ToggleGroup`.
 */
export function Toggle(props: ToggleProps): Html {
  const pressed = Boolean(props.pressed);
  const mirror = props.name && props.value !== undefined
    ? html`<input type="hidden" name="${props.name}" value="${props.value}" data-toggle-mirror${
      pressed && !props.disabled ? "" : html`
        disabled
      `
    }>`
    : "";
  return inline(html`
    <button type="button" ${classAttrs(
      "toggle",
      mergeAttrs(props.attrs, {
        id: props.id,
        "aria-pressed": pressed ? "true" : "false",
        disabled: props.disabled ? "" : undefined,
        "data-toggle-button": "",
        "data-toggle-value": props.value,
        "data-toggle-name": props.name,
      }),
      props.size === "sm" && "toggle--sm",
      props.size === "lg" && "toggle--lg",
      props.variant === "outline" && "toggle--outline",
      props.iconOnly && "toggle--icon",
    )}>${props.icon &&
      html`<span class="toggle__icon" aria-hidden="true">${iconOf(props.icon, 16)}</span>`}<span${renderAttrs({
        class: props.iconOnly ? "sr-only" : "toggle__label",
      })}>${props.label}</span>${mirror}</button>
  `);
}

export type ToggleGroupProps = {
  /** The id of the group. */
  id: string;
  /** Accessible name of the group; wins over `labelledBy`. */
  ariaLabel?: string;
  /** Id of the visible label that names the group (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** The toggles, in order; an item's own `size` and `variant` win over the group's. */
  items: ToggleProps[];
  /** The toggles' height and type size. @default "md" */
  size?: ToggleSize;
  /**
   * `subtle` sits them on one sunken tray; `outline` joins bordered buttons, and
   * one item with `variant: "outline"` does that to the whole group.
   * @default "subtle"
   */
  variant?: ToggleVariant;
  /** Disables every toggle. */
  disabled?: boolean;
  /** Paint the error state (a server-side `RapidFormError` for this field): a danger edge and `aria-invalid`. */
  invalid?: boolean;
  /** Id(s) of the text that describes the group (a FormField's help or error) → `aria-describedby`. */
  describedBy?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Toggles joined edge to edge, each pressed or not on its own (bold,
 * italic, underline). One Tab stop: the arrow keys move focus between
 * them (toggle.js; without it each is a stop of its own). A subtle group
 * (the default) sits on one sunken tray; an outline group is a row of
 * bordered buttons sharing their edges. One choice out of several (grid
 * or list view) is a `Segmented`: a real radiogroup that submits without
 * the script.
 */
export function ToggleGroup(props: ToggleGroupProps): Html {
  const outline = props.variant === "outline" || props.items.some((item) => item.variant === "outline");
  return html`<div${
    classAttrs(
      "toggle-group",
      mergeAttrs(props.attrs, {
        id: props.id,
        role: "group",
        ...nameAttrs(props, props.attrs),
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
        "data-toggle-group": "",
      }),
      outline ? "toggle-group--outline" : "toggle-group--subtle",
      props.size === "sm" && "toggle-group--sm",
      props.size === "lg" && "toggle-group--lg",
    )
  }>${
    props.items.map((item) =>
      Toggle({ size: props.size, variant: props.variant, ...item, disabled: props.disabled || item.disabled })
    )
  }</div>`;
}
