import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Liquid } from "../../shared/liquid.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";

/**
 * How a press shows. `liquid`: the shape fills with liquid poured from the
 * top. `pop`: it fills at once with a springy pop. `burst`: it pops and
 * throws confetti (effects.js).
 */
export type LikeButtonEffect = "liquid" | "pop" | "burst";

/** What the button draws. */
export type LikeButtonShape = "heart" | "star";

/** The button's height and the shape's size (`--control-height-*`). */
export type LikeButtonSize = "sm" | "md" | "lg";

/** The text a `LikeButton` prints of its own. */
export type LikeButtonLabels = {
  /** Its name, read with the pressed state ("Like, toggle button, pressed"). @default "Like" */
  like: string;
};

/** English defaults of `LikeButtonLabels`. */
export const LIKE_BUTTON_LABELS: LikeButtonLabels = { like: "Like" };

export type LikeButtonProps = {
  /** Needed for the liquid's clip path to be unique, and for the count to roll across a swap. */
  id: string;
  /** Whether it starts pressed (`aria-pressed`); with `name` it also sets the value the next post asks for. */
  pressed?: boolean;
  /** A count beside the shape; it rolls up or down with a press. */
  count?: number;
  /** Show `labels.like` as visible text too (otherwise it is the hidden name). */
  showLabel?: boolean;
  /** How a press shows (see {@link LikeButtonEffect}). @default "liquid" */
  effect?: LikeButtonEffect;
  /** The shape the button draws. @default "heart" */
  shape?: LikeButtonShape;
  /** The button's height and the shape's size. @default "md" */
  size?: LikeButtonSize;
  /** Off: dimmed, no hover, a press does nothing (it is a disabled `<button>`). */
  disabled?: boolean;
  /**
   * Make it a submit button of the form around it: it posts `name` with
   * "1" to like and "0" to unlike (the value is the change it asks for).
   * Inside a `form[data-action]` rAPId posts it without a reload; the
   * button flips at once and the server's reply has the last word.
   */
  name?: string;
  /** Built-in text; see `LikeButtonLabels`. */
  labels?: Partial<LikeButtonLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A toggle button for "like", "favourite" or "save" (`aria-pressed`).
 * A press flips it at once, plays its effect, nudges the count and fires
 * `like-button:change` (`detail: { pressed }`). Without the script it is a plain
 * button — give it a `name` inside a form and it still works, by a post.
 */
export function LikeButton(props: LikeButtonProps): Html {
  const l = resolveLabels(LIKE_BUTTON_LABELS, props.labels);
  const pressed = Boolean(props.pressed);
  const effect = props.effect ?? "liquid";
  const shape = props.shape ?? "heart";
  const mark = effect === "liquid"
    ? Liquid({ id: `${props.id}-liquid`, shape, fraction: pressed ? 1 : 0 })
    : Icon(shape, { size: 20 });
  const count = props.count === undefined
    ? ""
    : html`<span class="like__count">${RollingNumber({ id: `${props.id}-count`, value: props.count })}</span>`;
  const label = props.showLabel
    ? html`<span class="like__label">${l.like}</span>`
    : html`<span class="sr-only">${l.like}</span>`;
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    type: props.name ? "submit" : "button",
    name: props.name,
    value: props.name ? (pressed ? "0" : "1") : undefined,
    "aria-pressed": String(pressed),
    disabled: props.disabled ? "" : undefined,
    "data-like": "",
  });
  const size = props.size && props.size !== "md" ? `like--${props.size}` : undefined;
  return inline(
    html`<button ${
      classAttrs("like", attrs, `like--${effect}`, `like--${shape}`, size)
    }><span class="like__mark" aria-hidden="true">${mark}</span>${label}${count}</button>`,
  );
}
