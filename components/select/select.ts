import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { Tone } from "../../shared/vocabulary.ts";
import { COMBOBOX_LABELS, ComboboxList, toneDot } from "../combobox/combobox.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import type { InputSize } from "../input/input.ts";
import { ClearButton } from "../../shared/clear.ts";

/**
 * The text `Select` prints: its search box, and the words of the list it
 * shares with the Combobox (the note for no match and the keyboard-hint
 * bar), which it passes on to the `ComboboxList` it renders.
 */
export type SelectLabels = {
  /** Placeholder of the search box at the top of the list. Default "Search…". */
  searchPlaceholder: string;
  /** Accessible name of the search box. Default "Search options". */
  search: string;
  /** Shown in the list when the search matches nothing. Default "No matches.". */
  empty: string;
  /** The hint bar under the list: what the arrow keys do. Default "navigate". */
  navigate: string;
  /** The hint bar: what Enter does. Default "select". */
  select: string;
  /** The hint bar's count when one option matches; `{n}` is the number. Default "{n} match". */
  matchOne: string;
  /** The hint bar's count otherwise. Default "{n} matches". */
  matchOther: string;
  /** Accessible name of the × that empties the field (`clearable`). Default "Clear selection". */
  clear: string;
};

/** English defaults of `SelectLabels` (the list's words are the Combobox's). */
export const SELECT_LABELS: SelectLabels = {
  searchPlaceholder: "Search…",
  search: "Search options",
  empty: COMBOBOX_LABELS.empty,
  navigate: COMBOBOX_LABELS.navigate,
  select: COMBOBOX_LABELS.select,
  matchOne: COMBOBOX_LABELS.matchOne,
  matchOther: COMBOBOX_LABELS.matchOther,
  clear: "Clear selection",
};

export type SelectOption = {
  /** What the form posts when this option is picked. */
  value: string;
  /** The text shown in the list and, once picked, in the closed field. */
  label: string;
  /**
   * A heading the option sits under, as in `ComboboxOption.group`: an
   * `<optgroup>` of the native select, a line above the options in the
   * list. The options keep the array's order and a new heading starts
   * whenever the group changes, so keep a group's options together. An
   * option without a group goes before the first group: after one it would
   * read as part of it.
   */
  group?: string;
  /** Shown in the list but cannot be picked. */
  disabled?: boolean;
  /**
   * Rendered before the label in the list, and beside the value in the
   * closed field — a flag, an avatar, a colour swatch, a brand mark. The
   * library ships no flag artwork; pass your own (see `CountryCode.flag`).
   */
  lead?: Html;
  /** A dot in this tone before the label, in the list and beside the closed value (see `ComboboxOption.tone`). */
  tone?: Tone;
};

export type SelectProps = {
  /** Goes on the visible control (so a label's `for` reaches it). */
  id?: string;
  /** The form field the native `<select>` submits as. */
  name?: string;
  /** The selected option's value. @default the first enabled option, when there is no `placeholder` */
  value?: string;
  /** Shown while nothing is selected; with it the field can start empty. */
  placeholder?: string;
  /** The choices, in order. */
  options: SelectOption[];
  /**
   * Accessible name when nothing visible names the control — a toolbar
   * filter. It names the visible button and the native select, and wins
   * over `labelledBy`.
   */
  ariaLabel?: string;
  /**
   * Id(s) of the help or error text that describes the field (FormField
   * passes it): `aria-describedby` on the visible button and on the native
   * select.
   */
  describedBy?: string;
  /**
   * Id of the visible label that names the field (a FormField passes it):
   * `aria-labelledby` on the button and on the native select a page
   * without the script shows.
   */
  labelledBy?: string;
  /** Cannot be opened, and is left out of the submit. */
  disabled?: boolean;
  /** Native constraint: something must be picked. */
  required?: boolean;
  /**
   * The message for a missing required value (`data-msg-required`).
   * Shown on the visible field — by form.js in a `Form({ validate })`, and
   * in a plain form too, where the browser cannot show its own bubble on a
   * hidden native control. @default the browser's text
   */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field): the danger frame and `aria-invalid`. */
  invalid?: boolean;
  /** Control height and type size, matching `Input({ size })`. @default "md" */
  size?: InputSize;
  /**
   * Drop the 12rem minimum width (`--select-min-width`) so the Select takes
   * whatever its container gives it: two Selects side by side in a narrow
   * grid cell share the cell instead of overflowing it. Setting
   * `--select-min-width` on any ancestor does the same for every Select
   * inside.
   */
  fit?: boolean;
  /**
   * A search box at the top of the open list that filters the options as
   * you type (and typing on the closed field starts a search). It is
   * unnamed and belongs to no form, so it never submits and never stops
   * Enter in a sibling field from submitting. A number is a threshold: the
   * box is rendered only when the list holds at least that many options
   * (`searchable: 12`; group headings are not counted), so a two-option
   * select stays plain while a long one can be searched, from one call
   * site or one wrapper. @default true
   */
  searchable?: boolean | number;
  /**
   * A × in the field while it holds a value: it empties the field (back to
   * the `placeholder`, which a clearable Select should have) and fires
   * `change` on the native control. Not shown while `required` is unmet
   * or the field is disabled. @default false
   */
  clearable?: boolean;
  /** Built-in text; see `SelectLabels`. */
  labels?: Partial<SelectLabels>;
  /** Extra classes on the native `<select>`. */
  extraClass?: string;
  /** Extra attributes on the native `<select>` (the control that submits); a `class` merges. */
  attrs?: Attrs;
};

/** The options in order, split where the group changes: one `<optgroup>` each, or bare options. */
function groupRuns(options: SelectOption[]): { group?: string; options: SelectOption[] }[] {
  const runs: { group?: string; options: SelectOption[] }[] = [];
  for (const option of options) {
    const group = option.group || undefined;
    const last = runs[runs.length - 1];
    if (last && last.group === group) last.options.push(option);
    else runs.push({ group, options: [option] });
  }
  return runs;
}

/**
 * A single-choice select that looks and behaves like the Combobox (same
 * field, caret, list, keyboard navigation) — minus free typing. Its
 * visible control is a `<button role="combobox">`, so it never blocks a
 * form's implicit submission (Enter in a search box beside it submits). Two
 * controls, one value: a native `<select>` carries `name` and submits
 * (and is what a no-JS page shows); the combobox UI is what an enhanced
 * page shows, and select.js keeps the two in step both ways. A pick fires
 * `input` and `change` on the native select, then `select:change`
 * (`detail.value`) on the root. Give it an
 * `id` or `name` so the list and options get stable ids. The open list
 * caps at `--dropdown-max-height` and scrolls, with a search box on top
 * unless `searchable: false`.
 *
 * Select or Combobox? A Select is one value out of options the page
 * already holds, posted by a native `<select>` (it works without the
 * script). Reach for a `Combobox` when the server searches the options,
 * when typed text may become a value (`creatable`), or for several values
 * (`multi`, tag fields).
 */
export function Select(props: SelectProps): Html {
  const l = resolveLabels(SELECT_LABELS, props.labels);
  // combobox.js reads the "no matches" wording from the listbox, and only
  // an override needs to travel: its own fallback is the default.
  const emptyOverride = props.labels?.empty;
  const base = props.id ?? (props.name ? `select-${props.name}` : "select");
  // `<base>-list` is the popup (what opens and closes), `<base>-listbox`
  // the scrolling listbox inside it, under the search box.
  const listId = `${base}-list`;
  const listboxId = `${base}-listbox`;
  const searchable = typeof props.searchable === "number"
    ? props.options.length >= props.searchable
    : props.searchable !== false;
  // Like a native select: with no value and no placeholder, the first
  // option is the selection (and what submits).
  const current = props.options.find((o) => o.value === props.value) ??
    (props.placeholder ? undefined : props.options.find((o) => !o.disabled));
  const wrapperClass = cx(
    "select",
    props.invalid && "select--invalid",
    props.disabled && "select--disabled",
    props.size === "sm" && "select--sm",
    props.size === "lg" && "select--lg",
    props.clearable && "select--clearable",
    props.fit && "select--fit",
    props.extraClass,
  );

  const nativeAttrs: Attrs = mergeAttrs(props.attrs, {
    id: `${base}-native`,
    name: props.name,
    disabled: props.disabled ? "" : undefined,
    required: props.required ? "" : undefined,
    "aria-invalid": props.invalid ? "true" : undefined,
    "data-msg-required": props.requiredMessage,
    // Hidden behind the UI, so its errors are reported on the button.
    "data-validate-proxy": `#${base}`,
    ...nameAttrs(props, props.attrs),
    "aria-describedby": props.describedBy,
  });

  const placeholderOption = props.placeholder
    ? html`<option value="" disabled${
      !props.value
        ? html`
          selected
        `
        : ""
    }>${props.placeholder}</option>`
    : "";
  const nativeOption = (option: SelectOption) =>
    html`
      <option value="${option.value}" ${option.value === props.value
        ? html`
          selected
        `
        : ""}${option.disabled
        ? html`
          disabled
        `
        : ""}>${option.label}</option>
    `;
  const options = groupRuns(props.options).map(({ group, options }) =>
    group ? html`<optgroup label="${group}">${options.map(nativeOption)}</optgroup>` : options.map(nativeOption)
  );

  const hasLeads = props.options.some((o) => o.lead);
  const hasTones = props.options.some((o) => o.tone);

  // `form` names no form, so the box has no form owner: it is not a field
  // that blocks implicit submission (a search box beside this Select still
  // submits on Enter), and it is unnamed, so it never posts.
  const search = searchable
    ? html`
      <div
        class="combobox__search">${Icon("search", {
          size: 14,
        })}<input type="search" class="combobox__search-input" id="${base}-search" form="${base}-search-scope" placeholder="${l
          .searchPlaceholder}" aria-label="${l
          .search}" aria-controls="${listboxId}" autocomplete="off" spellcheck="false" data-combobox-search data-validate-skip></div>
    `
    : "";

  // The visible control is a button (the APG "select-only combobox"): a
  // read-only text input would count as a second text field and stop
  // Enter in a sibling search box from submitting its form.
  return html`
    <div class="${wrapperClass}"
      data-select data-validate-group>
      <select${classAttrs(
        "select__native",
        nativeAttrs,
      )}>${placeholderOption}${options}</select><div class="combobox select__ui" data-combobox data-select-ui><div class="combobox__anchor"><div class="combobox__field">${hasLeads
        ? html`<span class="select__lead" data-select-lead aria-hidden="true">${current?.lead ?? ""}</span>`
        : ""}${hasTones
        ? html`
          <span class="select__tone" data-select-tone aria-hidden="true" ${renderAttrs({
            "data-tone": current?.tone,
            hidden: current?.tone ? undefined : "",
          })}>${toneDot("neutral")}</span>
        `
        : ""}<input type="hidden" value="${current
        ?.value ??
        ""}" data-combobox-value><button type="button" class="combobox__input select__button" id="${base}" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-controls="${listboxId}"${renderAttrs(
          {
            disabled: props.disabled ? "" : undefined,
            "aria-invalid": props.invalid ? "true" : undefined,
            "aria-required": props.required ? "true" : undefined,
            // A name given through attrs names the visible control too.
            ...nameAttrs(props, props.attrs),
            "aria-describedby": props.describedBy,
            "data-placeholder": props.placeholder,
          },
        )}><span class="${cx("select__text", !current && "select__text--placeholder")}" data-select-text>${current
        ?.label ?? props.placeholder ?? ""}</span></button>${props.clearable
        ? ClearButton({
          label: l.clear,
          class: "select__clear",
          hook: "data-select-clear",
          filled: Boolean(props.value && current),
          disabled: props.disabled,
        })
        : ""}<span class="combobox__caret">${Icon("chevronDown", {
          size: 15,
        })}</span></div><div class="combobox__list combobox__list--popup" id="${listId}" hidden>${search}<div class="combobox__options" id="${listboxId}" role="listbox"${renderAttrs(
          labelAttrs({ empty: emptyOverride }),
        )}>${ComboboxList({
          id: base,
          options: props.options,
          selected: current?.value,
          labels: l,
        })}</div></div></div></div><template data-select-option><div class="combobox__option" role="option" aria-selected="false" data-value=""><span class="combobox__option-label"></span><span class="combobox__check" aria-hidden="true"></span></div></template></div>
  `;
}
