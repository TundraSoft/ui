import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

/**
 * Where an item stands in a sequence: done, the current step, or still to
 * come. The marker draws it, and screen readers hear it (sr-only words
 * before the title; the current step is `aria-current="step"`).
 */
export type TimelineStatus = "done" | "current" | "pending";

/** The words a `Timeline` says of its own: an item's status, read before its title. */
export type TimelineLabels = {
  /** @default "Done:" */
  done: string;
  /** @default "Current step:" */
  current: string;
  /** @default "Upcoming:" */
  pending: string;
};

/** English defaults of {@link TimelineLabels}. */
export const TIMELINE_LABELS: TimelineLabels = { done: "Done:", current: "Current step:", pending: "Upcoming:" };

/** A marker's colour, over what `status` would give it. */
export type TimelineTone = "neutral" | "success" | "warning" | "danger" | "info" | "accent";

export type TimelineItem = {
  title: string | Html;
  meta?: string | Html;
  /** A line or two under the title — what happened, what happens next. */
  text?: string | Html;
  /**
   * The item's place in a sequence (a status timeline). Leave it unset in an
   * activity feed: the item then reads as plain history, with no status words.
   */
  status?: TimelineStatus;
  /** The marker's glyph (12–14px), over the status's own (a check when done). */
  icon?: Html;
  /**
   * The marker's colour only, over the status's: the status still decides
   * the glyph and what a screen reader hears.
   */
  tone?: TimelineTone;
  /** Attributes on this item's `<li>` (a class merges). */
  attrs?: Attrs;
};

export type TimelineProps = {
  id?: string;
  items: TimelineItem[];
  /** Built-in text, any subset replaced (see {@link TimelineLabels}). */
  labels?: Partial<TimelineLabels>;
  /** Attributes on the `<ol>` (a class merges). */
  attrs?: Attrs;
};

/**
 * A vertical list of events or steps: a marker on a rail, a title, a meta
 * line and an optional text. `status` drives the marker's look (and what
 * a screen reader hears); `tone` only recolours it.
 */
export function Timeline(props: TimelineProps): Html {
  const l = resolveLabels(TIMELINE_LABELS, props.labels);
  return html`
    <ol ${classAttrs("timeline", mergeAttrs(props.attrs, { id: props.id }))}>${props.items.map((item) => {
      const status = item.status ?? "pending";
      const glyph = item.icon ?? (status === "done" ? Icon("check", { size: 12 }) : "");
      return html`
        <li
          ${classAttrs(
            cx("timeline__item", `timeline__item--${status}`, item.tone && `timeline__item--${item.tone}`),
            mergeAttrs(item.attrs, { "aria-current": item.status === "current" ? "step" : undefined }),
          )}><span class="timeline__rail"><span class="timeline__marker">${glyph}</span><span class="timeline__line"></span></span><span class="timeline__body"><span class="timeline__title">${item
              .status
            ? html`<span class="sr-only">${l[item.status]} </span>`
            : ""}${item.title}</span>${item.meta
            ? html`<span class="timeline__meta">${item.meta}</span>`
            : ""}${item.text ? html`<span class="timeline__text">${item.text}</span>` : ""}</span></li>
      `;
    })}</ol>
  `;
}
