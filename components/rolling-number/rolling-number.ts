import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { inline } from "../../shared/inline.ts";

/**
 * How a changed number moves. `"roll"`: each changed digit turns to its
 * new value. `"odometer"`: every column turns as far as the number
 * really travelled, like a meter's wheels — the ones spin laps while
 * the thousands tick once.
 */
export type RollingNumberEffect = "roll" | "odometer";

export type RollingNumberProps = {
  /** The element's id: a swap that brings in a number with the same id rolls from the value shown before. */
  id?: string;
  /** The number. What the markup prints is this, formatted. */
  value: number;
  /**
   * How it is printed, as `Intl.NumberFormat` options (the script formats
   * new values with the same options and locale). @default grouping, no fraction digits
   */
  format?: Intl.NumberFormatOptions;
  /**
   * The locale it is formatted in, on the server and (as `data-locale`,
   * always written) by the script, so a new value reads like the one it
   * replaces. @default "en"
   */
  locale?: string;
  /**
   * Follow a live channel: a `rapid:push` on it whose data carries `key`
   * (default `"value"`) as a number sets the new value.
   */
  channel?: string;
  /** With `channel`: the field of the push's data that holds the number. @default "value" */
  key?: string;
  /** How a changed number moves; see {@link RollingNumberEffect}. @default "roll" */
  effect?: RollingNumberEffect;
  /** Extra attributes on the number's `<span>`; a `class` merges, and the component's own attributes win. */
  attrs?: Attrs;
};

/**
 * A number whose digits roll to a new value instead of snapping: each
 * changed digit turns over in its own column, up when the number grows,
 * down when it shrinks. It changes when its `data-value` attribute does,
 * when `uiRollingNumber.set(el, n)` is called, when a push arrives on its
 * `channel`, or when a swap replaces it with one of the same `id` (it rolls
 * from the value the old one showed). Screen readers read the plain
 * number; the columns are decoration. Without the script, or under
 * reduced motion, the number simply changes. Put one inside a `Badge` to
 * roll a count. `effect: "odometer"` turns every column by the distance
 * the number travelled instead (1,280 → 1,337: the ones spin laps, the
 * tens five steps, the hundreds one).
 */
export function RollingNumber(props: RollingNumberProps): Html {
  const locale = props.locale ?? "en";
  const text = new Intl.NumberFormat(locale, props.format ?? { maximumFractionDigits: 0 })
    .format(props.value);
  return inline(html`
    <span ${classAttrs(
      props.effect === "odometer" ? "rolling-number rolling-number--odometer" : "rolling-number",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-rolling-number": "",
        "data-value": String(props.value),
        "data-format": props.format ? JSON.stringify(props.format) : undefined,
        "data-locale": locale,
        "data-live-channel": props.channel,
        "data-live-key": props.channel ? props.key ?? "value" : undefined,
        "data-rolling-effect": props.effect === "odometer" ? "odometer" : undefined,
      }),
    )}>${text}</span>
  `);
}
