import type { Html } from "@tundralibs/rapid/ui";
import type { IconName } from "./icons.ts";

/**
 * The words several components share for the same idea, as types, so one
 * value works wherever the idea does. A component whose set is smaller
 * narrows it (`Exclude<Tone, "accent">`) and says why in the prop's JSDoc.
 */

/**
 * What something means, drawn as a colour: the `tone` prop. `neutral` says
 * nothing in particular, `accent` is the theme's own hue, the other four
 * are statuses. (A `variant` is a look, such as outline or ghost, not a
 * meaning.)
 */
export type Tone = "neutral" | "accent" | "success" | "warning" | "danger" | "info";

/**
 * What an icon prop takes: the name of a kit icon (or one the app
 * registered with `registerIcons`), or any markup. Render it with
 * `iconOf(value, size)` from `shared/icons`.
 */
export type IconSlot = IconName | Html;

/** The height of a control: the `--control-height-sm|md|lg` tokens. `md` is the default everywhere. */
export type ControlSize = "sm" | "md" | "lg";

/** The level of a component's heading (`headingLevel`), so it fits the page's outline. `<h1>` is the page's own. */
export type HeadingLevel = 2 | 3 | 4 | 5 | 6;
