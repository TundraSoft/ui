import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { inline } from "../../shared/inline.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** A full-width bar for the top of the page, or a dot and a few words for a navbar. */
export type LiveStatusVariant = "bar" | "inline";

/** Every piece of text the indicator can show (live-status.js writes each as the state changes). */
export type LiveStatusLabels = {
  /** rAPId's live connection dropped and the bridge is retrying. @default "Connection lost. Reconnecting…" */
  lost: string;
  /** The browser itself reports no network. @default "You are offline." */
  offline: string;
  /** Shown for a moment once the connection is back. @default "Back online." */
  restored: string;
};

/** English defaults of {@link LiveStatusLabels}. */
export const LIVE_STATUS_LABELS: LiveStatusLabels = {
  lost: "Connection lost. Reconnecting…",
  offline: "You are offline.",
  restored: "Back online.",
};

export type LiveStatusProps = {
  /** The indicator's `id`, on its root. @default "live-status" */
  id?: string;
  /**
   * A bar across the top of the page, or a dot and words for a navbar (see {@link LiveStatusVariant}).
   * @default "bar"
   */
  variant?: LiveStatusVariant;
  /**
   * How long the connection must stay down before anything shows, in ms —
   * a page load, a navigation or a one-second blip never flashes it.
   * @default 1500
   */
  delay?: number;
  /** How long "Back online." stays before the indicator leaves, in ms. @default 2500 */
  linger?: number;
  /** The words shown, any subset replaced (see {@link LiveStatusLabels}). */
  labels?: Partial<LiveStatusLabels>;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

/**
 * Says when the page has lost its realtime connection, and when it is back.
 *
 * It listens for rAPId's `rapid:live` event (`detail.connected`, from the
 * live bridge `ui.live: true` loads) and for the browser's own `offline` /
 * `online`, so it is useful on a plain page too. It never opens a socket.
 * Rendered empty: after `delay` ms of a lost connection it shows
 * `labels.lost` (or `labels.offline`), and on reconnect `labels.restored`
 * for `linger` ms before it leaves. Each change is said through
 * `uiLive.announce` — a lost connection at once (assertive), the return
 * politely — so a screen reader hears it even while a modal dialog is
 * open (everything outside one is inert). `live-status:change` (`detail: { state }`, one of `lost`,
 * `offline`, `restored`, `idle`) bubbles from it. Without the script it
 * stays empty.
 *
 * The `bar` variant is a block that sticks to the top of its scroll
 * container: render it first in `<body>` or in a layout's header slot.
 * The `inline` variant sits in a row of navbar actions and takes no room
 * while there is nothing to say. A deliberate `rapid.live.disconnect()`
 * reads as a lost connection too: the bridge emits the same event.
 *
 * Which to use: LiveStatus is only about the connection; a `Banner` is a
 * page-level notice the server decides on (maintenance, a plan nudge); an
 * `Alert` is a notice inside the content it is about.
 */
export function LiveStatus(props: LiveStatusProps = {}): Html {
  const variant = props.variant ?? "bar";
  const labels = resolveLabels(LIVE_STATUS_LABELS, props.labels);
  const attrs = mergeAttrs(props.attrs, {
    id: props.id ?? "live-status",
    "data-live-status": "",
    "data-live-status-delay": String(props.delay ?? 1500),
    "data-live-status-linger": String(props.linger ?? 2500),
    ...labelAttrs({ lost: labels.lost, offline: labels.offline, restored: labels.restored }),
  });
  const dot = html`<span class="live-status__dot" aria-hidden="true"></span>`;
  const text = html`<span class="live-status__text" data-live-status-text></span>`;
  const body = html`<span class="live-status__body" data-live-status-body hidden>${dot}${text}</span>`;
  return inline(
    variant === "inline"
      ? html`<span${classAttrs("live-status live-status--inline", attrs)}>${body}</span>`
      : html`<div${classAttrs("live-status live-status--bar", attrs)}>${body}</div>`,
  );
}
