import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot, Tone } from "../../shared/vocabulary.ts";
import { shortcutAttrs } from "../shortcuts/shortcuts.ts";

/** The text `Toast` prints of its own. */
export type ToastLabels = {
  /** Accessible name of the × button. Default "Dismiss". */
  dismiss: string;
};

/** English defaults of `ToastLabels`. */
export const TOAST_LABELS: ToastLabels = { dismiss: "Dismiss" };

/** The status a toast speaks in: its icon and the icon's colour. No `accent`: a toast reports an outcome. */
export type ToastTone = Exclude<Tone, "accent">;

/** A toast's look: `"ink"` is the inverse surface, for undo-able bulk actions. */
export type ToastVariant = "ink";

/** The ring counts whole seconds up to 99; a longer wait shows the ring alone. */
const ringSeconds = (ms: number): string => {
  const secs = Math.ceil(ms / 1000);
  return secs > 99 ? "" : String(secs);
};

/** How a timed toast shows the time left (`countdown`). */
export type ToastCountdown = "bar" | "ring";

export type ToastProps = {
  /** The toast's `id`, on its root. */
  id?: string;
  /** The status it reports: the default icon and its colour. @default "neutral" */
  tone?: ToastTone;
  /** `"ink"`: the inverse surface, for undo-able bulk actions. */
  variant?: ToastVariant;
  /** The message. */
  body: string | Html;
  /** Second line, e.g. the record the action touched. */
  meta?: string | Html;
  /** Leading icon, by name or markup; a status tone brings its own. Pass `false` to suppress. */
  icon?: IconSlot | false;
  /** Inline action such as "Undo" — give it `data-action`/`data-target` to swap. */
  action?: { label: string; attrs?: Attrs };
  /** A × that removes it. @default true (an `Alert` and a `Banner` default to false) */
  dismissible?: boolean;
  /**
   * Auto-remove after this many ms (see toast.js). A toast with an action
   * (Undo) stays at least 10 s, and the clock stops while the pointer or
   * focus is in the region — `Alt+T` (ToastRegion's `hotkey`) takes focus
   * to the newest toast.
   */
  autoDismissMs?: number;
  /**
   * With `autoDismissMs`: the time left runs down where you can see it —
   * an Undo you can see expiring. `true` / `"bar"`: a bar along the bottom
   * edge. `"ring"`: a ring in place of the icon, emptying round the
   * seconds left. Either stops while the pointer or focus is in the
   * region, as the clock does.
   */
  countdown?: boolean | ToastCountdown;
  /** Built-in text; see `ToastLabels`. */
  labels?: Partial<ToastLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const TONE_CLASS: Record<ToastTone, string> = {
  neutral: "",
  success: "toast--success",
  warning: "toast--warning",
  danger: "toast--danger",
  info: "toast--info",
};

function defaultIcon(tone: ToastTone): Html | undefined {
  switch (tone) {
    case "success":
      return Icon("check", { size: 13 });
    case "danger":
      return Icon("xCircle", { size: 13 });
    case "warning":
      return Icon("warning", { size: 13 });
    case "info":
      return Icon("info", { size: 13 });
    default:
      return undefined;
  }
}

/**
 * A single toast. Push it into the region via rAPId's own swap runtime —
 * e.g. a trigger with `data-target="#toast-region" data-swap="append"` —
 * rather than any bespoke JS; toast.js only adds the auto-dismiss timer.
 */
export function Toast(props: ToastProps): Html {
  const l = resolveLabels(TOAST_LABELS, props.labels);
  const tone = props.tone ?? "neutral";
  const timed = Boolean(props.countdown && props.autoDismissMs);
  const ring = timed && props.countdown === "ring";
  const className = cx(
    "toast",
    TONE_CLASS[tone],
    props.variant === "ink" && "toast--ink",
    timed && (ring ? "toast--ring" : "toast--countdown"),
  );
  const icon = ring
    ? html`
      <span class="toast__ring"
        aria-hidden="true"><svg viewBox="0 0 20 20"><circle class="toast__ring-track" cx="10" cy="10" r="8"/><circle class="toast__ring-fill" cx="10" cy="10" r="8" pathLength="100"/></svg><span class="toast__ring-secs" data-toast-secs>${ringSeconds(
          props.autoDismissMs ?? 0,
        )}</span></span>
    `
    : props.icon === false
    ? undefined
    : props.icon
    ? iconOf(props.icon, 13)
    : defaultIcon(tone);

  // No role="status" here: the ToastRegion is already aria-live, and a
  // live region inside a live region announces twice.
  const attrs: Attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-dismissible": "",
    "data-toast-autodismiss": props.autoDismissMs ? String(props.autoDismissMs) : undefined,
  });

  const countdown = timed && !ring && html`<span class="toast__countdown" aria-hidden="true"></span>`;

  return html`<div${classAttrs(className, attrs)}>${
    ring ? icon : icon && html`<span class="toast__icon">${icon}</span>`
  }<div class="toast__body">${props.body}${props.meta && html`<div class="toast__meta">${props.meta}</div>`}</div>${
    props.action &&
    html`
      <button type="button" ${classAttrs("toast__action", props.action.attrs ?? {})}>${props.action
        .label}</button>
    `
  }${
    props.dismissible !== false &&
    html`<button type="button" class="toast__close" data-dismiss aria-label="${l.dismiss}">${
      Icon("x", { size: 16 })
    }</button>`
  }${countdown}</div>`;
}

/** The words an `UndoToast` prints of its own. */
export type UndoToastLabels = {
  /** The action that puts the row back. @default "Undo" */
  undo: string;
  /** The × button's accessible name. @default "Dismiss" */
  dismiss: string;
};

/** English defaults of {@link UndoToastLabels}. */
export const UNDO_TOAST_LABELS: UndoToastLabels = { undo: "Undo", dismiss: "Dismiss" };

export type UndoToastProps = {
  /** The `<template>`'s id — what `undoAttrs({ toast: "#<id>" })` names. */
  id: string;
  /**
   * How long Undo is offered, in ms; the delete is sent when it runs out.
   * Never under 10 000 (a toast with an action stays long enough to reach
   * from the keyboard). @default 10000
   */
  ms?: number;
  /** A status tone, on the plain surface unless `variant` says otherwise. Left out, the toast is ink. */
  tone?: ToastTone;
  /** The toast's surface: `"ink"` is the inverse one. @default "ink", unless `tone` is given */
  variant?: ToastVariant;
  /** How the time left shows, see {@link ToastCountdown}. @default "ring" */
  countdown?: ToastCountdown;
  /** Built-in text, any subset replaced (see {@link UndoToastLabels}). */
  labels?: Partial<UndoToastLabels>;
  /** Extra attributes on the toast it shows; a `class` merges. */
  attrs?: Attrs;
};

/**
 * The toast a deleted row offers Undo in: a `<template>` (render it once
 * per page, or once per list) that toast.js clones into the toast region
 * when a form carrying {@link undoAttrs} is submitted. Its text is that
 * form's `message`; its countdown (a ring by default) runs for `ms`.
 */
export function UndoToast(props: UndoToastProps): Html {
  const l = resolveLabels(UNDO_TOAST_LABELS, props.labels);
  return html`<template ${renderAttrs({ id: props.id })}>${
    Toast({
      tone: props.tone,
      variant: props.variant ?? (props.tone ? undefined : "ink"),
      body: html`<span data-undo-text></span>`,
      action: { label: l.undo, attrs: { "data-undo-restore": "" } },
      countdown: props.countdown ?? "ring",
      autoDismissMs: props.ms ?? 10000,
      labels: { dismiss: l.dismiss },
      attrs: props.attrs,
    })
  }</template>`;
}

export type UndoOptions = {
  /** The {@link UndoToast} template to show, as a selector (`"#undo-toast"`). */
  toast: string;
  /** The toast's text, e.g. `“brand-guide.pdf” deleted`. */
  message: string;
  /** The row that folds away. @default the form's closest `[data-undo-row]`, `<tr>` or `<li>` */
  row?: string;
  /** The toast region to show it in, as a selector. @default the page's: `#toast-region`, else the first one */
  region?: string;
};

/**
 * Attributes for a delete form (a `form[data-action]` posting the delete)
 * that make it undoable: on submit the row folds away (hidden, not
 * removed) and an `UndoToast` counts down. Undo puts the row back where
 * it was and nothing is sent. When the countdown ends — or the toast is
 * dismissed, another row is deleted, or the page is left — the form is
 * submitted for real, so the server deletes and its reply (usually empty)
 * replaces the hidden row. Without the rAPId runtime (or without script)
 * the form posts at once, with no Undo: the delete still happens.
 *
 * The request is held back rather than sent and then reversed so that a
 * server needs no restore route and no soft-delete state; the price is
 * that a delete is only final after the countdown (on leaving the page
 * the pending delete goes as a `sendBeacon` POST, CSRF field included).
 */
export function undoAttrs(options: UndoOptions): Attrs {
  return {
    "data-undo": options.toast,
    "data-undo-message": options.message,
    "data-undo-row": options.row,
    "data-undo-region": options.region,
  };
}

/** Which viewport corner (or edge middle) the toast stack grows from. */
export type ToastPosition =
  | "bottom-end"
  | "bottom-start"
  | "bottom-center"
  | "top-end"
  | "top-start"
  | "top-center";

/** The text a `ToastRegion` prints of its own. */
export type ToastRegionLabels = {
  /** The region's name (the hotkey follows it in brackets). @default "Notifications" */
  name: string;
  /** What the hotkey does, as the page's keyboard-shortcut list shows it. @default "Go to the newest notification" */
  shortcut: string;
  /** Said after a toast that holds an action; `{key}` is the hotkey. @default "Press {key} to reach it." */
  reach: string;
  /** The × of a notice's toast (`notices`). @default "Dismiss" */
  dismiss: string;
};

/** English defaults of `ToastRegionLabels`. */
export const TOAST_REGION_LABELS: ToastRegionLabels = {
  name: "Notifications",
  shortcut: "Go to the newest notification",
  reach: "Press {key} to reach it.",
  dismiss: TOAST_LABELS.dismiss,
};

export type ToastRegionProps = {
  /**
   * The region's id. Toasts from `data-toast-open`, `data-toast-on` and `undoAttrs` go to `#toast-region`, else to the
   * page's first region, unless they name one. A server's reply is appended where its `data-target` says.
   * @default "toast-region"
   */
  id?: string;
  /**
   * The key that moves focus to the newest toast's first control (its
   * Undo), stopping every clock in the region; Escape there goes back to
   * where focus was. Listed in the page's `ShortcutsDialog`. `false` for
   * none. @default "Alt+T"
   */
  hotkey?: string | false;
  /** Built-in text; see `ToastRegionLabels`. */
  labels?: Partial<ToastRegionLabels>;
  /** Toasts rendered with the page. */
  toasts?: Html[];
  /** Most toasts shown at once; the oldest leave first. @default 4 */
  max?: number;
  /**
   * The corner or edge of the screen toasts appear at; `start` and `end` swap sides in a right-to-left page.
   * @default "bottom-end"
   */
  position?: ToastPosition;
  /**
   * Stacked: toasts sit on top of one another, the newest in front and the
   * older ones peeking out behind; hovering or focusing the stack fans it
   * out into a list. Without the script they list as usual.
   */
  stack?: boolean;
  /**
   * Show a reply's notice as a toast: rAPId's `rapid:notice` (`{ text,
   * kind }`, from a reply's notice header) is answered with a toast in the
   * tone of its kind (`error` is `danger`), with nothing to write in the
   * page. The region renders one `<template>` per kind for it; warnings and
   * errors stay twice as long. `false` for none. @default true
   */
  notices?: boolean;
  /** Extra attributes on the region; a `class` merges. */
  attrs?: Attrs;
};

/** rAPId's notice kinds and the tone each one's toast takes. */
const NOTICES: Record<string, ToastTone> = { success: "success", info: "info", warning: "warning", error: "danger" };

export type ToastTemplateProps = {
  /** For `[data-toast-open="#<id>"]`. */
  id?: string;
  /** The status it reports: the default icon and its colour. @default "neutral" */
  tone?: ToastTone;
  /** `"ink"`: the inverse surface. */
  variant?: ToastVariant;
  /** The text, unless the trigger (`data-toast-body`) or the event (`detail.message`) gives its own. */
  body?: string;
  /** A second line, replaced the same way (`data-toast-meta`). */
  meta?: string;
  /**
   * Show it, with no script of the page's own, whenever one of these
   * events (space-separated) reaches the document: a kit component's —
   * `copy:done`, `editor:saved`, `otp:complete`, `theme:change` — or one the
   * app dispatches.
   */
  on?: string;
  /** With `on`: only events from inside elements matching this selector. */
  from?: string;
  /** How long it stays, in ms. @default 5000 */
  ms?: number;
  /** Built-in text; see `ToastLabels`. */
  labels?: Partial<ToastLabels>;
  /** Extra attributes on the toast it shows; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A toast kept in a `<template>` until markup shows it, with no script of
 * the page's own: a click on `[data-toast-open="#<id>"]` (its
 * `data-toast-body` / `data-toast-meta` set the text), or an event it
 * listens for (`on`). For a toast after an app's own logic, dispatch an
 * event — `document.dispatchEvent(new CustomEvent("app:saved", { detail: {
 * message: "Saved offline" } }))` — and give a template `on: "app:saved"`.
 * The text goes into `[data-toast-text]`, a second line into
 * `[data-toast-meta]` (removed when empty); toast.js sets text only.
 */
export function ToastTemplate(props: ToastTemplateProps): Html {
  return html`<template${
    renderAttrs({
      id: props.id,
      "data-toast-on": props.on,
      "data-toast-from": props.from,
    })
  }>${
    Toast({
      tone: props.tone,
      variant: props.variant,
      body: html`<span data-toast-text>${props.body ?? ""}</span>`,
      meta: html`<span data-toast-meta>${props.meta ?? ""}</span>`,
      autoDismissMs: props.ms ?? 5000,
      labels: props.labels,
      attrs: props.attrs,
    })
  }</template>`;
}

/**
 * The fixed-position container a page renders once; toasts get appended
 * into it. Where the browser has the Popover API, toast.js shows the
 * region as a manual popover so it sits in the top layer above any open
 * `<dialog>`; elsewhere it is a fixed element under the toast z-index.
 * At the bottom it clears a phone tab bar (`--layout-tabbar-height`), the
 * home indicator and a showing consent banner.
 *
 * Screen readers: without the script it is a polite live region; with it,
 * toast.js says each new toast through `uiLive.announce` instead — a
 * danger toast at once, the rest politely, from inside an open modal
 * dialog too (the region behind one is inert), and a toast with an action
 * ends with "Press Alt+T to reach it."
 *
 * Which to use: a toast is a one-off result ("Saved", "Deleted — Undo");
 * a `StatusIsland` follows background work that runs a while.
 */
export function ToastRegion(props: ToastRegionProps = {}): Html {
  const position = props.position ?? "bottom-end";
  const l = resolveLabels(TOAST_REGION_LABELS, props.labels);
  const hotkey = props.hotkey === false ? undefined : props.hotkey ?? "Alt+T";
  const notices = props.notices === false
    ? ""
    : Object.entries(NOTICES).map(([kind, tone]) =>
      html`<template data-toast-notice="${kind}">${
        Toast({
          tone,
          body: html`<span data-toast-text></span>`,
          autoDismissMs: tone === "success" || tone === "info" ? 5000 : 10000,
          labels: { dismiss: l.dismiss },
        })
      }</template>`
    );
  return html`
    <div ${classAttrs(
      "toast-region",
      mergeAttrs(props.attrs, {
        id: props.id ?? "toast-region",
        role: "status",
        "aria-live": "polite",
        "aria-atomic": "false",
        "aria-label": hotkey ? `${l.name} (${hotkey})` : l.name,
        "data-toast-max": props.max ? String(props.max) : undefined,
        "data-toast-position": position,
        "data-toast-stack": props.stack ? "" : undefined,
        "data-toast-hotkey": hotkey,
        ...(hotkey ? shortcutAttrs({ keys: hotkey, label: l.shortcut }) : {}),
        "aria-keyshortcuts": hotkey,
        ...labelAttrs({ reach: hotkey ? l.reach : undefined }),
      }),
      position !== "bottom-end" && `toast-region--${position}`,
      props.stack && "toast-region--stack",
    )}>${notices}${props
      .toasts ?? []}</div>
  `;
}
