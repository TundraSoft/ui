import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";

export type ComboboxOption = {
  /** What is submitted when the option is picked. */
  value: string;
  /** What is shown, searched and compared with typed text. */
  label: string;
  /** A heading the option sits under; consecutive options with the same group share one. */
  group?: string;
  /** Secondary text at the end of the row — a role, a count. */
  meta?: string;
  /** Rendered and announced, but not pickable. */
  disabled?: boolean;
  /** Rendered before the label — an avatar or badge. */
  lead?: Html;
};

/** When the list opens: on focus (the whole list at once) or only once something is typed. */
export type ComboboxOpenOn = "focus" | "type";

/**
 * The text around a multi field's tokens. `{label}` is a token's text,
 * `{count}` and `{list}` describe all of them. combobox.js reads the ones
 * that differ from these defaults off `data-label-*` on the root.
 */
export type ComboboxLabels = {
  /** Accessible name of a token's remove button. @default "Remove {label}" */
  remove: string;
  /** Announced, politely, when a token is added. @default "{label} added." */
  added: string;
  /** Announced when several tokens arrive at once (a pasted list). @default "{count} added." */
  addedMany: string;
  /** Announced, politely, when a token is removed. @default "{label} removed." */
  removed: string;
  /** Announced when the text typed is a token already. @default "{label} is already added." */
  duplicate: string;
  /** What the field is described by while it holds tokens. @default "{count} selected: {list}." */
  selected: string;
};

const COMBOBOX_LABELS: ComboboxLabels = {
  remove: "Remove {label}",
  added: "{label} added.",
  addedMany: "{count} added.",
  removed: "{label} removed.",
  duplicate: "{label} is already added.",
  selected: "{count} selected: {list}.",
};

const CREATE_LABEL = 'Create "{value}"';

export type ComboboxProps = {
  /** Required: the listbox is a swap target and needs a stable id. */
  id: string;
  /** The field name the pick is submitted under (one hidden input, or one per token with `multi`). */
  name: string;
  /** Visible label text, tied to the input. */
  label?: string;
  /**
   * The input's accessible name when there is no visible `label` — a
   * toolbar filter ("Organisation"). Names the listbox too. Ignored when
   * `label` or `labelledBy` is given.
   */
  ariaLabel?: string;
  /**
   * Id(s) of the element(s) that name the input — a heading or a toolbar
   * caption already on the page. Wins over `label` and `ariaLabel`.
   */
  labelledBy?: string;
  /** Placeholder of the text input. */
  placeholder?: string;
  /** Current text in the input (what the server matched against). */
  query?: string;
  /** The options the list holds — all of them, or the page the server matched. */
  options: ComboboxOption[];
  /**
   * The picked value(s). With `creatable`, a value no option holds is one
   * that was created: it is shown as its own text.
   */
  selected?: string | string[];
  /**
   * Options for picked values that `options` does not hold — with a
   * server-searched list the first page rarely contains them, and a token
   * (or a single combobox's text) would otherwise show the raw value.
   * Used for labels only; never rendered in the list.
   */
  selectedOptions?: ComboboxOption[];
  /** Render the list open (a server-rendered search result). */
  open?: boolean;
  /** Several picks, shown as tokens in the field. */
  multi?: boolean;
  /**
   * Text that matches no option can be added. The list then ends with a
   * "Create …" row (`createLabel`) — a real option: the arrows reach it,
   * Enter or a click takes it — whenever the text typed is not an option's
   * label and not already picked (compared trimmed, ignoring case). Single:
   * the text becomes the value. `multi`: it becomes a token. Either way
   * `combobox:create` fires on the root (`detail.value` is the text) so the
   * page can persist it.
   *
   * What is submitted: `<name>` carries every pick as before — the option's
   * value, or the text of a created one — and `<name>-new` repeats the
   * created ones, so `<name>-new` is how a handler tells the two apart
   * (`picksFrom()` in `shared/compose` splits them). Without the script
   * nothing can be picked from a list, so the text box itself posts as
   * `<name>-new`: match that text against your labels before creating
   * anything, which a handler has to do anyway.
   *
   * With `action` the route decides: it renders the row by passing the
   * query as `ComboboxList({ create })` when the text names nothing yet.
   */
  creatable?: boolean;
  /** The create row's text; `{value}` is what was typed. @default 'Create "{value}"' */
  createLabel?: string;
  /**
   * A pick is required: one option (single) or at least one token
   * (`multi`). combobox.js keeps a custom validity on the input while
   * nothing is picked — typed text that matches nothing does not count —
   * so the browser (a plain form) or form.js (`Form({ validate })`)
   * reports it like any rule. The server must check it too.
   */
  required?: boolean;
  /**
   * The message while nothing is picked.
   * @default "Please select an item in the list." / "Please select at least one item."
   */
  requiredMessage?: string;
  /** Nothing can be typed, picked or removed, and nothing is submitted. */
  disabled?: boolean;
  /** The field is in error (`aria-invalid` and the danger border). Implied by `error`. */
  invalid?: boolean;
  /**
   * An error message under the field — `RapidFormError.fields[name]`. It
   * sits in the slot form.js reports into, so inside `Form({ validate })`
   * it goes when the field is edited.
   */
  error?: string;
  /**
   * URL that returns a fresh `ComboboxList(...)` fragment for `?q=<text>`.
   * combobox.js debounces `input` and calls `window.rapid.swap()` on it;
   * without it (or without rAPId's runtime) the rendered options are
   * filtered client-side instead.
   */
  action?: string;
  /**
   * With `action`: fetch the list once when the field first gets focus,
   * before anything is typed (`?q=` empty) — "the organisation's tags"
   * rather than an empty box. Without it the first fetch waits for typing.
   */
  loadOnFocus?: boolean;
  /**
   * When the list opens. `"type"` keeps it shut on focus and click, and
   * opens it (fetching first, with `action`) only once `minChars`
   * characters are typed — nothing loads for someone who only tabs past.
   * @default "focus"
   */
  openOn?: ComboboxOpenOn;
  /** With `openOn: "type"`: characters needed before the list opens. @default 1 */
  minChars?: number;
  /**
   * The chevron at the end of the field (a click on it toggles the list).
   * @default true, false with `openOn: "type"` (there is no list to show
   * until something is typed)
   */
  caret?: boolean;
  /**
   * `multi` only: options already picked (shown as tokens) are left out of
   * the list each time it opens or is searched. While it stays open a pick
   * keeps its row, ticked, so the rows under the pointer do not move.
   * @default true
   */
  hideSelected?: boolean;
  /** Shown when a search matches only options that are already picked. @default "Already selected." */
  selectedText?: string;
  /**
   * How many options match in all, when `options` is one page of them
   * (a server-searched list capped at, say, 50). Above `options.length`
   * the list ends with a note — `moreText` — and the hints count shows it.
   */
  total?: number;
  /**
   * The note under a capped list; `{shown}` and `{total}` are filled in.
   * @default "Showing {shown} of {total}. Keep typing to narrow."
   */
  moreText?: string;
  /** Shown when nothing matches. @default "No matches." */
  emptyText?: string;
  /** Help text under the field. */
  hint?: string;
  /**
   * The keyboard-hint bar under the list ("↑↓ navigate · ↵ select · 12
   * matches"). Turn it off where the list reads as a dropdown, not a
   * search. @default true
   */
  hints?: boolean;
  /** The text around tokens (`multi`): the remove button's name and what is announced. */
  labels?: Partial<ComboboxLabels>;
  /** Extra attributes for the root element; `class` merges. */
  attrs?: Attrs;
};

/** `{name}` placeholders in a label, filled in. Unknown names are left as written. */
const fill = (text: string, vars: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in vars ? String(vars[key]) : whole));

/** The comparison "is this text an option or a token already": trimmed, case ignored. combobox.js does the same. */
const fold = (text: string): string => text.normalize("NFC").trim().toLowerCase();
const same = (a: string, b: string): boolean => fold(a) === fold(b);

/** The labels that differ from what combobox.js already knows, as `data-label-*`. */
function labelAttrs(labels: Partial<Record<string, string>> | undefined): Attrs {
  const out: Attrs = {};
  for (const [key, text] of Object.entries(labels ?? {})) {
    if (text === undefined || text === (COMBOBOX_LABELS as Record<string, string>)[key]) continue;
    out[`data-label-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`] = text;
  }
  return out;
}

/**
 * Wraps the matched substring in <mark>-equivalent markup. The query is
 * only ever used to *locate* the match — the label itself is what gets
 * interpolated, so it stays escaped.
 */
function withMatch(label: string, query?: string): Html {
  if (!query) return html`${label}`;
  const i = label.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) return html`${label}`;
  return html`${label.slice(0, i)}<span class="combobox__match">${label.slice(i, i + query.length)}</span>${
    label.slice(i + query.length)
  }`;
}

const toSet = (selected?: string | string[]) =>
  new Set(Array.isArray(selected) ? selected : selected ? [selected] : []);

/**
 * The "Create …" row: an option like any other (the arrows reach it, Enter
 * and a click take it) whose value is the text itself. combobox.js clones
 * it from the root's <template> when it filters on the page.
 */
function createOption(id: string, text: string, label: string | undefined): Html {
  return html`
    <div class="combobox__option combobox__option--create" role="option" id="${id}-opt-create" aria-selected="false"
      data-combobox-create data-value="${text}"
      ${renderAttrs({
        "data-label-create": label === CREATE_LABEL ? undefined : label,
      })}><span class="combobox__option-lead" aria-hidden="true">${Icon("plus", {
        size: 15,
      })}</span><span class="combobox__option-label">${fill(label ?? CREATE_LABEL, { value: text })}</span></div>
  `;
}

export type ComboboxListProps =
  & Pick<
    ComboboxProps,
    "id" | "options" | "query" | "selected" | "emptyText" | "total" | "moreText" | "createLabel"
  >
  & {
    /**
     * Text to offer as a "Create …" row after the options (a creatable
     * Combobox, a `TagInput` with suggestions). The route passes the query
     * when it names nothing that exists yet — it knows; with a
     * server-searched list the page cannot. Empty or absent: no row.
     */
    create?: string;
  };

const count = (n: number) => n.toLocaleString("en");

/**
 * The listbox alone — what a route returns for a swap of `#<id>-list`
 * (§3: every swap target needs a self-contained partial).
 */
export function ComboboxList(props: ComboboxListProps): Html {
  const selected = toSet(props.selected);
  let lastGroup: string | undefined;
  const rows = props.options.flatMap((opt, i) => {
    const out: Html[] = [];
    if (opt.group && opt.group !== lastGroup) {
      lastGroup = opt.group;
      out.push(html`<div class="combobox__group" role="presentation">${opt.group}</div>`);
    }
    const isSelected = selected.has(opt.value);
    out.push(html`
      <div class="combobox__option" role="option" id="${props.id}-opt-${i}" aria-selected="${isSelected
        ? "true"
        : "false"}" ${opt.disabled
        ? html`
          aria-disabled="true"
        `
        : ""}
        data-value="${opt.value}">${opt.lead
          ? html`<span class="combobox__option-lead">${opt.lead}</span>`
          : ""}<span class="combobox__option-label">${withMatch(
            opt.label,
            props.query,
          )}</span>${opt.meta
          ? html`<span class="combobox__option-meta">${opt.meta}</span>`
          : ""}<span class="combobox__check" aria-hidden="true">${Icon("check", { size: 15 })}</span></div>
    `);
    return out;
  });

  const shown = props.options.length;
  const total = props.total !== undefined && props.total > shown ? props.total : undefined;
  const more = total === undefined ? "" : html`<div class="combobox__more" role="presentation">${
    (props.moreText ??
      "Showing {shown} of {total}. Keep typing to narrow.").replace("{shown}", count(shown)).replace(
        "{total}",
        count(total),
      )
  }</div>`;
  const matches = total ?? shown;
  // The create row stands in for "No matches.": there is something to do.
  const create = props.create?.trim() ? createOption(props.id, props.create.trim(), props.createLabel) : "";

  return html`
    ${rows.length
      ? rows
      : create
      ? ""
      : html`<div class="combobox__empty" role="option" aria-disabled="true">${
        props.emptyText ?? "No matches."
      }</div>`}${create}${more}<div
      class="combobox__hints"><span>&uarr;&darr; navigate</span><span>&crarr; select</span><span class="combobox__count"${renderAttrs(
        { "data-combobox-total": total === undefined ? undefined : String(total) },
      )}>${matches === 1 ? "1 match" : `${count(matches)} matches`}</span></div>
  `;
}

/** The token summary the input is described by, and the polite live region changes are announced in. */
const tokenStatus = (id: string, summary: string): Html =>
  html`
    <span class="sr-only" id="${id}-selected" data-combobox-selected>${summary}</span><span class="sr-only"
      role="status" data-combobox-status></span>
  `;

/** The error slot (the one form.js reports into) and the help text, which gives way to it. */
const fieldNotes = (id: string, error: string | undefined, hint: string | undefined, hintId?: string): Html =>
  html`${error ? html`<p class="form-field__error" id="${id}-error" role="alert">${error}</p>` : ""}${
    hint
      ? html`
        <span class="form-field__help" ${renderAttrs({ id: hintId, hidden: error ? "" : undefined })}>${hint}</span>
      `
      : ""
  }`;

const ids = (...parts: (string | false | undefined)[]): string | undefined =>
  parts.filter(Boolean).join(" ") || undefined;

/**
 * Free text over a listbox: type to filter, pick with the arrows and Enter
 * or a click. The value travels in a hidden input (single) or one per
 * token (`multi`); the text box itself is never submitted. `action` makes
 * the server filter (it answers with `ComboboxList`), `creatable` lets
 * text that matches nothing become a value.
 */
export function Combobox(props: ComboboxProps): Html {
  const listId = `${props.id}-list`;
  const selected = toSet(props.selected);
  const known = [...props.options, ...(props.selectedOptions ?? [])];
  const labels = { ...COMBOBOX_LABELS, ...props.labels };
  const creatable = Boolean(props.creatable);
  const newName = creatable ? `${props.name}-new` : undefined;
  const disabled = props.disabled ? "" : undefined;
  const invalid = Boolean(props.invalid || props.error);
  const current = props.multi ? undefined : known.find((o) => selected.has(o.value));
  // A value no option holds is one that was created: its text is its label.
  const createdText = !props.multi && creatable && !current ? [...selected][0] ?? "" : "";
  const typeOnly = props.openOn === "type";
  // One name for the input and its listbox: an explicit labelledBy, else
  // the visible label, else ariaLabel.
  const labelId = props.label ? `${props.id}-label` : undefined;
  const labelledBy = props.labelledBy ?? labelId;
  const ariaLabel = labelledBy ? undefined : props.ariaLabel;

  const tokenLabels: string[] = [];
  const tokens = props.multi
    ? [...selected].map((v) => {
      const opt = known.find((o) => o.value === v);
      const label = opt?.label ?? v;
      tokenLabels.push(label);
      return html`
        <span
          class="combobox__token">${label}<button type="button" class="combobox__token-remove" aria-label="${fill(
            labels.remove,
            { label },
          )}" data-combobox-remove="${v}"${renderAttrs({ disabled })}>${Icon("x", {
            size: 11,
          })}</button><input type="hidden" name="${props
            .name}" value="${v}"${renderAttrs({ disabled })}>${newName && !opt
            ? html`<input type="hidden" name="${newName}" value="${v}" data-combobox-new${renderAttrs({ disabled })}>`
            : ""}</span>
      `;
    })
    : [];

  // The *value* travels in a hidden input; the visible text input is
  // unnamed so the form never submits a display label by mistake. A
  // creatable field is the exception while there is no script: nothing can
  // be picked then, so the text box posts (as `<name>-new`) and the value
  // inputs wait, disabled, for combobox.js to switch the two over.
  const valueInput = props.multi
    ? ""
    : html`<input type="hidden" name="${props.name}" value="${current?.value ?? createdText}" data-combobox-value${
      renderAttrs({ disabled: creatable ? "" : disabled })
    }>${
      newName ? html`<input type="hidden" name="${newName}" value="${createdText}" data-combobox-new disabled>` : ""
    }`;

  // The text a server-rendered search offers to create: the same rule
  // combobox.js applies to what is typed on the page.
  const query = props.query?.trim() ?? "";
  const offer = creatable && !props.disabled && query !== "" && !props.options.some((o) => same(o.label, query)) &&
    ![...selected].some((v) => same(known.find((o) => o.value === v)?.label ?? v, query));

  const rootAttrs = mergeAttrs(props.attrs, {
    "data-combobox-name": props.multi ? props.name : undefined,
    "data-combobox-hide-selected": props.multi && props.hideSelected !== false ? "" : undefined,
    "data-combobox-creatable": creatable ? "" : undefined,
    ...labelAttrs(props.labels),
  });

  return html`
    <div${classAttrs(
      "combobox",
      rootAttrs,
      props.multi && "combobox--multi",
      props.open && "combobox--open",
      props.hints === false && "combobox--no-hints",
      props.disabled && "combobox--disabled",
      invalid && "combobox--invalid",
    )}
      data-combobox>${props.label
        ? html`<label class="form-field__label" id="${labelId}" for="${props.id}">${props.label}</label>`
        : ""}<div class="combobox__anchor"><div class="combobox__field">${tokens}${valueInput}<input class="combobox__input" id="${props
        .id}" type="text" role="combobox" autocomplete="off" value="${props.query ?? current?.label ??
        createdText}" placeholder="${props.placeholder ?? ""}" aria-expanded="${props.open
        ? "true"
        : "false"}" aria-controls="${listId}" aria-autocomplete="list"${renderAttrs({
          // Creatable, no script: the text is what posts — and what a
          // required field then needs, unless tokens are there already.
          name: newName,
          required: creatable && props.required && !tokens.length ? "" : undefined,
          disabled,
          "aria-label": ariaLabel,
          // A visible <label for> already names the input; only a caller's
          // own labelledBy goes on it.
          "aria-labelledby": props.labelledBy,
          "aria-invalid": invalid ? "true" : undefined,
          "aria-describedby": ids(props.error && `${props.id}-error`, props.multi && `${props.id}-selected`),
          "data-combobox-action": props.action,
          "data-combobox-load-on-focus": props.action && props.loadOnFocus && !typeOnly ? "" : undefined,
          "data-combobox-open-on": typeOnly ? "type" : undefined,
          "data-combobox-min-chars": typeOnly && props.minChars !== undefined ? String(props.minChars) : undefined,
          "data-combobox-target": props.action ? `#${listId}` : undefined,
          "aria-required": props.required ? "true" : undefined,
          "data-combobox-required": props.required
            ? props.requiredMessage ??
              (props.multi ? "Please select at least one item." : "Please select an item in the list.")
            : undefined,
        })}>${(props.caret ?? !typeOnly)
        ? html`<span class="combobox__caret">${Icon("chevronDown", { size: 15 })}</span>`
        : ""}</div><div class="combobox__list" id="${listId}" role="listbox"${renderAttrs({
          "aria-label": ariaLabel,
          "aria-labelledby": labelledBy,
          "aria-multiselectable": props.multi ? "true" : undefined,
          "data-combobox-empty": props.emptyText,
          "data-combobox-selected-text": props.multi ? props.selectedText : undefined,
        })}${props.open ? "" : html`
        hidden
      `}>${ComboboxList({ ...props, create: offer ? query : undefined })}</div></div>${props.multi
        ? tokenStatus(
          props.id,
          tokenLabels.length ? fill(labels.selected, { count: tokenLabels.length, list: tokenLabels.join(", ") }) : "",
        )
        : ""}${creatable
        ? html`<template data-combobox-create-template>${createOption(props.id, "", props.createLabel)}</template>`
        : ""}${fieldNotes(props.id, props.error, props.hint)}</div>
  `;
}

/**
 * Every piece of text a `TagInput` shows or announces, and the messages it
 * refuses a token with. `{label}` and `{value}` are a token's text,
 * `{count}` and `{list}` all of them, `{max}` the limit that was hit.
 */
export type TagInputLabels = {
  /** Accessible name of a token's remove button. @default "Remove {label}" */
  remove: string;
  /** Announced, politely, when a token is added. @default "{label} added." */
  added: string;
  /** Announced when several tokens arrive at once (a pasted list). @default "{count} added." */
  addedMany: string;
  /** Announced, politely, when a token is removed. @default "{label} removed." */
  removed: string;
  /** Announced when the text typed is a token already. @default "{label} is already added." */
  duplicate: string;
  /** What the field is described by while it holds tokens. @default "{count} added: {list}." */
  selected: string;
  /** The row of a suggestion list that adds the text as typed. @default 'Add "{value}"' */
  create: string;
  /** `required` with no token. @default "Add at least one tag." */
  required: string;
  /** A token `pattern` does not match. @default "“{value}” is not a valid tag." */
  pattern: string;
  /** A token longer than `maxLength`. @default "A tag can be at most {max} characters long." */
  maxLength: string;
  /** A token beyond `max`. @default "No more than {max} tags." */
  max: string;
};

const TAG_INPUT_LABELS: TagInputLabels = {
  ...COMBOBOX_LABELS,
  selected: "{count} added: {list}.",
  create: 'Add "{value}"',
  required: "Add at least one tag.",
  pattern: "“{value}” is not a valid tag.",
  maxLength: "A tag can be at most {max} characters long.",
  max: "No more than {max} tags.",
};

export type TagInputProps = {
  /** Required: the label, the suggestion list, the summary and the error slot derive their ids from it. */
  id: string;
  /**
   * The field name. With the script every token is a hidden input of this
   * name; without it the text box posts the whole separated list under it.
   * `tagsFrom()` in `shared/compose` reads either.
   */
  name: string;
  /** Visible label text, tied to the input. */
  label?: string;
  /** The input's accessible name when there is no visible `label`. Ignored when `label` or `labelledBy` is given. */
  ariaLabel?: string;
  /** Id(s) of the element(s) that name the input. Wins over `label` and `ariaLabel`. */
  labelledBy?: string;
  /** Placeholder of the text box. */
  placeholder?: string;
  /** The tokens. Rendered as one separated list in the text box, which the script turns into tokens. */
  value?: string[];
  /**
   * What ends a token as it is typed, and splits a pasted list (a paste
   * also splits on line breaks and tabs). Enter always ends one. The first
   * is what the no-script list is joined with. A tag cannot contain one.
   * @default [","]
   */
  separators?: string[];
  /** The most tokens the field takes; one more is refused with `labels.max`. */
  max?: number;
  /** The longest a token may be, in characters; a longer one is refused with `labels.maxLength`. */
  maxLength?: number;
  /**
   * A regular expression every token must match in full, as the `pattern`
   * attribute would (`"[a-z0-9-]+"`). A token that does not is refused —
   * left in the text box, with `labels.pattern` as the field's validity, so
   * form.js (or the browser, in a plain form) reports it. The server must
   * check every token too.
   */
  pattern?: string;
  /** At least one token is needed; reported like any rule, worded by `labels.required`. */
  required?: boolean;
  /** Nothing can be typed or removed, and nothing is submitted. */
  disabled?: boolean;
  /** The field is in error (`aria-invalid` and the danger border). Implied by `error`. */
  invalid?: boolean;
  /**
   * An error message under the field — `RapidFormError.fields[name]`.
   * Inside `Form({ validate })` it goes when the field is edited.
   */
  error?: string;
  /** Help text under the field. */
  hint?: string;
  /**
   * Tags to offer while typing: the field is then a creatable multi
   * Combobox — a listbox under the text box, filtered as you type, ending
   * with a row that adds the text as typed.
   */
  suggestions?: string[];
  /**
   * URL that returns the suggestions for `?q=<text>` as a
   * `ComboboxList({ id, options, query, create })` fragment (value and
   * label of an option are both the tag). Needs rAPId's runtime; without
   * it `suggestions` are filtered on the page.
   */
  action?: string;
  /** When the suggestion list opens. @default "type" */
  openOn?: ComboboxOpenOn;
  /** With `openOn: "type"`: characters needed before the list opens. @default 1 */
  minChars?: number;
  /**
   * Text still in the box becomes a token when focus leaves the field (it
   * always does when the form is submitted). @default true
   */
  addOnBlur?: boolean;
  /** Any of the built-in text, replaced. */
  labels?: Partial<TagInputLabels>;
  /** Extra attributes for the root element; `class` merges. */
  attrs?: Attrs;
};

/**
 * A free-text token field: type a tag and press Enter or a separator,
 * paste a separated list, remove a token with its button or Backspace.
 * Progressive: the markup is one text box holding the separated list
 * (named `name`, so that is what a page without the script posts);
 * combobox.js turns the list into tokens, each a hidden input of the same
 * name. `tagsFrom(body, name)` in `shared/compose` returns the tags from
 * either. `combobox:create` fires for every tag typed in,
 * `combobox:change` (`detail.values`) whenever the set changes.
 */
export function TagInput(props: TagInputProps): Html {
  const labels = { ...TAG_INPUT_LABELS, ...props.labels };
  const given = (props.separators ?? []).filter((s) => s !== "");
  const separators = given.length ? given : [","];
  const joiner = separators[0].trim() === "" ? separators[0] : `${separators[0]} `;
  const tags: string[] = [];
  for (const tag of props.value ?? []) {
    if (tag.trim() && !tags.some((t) => same(t, tag))) tags.push(tag.trim());
  }
  const listId = `${props.id}-list`;
  const hasList = Boolean(props.suggestions?.length || props.action);
  const typeOnly = (props.openOn ?? "type") === "type";
  const disabled = props.disabled ? "" : undefined;
  const invalid = Boolean(props.invalid || props.error);
  const labelId = props.label ? `${props.id}-label` : undefined;
  const labelledBy = props.labelledBy ?? labelId;
  const ariaLabel = labelledBy ? undefined : props.ariaLabel;
  const hintId = props.hint ? `${props.id}-hint` : undefined;
  const limit = (n: number | undefined) => (n !== undefined && n > 0 ? String(Math.floor(n)) : undefined);

  const rootAttrs = mergeAttrs(props.attrs, {
    "data-combobox-name": props.name,
    "data-combobox-hide-selected": hasList ? "" : undefined,
    "data-combobox-creatable": "",
    "data-tag-input": "",
    "data-tag-separators": JSON.stringify(separators),
    "data-tag-max": limit(props.max),
    "data-tag-max-length": limit(props.maxLength),
    "data-tag-pattern": props.pattern,
    "data-tag-blur": props.addOnBlur === false ? "false" : undefined,
    ...labelAttrs({
      remove: labels.remove,
      added: labels.added,
      addedMany: labels.addedMany,
      removed: labels.removed,
      duplicate: labels.duplicate,
      selected: labels.selected,
    }),
  });

  const list = hasList
    ? html`
      <div class="combobox__list" id="${listId}" role="listbox" aria-multiselectable="true" ${renderAttrs({
        "aria-label": ariaLabel,
        "aria-labelledby": labelledBy,
      })}
        hidden>${ComboboxList({
          id: props.id,
          options: (props.suggestions ?? []).map((tag) => ({ value: tag, label: tag })),
          selected: tags,
          createLabel: labels.create,
        })}</div>
    `
    : "";

  return html`
    <div${classAttrs(
      "combobox",
      rootAttrs,
      "combobox--multi",
      "combobox--tags",
      "combobox--no-hints",
      props.disabled && "combobox--disabled",
      invalid && "combobox--invalid",
    )}
      data-combobox>${props.label
        ? html`<label class="form-field__label" id="${labelId}" for="${props.id}">${props.label}</label>`
        : ""}<div class="combobox__anchor"><div class="combobox__field"><input class="combobox__input" id="${props
        .id}" type="text" name="${props.name}" value="${tags.join(
          joiner,
        )}" autocomplete="off" data-combobox-entry${renderAttrs({
          placeholder: props.placeholder,
          // With a list it is a combobox; without one it is a plain text box.
          role: hasList ? "combobox" : undefined,
          "aria-expanded": hasList ? "false" : undefined,
          "aria-controls": hasList ? listId : undefined,
          "aria-autocomplete": hasList ? "list" : undefined,
          // Native while the box holds the whole list; combobox.js takes it
          // off (a box emptied into tokens is not a missing value).
          required: props.required ? "" : undefined,
          disabled,
          "aria-label": ariaLabel,
          "aria-labelledby": props.labelledBy,
          "aria-required": props.required ? "true" : undefined,
          "aria-invalid": invalid ? "true" : undefined,
          // (The help text stands aside for an error, and is not read with it.)
          "aria-describedby": ids(props.error && `${props.id}-error`, `${props.id}-selected`, !props.error && hintId),
          "data-combobox-action": hasList ? props.action : undefined,
          "data-combobox-target": hasList && props.action ? `#${listId}` : undefined,
          "data-combobox-open-on": hasList && typeOnly ? "type" : undefined,
          "data-combobox-min-chars": hasList && typeOnly && props.minChars !== undefined
            ? String(props.minChars)
            : undefined,
          "data-combobox-required": props.required ? labels.required : undefined,
          "data-msg-pattern": props.pattern ? labels.pattern : undefined,
          "data-msg-max-length": limit(props.maxLength) ? labels.maxLength : undefined,
          "data-msg-max": limit(props.max) ? labels.max : undefined,
        })}></div>${list}</div>${tokenStatus(props.id, "")}${hasList
        ? html`<template data-combobox-create-template>${createOption(props.id, "", labels.create)}</template>`
        : ""}${fieldNotes(props.id, props.error, props.hint, hintId)}</div>
  `;
}
