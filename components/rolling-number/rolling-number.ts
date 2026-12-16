import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { inline } from "../../shared/inline.ts";

export type RollingNumberProps = {
  id?: string;
  /** The number. What the markup prints is this, formatted. */
  value: number;
  /**
   * How it is printed, as `Intl.NumberFormat` options (the script formats
   * new values with the same options, in `<html lang>`). @default grouping, no fraction digits
   */
  format?: Intl.NumberFormatOptions;
  /** The locale the server formats in. @default "en" */
  locale?: string;
  /**
   * Follow a live channel: a `rapid:push` on it whose data carries `key`
   * (default `"value"`) as a number sets the new value.
   */
  channel?: string;
  /** With `channel`: the field of the push's data that holds the number. @default "value" */
  key?: string;
  attrs?: Attrs;
};

/**
 * A number whose digits roll to a new value instead of snapping: each
 * changed digit turns over in its own column, up when the number grows,
 * down when it shrinks. It changes when its `data-value` attribute does,
 * when `uiRolling.set(el, n)` is called, when a push arrives on its
 * `channel`, or when a swap replaces it with one of the same `id` (it rolls
 * from the value the old one showed). Screen readers read the plain
 * number; the columns are decoration. Without the script, or under
 * reduced motion, the number simply changes. Put one inside a `Badge` to
 * roll a count.
 */
export function RollingNumber(props: RollingNumberProps): Html {
  const text = new Intl.NumberFormat(props.locale ?? "en", props.format ?? { maximumFractionDigits: 0 })
    .format(props.value);
  return inline(html`
    <span ${classAttrs(
      "rolling-number",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-rolling-number": "",
        "data-value": String(props.value),
        "data-format": props.format ? JSON.stringify(props.format) : undefined,
        "data-live-channel": props.channel,
        "data-live-key": props.channel ? props.key ?? "value" : undefined,
      }),
    )}>${text}</span>
  `);
}
