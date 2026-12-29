import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot, Tone } from "../../shared/vocabulary.ts";
import { type ActionConfirm, confirmAttrs } from "../action-strip/action-strip.ts";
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
   * The row of a list that grows into the page it opens, and back into its
   * row on Back: two real pages, not a swap. Mark the parts of the record's
   * page: `"record"` on its card, `"title"` on its heading, `"status"` on
   * its status (each once per page). In the list, `DataTable({ rowGrow })`
   * marks the row and its link; a status there carries `"status"` too, in
   * every row. Both pages opt in with one line in the app's own stylesheet,
   * `@view-transition { navigation: auto; types: ui-grow; }`, served so the
   * browser caches it (fetched late, the transition is dropped); without it,
   * in a browser that cannot do it, and under reduced motion the link just
   * opens the page.
   */
  grow?: GrowPart;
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
  /**
   * The text scrambles through random characters and settles left to
   * right, when it first scrolls into view (so also when a swap brings it
   * in). `"hover"`: again each time a pointer comes onto it. For short
   * text — a heading, a figure's caption, a status word: links and
   * emphasis inside are set aside while it plays. Screen readers read the
   * plain text throughout. Scripts call `uiEffects.decode(el)`.
   */
  decode?: boolean | "hover";
  /**
   * Delete collapse: on a delete trigger — a `[data-action]` button, a
   * `form[data-action]` or its submit button — the row the delete removes
   * folds away as soon as the request leaves (its height closes while it
   * fades), so the reply has nothing left to jump; a failed request opens
   * it again and shakes it. `true`: the row is the request's swap target
   * (`data-target`), else the closest `[data-fold-row]`, `<tr>` or `<li>`;
   * a string names it as a selector. Without the runtime the delete is a
   * plain post. For a delete that can be undone, use `undoAttrs` instead.
   */
  fold?: boolean | string;
};

/** Which part of a record's page `grow` marks. */
export type GrowPart = "record" | "title" | "status";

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
    "data-grow": options.grow,
    "data-shimmer": options.shimmer ? (options.shimmer === "busy" ? "busy" : "") : undefined,
    "data-beam": options.beam
      ? (typeof options.beam === "object" && options.beam.speed && options.beam.speed !== "calm"
        ? options.beam.speed
        : "")
      : undefined,
    "data-dock": num(options.dock),
    "data-decode": options.decode ? (options.decode === "hover" ? "hover" : "") : undefined,
    "data-fold": options.fold ? (options.fold === true ? "" : options.fold) : undefined,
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
  /** The ⋮ button that opens a row of swipe actions without a swipe, without `item`. @default "Actions" */
  actions: string;
  /** The same, when the row names its `item`. @default "Actions for {item}" */
  actionsItem: string;
};

/** English defaults of {@link SwipeLabels}. */
export const SWIPE_LABELS: SwipeLabels = {
  dismiss: "Dismiss",
  dismissItem: "Dismiss {item}",
  release: "Release to dismiss",
  actions: "Actions",
  actionsItem: "Actions for {item}",
};

/** The colour of a swipe action. */
export type SwipeActionTone = Tone;

/** One button a swipe uncovers (`SwipeRow({ actions })`). */
export type SwipeAction = ActionConfirm & {
  /** The visible word, under the icon. */
  label: string;
  /** An icon above the label, a kit icon name or your own `Html`. */
  icon?: IconSlot;
  /** The button's colour. @default "neutral" */
  tone?: SwipeActionTone;
  /** A link: the action navigates. */
  href?: string;
  /**
   * Where the action posts: the button is a submit in a small
   * `<form method="post" data-action>` of its own (with the row's CSRF
   * field and `fields`), whose reply replaces `#<row id>` (`outer`).
   * Add `effectAttrs({ fold: true })` to its `attrs` and a delete folds
   * the row away as it leaves. `confirm` asks first. Without `href` or `post` it is a plain
   * button: listen for `swipe:action` (`detail: { action }`, the button).
   */
  post?: string;
  /** Hidden fields posted with `post`. */
  fields?: Readonly<Record<string, string>>;
  /** Attributes on the button or link. */
  attrs?: Attrs;
};

export type SwipeRowProps = {
  /** What the row shows. It is the part that moves with the drag. */
  content: Html;
  /** The row's id — needed with `action`, whose reply replaces `#id`. */
  id?: string;
  /** The row's element: `li` inside a list, `div` elsewhere. @default "li" */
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
  /** The hidden field's name `csrfToken` posts under. @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced (see {@link SwipeLabels}). */
  labels?: Partial<SwipeLabels>;
  /**
   * Swipe actions instead of dismissal: the buttons a sideways drag (a
   * finger or a mouse) uncovers under the row — `start` on the inline-start
   * side, revealed by dragging towards the end, `end` on the other. The
   * row stays open on its buttons; a tap elsewhere, Escape or dragging back
   * closes it. Without the script the buttons sit in the row, visible.
   */
  actions?: { start?: SwipeAction[]; end?: SwipeAction[] };
  /**
   * With `actions`: dragging past half the row runs the outermost action
   * of that side (the edge one: `start[0]`, the last of `end`), the way a
   * mail list archives or deletes on a long swipe.
   */
  fullSwipe?: boolean;
  /** Attributes on the row (the element that folds away). */
  attrs?: Attrs;
};

/**
 * A row of a list that can be dismissed (shared/js/swipe.js): dragged or
 * flicked sideways it reveals a layer behind it that fills in, turns the
 * danger colour with "Release to dismiss" past a third of the row's
 * width, and flies off when let go there; the row then folds away. With a
 * mouse a × button shows on hover or focus; on a touch screen it is always
 * shown, so a swipe is never the only way (WCAG 2.5.1). Delete (or
 * Backspace) on the focused row dismisses it too. Every route ends in a bubbling `swipe:dismiss` on
 * the moving part. Without the script it is the plain row (and, with
 * `action`, a × that posts).
 *
 * Hand-written markup follows the same contract: `[data-swipe-row]` (the
 * row that folds), a `.swipe-row__under` layer holding `[data-swipe-hint]`,
 * and the moving part `[data-swipe-dismiss="row"]` carrying the
 * `data-label-dismiss|release` words and a `[data-swipe-close]` button.
 *
 * With `actions` it is a row of swipe actions instead (shared/js/
 * swipe-actions.js): dragged sideways — by a finger, or by a mouse — the
 * row slides to uncover the buttons on that side, resisting past them, and
 * stays open on them when let go past a third of their width (or flicked);
 * otherwise it springs back. ←/→ on the focused row open and close it,
 * Tab into a button opens its side, Escape or a tap elsewhere closes it,
 * and one row is open at a time. A ⋮ button on the row (`labels.actions`,
 * shown on a touch screen always and with a mouse on hover or focus) opens
 * and closes it without a swipe: the end side, else the start. `fullSwipe` lets a long drag run the
 * outermost action. Hand-written: `[data-swipe-actions]` on the row, the
 * moving part `[data-swipe-open]`, the buttons `.swipe-row__action` inside
 * `[data-swipe-actions-side="start|end"]` boxes, `data-swipe-full` for the
 * long swipe.
 */
export function SwipeRow(props: SwipeRowProps): Html {
  if (props.actions) return swipeActionsRow(props);
  const l = resolveLabels(SWIPE_LABELS, props.labels);
  const name = props.item ? fillLabel(l.dismissItem, { item: props.item }) : l.dismiss;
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

function swipeAction(a: SwipeAction, props: SwipeRowProps): Html {
  const cls = `swipe-row__action swipe-row__action--${a.tone ?? "neutral"}`;
  const inner = html`${a.icon ? iconOf(a.icon, 16) : ""}<span class="swipe-row__action-label">${a.label}</span>`;
  const own = mergeAttrs(a.attrs, {
    ...confirmAttrs(a),
    "data-confirm-tone": a.tone === "danger" && a.confirm !== undefined ? "danger" : undefined,
  });
  if (a.href) return html`<a ${classAttrs(cls, mergeAttrs(own, { href: a.href }))}>${inner}</a>`;
  if (a.post) {
    const fields = Object.entries(a.fields ?? {}).map(([name, value]) =>
      html`<input type="hidden" name="${name}" value="${value}">`
    );
    return html`
      <form method="post" class="swipe-row__form"
        ${renderAttrs({
          action: a.post,
          "data-action": a.post,
          "data-target": props.id ? `#${props.id}` : undefined,
          "data-swap": props.id ? "outer" : undefined,
        })}>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${fields}<button ${classAttrs(
          cls,
          mergeAttrs(own, { type: "submit" }),
        )}>${inner}</button></form>
    `;
  }
  return html`<button ${classAttrs(cls, mergeAttrs(own, { type: "button", "data-swipe-act": "" }))}>${inner}</button>`;
}

function swipeActionsRow(props: SwipeRowProps): Html {
  const l = resolveLabels(SWIPE_LABELS, props.labels);
  const name = props.item ? fillLabel(l.actionsItem, { item: props.item }) : l.actions;
  const side = (name: "start" | "end", list: SwipeAction[] | undefined) =>
    list?.length
      ? html`<div class="swipe-row__actions swipe-row__actions--${name}" data-swipe-actions-side="${name}">${
        list.map((a) => swipeAction(a, props))
      }</div>`
      : "";
  const card: Attrs = {
    class: "swipe-row__card",
    "data-swipe-open": "",
    tabindex: props.focusable === false ? undefined : "0",
    "aria-keyshortcuts": "ArrowLeft ArrowRight",
  };
  const row = classAttrs(
    "swipe-row swipe-row--actions",
    mergeAttrs(props.attrs, {
      id: props.id,
      "data-swipe-row": "",
      "data-swipe-actions": "",
      "data-swipe-full": props.fullSwipe ? "" : undefined,
    }),
  );
  // The way in without a swipe: a ⋮ that opens the row's actions, for a
  // pointer or a touch screen (a screen reader's swipe reaches it too). It
  // stays out of the Tab order: the keyboard already has ←/→ on the row and
  // Tab into an action, and a stop between the row and its actions would
  // break that path.
  const toggle = html`
    <button type="button" class="swipe-row__toggle js-only" data-swipe-toggle aria-expanded="false" tabindex="-1"
      aria-label="${name}">${Icon("kebab", { size: 16 })}</button>
  `;
  const inner = html`<div${renderAttrs(card)}><div class="swipe-row__content">${props.content}</div>${toggle}</div>${
    side("start", props.actions?.start)
  }${side("end", props.actions?.end)}`;
  return props.tag === "div" ? html`<div${row}>${inner}</div>` : html`<li${row}>${inner}</li>`;
}
