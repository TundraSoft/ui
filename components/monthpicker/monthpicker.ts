import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { DATE_PICKER_LABELS } from "../datepicker/datepicker.ts";
import type { InputSize } from "../input/input.ts";

/** Every piece of text a `MonthPicker` renders. */
export type MonthPickerLabels = {
  /** The trigger's text while nothing is picked. @default "Pick a month" */
  placeholder: string;
  /** A range: the trigger's text for a start that is not picked yet, and the name of the first no-script field. @default "Start month" */
  start: string;
  /** A range: the same for the end. @default "End month" */
  end: string;
  /** Accessible name of the field a page without the script shows (when `ariaLabel` is not set). @default "Month" */
  field: string;
  /** Accessible name of the panel. @default "Months" */
  panel: string;
  /** The previous-year button. @default "Previous year" */
  previous: string;
  /** The next-year button. @default "Next year" */
  next: string;
  /** The hint inside the no-script field — a text box where the browser has no month input. @default "YYYY-MM" */
  format: string;
  /**
   * Reported (by monthpicker.js) for a required range with a start and no
   * end, unless `messages.incomplete` words it for this field.
   * @default "Pick an end month."
   */
  incomplete: string;
  /** Reported while a `required` picker is empty, unless `requiredMessage` words it. @default "Pick a month." */
  required: string;
  /**
   * Twelve month names, January first (the `DatePicker`'s by default):
   * the cells' accessible names and the trigger's text. Set them (or
   * `monthsShort`) and the script keeps them; left alone, it takes the
   * names from `Intl` when the page declares a language other than
   * English, and these are what an English page, or one without `Intl`,
   * shows.
   */
  months: string[];
  /** Twelve short names, January first: the cells' text, and a range's trigger. */
  monthsShort: string[];
  /** A month with its year — a cell's accessible name, the trigger's text. @default "{month} {year}" */
  month: string;
  /** Accessible name of the × that empties the field (`clearable`). @default "Clear month" */
  clear: string;
};

/** Every piece of text a `YearPicker` renders. */
export type YearPickerLabels = {
  /** The trigger's text while nothing is picked. @default "Pick a year" */
  placeholder: string;
  /** Reported while a `required` picker is empty, unless `requiredMessage` words it. @default "Pick a year." */
  required: string;
  /** Accessible name of the field a page without the script shows (when `ariaLabel` is not set). @default "Year" */
  field: string;
  /** Accessible name of the panel. @default "Years" */
  panel: string;
  /** The button that pages twelve years back. @default "Previous 12 years" */
  previous: string;
  /** The button that pages twelve years on. @default "Next 12 years" */
  next: string;
  /** The hint inside the no-script field. @default "YYYY" */
  format: string;
  /** Accessible name of the × that empties the field (`clearable`). @default "Clear year" */
  clear: string;
};

/** English defaults of {@link MonthPickerLabels}; the month names are `DATE_PICKER_LABELS`'. */
export const MONTH_PICKER_LABELS: MonthPickerLabels = {
  placeholder: "Pick a month",
  start: "Start month",
  end: "End month",
  field: "Month",
  panel: "Months",
  previous: "Previous year",
  next: "Next year",
  format: "YYYY-MM",
  incomplete: "Pick an end month.",
  required: "Pick a month.",
  months: DATE_PICKER_LABELS.months,
  monthsShort: DATE_PICKER_LABELS.monthsShort,
  month: "{month} {year}",
  clear: "Clear month",
};

/** English defaults of {@link YearPickerLabels}. */
export const YEAR_PICKER_LABELS: YearPickerLabels = {
  placeholder: "Pick a year",
  required: "Pick a year.",
  field: "Year",
  panel: "Years",
  previous: "Previous 12 years",
  next: "Next 12 years",
  format: "YYYY",
  clear: "Clear year",
};

/** The props `MonthPicker` and `YearPicker` share. */
export type PeriodPickerProps = {
  /**
   * Required: goes on the root; the trigger, the value field and the
   * panel derive theirs from it (`<id>-trigger`, `<id>-value`,
   * `<id>-panel`, `<id>-heading`).
   */
  id: string;
  /** The field that posts the value. */
  name: string;
  /** Render the panel open. */
  open?: boolean;
  /** Which edge of the trigger the floating panel aligns to. */
  align?: "start" | "end";
  /**
   * Render the panel in normal flow instead of floating below the
   * trigger. An inline panel is page content: a pick, Escape or a click
   * elsewhere leaves it open (the trigger still toggles it).
   */
  inline?: boolean;
  /** Disable the trigger, the field and every cell. */
  disabled?: boolean;
  /** The trigger's height and type, as `Input({ size })`. @default "md" */
  size?: InputSize;
  /**
   * A × beside the value while there is one: it empties the field (and a
   * range's end), fires `change` and returns focus to the trigger. Hidden
   * without the script (the native field is the control then). @default false
   */
  clearable?: boolean;
  /**
   * A value must be picked. The native field carries `required`, so a
   * page without the script enforces it; enhanced, the field stays in
   * the page (hidden by CSS) and reports through the trigger —
   * `Form({ validate: true })` shows the message in the field's error
   * slot, a plain form blocks the submit and shows it the same way. The
   * server must check it either way.
   */
  required?: boolean;
  /** This field's wording while nothing is picked. @default `labels.required` */
  requiredMessage?: string;
  /**
   * The value shows and posts but cannot be changed: the panel does not
   * open (an `inline` one takes no pick) and there is no clear button.
   * Not a disabled look, and a screen reader hears "read-only".
   */
  readonly?: boolean;
  /** Paint the error state on the trigger (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the control (a `FormField`'s help or error) → the trigger's `aria-describedby` (and the no-script fields'). */
  describedBy?: string;
  /**
   * Id of the visible label that names the picker (a FormField passes it):
   * the trigger's `aria-labelledby`, the value shown following it, and
   * that of the native field a page without the script shows.
   */
  labelledBy?: string;
  /**
   * Accessible name for the control when no visible text names it (a
   * filter in a toolbar): the root becomes a named group and the
   * no-script field takes the same name. Wins over `labelledBy`.
   */
  ariaLabel?: string;
  /** Extra attributes for the root (a caller's `class` is merged). */
  attrs?: Attrs;
};

/** Messages for a MonthPicker's rules besides `required` (`requiredMessage`). */
export type MonthPickerMessages = {
  /** A required range with a start and no end. @default `labels.incomplete` */
  incomplete?: string;
  /** A month before `min` (on a required field, which the browser checks). */
  min?: string;
  /** A month after `max`. */
  max?: string;
};

export type MonthPickerProps = PeriodPickerProps & {
  /** The picked month, ISO `YYYY-MM` (a range: its start). Anything else renders empty. */
  value?: string;
  /** A range's end, ISO `YYYY-MM`. */
  valueEnd?: string;
  /**
   * Pick a start and an end month: the first pick is the start, the next
   * one on or after it the end. Posts `name` and `<name>_end`.
   */
  range?: boolean;
  /** Earliest month accepted, ISO `YYYY-MM`; earlier cells are disabled. */
  min?: string;
  /** Latest month accepted, ISO `YYYY-MM`. */
  max?: string;
  /** The current month, ISO `YYYY-MM` (a full date works too); defaults to the clock. Pass it wherever the markup must not change from day to day. */
  today?: string;
  /** The year shown; defaults to the value's, else today's. */
  year?: number;
  /** Messages for the picker's other rules (see {@link MonthPickerMessages}). */
  messages?: MonthPickerMessages;
  /**
   * Built-in text, any subset replaced (see {@link MonthPickerLabels});
   * `months` / `monthsShort` / `month` also stop the script from
   * localising the names.
   */
  labels?: Partial<MonthPickerLabels>;
};

export type YearPickerProps = PeriodPickerProps & {
  /** The picked year, `YYYY`. Anything else renders empty. */
  value?: string | number;
  /** Earliest year accepted; earlier cells are disabled. */
  min?: string | number;
  /** Latest year accepted. */
  max?: string | number;
  /** The current year; defaults to the clock. Pass it wherever the markup must not change from day to day. */
  today?: string | number;
  /** A year on the page of twelve that is shown; defaults to the value, else today. */
  year?: number;
  /** Built-in text, any subset replaced (see {@link YearPickerLabels}). */
  labels?: Partial<YearPickerLabels>;
};

const pad = (n: number, length = 2) => String(n).padStart(length, "0");
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;
/** `"2026-09"` (or a longer ISO date) → `"2026-09"`; anything else → undefined. */
const monthOf = (value?: string) => (value && MONTH_RE.test(value.slice(0, 7)) ? value.slice(0, 7) : undefined);
/** `2026` / `"2026"` → `"2026"`; anything that is not a year from 1 to 9999 → undefined. */
const yearOf = (value?: string | number) => {
  const text = value === undefined ? "" : String(value).trim();
  return /^\d{1,4}$/.test(text) && Number(text) >= 1 ? pad(Number(text), 4) : undefined;
};

/**
 * `"2026-09"` → `"September 2026"` (pass `names` for another language, or
 * the short names, and `pattern` — `labels.month` — for another order);
 * `""` for anything else.
 */
export function formatMonth(
  value?: string,
  names: string[] = MONTH_PICKER_LABELS.months,
  pattern: string = MONTH_PICKER_LABELS.month,
): string {
  const m = value ? MONTH_RE.exec(value) : null;
  return m ? fillLabel(pattern, { month: names[Number(m[2]) - 1] ?? "?", year: m[1] }) : "";
}

type Cell = {
  value: string;
  text: string;
  /** Accessible name, where the text alone is not one ("Sep" → "September 2026"). */
  label?: string;
  selected: boolean;
  between: boolean;
  current: boolean;
  disabled: boolean;
};

type Shell = {
  unit: "month" | "year";
  props: PeriodPickerProps;
  cells: Cell[];
  /** The page shown, as the script counts it: the year (months), the page's first year (years). */
  view: number;
  heading: string;
  triggerText: string;
  labels: { placeholder: string; panel: string; previous: string; next: string; clear: string };
  /** Something is picked (the clear button shows). */
  hasValue: boolean;
  /** The page before / after holds nothing pickable. */
  noPrevious: boolean;
  noNext: boolean;
  fields: Html;
  rootAttrs: Attrs;
  multi?: boolean;
};

const COLUMNS = 3;

/** The label that names the picker, unless `ariaLabel` does. */
const labelOf = (props: PeriodPickerProps): string | undefined => props.ariaLabel ? undefined : props.labelledBy;

/** The markup both pickers share: the date picker's shell around a grid of twelve. */
function shell(s: Shell): Html {
  const { props } = s;
  const triggerId = `${props.id}-trigger`;
  const headingId = `${props.id}-heading`;
  const clearable = props.clearable && !props.readonly;
  // A button has no read-only state; a combobox (which a trigger that opens
  // a panel is) does, and it takes no name from its text.
  const triggerNames = [labelOf(props), labelOf(props) || props.readonly ? `${triggerId}-text` : undefined]
    .filter(Boolean).join(" ");
  // One tab stop in the grid: the pick, else the current cell, else the first that can be picked.
  const stop = s.cells.find((c) => c.selected && !c.disabled) ?? s.cells.find((c) => c.current && !c.disabled) ??
    s.cells.find((c) => !c.disabled);

  const cell = (c: Cell) =>
    html`<button${
      renderAttrs({
        type: "button",
        role: "gridcell",
        class: cx("monthpicker__cell", c.between && "monthpicker__cell--in-range"),
        "data-value": c.value,
        "aria-label": c.label,
        "aria-selected": c.selected ? "true" : "false",
        "aria-current": c.current ? "date" : undefined,
        tabindex: c === stop ? "0" : "-1",
        disabled: c.disabled ? "" : undefined,
      })
    }>${c.text}</button>`;
  const rows: Html[] = [];
  for (let i = 0; i < s.cells.length; i += COLUMNS) {
    rows.push(html`<div class="monthpicker__row" role="row">${s.cells.slice(i, i + COLUMNS).map(cell)}</div>`);
  }

  // A page with nothing to pick keeps its button focusable (aria-disabled):
  // the one that was just pressed must not drop focus when it reaches the end.
  const nav = (step: "prev" | "next", label: string, off: boolean, icon: Html) =>
    html`<button${
      renderAttrs({
        type: "button",
        class: "datepicker__nav",
        "aria-label": label,
        "data-monthpicker-nav": step,
        "aria-disabled": off && !props.disabled ? "true" : undefined,
        disabled: props.disabled ? "" : undefined,
      })
    }>${icon}</button>`;

  return html`
    <div${classAttrs(
      cx(
        "monthpicker",
        `monthpicker--${s.unit}`,
        "datepicker",
        "datepicker--client",
        props.align === "end" && "datepicker--end",
        props.inline && "datepicker--inline",
        props.open && "datepicker--open",
        props.size === "sm" && "datepicker--sm",
        props.size === "lg" && "datepicker--lg",
        clearable && "datepicker--clearable",
        props.readonly && "datepicker--readonly",
      ),
      mergeAttrs(props.attrs, {
        id: props.id,
        role: props.ariaLabel ? "group" : undefined,
        "aria-label": props.ariaLabel,
        "data-monthpicker": s.unit,
        "data-monthpicker-view": String(s.view),
        "data-monthpicker-inline": props.inline ? "" : undefined,
        "data-monthpicker-readonly": props.readonly ? "" : undefined,
        ...s.rootAttrs,
        "data-label-placeholder": s.labels.placeholder,
        "data-validate-group": props.required ? "" : undefined,
      }),
    )}>
      <button${renderAttrs({
        type: "button",
        id: triggerId,
        class: cx("datepicker__trigger", props.invalid && "datepicker__trigger--invalid"),
        disabled: props.disabled ? "" : undefined,
        "aria-expanded": props.open ? "true" : "false",
        "aria-controls": `${props.id}-panel`,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
        role: props.readonly ? "combobox" : undefined,
        "aria-readonly": props.readonly ? "true" : undefined,
        "aria-labelledby": triggerNames || undefined,
        "data-monthpicker-trigger": "",
        "data-field-control": "",
        "data-field-named": props.ariaLabel ? "" : undefined,
      })}>
        <span class="datepicker__trigger-icon">${Icon("calendar", {
          size: 15,
        })}</span><span id="${triggerId}-text" data-monthpicker-label>${s.triggerText || s.labels.placeholder}</span>
      </button>${clearable
        ? html`
          <button type="button" class="datepicker__clear" aria-label="${s.labels.clear}"
            data-monthpicker-clear${renderAttrs({
              hidden: s.hasValue && !props.disabled ? undefined : "",
              disabled: props.disabled ? "" : undefined,
            })}>${Icon("x", { size: 14 })}</button>
        `
        : ""}${s.fields}<div${renderAttrs({
          class: "datepicker__panel monthpicker__panel",
          id: `${props.id}-panel`,
          role: "group",
          "aria-label": s.labels.panel,
          "data-monthpicker-panel": "",
          hidden: props.open ? undefined : "",
        })}>
        <div class="datepicker__header">${nav(
          "prev",
          s.labels.previous,
          s.noPrevious,
          Icon("chevronLeft", { size: 14 }),
        )}<span class="datepicker__month" id="${headingId}" aria-live="polite" data-monthpicker-heading>${s
          .heading}</span>${nav("next", s.labels.next, s.noNext, Icon("chevronRight", { size: 14 }))}</div>
        <div${renderAttrs({
          class: "monthpicker__grid",
          role: "grid",
          "aria-labelledby": headingId,
          "aria-multiselectable": s.multi ? "true" : undefined,
        })}>${rows}</div>
      </div>
    </div>
  `;
}

/** The no-script field: what the form posts, and what reports for a required picker. */
function field(props: PeriodPickerProps, own: Attrs, reports: boolean): Html {
  const required = props.required;
  return html`<input${
    renderAttrs({
      class: cx("input", "datepicker__native", props.invalid && "input--invalid"),
      disabled: props.disabled ? "" : undefined,
      readonly: props.readonly ? "" : undefined,
      required: required ? "" : undefined,
      "aria-invalid": props.invalid ? "true" : undefined,
      // The one field that reports: the script leaves it in the page
      // (hidden by CSS) so the browser still checks it, and the validator
      // shows its message on the trigger.
      "data-validate-proxy": required && reports ? `#${props.id}-trigger` : undefined,
      "data-msg-required": required && reports ? props.requiredMessage : undefined,
      "aria-labelledby": labelOf(props),
      "aria-describedby": props.describedBy,
      ...own,
    })
  }>`;
}

/**
 * A month: the date picker's trigger and floating panel around a year of
 * twelve cells, with previous- and next-year buttons. The value posts as
 * ISO `YYYY-MM` under `name`; with `range`, a start and an end (`name`
 * and `<name>_end`).
 *
 * Keyboard (the grid is one tab stop): the arrow keys move through the
 * months and carry on into the year before or after, Home / End go to
 * the ends of the row (with Ctrl, of the year), PageUp / PageDown change
 * the year, Enter or Space picks, Escape closes a floating panel and
 * returns focus to the trigger.
 *
 * Progressive: the markup's field is a native `<input type="month">` —
 * what a page without the script shows and posts. Firefox and desktop
 * Safari have no month input and show a text box there, so the field
 * carries a `pattern` and a `YYYY-MM` placeholder. monthpicker.js turns
 * it into a hidden input and runs the panel; month names follow the
 * page's language (`Intl`) unless `labels` sets them. Fires
 * `monthpicker:change` (`detail: { value, valueEnd }`) on the root, and
 * `change` on the field.
 */
export function MonthPicker(props: MonthPickerProps): Html {
  const L = resolveLabels(MONTH_PICKER_LABELS, props.labels);
  // Names or their order were set: monthpicker.js keeps them whatever the page's language.
  const fixedNames = L.months !== MONTH_PICKER_LABELS.months || L.monthsShort !== MONTH_PICKER_LABELS.monthsShort ||
    L.month !== MONTH_PICKER_LABELS.month;
  const range = Boolean(props.range);
  const start = monthOf(props.value);
  const end = range ? monthOf(props.valueEnd) : undefined;
  const min = monthOf(props.min);
  const max = monthOf(props.max);
  const now = new Date();
  const today = monthOf(props.today) ?? `${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}`;
  const within = (value: string) => !(min && value < min) && !(max && value > max);
  // With nothing picked the panel opens where something can be: on today's year, or the nearest allowed one.
  const year = props.year ??
    Number((start ?? (min && today < min ? min : max && today > max ? max : today)).slice(0, 4));

  const cells: Cell[] = L.monthsShort.slice(0, 12).map((text, m) => {
    const value = `${pad(year, 4)}-${pad(m + 1)}`;
    return {
      value,
      text,
      label: fillLabel(L.month, { month: L.months[m] ?? text, year }),
      selected: value === start || value === end,
      between: Boolean(start && end && value > start && value < end),
      current: value === today,
      disabled: Boolean(props.disabled) || !within(value),
    };
  });

  const pattern = "\\d{4}-(0[1-9]|1[0-2])";
  // A range's two fields: the field's own label, then which end this is.
  const valueField = (own: Attrs, reports: boolean) =>
    field({ ...props, requiredMessage: props.requiredMessage ?? L.required }, {
      type: "month",
      min,
      max,
      pattern,
      placeholder: L.format,
      ...(range && labelOf(props) ? { "aria-labelledby": `${labelOf(props)} ${own.id}` } : {}),
      ...own,
    }, reports);
  const fields = html`${
    valueField({
      id: `${props.id}-value`,
      name: props.name,
      value: start ?? "",
      "aria-label": props.ariaLabel ?? (range ? L.start : L.field),
      "data-msg-incomplete": props.required && range ? props.messages?.incomplete ?? L.incomplete : undefined,
      "data-msg-min": props.required ? props.messages?.min : undefined,
      "data-msg-max": props.required ? props.messages?.max : undefined,
      "data-monthpicker-value": "",
    }, true)
  }${
    range
      ? valueField({
        id: `${props.id}-value-end`,
        name: `${props.name}_end`,
        value: end ?? "",
        "aria-label": L.end,
        "data-monthpicker-end": "",
      }, false)
      : ""
  }`;

  return shell({
    unit: "month",
    props,
    cells,
    view: year,
    heading: pad(year, 4),
    triggerText: range
      ? `${formatMonth(start, L.monthsShort, L.month) || L.start} – ${
        formatMonth(end, L.monthsShort, L.month) || L.end
      }`
      : formatMonth(start, L.months, L.month),
    labels: L,
    hasValue: Boolean(start),
    noPrevious: !within(`${pad(year - 1, 4)}-12`) || year <= 1,
    noNext: !within(`${pad(year + 1, 4)}-01`) || year >= 9999,
    fields,
    rootAttrs: {
      "data-monthpicker-range": range ? "" : undefined,
      "data-monthpicker-min": min,
      "data-monthpicker-max": max,
      "data-monthpicker-today": monthOf(props.today),
      "data-monthpicker-fixed-names": fixedNames ? "" : undefined,
      ...labelAttrs({
        start: range ? L.start : undefined,
        end: range ? L.end : undefined,
        // The order travels only where it differs from monthpicker.js's own.
        month: L.month === MONTH_PICKER_LABELS.month ? undefined : L.month,
      }),
    },
    multi: range,
  });
}

/**
 * A year: the same trigger and panel as `MonthPicker` around a page of
 * twelve years, with buttons that page twelve back and twelve on. The
 * value posts as `YYYY` under `name`.
 *
 * Keyboard as in `MonthPicker`: arrows through the years (and into the
 * page before or after), Home / End, PageUp / PageDown for a page, Enter
 * or Space to pick, Escape to close.
 *
 * Progressive: the markup's field is a native `<input type="number">`
 * with `min` / `max` / `step="1"`, which monthpicker.js turns into a
 * hidden input. Fires `monthpicker:change` (`detail: { value }`) on the
 * root, and `change` on the field.
 */
export function YearPicker(props: YearPickerProps): Html {
  const L = resolveLabels(YEAR_PICKER_LABELS, props.labels);
  const value = yearOf(props.value);
  const min = yearOf(props.min);
  const max = yearOf(props.max);
  const today = yearOf(props.today) ?? pad(new Date().getFullYear(), 4);
  const within = (year: number) =>
    year >= 1 && year <= 9999 && !(min && year < Number(min)) && !(max && year > Number(max));
  // With nothing picked the page shown is today's, or the nearest one that holds an allowed year.
  const anchor = value ?? (min && today < min ? min : max && today > max ? max : today);
  const first = Math.floor((props.year ?? Number(anchor)) / 12) * 12;

  const cells: Cell[] = Array.from({ length: 12 }, (_, i) => {
    const year = first + i;
    const text = pad(year, 4);
    return {
      value: text,
      text,
      selected: text === value,
      between: false,
      current: text === today,
      disabled: Boolean(props.disabled) || !within(year),
    };
  });

  return shell({
    unit: "year",
    props,
    cells,
    view: first,
    heading: `${pad(Math.max(first, 1), 4)} – ${pad(first + 11, 4)}`,
    triggerText: value ?? "",
    labels: L,
    hasValue: Boolean(value),
    noPrevious: !within(first - 1),
    noNext: !within(first + 12),
    fields: field({ ...props, requiredMessage: props.requiredMessage ?? L.required }, {
      type: "number",
      id: `${props.id}-value`,
      name: props.name,
      value: value ?? "",
      min: min ?? "1",
      max: max ?? "9999",
      step: "1",
      inputmode: "numeric",
      placeholder: L.format,
      "aria-label": props.ariaLabel ?? L.field,
      "data-monthpicker-value": "",
    }, true),
    rootAttrs: {
      "data-monthpicker-min": min,
      "data-monthpicker-max": max,
      "data-monthpicker-today": yearOf(props.today),
    },
  });
}
