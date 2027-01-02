import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { Empty } from "../empty/empty.ts";
import { CsrfField } from "../form/form.ts";
import { LiveFeed } from "../live-feed/live-feed.ts";
import { NotificationBell, type NotificationBellLabels } from "../notification-bell/notification-bell.ts";
import { Popover } from "../popover/popover.ts";
import { RollingNumber } from "../rolling-number/rolling-number.ts";
import { TabLinks } from "../tabs/tabs.ts";
import { tipAttrs } from "../tooltip/tooltip.ts";

/** `popover`: a bell that opens the inbox as a floating panel. `inline`: the inbox in the page (a notifications page, a side column). */
export type InboxPanel = "popover" | "inline";

/** Which rows show: the unread ones, or every one. */
export type InboxView = "unread" | "all";

/** The words an `InboxItem` prints of its own. */
export type InboxItemLabels = {
  /** Read out before an unread row's text (visually hidden; the dot and the weight show it). @default "Unread" */
  unread: string;
  /** The accessible name and tip of a row's mark-as-read button. @default "Mark as read" */
  markRead: string;
};

/** English defaults of {@link InboxItemLabels}. */
export const INBOX_ITEM_LABELS: InboxItemLabels = {
  unread: "Unread",
  markRead: "Mark as read",
};

/** The words an `Inbox` prints of its own (the rows' words included). */
export type InboxLabels = InboxItemLabels & {
  /** The panel's name, the bell's name with nothing unread, and the title when there are no tabs. @default "Notifications" */
  name: string;
  /** The name of the tab strip. @default "Show" */
  tabs: string;
  /** The Unread tab. @default "Unread" */
  unreadTab: string;
  /** The All tab. @default "All" */
  allTab: string;
  /** The button that marks every row read. @default "Mark all as read" */
  markAll: string;
  /** The Unread tab with nothing in it. @default "You're all caught up" */
  emptyUnread: string;
  /** The line under it. @default "New notifications show up here." */
  emptyUnreadText: string;
  /** The inbox with no notifications at all. @default "No notifications yet" */
  emptyAll: string;
  /** The line under it. @default "When something needs you, it lands here." */
  emptyAllText: string;
};

/** English defaults of {@link InboxLabels}. */
export const INBOX_LABELS: InboxLabels = {
  ...INBOX_ITEM_LABELS,
  name: "Notifications",
  tabs: "Show",
  unreadTab: "Unread",
  allTab: "All",
  markAll: "Mark all as read",
  emptyUnread: "You're all caught up",
  emptyUnreadText: "New notifications show up here.",
  emptyAll: "No notifications yet",
  emptyAllText: "When something needs you, it lands here.",
};

/** One notification, as the page knows it (what `Inbox({ items })` takes). */
export type InboxEntry = {
  /** The notification's own key: the row is `<inbox id>-item-<id>`, and a mark-as-read posts it as `id`. */
  id: string;
  /** Where the row goes: the whole row is this link. */
  href: string;
  /** What happened. A string is escaped; pass `Html` for markup (`<b>` around a name). */
  text: string | Html;
  /** When, as shown ("2 min ago"). */
  time: string;
  /** The same moment, machine-readable (`<time datetime>`). */
  datetime?: string;
  /** Not read yet: bold, a dot, "Unread" for a screen reader, and a mark-as-read button. */
  unread?: boolean;
  /**
   * The mark-as-read button of an unread row. `false` leaves it out, for a
   * notification that is read by opening it. @default true
   */
  markRead?: boolean;
  /** Before the text: an `Avatar` of who did it. */
  avatar?: Html;
  /** Before the text, when there is no person: an icon name or markup, drawn in a disc. */
  icon?: IconSlot;
  /** Extra attributes on the row; a `class` merges. */
  attrs?: Attrs;
};

export type InboxItemProps = InboxEntry & {
  /** The id of the `Inbox` it belongs to (the row's id starts with it). @default "inbox" */
  inbox?: string;
  /**
   * The mark-as-read route (POST). `{id}` is replaced by the row's id,
   * URL-encoded, and the id is posted as `id` too. The row's button is a
   * real form: with rAPId it swaps the row (`data-target="#<row id>"`,
   * `data-swap="outer"` — answer with this row, read), without it the
   * browser posts and the server redirects back. Without an action the
   * button needs the script and fires `inbox:read`.
   */
  action?: string;
  /** The CSRF token for the form. */
  csrfToken?: string;
  /** The CSRF field's name. @default "_csrf" */
  csrfField?: string;
  /** Built-in text, any subset replaced (see {@link InboxItemLabels}). */
  labels?: Partial<InboxItemLabels>;
};

/** `#<id>` as a CSS selector (what `data-target` holds): a notification key may carry `/` or `:`. */
const selectorOf = (id: string) =>
  "#" +
  id.replace(/[^\w\u00A0-\uFFFF-]/g, (c) => `\\${c}`).replace(/^(-?)(\d)/, (_, dash, digit) => `${dash}\\3${digit} `);

/**
 * One row of an `Inbox`: a link that is the whole row (a lead, the text,
 * the time), and for an unread row a dot, the visually hidden word
 * "Unread" and a mark-as-read button beside the link — never inside it,
 * and never a form inside a form.
 *
 * Render it for the rows the page starts with (through `Inbox`), for the
 * fragment a pushed notification arrives as (`Inbox({ itemAction })`
 * answers with one `InboxItem`), and for the read row a mark-as-read route
 * answers with. Pass the same `inbox`, `action` and CSRF props each time.
 */
export function InboxItem(props: InboxItemProps): Html {
  const l = resolveLabels(INBOX_ITEM_LABELS, props.labels);
  const base = `${props.inbox ?? "inbox"}-item-${props.id}`;
  const lead = props.avatar
    ? html`<span class="inbox__lead">${props.avatar}</span>`
    : props.icon
    ? html`<span class="inbox__lead inbox__lead--icon" aria-hidden="true">${iconOf(props.icon, 16)}</span>`
    : "";
  const marks = props.unread
    ? html`<span class="inbox__dot" aria-hidden="true"></span><span class="sr-only" data-inbox-unread>${l.unread}</span>`
    : "";
  const button = (type: "submit" | "button", extra: Attrs) =>
    html`<button${
      renderAttrs({
        type,
        class: "btn btn--ghost btn--icon btn--sm inbox__read-button",
        "aria-label": l.markRead,
        "aria-describedby": `${base}-text`,
        ...tipAttrs(l.markRead),
        ...extra,
      })
    }>${Icon("check", { size: 16 })}</button>`;
  let read: Html | string = "";
  if (props.markRead === false) {
    // Read by opening it: no button, no form.
  } else if (props.unread && props.action) {
    const action = fillLabel(props.action, { id: encodeURIComponent(props.id) });
    read = html`<form${
      renderAttrs({
        class: "inbox__read",
        method: "post",
        action,
        "data-action": action,
        "data-target": selectorOf(base),
        "data-swap": "outer",
        "data-inbox-read": "",
      })
    }>${
      CsrfField({ token: props.csrfToken, name: props.csrfField })
    }<input type="hidden" name="id" value="${props.id}">${button("submit", {})}</form>`;
  } else if (props.unread) {
    read = html`<div class="inbox__read" data-inbox-script>${button("button", { "data-inbox-read": "" })}</div>`;
  }
  const time = html`<time${renderAttrs({ class: "inbox__time", datetime: props.datetime })}>${props.time}</time>`;
  return html`<div${
    classAttrs(
      "inbox__item",
      mergeAttrs(props.attrs, { id: base, "data-inbox-item": props.id }),
      props.unread && "is-unread",
    )
  }><a class="inbox__link" id="${base}-link" href="${props.href}">${marks}${lead}<span class="inbox__content"><span class="inbox__text" id="${base}-text">${props.text}</span>${time}</span></a>${read}</div>`;
}

export type InboxProps = {
  /** Required: the root's id. The panel is `<id>-panel`, the bell `<id>-bell`, the list `<id>-feed-list`. */
  id: string;
  /** The notifications, newest first, read and unread alike: the Unread tab filters them. */
  items: InboxEntry[];
  /** How many are unread in all (beyond the rows shown). @default the unread rows in `items` */
  unread?: number;
  /**
   * A rAPId channel: a push on it becomes a row at the top (through `LiveFeed`), the bell rings and the counts go up.
   * A push whose data carries `unread: n` sets the count to `n`; one with `unread` and no `id` only sets the count
   * (read on another device, or counted on the server) and adds no row.
   */
  channel?: string;
  /**
   * With `channel`: the route that renders one pushed notification as an
   * `InboxItem`. `{key}` is that key of the push's data, URL-encoded
   * (`"/notifications/{id}"`); rAPId fetches it, so nothing from the push
   * reaches the page as markup.
   */
  itemAction?: string;
  /** The mark-as-read route (POST, `{id}` replaced); see `InboxItemProps.action`. */
  action?: string;
  /**
   * The mark-all-read route (POST). With rAPId the reply replaces the
   * list's rows (`data-target="#<id>-feed-list"`): answer with every row,
   * read. Without an action the button needs the script and fires
   * `inbox:read` with `all: true`.
   */
  markAllAction?: string;
  /**
   * The "Mark all as read" button in the head. `false` leaves it out
   * (`markAllAction` is then unused), for a list whose items are done one
   * by one. The rows' own buttons are `InboxEntry.markRead`. @default true
   */
  markAll?: boolean;
  /** The CSRF token for every form. */
  csrfToken?: string;
  /** The CSRF field's name. @default "_csrf" */
  csrfField?: string;
  /** Whether the inbox opens from a bell or sits in the page, see {@link InboxPanel}. @default "popover" */
  panel?: InboxPanel;
  /** Popover: render it open. */
  open?: boolean;
  /** Popover: which edge of the bell the panel lines up with. @default "end" */
  align?: "start" | "center" | "end";
  /**
   * Popover: where the bell goes without the script — the notifications
   * page. Without it a page with no script shows the panel in the flow.
   */
  href?: string;
  /** The Unread / All tabs. @default true */
  tabs?: boolean;
  /** The tab the server renders. @default "unread" (`"all"` without tabs) */
  view?: InboxView;
  /**
   * The tabs' links, for a page without the script (with it they filter
   * in place). Build them with `withQuery(view.path, view.query, { inbox })`
   * to keep the page's other query keys. @default `?inbox=unread` / `?inbox=all`
   */
  viewHrefs?: Partial<Record<InboxView, string>>;
  /** Counts above this show as `<max>+`. @default 99 */
  max?: number;
  /** Shown when the tab has no rows, in place of the built-in empty states. */
  empty?: Html;
  /** Under the list: a "View all" link. */
  footer?: Html;
  /** Built-in text, any subset replaced (see {@link InboxLabels}). */
  labels?: Partial<InboxLabels>;
  /** The bell's words (its `unread` name, "Notifications, {n} unread"); its `name` defaults to `labels.name`. */
  bellLabels?: Partial<NotificationBellLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A notification inbox: the bell, the live feed and the list as one
 * pattern. The bell (`NotificationBell`) opens a floating panel
 * (`Popover`), or the panel sits in the page. Unread / All tabs filter the
 * rows; each row is a link (`InboxItem`), an unread one bold with a dot and
 * a mark-as-read form beside it; "Mark all as read" is a form too. With a
 * `channel` a pushed notification arrives through `LiveFeed`, slides in at
 * the top, rings the bell and rolls every count.
 *
 * Plain HTML first: the tabs are links to `?inbox=unread|all` the server
 * renders (CSS does the filtering), the forms post and redirect, and the
 * bell is a link to `href`. inbox.js filters in place, marks rows read as
 * the request leaves (a row folds out of the Unread tab and focus moves to
 * the next one), puts it back if the request fails, and keeps the bell, its
 * name and the Unread tab's count in step. It fires `inbox:read`
 * (cancelable, `detail: { ids, all }`) before marking and `inbox:count`
 * (`detail: { unread }`) after any change. Never put an Inbox inside a form.
 */
export function Inbox(props: InboxProps): Html {
  const l = resolveLabels(INBOX_LABELS, props.labels);
  const tabs = props.tabs !== false;
  const view: InboxView = tabs ? props.view ?? "unread" : "all";
  const unread = Math.max(0, props.unread ?? props.items.filter((item) => item.unread).length);
  const max = props.max ?? 99;
  const listId = `${props.id}-feed-list`;
  const popover = (props.panel ?? "popover") === "popover";
  const itemLabels = { unread: l.unread, markRead: l.markRead };

  const rows = props.items.map((item) =>
    InboxItem({
      ...item,
      inbox: props.id,
      action: props.action,
      csrfToken: props.csrfToken,
      csrfField: props.csrfField,
      labels: itemLabels,
    })
  );

  const count = html`<span class="inbox__count" data-inbox-count>${
    RollingNumber({ id: `${props.id}-tab-count`, value: Math.min(unread, max) })
  }<span${renderAttrs({ "data-inbox-more": "", hidden: unread > max ? undefined : "" })}>+</span></span>`;
  const hrefs = { unread: "?inbox=unread", all: "?inbox=all", ...props.viewHrefs };
  const head = tabs
    ? TabLinks({
      ariaLabel: l.tabs,
      variant: "pills",
      attrs: { class: "inbox__tabs" },
      items: [
        {
          label: l.unreadTab,
          href: hrefs.unread,
          active: view === "unread",
          count,
          attrs: { "data-inbox-tab": "unread" },
        },
        { label: l.allTab, href: hrefs.all, active: view === "all", attrs: { "data-inbox-tab": "all" } },
      ],
    })
    : html`<p class="inbox__title">${l.name}</p>`;

  const allButton = (type: "submit" | "button") =>
    html`<button${
      renderAttrs({
        type,
        class: "btn btn--ghost btn--sm inbox__all-button",
        disabled: unread ? undefined : "",
        "data-inbox-all": type === "button" ? "" : undefined,
      })
    }>${Icon("listChecks", { size: 14 })}${l.markAll}</button>`;
  const markAll = props.markAll === false ? "" : props.markAllAction
    ? html`<form${
      renderAttrs({
        class: "inbox__all",
        method: "post",
        action: props.markAllAction,
        "data-action": props.markAllAction,
        "data-target": selectorOf(listId),
        "data-inbox-all": "",
      })
    }>${CsrfField({ token: props.csrfToken, name: props.csrfField })}${allButton("submit")}</form>`
    : html`<div class="inbox__all" data-inbox-script>${allButton("button")}</div>`;

  const list = props.channel
    ? LiveFeed({
      id: `${props.id}-feed`,
      channel: props.channel,
      action: props.itemAction,
      ariaLabel: l.name,
      items: rows,
    })
    : html`<div class="inbox__list" id="${listId}" data-inbox-list>${rows}</div>`;

  const anyUnread = props.items.some((item) => item.unread);
  const emptyFor = (which: InboxView, title: string, text: string, icon: "check" | "bell") => {
    const shown = view === which && (which === "unread" ? !anyUnread : props.items.length === 0);
    return html`<div${
      renderAttrs({
        class: "inbox__empty",
        "data-inbox-none": which,
        tabindex: "-1",
        hidden: shown ? undefined : "",
      })
    }>${props.empty ?? Empty({ variant: "inline", icon, title, text })}</div>`;
  };
  const body = html`
    <div class="inbox__head">${head}${markAll}</div><div
      class="inbox__scroll">${list}${tabs
        ? emptyFor("unread", l.emptyUnread, l.emptyUnreadText, "check")
        : ""}${emptyFor("all", l.emptyAll, l.emptyAllText, "bell")}</div>${props.footer
        ? html`<div class="inbox__footer">${props.footer}</div>`
        : ""}
  `;

  const rootAttrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-inbox": "",
    "data-view": view,
    "data-unread": String(unread),
    "data-max": String(max),
  });
  if (!popover) {
    return html`<section${
      classAttrs("inbox inbox--inline", mergeAttrs(rootAttrs, { "aria-label": l.name }))
    }>${body}</section>`;
  }

  const bellLabels = { name: l.name, ...props.bellLabels };
  const trigger = html`<button${
    renderAttrs({
      type: "button",
      class: "btn btn--ghost btn--icon inbox__trigger",
      "data-popover-trigger": "",
      "aria-haspopup": "dialog",
      "aria-expanded": props.open ? "true" : "false",
      "aria-controls": `${props.id}-panel`,
    })
  }>${NotificationBell({ id: `${props.id}-bell`, count: unread, max, bare: true, labels: bellLabels })}</button>`;
  const fallback = props.href
    ? NotificationBell({
      count: unread,
      max,
      href: props.href,
      announce: false,
      labels: bellLabels,
      attrs: { class: "inbox__fallback" },
    })
    : "";
  return html`<div${classAttrs("inbox inbox--popover", rootAttrs)}>${fallback}${
    Popover({
      id: `${props.id}-panel`,
      align: props.align ?? "end",
      open: props.open,
      ariaLabel: l.name,
      trigger,
      content: body,
      panelAttrs: { class: "inbox__panel", "data-noscript-open": props.href ? undefined : "" },
    })
  }</div>`;
}
