import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { tipAttrs } from "../tooltip/tooltip.ts";

/** The text `UptimeBar` prints of its own. */
export type UptimeBarLabels = {
  /** The bar list's accessible name when there is no `ariaLabel`; `{n}` is the number of days. @default "Uptime over the last {n} days" */
  list: string;
};

/** English defaults of `UptimeBarLabels`. */
export const UPTIME_BAR_LABELS: UptimeBarLabels = { list: "Uptime over the last {n} days" };

/** A day's state: up (`success`), degraded (`warning`), down (`danger`), or no data (`neutral`). */
export type UptimeTone = "success" | "warning" | "danger" | "neutral";

/** Where a day's text shows while it is hovered or focused. */
export type UptimeDetail = "slot" | "tip";

export type UptimeDay = {
  /**
   * The day in words, read by a screen reader for its bar:
   * "29 days ago · Slower answers for 22 minutes". Also the hover text
   * when there is no `text`.
   */
  label: string;
  /** @default "success" */
  tone?: UptimeTone;
  /** Shorter hover text, when the label is long. */
  text?: string;
};

export type UptimeBarProps = {
  /** Required: the detail slot is `<id>-detail`. */
  id: string;
  /** Oldest first, one bar each (90 for a quarter). */
  days: UptimeDay[];
  /** Visible name above the bars ("API"). */
  title?: string | Html;
  /** Beside the title: "99.98% uptime". */
  summary?: string | Html;
  /** The list's accessible name. @default `labels.list` */
  ariaLabel?: string;
  /** Captions under the first and last bar: "90 days ago", "Today". */
  start?: string;
  end?: string;
  /** The start caption on a phone, where only the newest half of the bars shows ("45 days ago"). */
  phoneStart?: string;
  /**
   * Where a hovered or focused day's text goes: `"slot"` (default) — the
   * line under the bars (`<id>-detail`, holding `idle` until then); `"tip"`
   * — the kit's tooltip on the bar.
   */
  detail?: UptimeDetail;
  /** What the detail line says while no day is picked. */
  idle?: string;
  /**
   * `false` keeps the bars still: no rise when a list below the fold comes
   * into view, no incident rings (`data-uptime-still`). @default true
   */
  entrance?: boolean;
  /** Built-in text; see `UptimeBarLabels`. */
  labels?: Partial<UptimeBarLabels>;
  attrs?: Attrs;
};

/**
 * One bar per day for a status page: incident days in the warning or
 * danger colour, each bar's day in words for a screen reader. Hovering or
 * focusing a bar dims the others and shows its text in the detail line or
 * a tooltip (uptime-bar.js; the bars are one Tab stop, the arrow keys walk
 * them). Bars below the fold rise left to right the first time they come
 * into view and incident days ring twice; nothing moves under reduced
 * motion or with `entrance: false`. On a phone only the newest half shows.
 */
export function UptimeBar(props: UptimeBarProps): Html {
  const l = resolveLabels(UPTIME_BAR_LABELS, props.labels);
  const n = props.days.length;
  const older = Math.floor(n / 2);
  const tip = props.detail === "tip";
  const detailId = `${props.id}-detail`;
  const bars = props.days.map((day, i) => {
    const tone = day.tone ?? "success";
    const text = day.text ?? day.label;
    return html`<li${
      renderAttrs({
        class: cx(
          "uptime__day",
          `uptime__day--${tone}`,
          (tone === "warning" || tone === "danger") && "uptime__day--incident",
          i < older && "uptime__day--older",
        ),
        tabindex: i === n - 1 ? "0" : "-1",
        "data-uptime-text": tip ? undefined : text,
        ...(tip ? tipAttrs(text) : {}),
      })
    }><span class="sr-only">${day.label}</span></li>`;
  });
  const head = props.title || props.summary
    ? html`<div class="uptime__head">${props.title && html`<span class="uptime__title">${props.title}</span>`}${
      props.summary && html`<span class="uptime__summary">${props.summary}</span>`
    }</div>`
    : "";
  const axis = props.start || props.end
    ? html`<div class="uptime__axis" aria-hidden="true">${
      props.start &&
      html`<span class="${
        cx("uptime__start", props.phoneStart && "uptime__start--phone")
      }"><span class="uptime__start-wide">${props.start}</span>${
        props.phoneStart && html`<span class="uptime__start-phone">${props.phoneStart}</span>`
      }</span>`
    }${props.end && html`<span class="uptime__end">${props.end}</span>`}</div>`
    : "";
  const detail = tip
    ? ""
    : html`<p class="uptime__detail" id="${detailId}" aria-hidden="true" data-uptime-detail>${props.idle ?? ""}</p>`;
  return html`<div${
    classAttrs(
      "uptime",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-uptime": "",
        "data-uptime-idle": props.idle,
        "data-uptime-still": props.entrance === false ? "" : undefined,
      }),
    )
  }>${head}<ol class="uptime__bars" aria-label="${
    props.ariaLabel ?? l.list.replace("{n}", String(n))
  }">${bars}</ol>${axis}${detail}</div>`;
}
