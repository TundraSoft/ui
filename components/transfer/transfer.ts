import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";

/** The text `Transfer` prints of its own. */
export type TransferLabels = {
  /** Heading of the available list when `sourceTitle` is not given. Default "Available". */
  sourceTitle: string;
  /** Heading of the chosen list, and the native select's name, when `targetTitle` is not given. Default "Chosen". */
  targetTitle: string;
  /** Placeholder of each list's search box. Default "Search". */
  searchPlaceholder: string;
  /**
   * Accessible name of a list's search box: `{title}` is that list's
   * heading as given, `{titleLower}` the same in lower case.
   * Default "Search {titleLower}".
   */
  search: string;
  /** Shown in a list with nothing in it. Default "Nothing to show." */
  empty: string;
  /** Shown when a search matches nothing. Default "No matches." */
  noMatch: string;
  /** Accessible name of the group of move buttons. Default "Move items". */
  controls: string;
  /** Name and tooltip of the » button. Default "Move all to chosen". */
  allToTarget: string;
  /** Name and tooltip of the › button. Default "Move selected to chosen". */
  toTarget: string;
  /** Name and tooltip of the ‹ button. Default "Move selected to available". */
  toSource: string;
  /** Name and tooltip of the « button. Default "Move all to available". */
  allToSource: string;
  /** Announced when one item moves; `{name}` is the item, `{title}` the list it went to. Default "{name} moved to {title}." */
  movedOne: string;
  /** Announced when several move; `{n}` and `{title}` are filled. Default "{n} items moved to {title}." */
  moved: string;
};

/** English defaults of `TransferLabels`. */
export const TRANSFER_LABELS: TransferLabels = {
  sourceTitle: "Available",
  targetTitle: "Chosen",
  searchPlaceholder: "Search",
  search: "Search {titleLower}",
  empty: "Nothing to show.",
  noMatch: "No matches.",
  controls: "Move items",
  allToTarget: "Move all to chosen",
  toTarget: "Move selected to chosen",
  toSource: "Move selected to available",
  allToSource: "Move all to available",
  movedOne: "{name} moved to {title}.",
  moved: "{n} items moved to {title}.",
};

/** The height of each list, from the kit's `maxHeight` scale: 15 / 24 / 36rem. */
export type TransferMaxHeight = "sm" | "md" | "lg";

export type TransferOption = {
  /** What the form posts for this item. */
  value: string;
  /** What the item shows in its list and, as text only, in the native select. */
  label: string | Html;
  /** Starts in the chosen list (`selected` on the native option). */
  selected?: boolean;
  /** Cannot be moved; still posted when it starts chosen. */
  disabled?: boolean;
};

export type TransferProps = {
  /** Required: the native select is `<id>-native`, the lists `<id>-source` / `<id>-target`. */
  id: string;
  /** Posted once per chosen item (`<select multiple>`). */
  name: string;
  /** The items; each starts in the chosen list when `selected`, else in the available one. */
  options: TransferOption[];
  /** Heading of the available list. @default `labels.sourceTitle` ("Available") */
  sourceTitle?: string;
  /** Heading of the chosen list. @default `labels.targetTitle` ("Chosen") */
  targetTitle?: string;
  /** A search box above each list that filters its items. @default true */
  searchable?: boolean;
  /** How tall each list is; it scrolls inside itself. @default "sm" */
  maxHeight?: TransferMaxHeight;
  /** At least one item must be chosen. */
  required?: boolean;
  /** Text for `required` (→ `data-msg-required` on the native select). */
  requiredMessage?: string;
  /** Nothing can be moved, searched or focused, and nothing is posted. */
  disabled?: boolean;
  /** Accessible name of the pair of lists when no visible label names it; wins over `labelledBy`. */
  ariaLabel?: string;
  /**
   * Id of the visible label that names it (a FormField passes it): on the
   * group and the native select, and before each list's own title
   * ("Reviewers Chosen").
   */
  labelledBy?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field): the danger frame on both lists, `aria-invalid` on the chosen one. */
  invalid?: boolean;
  /** Id(s) of the text that describes it (a FormField's help or error) → `aria-describedby` on the chosen list. */
  describedBy?: string;
  /** Built-in text; see `TransferLabels`. */
  labels?: Partial<TransferLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const MOVES = [
  { move: "all-to-target", icon: "chevronsRight", label: "allToTarget" },
  { move: "to-target", icon: "chevronRight", label: "toTarget" },
  { move: "to-source", icon: "chevronLeft", label: "toSource" },
  { move: "all-to-source", icon: "chevronsLeft", label: "allToSource" },
] as const;

/**
 * Two lists and the buttons between them: pick items on one side, move
 * them to the other. The form control is a native `<select multiple>`
 * carrying `name` — what a no-JS page shows and what every page posts;
 * transfer.js keeps its options' `selected` in step with the chosen list
 * and fires `change` on it, so `filter.js`, `autosubmit` and a form's
 * validation see an ordinary multi select. Lists are `role="listbox"`
 * (`aria-multiselectable`): click or Space marks an item, double-click or
 * Enter moves it, arrows walk, Home/End jump, a letter finds an item,
 * Ctrl+A marks every visible one; the search box above each list filters it. Below 768px the lists
 * stack and the buttons turn into a row between them.
 */
export function Transfer(props: TransferProps): Html {
  const l = resolveLabels(TRANSFER_LABELS, props.labels, {
    sourceTitle: props.sourceTitle,
    targetTitle: props.targetTitle,
  });
  const id = props.id;
  const searchable = props.searchable !== false;
  const named = nameAttrs(props);
  const labelledBy = named["aria-labelledby"];
  const state: Attrs = {
    "aria-invalid": props.invalid ? "true" : undefined,
    "aria-describedby": props.describedBy,
  };
  const root = classAttrs(
    "transfer",
    mergeAttrs(props.attrs, {
      id,
      role: props.ariaLabel || labelledBy ? "group" : undefined,
      ...named,
      "data-transfer": "",
      "data-validate-group": "",
      ...labelAttrs({ moved: l.moved, movedOne: l.movedOne }),
    }),
    `transfer--${props.maxHeight ?? "sm"}`,
    props.disabled && "transfer--disabled",
  );
  const native = html`<select ${
    classAttrs("transfer__native", {
      id: `${id}-native`,
      name: props.name,
      multiple: "",
      required: props.required ? "" : undefined,
      disabled: props.disabled ? "" : undefined,
      "data-msg-required": props.requiredMessage,
      "data-validate-proxy": `#${id}-target`,
      ...(props.ariaLabel || labelledBy ? named : { "aria-label": l.targetTitle }),
      ...state,
    })
  }>${
    props.options.map((o) =>
      html`<option ${
        classAttrs("", { value: o.value, selected: o.selected ? "" : undefined, disabled: o.disabled ? "" : undefined })
      }>${o.label}</option>`
    )
  }</select>`;

  const list = (side: "source" | "target") => {
    const title = side === "source" ? l.sourceTitle : l.targetTitle;
    const items = props.options.filter((o) => Boolean(o.selected) === (side === "target"));
    const search = searchable
      ? html`<input type="search" ${
        classAttrs("input input--sm transfer__search", {
          "data-transfer-search": "",
          "data-validate-skip": "",
          form: `${id}-search-scope`,
          placeholder: l.searchPlaceholder,
          "aria-label": fillLabel(l.search, { title, titleLower: title.toLowerCase() }),
          autocomplete: "off",
          disabled: props.disabled ? "" : undefined,
        })
      }>`
      : "";
    return html`<div class="transfer__list" data-transfer-list="${side}">
      <div class="transfer__head">
        <span class="transfer__title" id="${id}-${side}-title">${title}</span>
        <span class="transfer__count" data-transfer-count>${items.length}</span>
      </div>
      ${search}
      <ul ${
      classAttrs("transfer__items", {
        id: `${id}-${side}`,
        role: "listbox",
        "aria-multiselectable": "true",
        "aria-labelledby": `${labelledBy ? `${labelledBy} ` : ""}${id}-${side}-title`,
        ...(side === "target" ? { ...state, "aria-required": props.required ? "true" : undefined } : {}),
        "aria-disabled": props.disabled ? "true" : undefined,
        tabindex: props.disabled ? undefined : "0",
      })
    }>${
      items.map((o) =>
        html`
          <li
            ${classAttrs("transfer__item", {
              role: "option",
              "aria-selected": "false",
              "aria-disabled": o.disabled ? "true" : undefined,
              "data-value": o.value,
              "data-index": String(props.options.indexOf(o)),
              tabindex: props.disabled ? undefined : "-1",
            })}><span class="transfer__check" aria-hidden="true">${Icon("check", {
              size: 14,
            })}</span><span class="transfer__label">${o.label}</span></li>
        `
      )
    }</ul>
      <p class="transfer__empty" data-transfer-empty ${
      renderAttrs({ ...labelAttrs({ empty: l.empty, noMatch: l.noMatch }), hidden: items.length ? "" : undefined })
    }>${l.empty}</p>
    </div>`;
  };

  const controls = html`<div class="transfer__controls" role="group" aria-label="${l.controls}">${
    MOVES.map((m) =>
      html`<button type="button" ${
        classAttrs("btn btn--outline btn--sm btn--icon transfer__move", {
          "data-transfer-move": m.move,
          "aria-label": l[m.label],
          title: l[m.label],
          disabled: props.disabled ? "" : undefined,
        })
      }>${Icon(m.icon, { size: 16 })}</button>`
    )
  }</div>`;

  return html`
    <div ${root}>
      ${native}
      <div class="transfer__ui">${list("source")}${controls}${list("target")}</div>
    </div>
  `;
}
