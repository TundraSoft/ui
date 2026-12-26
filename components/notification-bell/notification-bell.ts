import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { inline } from "../../shared/inline.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";

/** The text a `NotificationBell` prints of its own. */
export type NotificationBellLabels = {
  /** Its name with nothing unread. @default "Notifications" */
  name: string;
  /** Its name with `{n}` unread. @default "Notifications, {n} unread" */
  unread: string;
};

/** English defaults of `NotificationBellLabels`. */
export const NOTIFICATION_BELL_LABELS: NotificationBellLabels = {
  name: "Notifications",
  unread: "Notifications, {n} unread",
};

export type NotificationBellProps = {
  /** Needed for the count to roll across a swap (and for `aria-controls`). */
  id?: string;
  /** Unread count; 0 hides the badge. */
  count?: number;
  /** Counts above this show as `<max>+`. @default 99 */
  max?: number;
  /** A link instead of a button (the notifications page). */
  href?: string;
  /**
   * Only the bell and its count, not a control: for a `Dropdown` or
   * `Popover` trigger, which is the button. The name still travels inside
   * as visually hidden text.
   */
  bare?: boolean;
  /**
   * Follow a live channel: a `rapid:push` on it whose data carries `count`
   * (a number) sets the count — the bell rings when it goes up.
   */
  channel?: string;
  /**
   * Say a rise out loud (`uiLive.announce`, politely: "Notifications, 3
   * unread"). `false` for a busy feed that would be chatty; the name still
   * carries the count. @default true
   */
  announce?: boolean;
  /** Built-in text; see `NotificationBellLabels`. */
  labels?: Partial<NotificationBellLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A bell with an unread count. When the count goes up (a new `count` in a
 * swap that keeps its `id`, a push on `channel`, `uiNotificationBell.set(el, n)`) the
 * bell rings and the count rolls to the new number; going down it only
 * rolls. The accessible name says how many are unread (the visible badge
 * is hidden from it, so the count is said once), and a rise is announced
 * unless `announce: false`. Without the script
 * it is a bell with a number on it.
 */
export function NotificationBell(props: NotificationBellProps): Html {
  const l = resolveLabels(NOTIFICATION_BELL_LABELS, props.labels);
  const count = Math.max(0, props.count ?? 0);
  const max = props.max ?? 99;
  const name = count ? fillLabel(l.unread, { n: count > max ? `${max}+` : count }) : l.name;
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-bell": "",
    "data-count": String(count),
    "data-max": String(max),
    "data-live-channel": props.channel,
    "data-bell-announce": props.announce === false ? "false" : undefined,
    ...labelAttrs({ name: l.name, unread: l.unread }),
  });
  const badge = html`
    <span class="bell__badge" aria-hidden="true" ${count ? "" : html`
      hidden
    `}>${RollingNumber({
      id: props.id ? `${props.id}-count` : undefined,
      value: Math.min(count, max),
    })}<span class="bell__more"${count > max ? "" : html`
      hidden
    `}>+</span></span>
  `;
  const inner = html`
    <span class="bell__icon" aria-hidden="true">${Icon("bell", { size: 18 })}</span>${badge}<span class="sr-only"
      data-bell-name>${name}</span>
  `;
  if (props.bare) return inline(html`<span ${classAttrs("bell bell--bare", attrs)}>${inner}</span>`);
  if (props.href) {
    return inline(
      html`<a ${classAttrs("bell btn btn--ghost btn--icon", mergeAttrs(attrs, { href: props.href }))}>${inner}</a>`,
    );
  }
  return inline(html`<button type="button" ${classAttrs("bell btn btn--ghost btn--icon", attrs)}>${inner}</button>`);
}
