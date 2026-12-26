import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button } from "../button/button.ts";

/**
 * `auto`: a push becomes an item at once, unless the reader has scrolled
 * away from the edge items arrive at — then it waits behind the "Show N
 * new" button. `manual`: every push waits behind the button.
 */
export type LiveFeedMode = "auto" | "manual";

/** Where new items go: on top (newest first) or at the end (a log, a chat). */
export type LiveFeedInsert = "prepend" | "append";

/** The feed's own words; `{n}` is replaced by a count. */
export type LiveFeedLabels = {
  /** The button that reveals the items that are waiting (live-feed.js). @default "Show {n} new" */
  show: string;
  /** What a screen reader hears while items collect behind the button (live-feed.js). @default "New items waiting: {n}" */
  pending: string;
  /** The log's accessible name when neither `ariaLabel` nor `labelledBy` gives one. @default "Live updates" */
  name: string;
};

/** English defaults of {@link LiveFeedLabels}. */
export const LIVE_FEED_LABELS: LiveFeedLabels = {
  show: "Show {n} new",
  pending: "New items waiting: {n}",
  name: "Live updates",
};

/** Which key of a push's data fills each part of a `LiveFeedItem` used as a template. */
export type LiveFeedFields = {
  /** The key whose value becomes the title's text. */
  title?: string;
  /** The key for the second line. */
  text?: string;
  /** The key for the time as shown. */
  time?: string;
  /** The key for the `<time datetime>` attribute. */
  datetime?: string;
  /** The key for the title link's `href` (http(s) URLs only). */
  href?: string;
};

export type LiveFeedItemProps = {
  /** The item's first line. */
  title?: string | Html;
  /** A second line. */
  text?: string | Html;
  /** When it happened, as shown ("2 min ago", "14:02"). */
  time?: string;
  /** The same moment, machine-readable (`<time datetime>`). */
  datetime?: string;
  /** Makes the title a link. */
  href?: string;
  /** Before the text: an avatar, an icon. */
  lead?: Html;
  /**
   * Marks the parts a push fills, for an item passed as `LiveFeed`'s
   * `template`: `true` reads `title`, `text`, `time`, `datetime` and
   * `href` from the push's data, an object names other keys. The title is
   * then an `<a>` that is only a link once a push supplies an http(s) URL.
   */
  fields?: true | LiveFeedFields;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

const FIELDS: Required<LiveFeedFields> = {
  title: "title",
  text: "text",
  time: "time",
  datetime: "datetime",
  href: "href",
};

/**
 * One row of a `LiveFeed`: a lead, a title, a line of text and a time.
 *
 * Use it for the items the page renders, for the fragment an `action`
 * route answers with, and — with `fields` — as the feed's `template`,
 * where each part carries the `data-field` hook live-feed.js fills from a
 * push. A feed takes any element as an item; this is the ready-made one.
 */
export function LiveFeedItem(props: LiveFeedItemProps = {}): Html {
  const fields: LiveFeedFields = props.fields === true ? FIELDS : props.fields ?? {};
  const templated = props.fields !== undefined;
  const title = templated
    ? html`<a${renderAttrs({ href: props.href, "data-field": fields.title, "data-field-href": fields.href })}>${
      props.title ?? ""
    }</a>`
    : props.href
    ? html`<a${renderAttrs({ href: props.href })}>${props.title ?? ""}</a>`
    : props.title ?? "";
  const text = templated || props.text !== undefined
    ? html`
      <p class="live-feed__text" ${renderAttrs({ "data-field": fields.text })}>${props.text ?? ""}</p>
    `
    : "";
  const time = templated || props.time !== undefined
    ? html`
      <time class="live-feed__time" ${renderAttrs({
        datetime: props.datetime,
        "data-field": fields.time,
        "data-field-datetime": fields.datetime,
      })}>${props.time ?? ""}</time>
    `
    : "";
  return html`<div${classAttrs("live-feed__item", mergeAttrs(props.attrs, { "data-live-feed-item": "" }))}>${
    props.lead ? html`<span class="live-feed__lead">${props.lead}</span>` : ""
  }<div class="live-feed__body"><p class="live-feed__title">${title}</p>${text}</div>${time}</div>`;
}

export type LiveFeedProps = {
  /** Required: the log is `<id>-list` (the swap target in `action` mode), the button `<id>-new`. */
  id: string;
  /** The rAPId channel (`app.channel(name)`) whose pushes become items. */
  channel: string;
  /** Names the feed for assistive technology. @default `labels.name` ("Live updates") */
  ariaLabel?: string;
  /** The id of a visible heading that names the feed, instead of `ariaLabel`. */
  labelledBy?: string;
  /** The items the page starts with, in display order; each is one element. */
  items?: Html[];
  /**
   * A route that renders one item. For every push live-feed.js asks rAPId
   * to fetch it and insert the fragment (`window.rapid.swap`, one at a
   * time). `{key}` in the URL is replaced by that key of the push's data,
   * URL-encoded: `"/activity/{id}"`. The server renders the item, so
   * nothing from the push reaches the page as markup.
   */
  action?: string;
  /**
   * One item, cloned for every push and filled from its data: an element
   * with `data-field="key"` gets `data.key` as text — pass
   * `LiveFeedItem({ fields: true })`, or markup of your own. Used when
   * there is no `action`, or no rAPId runtime to fetch it.
   */
  template?: Html;
  /** Whether a push shows at once or waits behind the button; see {@link LiveFeedMode}. @default "auto" */
  mode?: LiveFeedMode;
  /** `prepend` puts new items on top, `append` at the end. @default "prepend" */
  insert?: LiveFeedInsert;
  /** The most items kept; the oldest leave first. */
  max?: number;
  /** Shown while the feed has no items. */
  empty?: Html;
  /** Cap the feed's height (`--live-feed-max-height`) and scroll the items inside it. */
  scroll?: boolean;
  /** The button and announcement text and the default name, any subset replaced (see {@link LiveFeedLabels}). */
  labels?: Partial<LiveFeedLabels>;
  /** Extra attributes on the root (a `class` is merged). */
  attrs?: Attrs;
};

/**
 * A list that grows as the server pushes: new items from rAPId's
 * `rapid:push` event for one `channel`.
 *
 * The items sit in a `role="log"`: a live region for a list that gets
 * new entries in order and may drop old ones, so each arrival is read
 * out politely and nothing has to manage focus. (`role="feed"` is the
 * other candidate; it is for long article streams a reader pages through,
 * needs every item to be a focusable `article` with its position in the
 * set, and is silent about arrivals.)
 *
 * A push becomes an item in one of two ways, neither of which puts push
 * data into the page as markup: `action` (rAPId fetches a fragment the
 * server renders) or `template` (a clone of a `<template>` the server
 * rendered, filled as text). In `manual` mode, and in `auto` mode while
 * the reader has scrolled away from the edge items arrive at, pushes
 * collect behind a "Show N new" button instead of moving the page; the
 * button reveals them and moves focus to the first. `max` drops the
 * oldest. `live-feed:push` (cancelable, `detail: { channel, data }`)
 * bubbles before a push is taken, `live-feed:add` (`detail: { count }`)
 * after items land. The component subscribes through
 * `window.rapid.live.connect(channel)` when the live bridge is loaded and
 * never opens a socket; without a script the feed is the list the server
 * rendered.
 */
export function LiveFeed(props: LiveFeedProps): Html {
  const labels = resolveLabels(LIVE_FEED_LABELS, props.labels, { name: props.ariaLabel });
  const insert = props.insert ?? "prepend";
  const items = props.items ?? [];
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-live-feed": "",
    "data-live-channel": props.channel,
    "data-live-feed-mode": props.mode ?? "auto",
    "data-live-feed-insert": insert,
    "data-live-feed-max": props.max ? String(props.max) : undefined,
    "data-live-feed-action": props.action,
    ...labelAttrs({ show: labels.show, pending: labels.pending }),
  });
  // Rendered hidden: only live-feed.js has anything to show in it.
  const slot = html`<div class="live-feed__slot">${
    Button({
      id: `${props.id}-new`,
      label: html`<span data-live-feed-count></span>`,
      size: "sm",
      variant: "accent",
      attrs: { class: "live-feed__new", "data-live-feed-show": "", hidden: "" },
    })
  }</div>`;
  const list = html`
    <div class="live-feed__list" ${renderAttrs({
      id: `${props.id}-list`,
      role: "log",
      "aria-label": props.labelledBy ? undefined : labels.name,
      "aria-labelledby": props.labelledBy,
      "aria-relevant": "additions",
      "data-live-feed-list": "",
      // A push fetched in the background is not the page loading (LoadingBar skips it).
      "data-loading-bar-ignore": "",
      tabindex: props.scroll ? "0" : undefined,
    })}>${items}</div>
  `;
  const empty = props.empty
    ? html`<div class="live-feed__empty" data-live-feed-empty${
      renderAttrs({ hidden: items.length ? "" : undefined })
    }>${props.empty}</div>`
    : "";
  const template = props.template ? html`<template data-live-feed-template>${props.template}</template>` : "";
  return html`<div${
    classAttrs("live-feed", attrs, insert === "append" && "live-feed--append", props.scroll && "live-feed--scroll")
  }>${insert === "append" ? "" : slot}${list}${empty}${insert === "append" ? slot : ""}${template}</div>`;
}
