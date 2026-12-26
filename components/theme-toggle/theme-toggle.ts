import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { ButtonSize, ButtonVariant } from "../button/button.ts";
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
