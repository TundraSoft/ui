import { type Html, html } from "@tundralibs/rapid/ui";
import { inline } from "../../shared/inline.ts";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type AvatarSize = "sm" | "md" | "lg";

/** Presence, shown as a dot on the avatar's corner. */
export type AvatarStatus = "online" | "away" | "busy" | "offline";

export type AvatarProps = {
  src?: string;
  alt?: string;
  /** Shown without `src`: initials, or markup (an icon for a pending invite, a removed person). */
  initials?: string | Html;
  size?: AvatarSize;
  /** A presence dot — green, amber, red or grey — with its name for screen readers. */
  status?: AvatarStatus;
  /**
   * What a screen reader hears for the dot. Deprecated: use `labels.<status>`.
   * @deprecated Use `labels.<status>` (`labels: { busy: "In a meeting" }`).
   */
  statusLabel?: string;
  /** Built-in text, any subset replaced (see {@link AvatarLabels}). */
  labels?: Partial<AvatarLabels>;
  attrs?: Attrs;
};

/** The words an `Avatar` prints of its own: what a screen reader hears for each presence dot. */
export type AvatarLabels = {
  /** @default "Online" */
  online: string;
  /** @default "Away" */
  away: string;
  /** @default "Busy" */
  busy: string;
  /** @default "Offline" */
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

export function Avatar(props: AvatarProps): Html {
  const l = resolveLabels(
    AVATAR_LABELS,
    props.labels,
    props.status ? { [props.status]: props.statusLabel } : undefined,
  );
  const className = cx("avatar", SIZE_CLASS[props.size ?? "md"], props.status && "avatar--status");
  const inner = props.src ? html`<img src="${props.src}" alt="${props.alt ?? ""}">` : (props.initials ?? "");
  const status = props.status
    ? html`<span class="avatar__status avatar__status--${props.status}"><span class="sr-only">${
      l[props.status]
    }</span></span>`
    : "";

  return inline(html`
    <span ${classAttrs(className, props.attrs ?? {})}>${inner}${status}</span>
  `);
}

export function AvatarGroup(props: { avatars: Html[]; attrs?: Attrs }): Html {
  return inline(html`
    <div ${classAttrs("avatar-group", props.attrs ?? {})}>${props.avatars}</div>
  `);
}
