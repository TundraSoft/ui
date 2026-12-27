import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { DatePicker, type DatePickerLabels } from "../datepicker/datepicker.ts";
import { MonthPicker, type MonthPickerLabels } from "../monthpicker/monthpicker.ts";
import { TimePicker, type TimePickerLabels } from "../timepicker/timepicker.ts";
import { Select, type SelectLabels } from "../select/select.ts";
import { NumberInput } from "../number-input/number-input.ts";
import { FileInput } from "../file-input/file-input.ts";
import { ColorPicker } from "../color-picker/color-picker.ts";
import { Slider } from "../slider/slider.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

export type InputSize = "sm" | "md" | "lg";

/**
 * A country code for `Input({ type: "tel", countries })`:
 * `{ code: "+44", label: "UK" }`. `flag` is any `Html` shown before the
 * code in the list and in the closed field — the library ships no flag
 * artwork (it is multicolour, heavy, and changes), so bring a set:
 * `flag: raw(flags.gb)` over any package that gives you SVG strings.
 */
export type CountryCode = { code: string; label?: string; flag?: Html };

/**
 * Input masks (`Input({ mask })`): the value is formatted as it is typed.
 * `phone` is lenient — digits grouped 3-3-4 (then fours), an optional
 * leading `+` country code kept in front; it is a readability aid, not a
 * validator, and every country's local grouping is not modelled. `date`
 * follows the locale's day/month order (`maskLocale`, via `Intl`) and
 * refuses an impossible month or day; `time` is `HH:MM`; `currency` groups
 * thousands and keeps two decimals, with the symbol as a fixed addon and
 * the raw number submitted; `card` groups a card number 4-4-4-4 (Amex
 * 4-6-5); `postcode` upper-cases letters and digits with one space;
 * `custom` follows `maskPattern`.
 */
export type InputMask = "phone" | "date" | "time" | "currency" | "card" | "postcode" | "custom";

/** The text an `Input` prints of its own (a password field's is `PasswordLabels`, a picker's its picker's). */
export type InputLabels = {
  /** Accessible name of a search field's clear button. @default "Clear" */
  clear: string;
  /** The live counter under a field with `counter`: `{n}` characters typed, `{max}` allowed. @default "{n} / {max}" */
  counter: string;
  /** Accessible name of the domain select of an email field with `domains`. @default "Email domain" */
  emailDomain: string;
  /** Accessible name of the country-code select of a tel field with `countries`. @default "Country code" */
  countryCode: string;
  /** Reported (by input.js) for an impossible date in a `date` mask, unless `messages.mask` words it. @default "Enter a real date" */
  maskDate: string;
  /** The same for a `time` mask. @default "Enter a time between 00:00 and 23:59" */
  maskTime: string;
  /** Accessible name of the button that opens a search field with `expand`. @default "Search" */
  expand: string;
};

/** English defaults of {@link InputLabels}. */
export const INPUT_LABELS: InputLabels = {
  clear: "Clear",
  counter: "{n} / {max}",
  emailDomain: "Email domain",
  countryCode: "Country code",
  maskDate: "Enter a real date",
  maskTime: "Enter a time between 00:00 and 23:59",
  expand: "Search",
};

/**
 * The labels of the picker an `Input` renders in place of the native
 * control: `DatePickerLabels` for `type: "date"` and `"week"`,
 * `MonthPickerLabels` for `"month"`, `TimePickerLabels` for `"time"`.
 */
export type InputPickerLabels = Partial<DatePickerLabels> | Partial<MonthPickerLabels> | Partial<TimePickerLabels>;

/** `Input({ type: "search", expand })` as an object: the expanding search with a page shortcut. */
export type InputExpand = {
  /** The key that opens and focuses the search from anywhere on the page, e.g. `"/"`. */
  key: string;
};

export type InputProps = {
  id?: string;
  name?: string;
  /**
   * The native `type`. Some render a kit control in place of the
   * browser's own: `date` the DatePicker, `week` the DatePicker in week
   * mode (the value is `YYYY-Www`), `month` the MonthPicker (`YYYY-MM`),
   * `time` the TimePicker — each over the same native field, which is
   * what a page without the script shows; `number` the NumberInput
   * (steppers; `stepper: false` keeps the bare field), `file` the
   * FileInput, `color` the ColorPicker, `range` the Slider. A delegated
   * control takes this field's id, name, value, bounds and state; `attrs`
   * go on its native input where it has a hook for them (`NumberInput`),
   * otherwise use the component itself for anything more. The kit
   * controls need an `id` or a `name` to derive their parts' ids; without
   * either, `number`, `file`, `color` and `range` stay the native field.
   *
   * Dates and times: the pickers are the default. A `mask` ("date",
   * "time") is the other model — typed entry with no calendar, for a
   * birth date or a card expiry where a calendar only slows the person.
   */
  type?: string;
  value?: string;
  placeholder?: string;
  size?: InputSize;
  disabled?: boolean;
  readonly?: boolean;
  required?: boolean;
  invalid?: boolean;
  /**
   * Ids for the control's `aria-describedby` (a FormField's help or error):
   * `control: (a) => Input({ ...a })` passes it. Joined with any
   * `attrs["aria-describedby"]` and the counter's id.
   */
  describedBy?: string;
  /**
   * Id of the visible label that names the field (`control: (a) => Input({ ...a })`
   * passes it as `labelId`). Used by the types that render a picker
   * (`date`, `week`, `month`, `time`, `color`): it names the native field a page
   * without the script shows. Other types ignore it.
   */
  labelId?: string;
  /**
   * `type: "number"`: `false` renders the bare native number field instead
   * of the NumberInput with its − / + steppers. @default true
   */
  stepper?: boolean;
  /** `type: "number"`: always show this many decimal places (`NumberInput({ decimals })`). */
  decimals?: number;
  /** Native constraints — the browser enforces them without JS, `Form({ validate: true })` shows them inline. */
  minLength?: number;
  maxLength?: number;
  /**
   * A regular expression the whole value must match (native `pattern`).
   * Browsers compile it with the `v` flag, which is strict inside a
   * character class: escape `-`, `(`, `)`, `/`, `|`, `[`, `]`, `{`, `}`
   * there (`[a-z0-9\\-]+`, `[0-9 \\(\\)\\-]+`).
   */
  pattern?: string;
  min?: number | string;
  max?: number | string;
  step?: number | "any";
  autocomplete?: string;
  /**
   * The on-screen keyboard to offer (`inputmode`): `numeric` for a code or
   * an id typed as text, `decimal` for an amount. Wins over the keyboard a
   * variant picks for itself (a masked field, an email local part).
   */
  inputmode?: "none" | "text" | "decimal" | "numeric" | "tel" | "search" | "email" | "url";
  /**
   * Selector of the control this value must equal (a confirm field):
   * `match: "#password"`. Checked by the validator; the server must
   * check it too.
   */
  match?: string;
  /** Per-rule messages for the validator, replacing the browser's wording. */
  messages?: ValidationMessages;
  /**
   * A route that checks one value on the server ("username taken"): on
   * blur, once the native rules pass, the validator POSTs `<name>=<value>`
   * (urlencoded, with the CSRF header) and shows a non-empty text reply
   * as the field's error; an empty reply means fine. Without JS the
   * server catches it on submit.
   */
  validateAction?: string;
  /** With `maxLength`: a live "12 / 280" counter under the control (turns warning near the limit). Needs an `id` or `name`. */
  counter?: boolean;
  /** Text or an icon inside the field's frame before the value (`$`), an `InputGroup` without the ceremony. */
  prefix?: string | Html;
  /** Same, after the value (`per seat`, `kg`). */
  suffix?: string | Html;
  /**
   * `type: "email"`: only these domains are allowed. The field becomes the
   * local part (`name`), a fixed `@`, and the domain — a select named
   * `<name>-domain`, or fixed text with one domain. The form submits the
   * two parts; join them with `emailFrom()` (`@tundralibs/ui/shared/compose`).
   */
  domains?: string[];
  /**
   * `type: "tel"`: a country-code select named `<name>-country` before the
   * number. Two parts, joined with `telFrom()`.
   */
  countries?: CountryCode[];
  /**
   * `type: "url"`: a fixed scheme (`https://`) before the field, submitted
   * as a hidden `<name>-scheme`; the field takes the rest. Joined with
   * `urlFrom()`.
   */
  scheme?: string;
  /** `type: "search"`: a clear button inside the field (default on for search). Clearing fires `input`, so a `filter.js` scope resets too. */
  clearable?: boolean;
  /**
   * `type: "search"`: the field rests as a search button and grows into a
   * field when pressed; it folds back when it loses focus empty, or on
   * Escape. A field rendered with a value starts open. Without the script
   * it is a plain search field. The open width is `--input-expand-width`
   * (16rem).
   *
   * `{ key: "/" }` adds a page shortcut: that key, pressed while focus is
   * not in a field (nor in a dialog the search is outside of), opens the
   * search and puts focus in it. The key is shown as a `<kbd>` hint in the
   * open, empty field and named in `aria-keyshortcuts`. One printable key,
   * no modifiers (Shift is allowed, for layouts where `/` needs it).
   */
  expand?: boolean | InputExpand;
  /**
   * `type: "password"` only: show the strength bar (new passwords). The
   * password field has a Show/Hide toggle by default, the bar with
   * `strength`, `strengthMin` as the validator's floor, `match` for a
   * confirm field, and a Caps Lock notice while it is on.
   */
  strength?: boolean;
  /** `type: "password"` only, with `strength`: the lowest level (1–4) the validator accepts. */
  strengthMin?: PasswordStrength;
  /**
   * `type: "password"` only: `false` renders the bare native control (no
   * toggle, no bar) — inside an `InputGroup`, or when the page must not
   * offer to reveal the value.
   */
  reveal?: boolean;
  /** `type: "password"` only: the toggle's, strength levels' and Caps Lock notice's text (see {@link PasswordLabels}). */
  passwordLabels?: Partial<PasswordLabels>;
  /** Built-in text of the field itself, any subset replaced (see {@link InputLabels}). */
  labels?: Partial<InputLabels>;
  /**
   * `type: "date"`, `"week"`, `"month"` or `"time"`: the text of the
   * picker that is rendered, passed on as its `labels` (see
   * {@link InputPickerLabels}).
   */
  pickerLabels?: InputPickerLabels;
  /**
   * `domains` / `countries`: the text of the select in the field (its
   * search box, the list's notes), passed on as its `labels`.
   */
  selectLabels?: Partial<SelectLabels>;
  /**
   * Format the value as it is typed — see {@link InputMask}. The control
   * stays a plain text input: without the script whatever was typed is
   * submitted as is, so the server must parse leniently (it must anyway).
   * `mask: "date"` / `"time"` are for typed entry with no calendar or
   * slot list (a birth date, a card's expiry); `type: "date"` / `"time"`
   * render the pickers and are the default choice. `mask: "card"` groups
   * a lone number field the way `CardFields` does (one shared rule); use
   * CardFields for a payment form.
   */
  mask?: InputMask;
  /**
   * `mask: "custom"`: the shape, one character per position — `#` a
   * digit, `A` a letter, `*` either, anything else a literal that is
   * inserted for the person (`"AA-####"`, `"(###) ###-####"`).
   */
  maskPattern?: string;
  /** BCP 47 locale for `date` (day/month order) and `currency` (separators, symbol). @default "en-US" */
  maskLocale?: string;
  /** `mask: "currency"`: the ISO 4217 code the symbol and decimals come from. @default "USD" */
  maskCurrency?: string;
  /**
   * Submit the unformatted value: the script moves `name` to a hidden
   * input it keeps filled with the raw digits (`1234.50`, `5551234567`),
   * the visible field stays unnamed. @default true for `currency`, false otherwise
   */
  maskRaw?: boolean;
  /**
   * With no `placeholder`: show the mask's shape with this character in
   * every slot (`"_"` → `__/__/____`).
   */
  maskPlaceholderChar?: string;
  /** Extra classes, e.g. `input-group__control` when nested in an InputGroup. */
  extraClass?: string;
  attrs?: Attrs;
};

/** Messages the client-side validator shows instead of the browser's, per rule. */
export type ValidationMessages = {
  required?: string;
  /** Wrong shape for the type (email, url, number). */
  type?: string;
  pattern?: string;
  minLength?: string;
  maxLength?: string;
  min?: string;
  max?: string;
  step?: string;
  /** For `match`. */
  match?: string;
  /** For a password's `strengthMin`. */
  strength?: string;
  /** For a `mask` that refuses an impossible value (a 13th month). */
  mask?: string;
  /**
   * With `validateAction`: shown under the field once the server's check
   * passes (an empty reply) — "Available", "Looks good". Without it a pass
   * says nothing.
   */
  valid?: string;
};

/** A number or string prop as an attribute value; undefined stays omitted. */
export const attr = (v: number | string | undefined): string | undefined => (v === undefined ? undefined : String(v));

/** `data-msg-*` attributes from `messages` (what form.js reads). */
export function messageAttrs(messages?: ValidationMessages): Attrs {
  if (!messages) return {};
  return {
    "data-msg-required": messages.required,
    "data-msg-type": messages.type,
    "data-msg-pattern": messages.pattern,
    "data-msg-min-length": messages.minLength,
    "data-msg-max-length": messages.maxLength,
    "data-msg-min": messages.min,
    "data-msg-max": messages.max,
    "data-msg-step": messages.step,
    "data-msg-match": messages.match,
    "data-msg-mask": messages.mask,
    "data-msg-valid": messages.valid,
  };
}

const SIZE_CLASS: Record<InputSize, string> = {
  sm: "input--sm",
  md: "",
  lg: "input--lg",
};

export type PasswordStrength = 1 | 2 | 3 | 4;

/** Text of the password field's toggle, strength levels and Caps Lock notice, for translation (`passwordLabels`). */
export type PasswordLabels = {
  /** The reveal toggle's name while the value is hidden. @default "Show password" */
  show: string;
  /** The toggle's name while the value is shown. @default "Hide password" */
  hide: string;
  /** What the strength level is announced as the level of. @default "Password strength" */
  strength: string;
  /** The four strength levels, weakest first. @default "Too weak", "Weak", "Good", "Strong" */
  levels: readonly [string, string, string, string];
  /** The notice shown while Caps Lock is on. @default "Caps Lock is on" */
  capsLock: string;
  /** Reported (by input.js) for a password under `strengthMin`, unless `messages.strength` words it. @default "Choose a stronger password" */
  tooWeak: string;
};

/** English defaults of {@link PasswordLabels}. */
export const PASSWORD_LABELS: PasswordLabels = {
  show: "Show password",
  hide: "Hide password",
  strength: "Password strength",
  levels: ["Too weak", "Weak", "Good", "Strong"],
  capsLock: "Caps Lock is on",
  tooWeak: "Choose a stronger password",
};

/** `{name}` placeholders in a label, filled in. Unknown names are left as written. */
const fill = (text: string, vars: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));

/** Space-separated id lists joined, empty parts and repeats dropped; undefined when nothing is left. */
export function joinIds(...lists: (string | undefined)[]): string | undefined {
  const ids = [...new Set(lists.flatMap((l) => (l ?? "").split(/\s+/)).filter(Boolean))];
  return ids.length ? ids.join(" ") : undefined;
}

/** The control's describedby: the prop, the caller's attribute, and the counter's id. */
const describedByOf = (p: InputProps): string | undefined =>
  joinIds(
    p.describedBy,
    p.attrs?.["aria-describedby"],
    p.counter && p.maxLength && (p.id ?? p.name) ? `${p.id ?? p.name}-counter` : undefined,
  );

/** The `<input>` itself, with every native attribute — what every variant below wraps. */
function nativeInput(props: InputProps, over: Partial<InputProps> = {}, extraAttrs: Attrs = {}): Html {
  const p = { ...props, ...over };
  const className = cx(
    "input",
    SIZE_CLASS[p.size ?? "md"],
    p.invalid && "input--invalid",
    p.extraClass,
  );
  // What the props say goes on top of the caller's `attrs`, but a prop left
  // unset never erases the caller's value (`attrs: { placeholder }` with no
  // `placeholder` prop keeps the placeholder).
  const own: Attrs = {
    id: p.id,
    name: p.name,
    value: p.value,
    placeholder: p.placeholder,
    disabled: p.disabled ? "" : undefined,
    readonly: p.readonly ? "" : undefined,
    required: p.required ? "" : undefined,
    minlength: attr(p.minLength),
    maxlength: attr(p.maxLength),
    pattern: p.pattern,
    min: attr(p.min),
    max: attr(p.max),
    step: attr(p.step),
    autocomplete: p.autocomplete,
    inputmode: p.inputmode ?? p.attrs?.inputmode ?? extraAttrs.inputmode,
    "data-match": p.match,
    "data-validate-action": p.validateAction,
    "data-counter": p.counter && p.maxLength ? "" : undefined,
    "aria-invalid": p.invalid ? "true" : undefined,
    "aria-describedby": describedByOf(p),
  };
  const attrs = mergeAttrs(mergeAttrs(mergeAttrs(messageAttrs(p.messages), p.attrs ?? {}), extraAttrs), own);
  return html`<input type="${p.type ?? "text"}" ${classAttrs(className, attrs)}>`;
}

/**
 * The live counter under a control with `counter` + `maxLength` (input.js
 * keeps it current). `pattern` is `labels.counter` — `{n}` typed, `{max}`
 * allowed — and travels to the script only where it is not the default.
 * It is `<forId>-counter`, in the control's `aria-describedby` (read with
 * the field), and announces itself only from 90% of the limit: a polite
 * region that spoke on every keystroke would talk over the typing.
 */
export function Counter(forId: string, max: number, length = 0, pattern: string = INPUT_LABELS.counter): Html {
  const attrs = renderAttrs({
    class: "input__counter js-only",
    id: forId ? `${forId}-counter` : undefined,
    "data-counter-for": forId,
    "aria-live": "off",
    "data-label-counter": pattern === INPUT_LABELS.counter ? undefined : pattern,
  });
  return html`<span${attrs}>${fill(pattern, { n: length, max })}</span>`;
}

const groupControl = (props: InputProps): string =>
  props.extraClass ? `input-group__control ${props.extraClass}` : "input-group__control";

/** Wrap a control with the search clear button (`type: "search"`). */
function ClearableField(control: Html, id: string | undefined, label: string): Html {
  return html`
    <span class="input-clear"
      data-input-clear>${control}<button type="button" class="input-clear__button js-only" data-input-clear-button${renderAttrs(
        { "aria-controls": id },
      )} aria-label="${label}" hidden>${Icon("x", { size: 14 })}</button></span>
  `;
}

/** A search field that rests as a button (`expand`); input.js opens and folds it. */
function ExpandingField(control: Html, props: InputProps, label: string): Html {
  const id = props.id ?? props.attrs?.id ?? props.name;
  const key = typeof props.expand === "object" ? props.expand.key : undefined;
  return html`
    <span class="input-expand"
      data-input-expand${renderAttrs({
        "data-input-expand-open": props.value ? "" : undefined,
        "data-input-expand-key": key,
      })}><button type="button" class="input-expand__toggle js-only" data-input-expand-toggle aria-expanded="false"${renderAttrs(
        { "aria-controls": id, "aria-keyshortcuts": key },
      )} aria-label="${label}">${Icon("search", {
        size: 16,
      })}</button><span class="input-expand__field">${control}</span>${key
        ? html`<kbd class="input-expand__key" aria-hidden="true">${key}</kbd>`
        : ""}</span>
  `;
}

/**
 * What `Input({ type: "password" })` renders: the bare control inside a
 * wrapper with a Show/Hide toggle (`.js-only`), an optional strength bar
 * (`strength`; input.js scores the value into `data-strength-level` 0–4,
 * `strengthMin` becomes a custom validity the validator reports), a Caps
 * Lock notice, and `match` for a confirm field. Without JS it is a
 * password input, nothing more; `reveal: false` renders the bare control.
 */
function PasswordField(props: InputProps): Html {
  const id = props.id ?? props.name ?? "password";
  const labels = resolveLabels(PASSWORD_LABELS, props.passwordLabels);
  const control = nativeInput(props, {
    id,
    name: props.name ?? id,
    type: "password",
    autocomplete: props.autocomplete ?? "current-password",
    extraClass: props.extraClass ? `password__input ${props.extraClass}` : "password__input",
  }, {
    "data-strength-min": props.strength && props.strengthMin ? String(props.strengthMin) : undefined,
    "data-msg-strength": props.messages?.strength,
    "data-label-too-weak": props.strength && props.strengthMin ? labels.tooWeak : undefined,
  });
  const reveal = html`
    <button type="button" class="password__reveal js-only" data-password-reveal aria-controls="${id}"
      data-label-show="${labels.show}"
      data-label-hide="${labels.hide}"><span class="password__reveal-icon" data-icon-show>${Icon("eye", {
        size: 16,
      })}</span><span class="password__reveal-icon" data-icon-hide hidden>${Icon("eyeOff", {
        size: 16,
      })}</span><span class="sr-only" data-password-reveal-label>${labels.show}</span></button>
  `;
  const caps = html`<p class="password__caps js-only" data-password-caps role="status" hidden>${labels.capsLock}</p>`;
  const strength = props.strength
    ? html`
      <div class="password__strength js-only" data-password-strength hidden>
        <div class="password__bar" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <p
          class="password__strength-label"><span class="sr-only">${labels
            .strength}: </span><span data-password-label ${renderAttrs({
              "data-levels": labels.levels.join("|"),
            })}></span></p>
      </div>
    `
    : "";
  return html`
    <div class="password" data-password
      data-strength-level="0"><div class="password__field">${control}${reveal}</div>${caps}${strength}</div>
  `;
}

const isoBound = (v: number | string | undefined) => (typeof v === "string" ? v : undefined);

/**
 * `type: "date"` renders the DatePicker (client mode). `min`/`max` are ISO
 * `yyyy-mm-dd` (the props, or `attrs.min` / `attrs.max`); `required`,
 * `invalid`, `messages.required` and `describedBy` carry over to it.
 */
function DateInput(props: InputProps): Html {
  const name = props.name ?? props.id ?? "date";
  return DatePicker({
    id: props.id ?? `${name}-date`,
    name,
    start: props.value,
    min: isoBound(props.min) ?? props.attrs?.min,
    max: isoBound(props.max) ?? props.attrs?.max,
    disabled: props.disabled,
    required: props.required,
    requiredMessage: props.messages?.required,
    invalid: props.invalid,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
    labelId: props.labelId,
    labels: props.pickerLabels as Partial<DatePickerLabels> | undefined,
  });
}

/**
 * `type: "month"` renders the MonthPicker: the value and `min`/`max` are
 * ISO `YYYY-MM`, and `required`, `invalid`, `messages.required` and
 * `describedBy` carry over as they do for a date.
 */
function MonthInput(props: InputProps): Html {
  const name = props.name ?? props.id ?? "month";
  return MonthPicker({
    id: props.id ?? `${name}-month`,
    name,
    value: props.value,
    min: isoBound(props.min) ?? props.attrs?.min,
    max: isoBound(props.max) ?? props.attrs?.max,
    disabled: props.disabled,
    required: props.required,
    requiredMessage: props.messages?.required,
    invalid: props.invalid,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
    labelId: props.labelId,
    labels: props.pickerLabels as Partial<MonthPickerLabels> | undefined,
  });
}

/**
 * `type: "week"` renders the DatePicker in week mode: the value and
 * `min`/`max` are ISO weeks (`YYYY-Www`), and the field's state carries
 * over as it does for a date.
 */
function WeekInput(props: InputProps): Html {
  const name = props.name ?? props.id ?? "week";
  return DatePicker({
    id: props.id ?? `${name}-week`,
    name,
    week: true,
    start: props.value,
    min: isoBound(props.min) ?? props.attrs?.min,
    max: isoBound(props.max) ?? props.attrs?.max,
    disabled: props.disabled,
    required: props.required,
    requiredMessage: props.messages?.required,
    invalid: props.invalid,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
    labelId: props.labelId,
    labels: props.pickerLabels as Partial<DatePickerLabels> | undefined,
  });
}

/**
 * `type: "time"` renders the TimePicker. `step` keeps the native unit
 * (seconds) and becomes the slot spacing in minutes from five minutes up;
 * a finer step (the native default is 60 — "any minute") keeps the
 * default slots, since typing reaches any minute anyway. `min`/`max` are
 * ISO `HH:MM`.
 */
function TimeInput(props: InputProps): Html {
  const name = props.name ?? props.id ?? "time";
  return TimePicker({
    id: props.id ?? `${name}-time`,
    name,
    value: props.value,
    step: typeof props.step === "number" && props.step >= 300 ? Math.round(props.step / 60) : undefined,
    min: isoBound(props.min) ?? props.attrs?.min,
    max: isoBound(props.max) ?? props.attrs?.max,
    required: props.required,
    disabled: props.disabled,
    invalid: props.invalid,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
    labelId: props.labelId,
    messages: props.messages
      ? { required: props.messages.required, min: props.messages.min, max: props.messages.max }
      : undefined,
    labels: props.pickerLabels as Partial<TimePickerLabels> | undefined,
  });
}

const num = (v: number | string | undefined): number | undefined => {
  if (v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) ? n : undefined;
};

/**
 * `type: "number"` renders the NumberInput: the field's bounds, step,
 * state and messages carry over, a string `suffix` becomes its `unit`,
 * and `attrs` go on the native number input (`inputAttrs`).
 */
/** Whether `type: "number"` renders the NumberInput (steppers) rather than the bare field. */
function delegatesNumber(props: InputProps): boolean {
  return props.type === "number" && props.stepper !== false && Boolean(props.id ?? props.name) &&
    props.prefix === undefined && (props.suffix === undefined || typeof props.suffix === "string") && !props.counter;
}

function NumberField(props: InputProps): Html {
  const id = props.id ?? props.name ?? "";
  return NumberInput({
    id,
    name: props.name ?? id,
    // As given: a stored "19.00" keeps its zeros.
    value: num(props.value) === undefined ? undefined : props.value,
    decimals: props.decimals,
    min: num(props.min),
    max: num(props.max),
    step: props.step,
    placeholder: props.placeholder,
    disabled: props.disabled,
    readonly: props.readonly,
    required: props.required,
    invalid: props.invalid,
    size: props.size,
    unit: typeof props.suffix === "string" ? props.suffix : undefined,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
    messages: props.messages,
    autocomplete: props.autocomplete,
    inputAttrs: props.attrs,
  });
}

/** `type: "file"` renders the FileInput (its own face, name, clear and checks). */
function FileField(props: InputProps): Html {
  const id = props.id ?? props.name ?? "";
  return FileInput({
    id,
    name: props.name ?? id,
    accept: props.attrs?.accept,
    multiple: props.attrs?.multiple !== undefined,
    disabled: props.disabled,
    required: props.required,
    invalid: props.invalid,
    size: props.size,
    ariaLabel: props.attrs?.["aria-label"],
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
  });
}

/** `type: "color"` renders the ColorPicker. */
function ColorField(props: InputProps): Html {
  return ColorPicker({
    id: props.id ?? props.name ?? "",
    name: props.name ?? props.id,
    value: props.value,
    disabled: props.disabled,
    ariaLabel: props.attrs?.["aria-label"],
    labelId: props.labelId,
    describedBy: joinIds(props.describedBy, props.attrs?.["aria-describedby"]),
  });
}

/** `type: "range"` renders the Slider. */
function RangeField(props: InputProps): Html {
  const id = props.id ?? props.name ?? "";
  return Slider({
    id,
    name: props.name ?? id,
    min: num(props.min),
    max: num(props.max),
    step: typeof props.step === "number" ? props.step : undefined,
    value: num(props.value),
    disabled: props.disabled,
    ariaLabel: props.attrs?.["aria-label"],
  });
}

/** `type: "email"` + `domains`: local part, a fixed `@`, the domain. */
function EmailDomainsField(props: InputProps, domains: string[]): Html {
  const name = props.name ?? props.id ?? "email";
  const id = props.id ?? name;
  const at = props.value?.indexOf("@") ?? -1;
  const local = at >= 0 ? props.value!.slice(0, at) : props.value;
  const chosen = at >= 0 ? props.value!.slice(at + 1) : undefined;
  const control = nativeInput(props, {
    id,
    name,
    type: "text",
    value: local,
    pattern: props.pattern ?? "[^@\\s]+",
    autocomplete: props.autocomplete ?? "off",
    extraClass: groupControl(props),
  }, { inputmode: "email", "data-email-local": "" });
  const domain = domains.length === 1
    ? html`<span class="input-group__addon">${domains[0]}<input type="hidden" name="${name}-domain" value="${
      domains[0]
    }"></span>`
    : html`<span class="input-group__addon">${
      Select({
        id: `${id}-domain`,
        name: `${name}-domain`,
        value: chosen && domains.includes(chosen) ? chosen : domains[0],
        options: domains.map((d) => ({ value: d, label: d })),
        disabled: props.disabled,
        size: props.size,
        attrs: { "aria-label": resolveLabels(INPUT_LABELS, props.labels).emailDomain },
        labels: props.selectLabels,
      })
    }</span>`;
  return html`
    <div class="input-group input-group--email"
      data-email-domains>${control}<span class="input-group__addon input-group__at" aria-hidden="true">@</span>${domain}</div>
  `;
}

/** `type: "tel"` + `countries`: a country-code select, then the number. */
function TelCountriesField(props: InputProps, countries: CountryCode[]): Html {
  const name = props.name ?? props.id ?? "phone";
  const id = props.id ?? name;
  const match = props.value ? countries.find((c) => props.value!.startsWith(c.code)) : undefined;
  const number = match ? props.value!.slice(match.code.length).trim() : props.value;
  const control = nativeInput(props, {
    id,
    name,
    type: "tel",
    value: number,
    pattern: props.pattern ?? "[0-9 \\(\\)\\-]{4,20}",
    autocomplete: props.autocomplete ?? "tel-national",
    extraClass: groupControl(props),
  }, { inputmode: "tel" });
  return html`
    <div class="input-group input-group--tel"
      data-tel-countries><span class="input-group__addon">${Select({
        id: `${id}-country`,
        name: `${name}-country`,
        value: match?.code ?? countries[0]?.code,
        options: countries.map((c) => ({
          value: c.code,
          label: c.label ? `${c.code} ${c.label}` : c.code,
          lead: c.flag,
        })),
        disabled: props.disabled,
        size: props.size,
        attrs: {
          "aria-label": resolveLabels(INPUT_LABELS, props.labels).countryCode,
          autocomplete: "tel-country-code",
        },
        labels: props.selectLabels,
      })}</span>${control}</div>
  `;
}

/** `type: "url"` + `scheme`: the scheme fixed in front, submitted hidden. */
function UrlSchemeField(props: InputProps, scheme: string): Html {
  const name = props.name ?? props.id ?? "url";
  const id = props.id ?? name;
  const value = props.value?.startsWith(scheme) ? props.value.slice(scheme.length) : props.value;
  const control = nativeInput(props, {
    id,
    name,
    type: "text",
    value,
    pattern: props.pattern ?? "[^\\s\\/][^\\s]*",
    autocomplete: props.autocomplete ?? "url",
    extraClass: groupControl(props),
  }, { inputmode: "url" });
  return html`
    <div class="input-group input-group--url"
      data-url-scheme><span class="input-group__addon">${scheme}<input type="hidden" name="${name}-scheme" value="${scheme}"></span>${control}</div>
  `;
}

/** The locale's day/month/year order, from Intl — `"dmy"`, `"mdy"` or `"ymd"`. */
function dateOrder(locale: string): string {
  try {
    const parts = new Intl.DateTimeFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(new Date(2024, 10, 25));
    const order = parts.filter((p) => p.type === "day" || p.type === "month" || p.type === "year")
      .map((p) => p.type[0]).join("");
    return order.length === 3 ? order : "mdy";
  } catch {
    return "mdy";
  }
}

/** The currency symbol a locale prints for a code, from Intl. */
function currencySymbol(locale: string, currency: string): string {
  try {
    const parts = new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(1);
    return parts.find((p) => p.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
}

/** What a mask looks like, as a pattern (`#` digit, `A` letter, `*` either; the rest literal). */
function maskPattern(props: InputProps): string | undefined {
  switch (props.mask) {
    case "custom":
      return props.maskPattern;
    case "date":
      return dateOrder(props.maskLocale ?? "en-US").split("").map((p) => (p === "y" ? "####" : "##")).join("/");
    case "time":
      return "##:##";
    default:
      return undefined;
  }
}

/**
 * `Input({ mask })`: a text input input.js formats as it is typed. The
 * markup carries the whole recipe in `data-mask-*`, so a swapped-in field
 * works too; with `maskRaw` the script moves `name` to a hidden input
 * holding the unformatted value (no script: the visible field keeps the
 * name and submits what was typed).
 */
function MaskedField(props: InputProps): Html {
  const mask = props.mask!;
  const l = resolveLabels(INPUT_LABELS, props.labels);
  const locale = props.maskLocale ?? "en-US";
  const pattern = maskPattern(props);
  const raw = props.maskRaw ?? mask === "currency";
  const numeric = mask === "phone" || mask === "date" || mask === "time" || mask === "card" ||
    (mask === "custom" && !!pattern && !/[A*]/.test(pattern));
  const placeholder = props.placeholder ??
    (props.maskPlaceholderChar && pattern ? pattern.replace(/[#A*]/g, props.maskPlaceholderChar) : undefined);
  const control = (extraClass?: string) =>
    nativeInput(props, {
      type: "text",
      placeholder,
      extraClass: extraClass ?? props.extraClass,
      autocomplete: props.autocomplete ?? (mask === "card" ? "cc-number" : mask === "phone" ? "tel" : "off"),
    }, {
      inputmode: numeric ? "numeric" : mask === "currency" ? "decimal" : undefined,
      "data-mask": mask,
      "data-mask-pattern": pattern,
      "data-mask-locale": locale,
      "data-mask-order": mask === "date" ? dateOrder(locale) : undefined,
      "data-mask-currency": mask === "currency" ? props.maskCurrency ?? "USD" : undefined,
      "data-mask-raw": raw ? "" : undefined,
      "data-mask-placeholder": props.maskPlaceholderChar,
      // What input.js reports for an impossible value when `messages.mask` has no word.
      "data-label-mask": mask === "date" ? l.maskDate : mask === "time" ? l.maskTime : undefined,
    });
  if (mask === "currency") {
    return InputGroup({
      start: currencySymbol(locale, props.maskCurrency ?? "USD"),
      end: props.suffix,
      control: control(groupControl(props)),
      attrs: { "data-mask-group": "" },
    });
  }
  if (props.prefix !== undefined || props.suffix !== undefined) {
    return InputGroup({ start: props.prefix, end: props.suffix, control: control(groupControl(props)) });
  }
  return control();
}

/**
 * A text field: the native `<input>` with every constraint as an
 * attribute, and — by `type` or prop — the richer control over the same
 * native field (a picker for `date` / `week` / `month` / `time`, the
 * password toggle, a mask, the composite email / tel / url fields, a
 * prefix or suffix, a search field's clear button, a counter). Its own
 * words are `labels`; a picker's are `pickerLabels`, a password's
 * `passwordLabels`, a composite field's select's `selectLabels`.
 */
export function Input(props: InputProps): Html {
  const l = resolveLabels(INPUT_LABELS, props.labels);
  if (props.mask) return MaskedField(props);
  if (props.type === "date") return DateInput(props);
  if (props.type === "month") return MonthInput(props);
  if (props.type === "week") return WeekInput(props);
  if (props.type === "time") return TimeInput(props);
  if (props.type === "password" && props.reveal !== false) return PasswordField(props);
  if (delegatesNumber(props)) return NumberField(props);
  const named = Boolean(props.id ?? props.name);
  if (props.type === "file" && named) return FileField(props);
  if (props.type === "color" && named) return ColorField(props);
  if (props.type === "range" && named) return RangeField(props);

  let control: Html;
  if (props.type === "email" && props.domains?.length) control = EmailDomainsField(props, props.domains);
  else if (props.type === "tel" && props.countries?.length) control = TelCountriesField(props, props.countries);
  else if (props.type === "url" && props.scheme) control = UrlSchemeField(props, props.scheme);
  else if (props.prefix !== undefined || props.suffix !== undefined) {
    control = InputGroup({
      start: props.prefix,
      end: props.suffix,
      control: nativeInput(
        props,
        { extraClass: groupControl(props) },
        props.type === "number" ? { inputmode: "decimal" } : {},
      ),
    });
  } else if (props.type === "search" && props.clearable !== false) {
    // The clear button finds its field through the wrapper; an id is only
    // for `aria-controls`. With none given there is none to invent — a
    // made-up "search" id would repeat on a page with two search boxes.
    const id = props.id ?? props.attrs?.id ?? props.name;
    control = ClearableField(id ? nativeInput(props, { id }) : nativeInput(props), id, l.clear);
  } else control = nativeInput(props);

  if (props.type === "search" && props.expand) control = ExpandingField(control, props, l.expand);

  if (props.counter && props.maxLength) {
    const id = props.id ?? props.name ?? "";
    return html`${control}${Counter(id, props.maxLength, props.value?.length ?? 0, l.counter)}`;
  }
  return control;
}

export type FloatingInputProps = InputProps & {
  label: string | Html;
};

/**
 * An Input whose label sits inside the field and lifts above the value
 * when the field is focused or filled. It works over the variants that
 * wrap the control (password, a search's clear button, a suffix, an
 * email's domain, a mask). A variant with something before the value — a
 * `prefix`, a url `scheme`, a tel `countries` select, a currency mask, an
 * expanding search — or a type that renders another control (a picker, a
 * NumberInput, a FileInput, a ColorPicker, a Slider) has no room for a
 * label inside, so the label is stacked above it instead.
 */
export function FloatingInput(props: FloatingInputProps): Html {
  const inputId = props.id ?? props.name;
  const input = Input({ ...props, id: inputId, placeholder: " " });
  const delegated = ["date", "month", "week", "time"].includes(props.type ?? "") ||
    (["file", "color", "range"].includes(props.type ?? "") && Boolean(inputId)) || delegatesNumber(props);
  const leading = props.prefix !== undefined || (props.type === "tel" && !!props.countries?.length) ||
    (props.type === "url" && !!props.scheme) || props.mask === "currency" ||
    (props.type === "search" && !!props.expand);
  return html`<div class="${cx("input-float", (delegated || leading) && "input-float--static")}">${input}<label${
    renderAttrs({ class: "input-float__label", for: inputId || undefined })
  }>${props.label}</label></div>`;
}

export type InputGroupProps = {
  /** Text/icon/select addon rendered before the control. */
  start?: string | Html;
  /** Text/icon/select addon rendered after the control. */
  end?: string | Html;
  /** The control itself — usually `Input({ extraClass: "input-group__control", ... })`. */
  control: Html;
  attrs?: Attrs;
};

export type InputIconProps = {
  /** The glyph — usually `Icon("search", { size: 16 })`. */
  icon: Html;
  /** Put the glyph after the control instead of before. */
  end?: boolean;
  /** The control itself — a plain `Input(...)`. */
  control: Html;
  attrs?: Attrs;
};

/** An input with an inset icon (search, mail…). The glyph is decorative. */
export function InputIcon(props: InputIconProps): Html {
  return html`
    <span${classAttrs(
      "input-icon",
      props.attrs ?? {},
      props.end && "input-icon--end",
    )}><span class="input-icon__glyph" aria-hidden="true">${props.icon}</span>${props
      .control}</span>
  `;
}

export function InputGroup(props: InputGroupProps): Html {
  return html`
    <div ${classAttrs("input-group", props.attrs ?? {})}>${props.start !== undefined && props.start !== "" &&
      html`<span class="input-group__addon">${props.start}</span>`}${props.control}${props.end !== undefined &&
      props.end !== "" && html`<span class="input-group__addon">${props.end}</span>`}</div>
  `;
}
