import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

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
 * Every piece of text a `Combobox` prints of its own: the list's notes
 * and hint bar, the wording of a missing pick, and the text around a
 * multi field's tokens. `{label}` is a token's text, `{count}` and
 * `{list}` describe all of them, `{value}` is what was typed, `{n}` a
 * count. What combobox.js writes later travels in the markup, and only
 * where it differs from these defaults (the script knows them):
 * `data-label-*` on the root for the tokens, on the count for the
 * matches, on the create row for its text.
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
  /** The create row's text (`creatable`); `{value}` is what was typed. @default 'Create "{value}"' */
  create: string;
  /** Shown in the list when nothing matches. @default "No matches." */
  empty: string;
  /** Shown when a search matches only options that are already picked (`multi`). @default "Already selected." */
  alreadySelected: string;
  /** The note under a capped list (`total`); `{shown}` and `{total}` are filled in. @default "Showing {shown} of {total}. Keep typing to narrow." */
  more: string;
  /** The hint bar: what the arrow keys do. @default "navigate" */
  navigate: string;
  /** The hint bar: what Enter does. @default "select" */
  select: string;
  /** The hint bar's count when one option matches. @default "{n} match" */
  matchOne: string;
  /** The hint bar's count otherwise. @default "{n} matches" */
  matchOther: string;
  /** Reported while a required field has no pick, unless `requiredMessage` words it. @default "Please select an item in the list." */
  required: string;
  /** The same for a required `multi` field with no token. @default "Please select at least one item." */
  requiredMulti: string;
  /** The create form's heading (`createForm`). @default "New item" */
  createTitle: string;
  /** The create form's save button. @default "Create" */
  createSave: string;
  /** The create form's cancel button. @default "Cancel" */
  createCancel: string;
  /** Accessible name of the + button that opens the create form (`createButton`). @default "Create new" */
  createOpen: string;
  /** Shown in the create form when saving failed and the reply said nothing more. @default "Could not create it. Try again." */
  createFailed: string;
};

/** English defaults of {@link ComboboxLabels}. */
export const COMBOBOX_LABELS: ComboboxLabels = {
  remove: "Remove {label}",
  added: "{label} added.",
  addedMany: "{count} added.",
  removed: "{label} removed.",
  duplicate: "{label} is already added.",
  selected: "{count} selected: {list}.",
  create: 'Create "{value}"',
  empty: "No matches.",
  alreadySelected: "Already selected.",
  more: "Showing {shown} of {total}. Keep typing to narrow.",
  navigate: "navigate",
  select: "select",
  matchOne: "{n} match",
  matchOther: "{n} matches",
  required: "Please select an item in the list.",
  requiredMulti: "Please select at least one item.",
  createTitle: "New item",
  createSave: "Create",
  createCancel: "Cancel",
  createOpen: "Create new",
  createFailed: "Could not create it. Try again.",
};

/** The part of {@link ComboboxLabels} a `ComboboxList` prints: what a route passes with the fragment it answers. */
export type ComboboxListLabels = Pick<
  ComboboxLabels,
  "create" | "empty" | "more" | "navigate" | "select" | "matchOne" | "matchOther"
>;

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
  /**
   * Older form of `labels.create`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.create`.
   */
  createLabel?: string;
  /**
   * Fields asked for before something is created — a category, a colour,
   * who it is shared with: any markup, kit controls included. Picking
   * "Create …" (or the + button, `createButton`) opens them in a panel
   * under the field instead of adding the bare text; the field marked
   * `data-combobox-create-text` (else the first text field) gets what was
   * typed. Implies `creatable`.
   *
   * The fields belong to no form — they are rendered in a disabled
   * `<fieldset>` and the script gives each a `form` attribute naming none —
   * so a Combobox inside a bigger form never posts them with it. Saving
   * (the panel's button, or Enter in a field) checks their native rules,
   * then:
   *
   * 1. fires `combobox:creating` on the root, cancelable, with
   *    `detail: { text, data, done(option), fail(message) }` (`data` is a
   *    `FormData` of the fields). Call `preventDefault()` to handle it
   *    yourself — an API call, a dialog of your own — then
   *    `done({ value, label, lead? })` (`lead` is text or a Node) or
   *    `fail("why")`;
   * 2. otherwise, with `createAction`, POSTs the fields there;
   * 3. otherwise adds the typed text as a created value, as `creatable` does.
   *
   * Whatever is created also joins the list as an option, so removing its
   * token offers it again; with `action` the list is fetched again too.
   */
  createForm?: Html;
  /**
   * Where `createForm` saves: a POST of the fields (urlencoded, with the
   * CSRF and swap headers from `<body data-*>`). Answer with
   * `ComboboxCreated({ value, label, lead? })` once it exists; any other
   * reply is the fields again, rendered with their errors (§6), and
   * replaces them in place.
   */
  createAction?: string;
  /** A + button in the field that opens `createForm` with nothing typed. */
  createButton?: boolean;
  /**
   * `multi`: a token shows its option's `lead` (a kind chip, an avatar)
   * before its text — also for options created through `createForm`.
   */
  tokenLead?: boolean;
  /**
   * A pick is required: one option (single) or at least one token
   * (`multi`). combobox.js keeps a custom validity on the input while
   * nothing is picked — typed text that matches nothing does not count —
   * so the browser (a plain form) or form.js (`Form({ validate })`)
   * reports it like any rule. The server must check it too.
   */
  required?: boolean;
  /** This field's wording while nothing is picked. @default `labels.required` / `labels.requiredMulti` */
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
  /**
   * Older form of `labels.alreadySelected`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.alreadySelected`.
   */
  selectedText?: string;
  /**
   * How many options match in all, when `options` is one page of them
   * (a server-searched list capped at, say, 50). Above `options.length`
   * the list ends with a note — `moreText` — and the hints count shows it.
   */
  total?: number;
  /**
   * Older form of `labels.more`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.more`.
   */
  moreText?: string;
  /**
   * Older form of `labels.empty`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.empty`.
   */
  emptyText?: string;
  /** Help text under the field. */
  hint?: string;
  /**
   * The keyboard-hint bar under the list ("↑↓ navigate · ↵ select · 12
   * matches"). Turn it off where the list reads as a dropdown, not a
   * search. @default true
   */
  hints?: boolean;
  /** Built-in text, any subset replaced (see {@link ComboboxLabels}). */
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

/** A label, when it is not the one combobox.js already knows: only those travel in the markup. */
const changed = (text: string, key: keyof ComboboxLabels): string | undefined =>
  text === COMBOBOX_LABELS[key] ? undefined : text;

/** The token wording combobox.js writes with, as `data-label-*` for the root (the ones that differ). */
const tokenLabelAttrs = (
  l: Pick<ComboboxLabels, "remove" | "added" | "addedMany" | "removed" | "duplicate" | "selected">,
): Attrs =>
  labelAttrs({
    remove: changed(l.remove, "remove"),
    added: changed(l.added, "added"),
    addedMany: changed(l.addedMany, "addedMany"),
    removed: changed(l.removed, "removed"),
    duplicate: changed(l.duplicate, "duplicate"),
    selected: changed(l.selected, "selected"),
  });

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
function createOption(id: string, text: string, label: string): Html {
  return html`
    <div class="combobox__option combobox__option--create" role="option" id="${id}-opt-create" aria-selected="false"
      data-combobox-create data-value="${text}"
      ${renderAttrs({
        "data-label-create": changed(label, "create"),
      })}><span class="combobox__option-lead" aria-hidden="true">${Icon("plus", {
        size: 15,
      })}</span><span class="combobox__option-label">${fill(label, { value: text })}</span></div>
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
    /**
     * The list's own text, any subset replaced (see
     * {@link ComboboxListLabels}): pass what the `Combobox` (or `Select`,
     * or `TagInput`) around it was given, so a swapped-in list reads the
     * same.
     */
    labels?: Partial<ComboboxListLabels>;
  };

const count = (n: number) => n.toLocaleString("en");

/**
 * The listbox alone — what a route returns for a swap of `#<id>-list`
 * (§3: every swap target needs a self-contained partial).
 */
export function ComboboxList(props: ComboboxListProps): Html {
  const l = resolveLabels(COMBOBOX_LABELS, props.labels, {
    empty: props.emptyText,
    more: props.moreText,
    create: props.createLabel,
  });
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
          : ""}<span class="combobox__check" aria-hidden="true"></span></div>
    `);
    return out;
  });

  const shown = props.options.length;
  const total = props.total !== undefined && props.total > shown ? props.total : undefined;
  const more = total === undefined
    ? ""
    : html`<div class="combobox__more" role="presentation">${
      l.more.replace("{shown}", count(shown)).replace("{total}", count(total))
    }</div>`;
  const matches = total ?? shown;
  // The create row stands in for "No matches.": there is something to do.
  const create = props.create?.trim() ? createOption(props.id, props.create.trim(), l.create) : "";

  return html`
    ${rows.length
      ? rows
      : create
      ? ""
      : html`<div class="combobox__empty" role="option" aria-disabled="true">${l.empty}</div>`}${create}${more}<div
      class="combobox__hints"><span>&uarr;&darr; ${l.navigate}</span><span>&crarr; ${l
        .select}</span><span class="combobox__count"${renderAttrs(
          {
            "data-combobox-total": total === undefined ? undefined : String(total),
            // What combobox.js rewrites the count with as the list is filtered.
            ...labelAttrs({
              matchOne: changed(l.matchOne, "matchOne"),
              matchOther: changed(l.matchOther, "matchOther"),
            }),
          },
        )}>${fill(matches === 1 ? l.matchOne : l.matchOther, { n: count(matches) })}</span></div>
  `;
}

/**
 * A multi field's tokens, each with its remove button and the hidden input
 * that posts it — and, last, one empty token: the one combobox.js clones
 * when a token is added on the page (`<template data-combobox-token>`), so
 * a token is drawn in one place. Its remove button is named by the
 * unfilled pattern.
 */
function drawTokens(o: {
  multi: boolean;
  values: string[];
  known: ComboboxOption[];
  name: string;
  /** The name created values are repeated under (a creatable Combobox). */
  newName?: string;
  disabled?: string;
  /** `labels.remove`. */
  remove: string;
  /** Draw the option's lead in its token. */
  lead?: boolean;
}): { tokens: Html[]; labels: string[]; blank: Html | undefined } {
  const labels: string[] = [];
  const { newName, disabled } = o;
  const tokens = o.multi
    ? [...o.values, undefined].map((value) => {
      const v = value ?? "";
      const opt = value === undefined ? undefined : o.known.find((x) => x.value === v);
      const label = value === undefined ? "" : opt?.label ?? v;
      if (value !== undefined) labels.push(label);
      return html`
        <span
          class="combobox__token">${o.lead && opt?.lead
            ? html`<span class="combobox__token-lead" aria-hidden="true">${opt.lead}</span>`
            : ""}${label}<button type="button" class="combobox__token-remove" aria-label="${fill(
              o.remove,
              { label: value === undefined ? "{label}" : label },
            )}" data-combobox-remove="${v}"${renderAttrs({ disabled })}>${Icon("x", {
              size: 11,
            })}</button><input type="hidden" name="${o
            .name}" value="${v}"${renderAttrs({ disabled })}>${newName && !opt
            ? html`<input type="hidden" name="${newName}" value="${v}" data-combobox-new${renderAttrs({ disabled })}>`
            : ""}</span>
      `;
    })
    : [];
  return { blank: tokens.pop(), tokens, labels };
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
  const labels = resolveLabels(COMBOBOX_LABELS, props.labels, {
    create: props.createLabel,
    empty: props.emptyText,
    alreadySelected: props.selectedText,
    more: props.moreText,
  });
  const creatable = Boolean(props.creatable || props.createForm);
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

  const { tokens, labels: tokenLabels, blank: blankToken } = drawTokens({
    multi: Boolean(props.multi),
    values: [...selected],
    known,
    name: props.name,
    newName,
    disabled,
    remove: labels.remove,
    lead: props.tokenLead,
  });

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
    "data-combobox-create-panel": props.createForm ? `#${props.id}-create` : undefined,
    "data-combobox-token-lead": props.multi && props.tokenLead ? "" : undefined,
    ...tokenLabelAttrs(labels),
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
            ? props.requiredMessage ?? (props.multi ? labels.requiredMulti : labels.required)
            : undefined,
        })}>${props.createForm && props.createButton
        ? html`
          <button type="button" class="combobox__create-open" aria-label="${labels
            .createOpen}"
            data-combobox-create-open${renderAttrs({ disabled })}>${Icon("plus", { size: 15 })}</button>
        `
        : ""}${(props.caret ?? !typeOnly)
        ? html`<span class="combobox__caret">${Icon("chevronDown", { size: 15 })}</span>`
        : ""}</div><div class="combobox__list" id="${listId}" role="listbox"${renderAttrs({
          "aria-label": ariaLabel,
          "aria-labelledby": labelledBy,
          "aria-multiselectable": props.multi ? "true" : undefined,
          // The notes combobox.js writes when it filters the list itself.
          "data-combobox-empty": props.emptyText ?? changed(labels.empty, "empty"),
          "data-combobox-selected-text": props.multi
            ? props.selectedText ?? changed(labels.alreadySelected, "alreadySelected")
            : undefined,
        })}${props.open ? "" : html`
        hidden
      `}>${ComboboxList({ ...props, labels, create: offer ? query : undefined })}</div></div>${props.multi
        ? tokenStatus(
          props.id,
          tokenLabels.length ? fill(labels.selected, { count: tokenLabels.length, list: tokenLabels.join(", ") }) : "",
        )
        : ""}${props.multi ? html`<template data-combobox-token>${blankToken}</template>` : ""}${creatable
        ? html`<template data-combobox-create-template>${createOption(props.id, "", labels.create)}</template>`
        : ""}${fieldNotes(props.id, props.error, props.hint)}</div>${props.createForm
        ? createPanel(props.id, props.createForm, props.createAction, labels)
        : ""}
  `;
}

/**
 * The create form's panel: a sibling of the root (so the root's own
 * queries never reach a Select inside it), placed under the field by
 * combobox.js. The fieldset stays disabled until it opens, so nothing in
 * it is submitted with a form around the Combobox.
 */
function createPanel(id: string, fields: Html, action: string | undefined, l: ComboboxLabels): Html {
  return html`
    <div class="combobox__create" id="${id}-create" role="group" aria-labelledby="${id}-create-title"
      data-combobox-create-for="${id}" ${renderAttrs({
        "data-combobox-create-action": action,
        ...labelAttrs({ createFailed: changed(l.createFailed, "createFailed") }),
      })} hidden>
      <p class="combobox__create-title" id="${id}-create-title">${l.createTitle}</p>
      <fieldset class="combobox__create-fields" data-combobox-create-fields disabled>${fields}</fieldset>
      <p class="combobox__create-error" data-combobox-create-error role="alert" hidden></p>
      <div class="combobox__create-actions"><button type="button" class="btn btn--primary btn--sm"
          data-combobox-create-save>${l.createSave}</button><button type="button" class="btn btn--ghost btn--sm"
          data-combobox-create-cancel>${l.createCancel}</button></div>
    </div>
  `;
}

export type ComboboxCreatedProps = {
  /** The new option's value, what its token posts. */
  value: string;
  /** Its text. */
  label: string;
  /** Its lead (a kind chip): shown in the list, and in the token with `tokenLead`. */
  lead?: Html;
};

/**
 * What a `createAction` route answers with once the item exists:
 * combobox.js reads it, adds the option to the list and picks it (a token
 * with `multi`), then closes the create form.
 */
export function ComboboxCreated(props: ComboboxCreatedProps): Html {
  return html`
    <div class="combobox__created" data-combobox-created data-value="${props.value}" data-label="${props
      .label}"
      hidden>${props.lead ? html`<span class="combobox__option-lead">${props.lead}</span>` : ""}</div>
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
  /** A suggestion list (`action`) that holds nothing. @default "No matches." */
  empty: string;
  /** A search that finds only suggestions that are tokens already. @default "Already selected." */
  alreadySelected: string;
  /** The suggestion list's hint bar: what the arrow keys do. @default "navigate" */
  navigate: string;
  /** The hint bar: what Enter does. @default "select" */
  select: string;
  /** The hint bar's count when one suggestion matches. @default "{n} match" */
  matchOne: string;
  /** The hint bar's count otherwise. @default "{n} matches" */
  matchOther: string;
  /** `required` with no token. @default "Add at least one tag." */
  required: string;
  /** A token `pattern` does not match. @default "“{value}” is not a valid tag." */
  pattern: string;
  /** A token longer than `maxLength`. @default "A tag can be at most {max} characters long." */
  maxLength: string;
  /** A token beyond `max`. @default "No more than {max} tags." */
  max: string;
};

/** English defaults of {@link TagInputLabels}: the Combobox's, with a tag field's own wording. */
export const TAG_INPUT_LABELS: TagInputLabels = {
  remove: COMBOBOX_LABELS.remove,
  added: COMBOBOX_LABELS.added,
  addedMany: COMBOBOX_LABELS.addedMany,
  removed: COMBOBOX_LABELS.removed,
  duplicate: COMBOBOX_LABELS.duplicate,
  selected: "{count} added: {list}.",
  create: 'Add "{value}"',
  empty: COMBOBOX_LABELS.empty,
  alreadySelected: COMBOBOX_LABELS.alreadySelected,
  navigate: COMBOBOX_LABELS.navigate,
  select: COMBOBOX_LABELS.select,
  matchOne: COMBOBOX_LABELS.matchOne,
  matchOther: COMBOBOX_LABELS.matchOther,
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
  /** Built-in text, any subset replaced (see {@link TagInputLabels}). */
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
  const labels = resolveLabels(TAG_INPUT_LABELS, props.labels);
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
    ...tokenLabelAttrs(labels),
  });

  const list = hasList
    ? html`
      <div class="combobox__list" id="${listId}" role="listbox" aria-multiselectable="true" ${renderAttrs({
        "aria-label": ariaLabel,
        "aria-labelledby": labelledBy,
        // The notes combobox.js writes when it filters the list itself.
        "data-combobox-empty": changed(labels.empty, "empty"),
        "data-combobox-selected-text": changed(labels.alreadySelected, "alreadySelected"),
      })}
        hidden>${ComboboxList({
          id: props.id,
          options: (props.suggestions ?? []).map((tag) => ({ value: tag, label: tag })),
          selected: tags,
          labels,
        })}</div>
    `
    : "";
  // No token is drawn here (the script makes them from the text box): only the empty one it clones.
  const { blank: blankToken } = drawTokens({
    multi: true,
    values: [],
    known: [],
    name: props.name,
    disabled,
    remove: labels.remove,
  });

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
        })}></div>${list}</div>${tokenStatus(
          props.id,
          "",
        )}<template data-combobox-token>${blankToken}</template>${hasList
        ? html`<template data-combobox-create-template>${createOption(props.id, "", labels.create)}</template>`
        : ""}${fieldNotes(props.id, props.error, props.hint, hintId)}</div>
  `;
}
