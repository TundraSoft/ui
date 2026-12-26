import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type AvatarSize = "sm" | "md" | "lg";

/** Presence, shown as a dot on the avatar's corner. */
export type AvatarStatus = "online" | "away" | "busy" | "offline";

export type AvatarProps = {
  /** The picture's URL; without it `initials` show. */
  src?: string;
  /** Whose picture it is; with initials it is what a screen reader hears instead of the letters. */
  alt?: string;
  /**
   * Shown without `src`, and in place of a picture that does not load:
   * initials, or markup (an icon for a pending invite, a removed person).
   */
  initials?: string | Html;
  /** The circle's diameter: `sm` 2rem, `md` 2.5rem, `lg` 3.5rem. @default "md" */
  size?: AvatarSize;
  /** A presence dot — green, amber, red or grey — with its name for screen readers. */
  status?: AvatarStatus;
  /** Built-in text, any subset replaced (see {@link AvatarLabels}). */
  labels?: Partial<AvatarLabels>;
  /** Extra attributes on the avatar's `<span>`; a `class` merges. */
  attrs?: Attrs;
};

/** The words an `Avatar` prints of its own: what a screen reader hears for each presence dot. */
export type AvatarLabels = {
  /** What a screen reader hears for the `online` dot. @default "Online" */
  online: string;
  /** What a screen reader hears for the `away` dot. @default "Away" */
  away: string;
  /** What a screen reader hears for the `busy` dot. @default "Busy" */
  busy: string;
  /** What a screen reader hears for the `offline` dot. @default "Offline" */
  offline: string;
};

/** English defaults of {@link AvatarLabels}. */
export const AVATAR_LABELS: AvatarLabels = {
  online: "Online",
  away: "Away",
  busy: "Busy",
  offline: "Offline",
};

const SIZE_CLASS: Record<AvatarSize, string> = {
  sm: "avatar--sm",
  md: "",
  lg: "avatar--lg",
};

/**
 * A person or a team as a small circle: a picture, else initials. Give
 * both and the initials take over when the picture fails to load.
 */
export function Avatar(props: AvatarProps): Html {
  const l = resolveLabels(AVATAR_LABELS, props.labels);
  const className = cx("avatar", SIZE_CLASS[props.size ?? "md"], props.status && "avatar--status");
  const initials = props.initials === undefined
    ? ""
    : props.alt
    ? html`<span aria-hidden="true">${props.initials}</span><span class="sr-only">${props.alt}</span>`
    : props.initials;
  const inner = props.src
    ? html`<img src="${props.src}" alt="${props.alt ?? ""}">${
      props.initials === undefined ? "" : html`<span data-avatar-fallback hidden>${initials}</span>`
    }`
    : initials;
  const status = props.status
    ? html`<span class="avatar__status avatar__status--${props.status}"><span class="sr-only">${
      l[props.status]
    }</span></span>`
    : "";

  return inline(html`
    <span ${classAttrs(className, props.attrs ?? {})}>${inner}${status}</span>
  `);
}

export type AvatarGroupProps = {
  /** The avatars, in order. */
  avatars: Html[];
  /**
   * Avatar fanout: on hover, keyboard focus or a tap the overlapped
   * avatars spread apart one after another, each showing its name from
   * `names` underneath. The group then takes focus (`tabindex="0"`).
   */
  fanout?: boolean;
  /**
   * The people's names, in the order of `avatars` (a "+3" counter can be
   * left without one). With `fanout` they show under the spread avatars;
   * joined, they name the group for a screen reader unless `ariaLabel` does.
   */
  names?: string[];
  /** The group's accessible name ("Editing now: Ada, Grace and Linus"). */
  ariaLabel?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Overlapping avatars. With `fanout` they spread apart on hover, focus or
 * a tap (avatar.js toggles it on touch), and with `names` each shows its
 * name — no layout below them moves, the room for the names is kept.
 */
export function AvatarGroup(props: AvatarGroupProps): Html {
  const names = props.names ?? [];
  const label = props.ariaLabel ?? (names.length ? names.filter(Boolean).join(", ") : undefined);
  if (!props.fanout) {
    return inline(html`
      <div ${classAttrs(
        "avatar-group",
        mergeAttrs(props.attrs, { role: label ? "group" : undefined, "aria-label": label }),
      )}>${props.avatars}</div>
    `);
  }
  const items = props.avatars.map((avatar, i) =>
    html`<span class="avatar-group__item">${avatar}${
      names[i] ? html`<span class="avatar-group__name" aria-hidden="true">${names[i]}</span>` : ""
    }</span>`
  );
  return inline(html`
    <div ${classAttrs(
      cx("avatar-group", "avatar-group--fanout", names.some(Boolean) && "avatar-group--named"),
      mergeAttrs(props.attrs, {
        role: "group",
        "aria-label": label,
        tabindex: "0",
        "data-avatar-fanout": "",
      }),
    )}>${items}</div>
  `);
}
