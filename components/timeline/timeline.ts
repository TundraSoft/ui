import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { IconSlot, Tone } from "../../shared/vocabulary.ts";

/**
 * Where an item stands in a sequence: done, the current step, or still to
 * come. The marker draws it, and screen readers hear it (sr-only words
 * before the title; the current step is `aria-current="step"`).
 */
export type TimelineStatus = "done" | "current" | "pending";

/** The words a `Timeline` says of its own: an item's status, read before its title. */
export type TimelineLabels = {
  /** Read before the title of a `done` item. @default "Done:" */
  done: string;
  /** Read before the title of the `current` item. @default "Current step:" */
  current: string;
  /** Read before the title of a `pending` item. @default "Upcoming:" */
  pending: string;
};

/** English defaults of {@link TimelineLabels}. */
export const TIMELINE_LABELS: TimelineLabels = { done: "Done:", current: "Current step:", pending: "Upcoming:" };

/** A marker's colour, over what `status` would give it. */
export type TimelineTone = Tone;

export type TimelineItem = {
  /** The item's heading. */
  title: string | Html;
  /** A short line under the title, such as a time or an author. */
  meta?: string | Html;
  /** A line or two under the title — what happened, what happens next. */
  text?: string | Html;
  /**
   * The item's place in a sequence (a status timeline). Leave it unset in an
   * activity feed: the item then reads as plain history, a solid neutral
   * marker and no status words. A step that is not done yet is `"pending"`.
   */
  status?: TimelineStatus;
  /** The marker's glyph, over the status's own (a check when done): a kit icon by name, or markup (12–14px). */
  icon?: IconSlot;
  /**
   * The marker's colour only, over the status's: the status still decides
   * the glyph and what a screen reader hears.
   */
  tone?: TimelineTone;
  /** Attributes on this item's `<li>` (a class merges). */
  attrs?: Attrs;
};

export type TimelineProps = {
  /** The list's id. */
  id?: string;
  /** The events or steps, in the order shown. */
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
      const glyph = item.icon ? iconOf(item.icon, 12) : item.status === "done" ? Icon("check", { size: 12 }) : "";
      return html`
        <li
          ${classAttrs(
            cx(
              "timeline__item",
              item.status && `timeline__item--${item.status}`,
              item.tone && `timeline__item--${item.tone}`,
            ),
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
