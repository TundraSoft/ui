import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Avatar, AvatarGroup, type AvatarSize } from "../avatar/avatar.ts";

/** One person: what the server renders, and what a push carries. */
export type PresenceUser = {
  /** Stable per person: a `leave` names it, a second `join` with it updates. */
  id: string;
  /** Shown as a tooltip, read out, and the source of the initials. */
  name: string;
  /** A picture's URL. From a push, only http(s) URLs are used. */
  avatar?: string;
  /** Shown without a picture. @default the first letters of the first and last word of `name` */
  initials?: string;
};

/** Presence's own words; `{n}` is a count, `{name}` a person. presence.js rewrites each as people come and go. */
export type PresenceLabels = {
  /** The screen-reader summary for two or more. @default "{n} people here" */
  count: string;
  /** The summary for exactly one. @default "1 person here" */
  one: string;
  /** Shown, and the summary, when nobody is there. @default "Nobody else is here" */
  none: string;
  /** What the "+N" chip says to a screen reader, before the names it stands for. @default "and {n} more" */
  more: string;
  /** Announced when a `join` push adds someone. @default "{name} joined" */
  joined: string;
  /** Announced when a `leave` push removes someone. @default "{name} left" */
  left: string;
};

/** English defaults of {@link PresenceLabels}. */
export const PRESENCE_LABELS: PresenceLabels = {
  count: "{n} people here",
  one: "1 person here",
  none: "Nobody else is here",
  more: "and {n} more",
  joined: "{name} joined",
  left: "{name} left",
};

export type PresenceProps = {
  /** Required: the summary is `<id>-count`, which names the group. */
  id: string;
  /** The rAPId channel (`app.channel(name)`) that carries the pushes below. */
  channel: string;
  /** Who is here as the page renders. */
  users?: readonly PresenceUser[];
  /** Avatars shown before the rest fold into "+N". @default 5 */
  max?: number;
  /** @default "md" */
  size?: AvatarSize;
  /** Names the group instead of its own "N people here" summary. */
  ariaLabel?: string;
  /** Say joins and leaves to a screen reader. @default true */
  announce?: boolean;
  /** The words used, any subset replaced (see {@link PresenceLabels}). */
  labels?: Partial<PresenceLabels>;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

/** "Ada Lovelace" → "AL"; one word gives one letter. presence.js computes the same. */
function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  const first = [...words[0]!][0] ?? "";
  const last = words.length > 1 ? [...words[words.length - 1]!][0] ?? "" : "";
  return (first + last).toUpperCase();
}

const summary = (n: number, labels: PresenceLabels): string =>
  n === 0 ? labels.none : n === 1 ? labels.one : labels.count.replace("{n}", String(n));

/**
 * Who is here: a stack of avatars with a "+N" for the rest, kept current
 * from rAPId's `rapid:push` event on one `channel`.
 *
 * The payload contract — a push's `data` is one of:
 * - `{ presence: [{ id, name, avatar?, initials? }, …] }`: the whole
 *   list; people not in it leave, new ones join, the order is the list's.
 * - `{ join: { id, name, avatar?, initials? } }`: one person arrives (or,
 *   with an id already here, is updated).
 * - `{ leave: "<id>" }` (or `{ leave: { id } }`): one person goes.
 * Anything else on the channel is ignored, so it can carry other messages.
 *
 * presence.js builds each new avatar by cloning a `<template>` rendered
 * here and filling it as text; an `avatar` is used only when it is an
 * http(s) URL. It subscribes through `window.rapid.live.connect(channel)`
 * when the live bridge is loaded and never opens a socket. The avatars
 * are a list a screen reader can walk (every name is text, the "+N" reads
 * out the names it stands for); joins and leaves are announced politely
 * unless `announce` is false. `presence:change` (`detail: { count }`)
 * bubbles after every change. Without a script it is the list the server
 * rendered.
 */
export function Presence(props: PresenceProps): Html {
  const labels = resolveLabels(PRESENCE_LABELS, props.labels);
  const users = props.users ?? [];
  const max = Math.max(1, Math.floor(props.max ?? 5));
  const size = props.size ?? "md";
  const rest = users.slice(max);
  const person = (user: PresenceUser, index: number): Html => {
    const attrs: Attrs = {
      class: "presence__user",
      role: "listitem",
      title: user.name,
      "data-presence-user": user.id,
      hidden: index >= max ? "" : undefined,
    };
    if (user.avatar) return Avatar({ src: user.avatar, alt: user.name, size, attrs });
    const letters = html`<span aria-hidden="true">${user.initials ?? initialsOf(user.name)}</span>`;
    return Avatar({ initials: html`${letters}<span class="sr-only">${user.name}</span>`, size, attrs });
  };
  const restNames = rest.map((user) => user.name).join(", ");
  const moreText = `${labels.more.replace("{n}", String(rest.length))}${restNames ? `: ${restNames}` : ""}`;
  const moreCount = html`<span class="presence__more-count" aria-hidden="true" data-presence-more-count>+${
    String(rest.length)
  }</span>`;
  const more = Avatar({
    initials: html`${moreCount}<span class="sr-only" data-presence-more-label>${moreText}</span>`,
    size,
    attrs: {
      class: "presence__more",
      role: "listitem",
      title: restNames || undefined,
      "data-presence-more": "",
      hidden: rest.length ? undefined : "",
    },
  });
  // What presence.js clones for someone a push brings: a picture or initials, filled as text.
  const blank = html`<img alt="" data-presence-img hidden><span aria-hidden="true" data-presence-initials></span>`;
  const template = Avatar({
    initials: html`${blank}<span class="sr-only" data-presence-name></span>`,
    size,
    attrs: { class: "presence__user", role: "listitem", "data-presence-user": "" },
  });
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    role: "group",
    "aria-label": props.ariaLabel,
    "aria-labelledby": props.ariaLabel ? undefined : `${props.id}-count`,
    "data-presence": "",
    "data-presence-channel": props.channel,
    "data-presence-max": String(max),
    "data-presence-quiet": props.announce === false ? "" : undefined,
    ...labelAttrs({
      count: labels.count,
      one: labels.one,
      none: labels.none,
      more: labels.more,
      joined: labels.joined,
      left: labels.left,
    }),
  });
  const count = html`<span class="sr-only" id="${props.id}-count" data-presence-count>${
    summary(users.length, labels)
  }</span>`;
  const stack = AvatarGroup({
    avatars: [...users.map(person), more],
    attrs: {
      class: "presence__stack",
      role: "list",
      "data-presence-stack": "",
      hidden: users.length ? undefined : "",
    },
  });
  // The summary already says it to a screen reader; this is the same words on screen.
  const none = html`<span class="presence__none" aria-hidden="true" data-presence-none${
    renderAttrs({ hidden: users.length ? "" : undefined })
  }>${labels.none}</span>`;
  return html`<div${
    classAttrs("presence", attrs)
  }>${count}${stack}${none}<template data-presence-template>${template}</template></div>`;
}
