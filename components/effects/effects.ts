import type { Attrs } from "../../shared/attrs.ts";

/**
 * The opt-in motion effects (components/effects/effects.js). Each is a
 * `data-*` attribute, so it goes on any element — a kit component through
 * its `attrs`, or hand-written markup. All of them are decoration: the
 * element works the same without the script, under reduced motion (where
 * every one of them stands still) and in forced colours.
 */
export type EffectOptions = {
  /** A ripple spreads from where the element is pressed (from its middle for Enter or Space). */
  ripple?: boolean;
  /**
   * The element leans towards a pointer that comes near, and springs back
   * when it leaves. A number is the pull, as a fraction of the pointer's
   * distance from the middle. @default 0.3
   */
  magnetic?: boolean | number;
  /**
   * The element tilts with the pointer's speed across it and a soft shine
   * follows the pointer. A number is the largest tilt in degrees. @default 12
   */
  tilt?: boolean | number;
  /**
   * On a container: every child (or every `[data-spotlight-item]` inside)
   * gets a glow on its border and ground that follows the pointer across
   * the whole group.
   */
  spotlight?: boolean;
  /**
   * Confetti from the element. `true` (`"swap"`): when the request it
   * started — a `[data-action]` click, or the submit of a `form[data-action]`
   * it belongs to — comes back with a 2xx and is swapped in. `"click"`: on
   * every click (a like, a done tick). Scripts call `uiEffects.burst(el)`.
   */
  burst?: boolean | "click";
  /**
   * On a container (or `<body>`): one focus ring travels from control to
   * control instead of each control drawing its own, reshaping to each.
   * It takes the danger colour on an `aria-invalid` control. Forced colours
   * keep the controls' own rings.
   */
  focusGlide?: boolean;
  /**
   * A shared-element name: when a rAPId swap (which rides a View
   * Transition) replaces an element carrying it with another carrying the
   * same name — a card in a list and the hero of its detail — the one
   * grows into the other instead of cross-fading. Names are made safe for
   * CSS; give each element on a page its own (`card-42`, `card-42-title`).
   * Browsers without View Transitions just swap.
   */
  morph?: string;
};

const num = (value: boolean | number | undefined): string | undefined =>
  value === undefined || value === false ? undefined : value === true ? "" : String(value);

/**
 * The attributes for `EffectOptions`, to spread into a component's `attrs`:
 * `Button({ label: "Publish", attrs: effectAttrs({ ripple: true, burst: true }) })`.
 * Options left out (or `false`) add nothing.
 */
export function effectAttrs(options: EffectOptions): Attrs {
  return {
    "data-ripple": options.ripple ? "" : undefined,
    "data-magnetic": num(options.magnetic),
    "data-tilt": num(options.tilt),
    "data-spotlight": options.spotlight ? "" : undefined,
    "data-burst": options.burst ? (options.burst === "click" ? "click" : "swap") : undefined,
    "data-focus-glide": options.focusGlide ? "" : undefined,
    "data-morph": options.morph || undefined,
  };
}
