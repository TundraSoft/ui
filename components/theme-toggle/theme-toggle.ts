import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { ControlSize } from "../../shared/vocabulary.ts";
import type { ButtonSize, ButtonVariant } from "../button/button.ts";
import { Segmented } from "../segmented/segmented.ts";
import { tipAttrs } from "../tooltip/tooltip.ts";

/**
 * How the switch to the other palette plays: `"fade"`, the cross-fade of
 * the kit's surfaces, or `"wipe"`, a circle of the new palette growing from
 * the toggle (a View Transition; see `data-theme-transition`).
 */
export type ThemeTransition = "fade" | "wipe";

/** The words a `ThemeToggle` prints of its own. */
export type ThemeToggleLabels = {
  /** The icon-only toggle's accessible name and tip; `aria-pressed` says whether it is on. @default "Dark mode" */
  name: string;
  /** With `text`: shown (and the name) while the page is light — what a click does. @default "Dark mode" */
  toDark: string;
  /** With `text`: shown (and the name) while the page is dark. @default "Light mode" */
  toLight: string;
};

/** English defaults of {@link ThemeToggleLabels}. */
export const THEME_TOGGLE_LABELS: ThemeToggleLabels = { name: "Dark mode", toDark: "Dark mode", toLight: "Light mode" };

export type ThemeToggleProps = {
  /** The button's `id`. */
  id?: string;
  /**
   * Show words beside the icon that say what a click does ("Dark mode"
   * while light, "Light mode" while dark); they are the button's name, so
   * it carries no `aria-pressed`. Without it the toggle is an icon button
   * named `labels.name`, `aria-pressed` while dark mode is on.
   */
  text?: boolean;
  /**
   * How this button's switch plays (`data-theme-transition`, see {@link ThemeTransition}), whatever the page asks for.
   * Without it the nearest `data-theme-transition` around the button decides, and with none it fades.
   */
  transition?: ThemeTransition;
  /** The button's look, as `Button`'s `variant`. @default "ghost" */
  variant?: ButtonVariant;
  /** The button's size. @default "md" */
  size?: ButtonSize;
  /** Built-in text, any subset replaced (see {@link ThemeToggleLabels}). */
  labels?: Partial<ThemeToggleLabels>;
  /** Extra attributes on the button; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The dark-mode switch: a button carrying `data-theme-toggle`, which
 * theme-toggle.js flips. Both faces are in the markup — a moon (and "Dark
 * mode") shown while the page is light, a sun (and "Light mode") while it
 * is dark — and theme-toggle.css picks one from the `data-theme-current`
 * the script keeps on the button. Hidden without the script (`js-only`),
 * since nothing could switch the palette.
 */
export function ThemeToggle(props: ThemeToggleProps = {}): Html {
  const l = resolveLabels(THEME_TOGGLE_LABELS, props.labels);
  const variant = props.variant ?? "ghost";
  const face = (when: "light" | "dark", icon: "moon" | "sun", word: string) =>
    html`<span class="theme-toggle__face" data-theme-when="${when}">${Icon(icon, { size: 18 })}${
      props.text ? html`<span class="theme-toggle__word">${word}</span>` : ""
    }</span>`;
  const own: Attrs = props.text ? { id: props.id, type: "button", "data-theme-toggle": "next" } : {
    id: props.id,
    type: "button",
    "data-theme-toggle": "",
    "aria-label": l.name,
    "aria-pressed": "false",
    ...tipAttrs(l.name),
  };
  own["data-theme-transition"] = props.transition;
  return inline(html`
    <button${classAttrs(
      `theme-toggle btn btn--${variant} js-only`,
      mergeAttrs(props.attrs, own),
      !props.text && "btn--icon",
      props.size !== undefined && props.size !== "md" && `btn--${props.size}`,
    )}>${face("light", "moon", l.toDark)}${face("dark", "sun", l.toLight)}</button>
  `);
}

/**
 * What a person can choose: a palette, or `"system"`, which follows the
 * device's own setting.
 */
export type ThemeChoiceValue = "system" | "light" | "dark";

/** The words a `ThemeChoice` prints of its own. */
export type ThemeChoiceLabels = {
  /** The group's accessible name, unless `ariaLabel` or `labelledBy` gives one. @default "Theme" */
  name: string;
  /** The option that follows the device's setting. @default "System" */
  system: string;
  /** The light palette. @default "Light" */
  light: string;
  /** The dark palette. @default "Dark" */
  dark: string;
};

/** English defaults of {@link ThemeChoiceLabels}. */
export const THEME_CHOICE_LABELS: ThemeChoiceLabels = { name: "Theme", system: "System", light: "Light", dark: "Dark" };

export type ThemeChoiceProps = {
  /** The group's id; the radios are `<id>-0` to `<id>-2`. */
  id: string;
  /**
   * The choice shown before the script runs, when the server knows it. The
   * script then shows the choice in force, whatever this says.
   * @default "system"
   */
  value?: ThemeChoiceValue;
  /** Icons in place of the words (a monitor, a sun, a moon); the words become the radios' names. */
  iconOnly?: boolean;
  /** The control's height, as `Segmented`'s `size`. @default "md" */
  size?: ControlSize;
  /** Fills the container's width, the options sharing it equally. */
  block?: boolean;
  /** How a change plays (see {@link ThemeTransition}), as `ThemeToggle`'s `transition`. */
  transition?: ThemeTransition;
  /** The group's accessible name; wins over `labelledBy` and `labels.name`. */
  ariaLabel?: string;
  /** Id of the visible label that names the group (a `FormField` passes it). */
  labelledBy?: string;
  /** Id of the text that describes the group (a `FormField`'s help) → `aria-describedby`. */
  describedBy?: string;
  /** Built-in text, any subset replaced (see {@link ThemeChoiceLabels}). */
  labels?: Partial<ThemeChoiceLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * System, Light, Dark: a `Segmented` whose radios carry `data-theme-set`,
 * for a settings page or a menu's foot. `ThemeToggle` is the one-button
 * switch; use this one where people may hand the choice back to their
 * device.
 *
 * It applies at once and is kept in the browser, so it is not a form field:
 * inside a `<form>` its radios belong to no form and are neither posted nor
 * counted as an unsaved change. An app that keeps the choice with the
 * account saves `detail.choice` of `theme:change`. Hidden without the
 * script (`js-only`), since nothing could switch the palette.
 */
export function ThemeChoice(props: ThemeChoiceProps): Html {
  const l = resolveLabels(THEME_CHOICE_LABELS, props.labels);
  const option = (value: ThemeChoiceValue, icon: IconName) =>
    props.iconOnly ? { value, icon, ariaLabel: l[value] } : { value, label: l[value] };
  return Segmented({
    id: props.id,
    name: props.id,
    value: props.value ?? "system",
    size: props.size,
    block: props.block,
    ariaLabel: props.ariaLabel ?? (props.labelledBy ? undefined : l.name),
    labelledBy: props.labelledBy,
    describedBy: props.describedBy,
    options: [option("system", "monitor"), option("light", "sun"), option("dark", "moon")],
    // `form` names no form on purpose: a control without one is never posted.
    inputAttrs: { "data-theme-set": "", form: `${props.id}-scope` },
    attrs: mergeAttrs(props.attrs, {
      class: cx("js-only", props.attrs?.class),
      "data-theme-transition": props.transition,
    }),
  });
}
