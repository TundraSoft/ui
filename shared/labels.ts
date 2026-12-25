import type { Attrs } from "./attrs.ts";

/**
 * Built-in text, one contract for every component.
 *
 * A component that prints words of its own (a "Close" button, "No
 * matches.", "3 rows selected") takes `labels?: Partial<XLabels>`: the
 * exported `XLabels` type lists every string, English is the default, and
 * any subset can be replaced. Text a script inserts later travels in the
 * markup as `data-label-*` attributes ({@link labelAttrs}), so the script
 * holds no wording of its own.
 *
 * `label` stays what it always was — the visible label of a control — and
 * `ariaLabel` is the accessible name when nothing visible names it.
 * Neither is part of `labels`.
 */

/**
 * The strings a component shows: its defaults with every override on top,
 * later arguments winning. `undefined` entries are skipped, so a label
 * that depends on another prop can be passed straight in, before or after
 * `props.labels`.
 */
export function resolveLabels<L extends Record<string, unknown>>(
  defaults: L,
  ...overrides: (Partial<L> | undefined)[]
): L {
  const out: Record<string, unknown> = { ...defaults };
  for (const override of overrides) {
    if (!override) continue;
    for (const [key, value] of Object.entries(override)) if (value !== undefined) out[key] = value;
  }
  return out as L;
}

/**
 * A label with its `{placeholders}` filled:
 * `fillLabel("Remove {name}", { name })`. Every occurrence is filled, a
 * value is taken literally (a `$` in a file name means nothing), and a
 * `{key}` that `values` does not hold, or holds as `undefined`, stays as
 * written. The scripts' twin is `uiFormat.fill`. The result is a plain
 * string: interpolate it like any other, and it is escaped.
 */
export function fillLabel(text: string, values: Record<string, string | number | undefined>): string {
  return text.replace(/\{(\w+)\}/g, (all, key: string) => {
    const value = Object.hasOwn(values, key) ? values[key] : undefined;
    return value === undefined ? all : String(value);
  });
}

/**
 * `data-label-*` attributes for the strings a component's script shows:
 * `labelAttrs({ failed: l.failed, removeFile: l.removeFile })` →
 * `data-label-failed`, `data-label-remove-file`. The script reads them and
 * falls back to English only for hand-written markup that left them out.
 */
export function labelAttrs(labels: Record<string, string | undefined>): Attrs {
  const out: Attrs = {};
  for (const [key, value] of Object.entries(labels)) {
    out[`data-label-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`] = value;
  }
  return out;
}

/**
 * A component with different default labels — the way to translate the
 * library once for a language instead of at every call site:
 *
 * ```ts
 * const DataTableDe = withLabels(DataTable, { clear: "Auswahl aufheben" });
 * ```
 *
 * Labels passed at a call site still win. The result is a plain function
 * with the component's own props, so it composes like the original; keep
 * one wrapped set per language (templates are pure, so nothing here is
 * global state and two requests in different languages never meet).
 */
export function withLabels<P extends { labels?: object }, R>(
  component: (props: P) => R,
  labels: NonNullable<P["labels"]>,
): (props: P) => R {
  return (props) => component({ ...props, labels: { ...labels, ...props.labels } });
}

/**
 * The English month names, January first: the one list behind the default
 * `months` of every component that prints a month (`DatePicker`,
 * `MonthPicker`, `Calendar`). A component's own `labels.months` replaces
 * it; scripts hold no copy (they read the names from the markup).
 */
export const MONTH_NAMES: string[] = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** The English short month names, January first: the default `monthsShort` of `DatePicker` and `MonthPicker`. */
export const MONTH_NAMES_SHORT: string[] = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
