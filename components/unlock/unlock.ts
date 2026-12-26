import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Alert } from "../alert/alert.ts";
import { Badge } from "../badge/badge.ts";

/**
 * What the card does when the person sends the form:
 * - `doors` — two panels meet down the middle of the frame and the mark
 *   sits on the seam as a seal. On a submit the card shrinks and fades, the
 *   seal moves to the middle and grows; on success the doors slide apart.
 * - `vanish` — the card shrinks, blurs and fades away.
 * - `disintegrate` — the card breaks into particles that drift up and
 *   towards the inline end, rotating and fading, from the inline-start
 *   edge across (unlock.js clones the card into an `aria-hidden`, `inert`
 *   layer, one clone per tile, each clipped to its tile through the CSSOM).
 * - `fold` — the card folds back on its top edge, like a page turned over.
 *
 * A refusal brings the card back.
 */
export type UnlockEffect = "doors" | "vanish" | "disintegrate" | "fold";

/** The frame's state, on `data-unlock`: unlock.js moves it on a submit and its reply. */
export type UnlockState = "locked" | "verifying" | "open" | "error";

/** The text an `UnlockSequence` prints of its own (the status pill, the fallback error). */
export type UnlockLabels = {
  /** The pill while shut. @default "Locked" */
  locked: string;
  /** The pill while the reply is awaited. @default "Verifying…" */
  verifying: string;
  /** The pill once the reply opened it. @default "Unlocked" */
  unlocked: string;
  /** The pill after a refusal. @default "Still locked" */
  error: string;
  /**
   * The alert above the card when the request failed without a reply of
   * its own (no connection, a server error). A refusal the server rendered
   * says why in the form instead. @default "Could not unlock. Try again."
   */
  failed: string;
};

/** English defaults of {@link UnlockLabels}. */
export const UNLOCK_LABELS: UnlockLabels = {
  locked: "Locked",
  verifying: "Verifying…",
  unlocked: "Unlocked",
  error: "Still locked",
  failed: "Could not unlock. Try again.",
};

/** The pill's word for each state. */
const WORD: Record<UnlockState, keyof UnlockLabels> = {
  locked: "locked",
  verifying: "verifying",
  open: "unlocked",
  error: "error",
};

export type UnlockSequenceProps = {
  /**
   * The frame's id; the card is `<id>-card`, the status pill `<id>-status`.
   * @default "unlock"
   */
  id?: string;
  /**
   * The card: the sign-in or unlock form, usually in a `Card`. Its form
   * posts through rAPId (`unlockFormAttrs()`): see the component docs for
   * the reply contract.
   */
  content: Html;
  /** What happens to the card on a submit and its reply, see {@link UnlockEffect}. @default "doors" */
  effect?: UnlockEffect;
  /**
   * The seal above the card. Strokes marked `pathLength="1"` draw
   * themselves on arrival. `false` leaves only the pill.
   * @default a padlock drawn from primitives
   */
  mark?: Html | false;
  /** A brand above the frame (a logo and name). Over the doors it reads on their ground. */
  brand?: Html;
  /** Under the card: fine print, a sign-out form. */
  foot?: Html;
  /**
   * The state to render: `"error"` for a refusal the server rendered as a
   * whole page (no JS), so the pill already says "Still locked".
   * @default "locked"
   */
  state?: UnlockState;
  /**
   * Play the arrival on load: the doors close in from the sides, the mark
   * draws itself and the card rises. Off for a page that is already shut
   * (a sign-in page); on for a lock that just happened.
   */
  arrive?: boolean;
  /**
   * The shortest time the frame stays `verifying`, in ms, so the motion
   * reads even when the reply is quick. Skipped under reduced motion.
   * @default 560
   */
  verifyMin?: number;
  /** Built-in text, any subset replaced (see {@link UnlockLabels}). */
  labels?: Partial<UnlockLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** The default seal: a padlock from a rect, an arc and a line, every stroke drawn on arrival. */
const PADLOCK = html`
  <svg class="unlock__glyph" viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"
    focusable="false">
    <path class="unlock__shackle" d="M16 22v-6a8 8 0 0 1 16 0v6" pathLength="1" />
    <rect x="10" y="22"
      width="28" height="18" rx="4" pathLength="1" />
    <line x1="24" y1="29" x2="24" y2="33" pathLength="1" />
  </svg>
`;

/**
 * A frame that plays an unlock sequence around a sign-in or unlock form:
 * `data-unlock` moves `locked → verifying → open` (or `→ error`) on the
 * form's submit and its reply, the status pill says each state politely,
 * and the effect (`doors`, `vanish`, `disintegrate`, `fold`) runs in CSS
 * and unlock.js. `AuthLayout({ sequence })` and `LockScreen` render it.
 *
 * Driven by rAPId: the form is a `form[data-action]` (`unlockFormAttrs()`).
 * Its `rapid:request` starts `verifying`; a 2xx reply holding
 * `UnlockOpen()` plays `open`, then loads `UnlockOpen`'s `next` (same
 * origin only) or fires `unlock:open`; any other reply (the form again,
 * 422, with its error) or `rapid:error` plays `error` and puts focus in
 * the form. A `rapid-redirect` reply leaves the page during `verifying`.
 * Without the runtime or without JS the form posts as usual and nothing
 * moves. Under reduced motion nothing moves either, the pill still
 * changes, and the next page loads at once.
 */
export function UnlockSequence(props: UnlockSequenceProps): Html {
  const l = resolveLabels(UNLOCK_LABELS, props.labels);
  const id = props.id ?? "unlock";
  const effect = props.effect ?? "doors";
  const state = props.state ?? "locked";
  const doors = effect === "doors";
  const attrs = mergeAttrs(props.attrs, {
    id,
    "data-unlock": state,
    "data-unlock-effect": effect,
    "data-unlock-min": props.verifyMin === undefined ? undefined : String(Math.max(0, Math.round(props.verifyMin))),
    ...labelAttrs({ locked: l.locked, verifying: l.verifying, unlocked: l.unlocked, error: l.error }),
  });
  // Over the doors the brand and the foot read on the doors' ground.
  const ground: Attrs = { "data-ground": doors ? "inverse" : undefined };
  const mark = props.mark === false ? "" : html`<span class="unlock__mark">${props.mark ?? PADLOCK}</span>`;
  return html`<div${classAttrs(cx("unlock", `unlock--${effect}`, props.arrive && "unlock--arrive"), attrs)}>${
    doors
      ? html`
        <div class="unlock__door unlock__door--start" aria-hidden="true"></div>
        <div
          class="unlock__door unlock__door--end" aria-hidden="true"></div>
      `
      : ""
  }${
    props.brand ? html`<div${classAttrs("unlock__brand", ground)}>${props.brand}</div>` : ""
  }<div class="unlock__stage"><div class="unlock__seal" tabindex="-1">${mark}${
    Badge({
      label: html`<span data-unlock-say>${l[WORD[state]]}</span>`,
      size: "lg",
      dot: true,
      attrs: { class: "unlock__pill", id: `${id}-status`, role: "status" },
    })
  }</div><div class="unlock__alert" data-unlock-alert hidden>${
    Alert({ tone: "danger", role: "alert", body: html`<span data-unlock-alert-text>${l.failed}</span>` })
  }</div><div class="unlock__card" id="${id}-card">${props.content}</div>${
    props.foot ? html`<div${classAttrs("unlock__foot", ground)}>${props.foot}</div>` : ""
  }</div></div>`;
}

export type UnlockOpenProps = {
  /**
   * Where to go once the doors are open: a same-origin path. Without it
   * the frame fires `unlock:open` and stays (a `LockScreen` closes).
   */
  next?: string;
  /** Shown in the card while it opens (it is usually hidden by the effect); else `labels.unlocked`. */
  message?: string | Html;
  /** Built-in text: `unlocked` is the default message. */
  labels?: Partial<Pick<UnlockLabels, "unlocked">>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The 2xx reply that opens an `UnlockSequence`: what the route answers a
 * swap with once the password, passkey or code checked out. A plain post
 * (no JS) should get a redirect to `next` instead.
 */
export function UnlockOpen(props: UnlockOpenProps = {}): Html {
  const attrs = mergeAttrs(props.attrs, { "data-unlock-open": "", "data-unlock-next": props.next });
  const l = resolveLabels({ unlocked: UNLOCK_LABELS.unlocked }, props.labels);
  return html`
    <div${classAttrs("unlock__done", attrs)}>
      <p>${props.message ?? l.unlocked}</p>
      </div>
  `;
}

export type UnlockFormOptions = {
  /** The route that checks the form; it also gets the no-JS post. */
  action: string;
  /** What the reply replaces (`data-target`), e.g. `"#signin"` (the form) or `"#unlock-card"`. */
  target: string;
  /** `"outer"` when the target is the form itself and the reply re-renders it. */
  swap?: "outer";
  /** The refusal statuses rAPId swaps like a 2xx. @default "422" */
  swapStatus?: string;
};

/**
 * The attributes of a form an `UnlockSequence` plays around: rAPId posts
 * it (`data-action`), swaps the reply into `target`, and swaps a refusal
 * (`swapStatus`, 422) too, so the form comes back with its error. `action`
 * and `method="post"` keep it working without JS.
 */
export function unlockFormAttrs(options: UnlockFormOptions): Attrs {
  return {
    action: options.action,
    method: "post",
    "data-action": options.action,
    "data-target": options.target,
    "data-swap": options.swap,
    "data-swap-status": options.swapStatus ?? "422",
  };
}
