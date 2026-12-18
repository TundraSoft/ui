import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { CsrfField } from "../form/form.ts";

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
  /**
   * A soft band of light crosses the text, then pauses: "working", without
   * a spinner and without hiding the words. `"busy"` shimmers only while
   * the element, or a region around it, has `aria-busy="true"` — the
   * attribute the work already sets — and rests the moment it goes. The
   * resting text is `--color-text-muted`; under reduced motion it stays
   * there, and forced colours show plain text. CSS only.
   */
  shimmer?: boolean | "busy";
  /**
   * A short light travels around the element's border, to point at one
   * thing (the recommended plan, a new feature). It follows the border's
   * radius, only paints, and holds still under reduced motion. Where the
   * browser cannot animate a registered angle (`CSS.registerProperty`,
   * checked by effects.js) the border is simply accent-coloured, as it is
   * without the script; forced colours keep the plain border. One per screen.
   */
  beam?: boolean | { speed?: BeamSpeed };
  /**
   * On a flex row of items (a launcher): each item grows by how close a
   * mouse pointer is (up to 1.75×, or the number given), from the row's
   * bottom edge, and its neighbours move aside to make room — `scale` and
   * `translate` only. effects.js writes `--dock-spread` (px each side) on
   * the row and widens its ground by that much. Never on touch, without a
   * hovering fine pointer, or under reduced motion; keyboard focus only
   * shows an item's tip (`tipAttrs`). Decoration for a playful launcher,
   * not a working toolbar.
   */
  dock?: boolean | number;
};

/** How long the border beam takes to go once round: 3 s, 6 s or 10 s. */
export type BeamSpeed = "fast" | "calm" | "slow";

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
    "data-shimmer": options.shimmer ? (options.shimmer === "busy" ? "busy" : "") : undefined,
    "data-beam": options.beam
      ? (typeof options.beam === "object" && options.beam.speed && options.beam.speed !== "calm"
        ? options.beam.speed
        : "")
      : undefined,
    "data-dock": num(options.dock),
  };
}

/** The words a `SwipeRow` shows or names of its own. */
export type SwipeLabels = {
  /** The hint on the layer behind a row while it is dragged, and the × button's name without `item`. @default "Dismiss" */
  dismiss: string;
  /** The × button's accessible name when the row names its `item`. @default "Dismiss {item}" */
  dismissItem: string;
  /** The hint once letting go would dismiss the row. @default "Release to dismiss" */
  release: string;
};

/** English defaults of {@link SwipeLabels}. */
export const SWIPE_LABELS: SwipeLabels = {
  dismiss: "Dismiss",
  dismissItem: "Dismiss {item}",
  release: "Release to dismiss",
};

export type SwipeRowProps = {
  /** What the row shows. It is the part that moves with the drag. */
  content: Html;
  /** The row's id — needed with `action`, whose reply replaces `#id`. */
  id?: string;
  /** @default "li" */
  tag?: "li" | "div";
  /** What the row is, for the × button's name ("Dismiss {item}"). */
  item?: string;
  /**
   * The row itself takes focus (`tabindex="0"`), so Delete reaches it.
   * Pass `false` when `content` is a link or button that takes the focus
   * instead (Delete on it works the same). @default true
   */
  focusable?: boolean;
  /**
   * Where a dismissal is posted. The × is then a real submit button in a
   * `<form method="post" data-action data-target="#id" data-swap="outer">`:
   * without the script it posts (the server redirects back), with the
   * runtime the row folds away first and the reply (usually empty)
   * replaces it. Without `action` the dismissal stays in the browser: the
   * row is removed and `swipe:dismiss` tells the page; the × is then shown
   * only once the script runs.
   */
  action?: string;
  /** The CSRF token for the `action` form. */
  csrfToken?: string;
  /** @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced (see {@link SwipeLabels}). */
  labels?: Partial<SwipeLabels>;
  /** Attributes on the row (the element that folds away). */
  attrs?: Attrs;
};

/**
 * A row of a list that can be dismissed (shared/js/swipe.js): dragged or
 * flicked sideways it reveals a layer behind it that fills in, turns the
 * danger colour with "Release to dismiss" past a third of the row's
 * width, and flies off when let go there; the row then folds away. With a
 * mouse a × button shows on hover; Delete (or Backspace) on the focused
 * row dismisses it too. Every route ends in a bubbling `swipe:dismiss` on
 * the moving part. Without the script it is the plain row (and, with
 * `action`, a × that posts).
 *
 * Hand-written markup follows the same contract: `[data-swipe-row]` (the
 * row that folds), a `.swipe-row__under` layer holding `[data-swipe-hint]`,
 * and the moving part `[data-swipe-dismiss="row"]` carrying the
 * `data-label-dismiss|release` words and a `[data-swipe-close]` button.
 */
export function SwipeRow(props: SwipeRowProps): Html {
  const l = resolveLabels(SWIPE_LABELS, props.labels);
  const name = props.item ? l.dismissItem.replace("{item}", props.item) : l.dismiss;
  const close = (type: "button" | "submit") =>
    html`
      <button type="${type}" class="swipe-row__close${type === "button"
        ? " js-only"
        : ""}" data-swipe-close aria-label="${name}"
        title="${name}">${Icon("x", { size: 14 })}</button>
    `;
  const dismiss = props.action
    ? html`
      <form method="post" class="swipe-row__form" ${renderAttrs({
        action: props.action,
        "data-action": props.action,
        "data-target": props.id ? `#${props.id}` : undefined,
        "data-swap": props.id ? "outer" : undefined,
      })}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${close("submit")}</form>
    `
    : close("button");
  const card: Attrs = {
    class: "swipe-row__card",
    "data-swipe-dismiss": "row",
    tabindex: props.focusable === false ? undefined : "0",
    "aria-keyshortcuts": "Delete",
    ...labelAttrs({ dismiss: l.dismiss, release: l.release }),
  };
  const row = classAttrs("swipe-row", mergeAttrs(props.attrs, { id: props.id, "data-swipe-row": "" }));
  const inner = html`
    <div class="swipe-row__under"
      aria-hidden="true"><span class="swipe-row__hint">${Icon("trash", { size: 16 })}<span data-swipe-hint>${l
        .dismiss}</span></span></div>
    <div${renderAttrs(card)}><div class="swipe-row__content">${props.content}</div>${dismiss}</div>
  `;
  return props.tag === "div" ? html`<div${row}>${inner}</div>` : html`<li${row}>${inner}</li>`;
}
