import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Avatar, type AvatarProps } from "../avatar/avatar.ts";
import { Button } from "../button/button.ts";
import { Card } from "../card/card.ts";
import { CsrfField } from "../form/form.ts";
import { type UnlockEffect, type UnlockLabels, UnlockSequence } from "../unlock/unlock.ts";

/** The text a `LockScreen` prints of its own. The pill's words are `unlockLabels`. */
export type LockScreenLabels = {
  /** The heading (it names the dialog). @default "Session locked" */
  title: string;
  /** Under the name. @default "Unlock to carry on. Nothing on the page is lost." */
  text: string;
  /** The sign-out button. @default "Sign out" */
  signOut: string;
};

/** English defaults of {@link LockScreenLabels}. */
export const LOCK_SCREEN_LABELS: LockScreenLabels = {
  title: "Session locked",
  text: "Unlock to carry on. Nothing on the page is lost.",
  signOut: "Sign out",
};

/**
 * Why the screen is locked: nobody used the page (`idle`), somebody asked
 * (`demand`: a `[data-lock-now]` click, `uiLockScreen.lock()`), the server
 * rendered it locked (`server`), another tab locked it (`tab`, with `sync`).
 */
export type LockScreenReason = "idle" | "demand" | "server" | "tab";

/** Who is signed in, shown on the lock screen. */
export type LockScreenUser = {
  /** The person's name. */
  name: string | Html;
  /** A line under it: an email address, an organisation. */
  detail?: string | Html;
  /** Their avatar: a picture or initials (`size` is the lock screen's). */
  avatar?: Omit<AvatarProps, "size">;
};

export type LockScreenProps = {
  /**
   * The dialog's id; the unlock frame is `<id>-unlock`, and the slot the
   * unlock form lives in (and the 422 reply replaces) is `<id>-form`.
   * @default "lock-screen"
   */
  id?: string;
  /** Who is signed in: the avatar, name and detail shown on the card. */
  user: LockScreenUser;
  /**
   * The ways to unlock: the form (a password field, a passkey button).
   * Its form posts with `unlockFormAttrs({ action, target: "#<id>-form" })`;
   * the route answers `UnlockOpen()` (200) to unlock, or the form again
   * with its error (422). Rendered into a `<template>` and copied into
   * the slot on every lock, so each lock starts with an empty form.
   */
  content: Html;
  /**
   * A sign-out form under the card: a POST (signing out changes state, so
   * never a GET link) with the CSRF field when `csrfToken` is given.
   */
  signOut?: { action: string; csrfToken?: string; csrfField?: string };
  /** The seal above the card; `false` for none. @default the padlock */
  mark?: Html | false;
  /** The motion that plays as it unlocks, see {@link UnlockEffect}. @default "doors" */
  effect?: UnlockEffect;
  /** Render it locked: the server knows the session is locked (a reload while locked). */
  locked?: boolean;
  /**
   * Lock after this many minutes without input (pointer, keys, wheel,
   * scroll, touch; fractions allowed). The clock is wall time and keeps
   * running in a hidden tab, which locks when it is shown again if the
   * time is up. Omit to lock only on demand (`[data-lock-now]`, `locked`).
   */
  idle?: number;
  /**
   * A route lock-screen.js POSTs to (empty body, CSRF header) when the
   * browser locks — idle or on demand — so the server knows the session
   * is locked and renders `locked: true` on the next page.
   */
  lockAction?: string;
  /**
   * Share locking across this site's tabs (BroadcastChannel): a lock or an
   * unlock in one tab does the same in the others, and input in any tab
   * keeps every tab's idle clock awake.
   */
  sync?: boolean;
  /**
   * The line under the name, by why the screen locked: `{ idle: "Locked
   * after 15 quiet minutes." }`. It describes the dialog, so a screen
   * reader hears it as the screen locks. A reason without its own text
   * shows `labels.text`.
   */
  reasonText?: Partial<Record<LockScreenReason, string>>;
  /** Built-in text, any subset replaced (see {@link LockScreenLabels}). */
  labels?: Partial<LockScreenLabels>;
  /** The unlock sequence's words (the pill), see `UnlockLabels`. */
  unlockLabels?: Partial<UnlockLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Covers the app in place until the person proves who they are: a modal
 * `<dialog>` in the top layer (the page beneath, and every unsaved edit in
 * it, stays as it was, inert) that Escape and the backdrop do not close.
 * It shows who is signed in, the unlock form and a sign-out form inside
 * an `UnlockSequence`. lock-screen.js locks it after `idle` minutes
 * without input, on a `[data-lock-now]` click, or on load with `locked`;
 * a 200 reply holding `UnlockOpen()` plays the sequence and closes it,
 * a 422 shows the error. `lock-screen:lock` and `lock-screen:unlock` bubble from the
 * dialog. Without JS a `locked` one renders open over the page and its
 * form posts normally. The server decides what a locked session may do —
 * this is a cover, not the gate.
 */
export function LockScreen(props: LockScreenProps): Html {
  const l = resolveLabels(LOCK_SCREEN_LABELS, props.labels);
  const id = props.id ?? "lock-screen";
  const user = props.user;
  const why = props.reasonText;
  const attrs = mergeAttrs(props.attrs, {
    id,
    "aria-labelledby": `${id}-title`,
    "aria-describedby": `${id}-text`,
    "data-lock-screen": "",
    "data-lock-idle": props.idle === undefined ? undefined : String(Math.max(0, props.idle)),
    "data-lock-action": props.lockAction,
    "data-lock-sync": props.sync ? "" : undefined,
    "data-lock-open": props.locked ? "" : undefined,
    ...(why && labelAttrs({
      text: l.text,
      reasonIdle: why.idle,
      reasonDemand: why.demand,
      reasonServer: why.server,
      reasonTab: why.tab,
    })),
    open: props.locked ? "" : undefined,
  });
  const card = Card({
    body: html`
      <div
        class="lock-screen__who">${Avatar({
          ...(user.avatar ?? { initials: typeof user.name === "string" ? initials(user.name) : "" }),
          size: "lg",
        })}<h2 class="lock-screen__title" id="${id}-title">${l.title}</h2><p class="lock-screen__name">${user
          .name}</p>${user.detail
          ? html`<p class="lock-screen__detail">${user.detail}</p>`
          : ""}<p class="lock-screen__text" id="${id}-text">${(props.locked && why?.server) || l.text}</p></div>
      <div class="lock-screen__form" id="${id}-form"
        data-lock-slot>${props.locked ? props.content : ""}</div>
      <template data-lock-form>${props.content}</template>
    `,
  });
  const signOut = props.signOut
    ? html`<form class="lock-screen__signout" method="post" action="${props.signOut.action}">${
      CsrfField({ token: props.signOut.csrfToken, name: props.signOut.csrfField })
    }${Button({ label: l.signOut, type: "submit", variant: "ghost", size: "sm" })}</form>`
    : undefined;
  return html`<dialog${classAttrs("lock-screen", attrs)}>${
    UnlockSequence({
      id: `${id}-unlock`,
      effect: props.effect ?? "doors",
      mark: props.mark,
      content: card,
      foot: signOut,
      labels: props.unlockLabels,
    })
  }</dialog>`;
}

/** "Ada Lovelace" → "AL". */
function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}
