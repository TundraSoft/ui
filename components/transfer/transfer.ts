import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";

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
  /** Shown in a list with nothing in it (transfer.js reads `data-empty-text`). Default "Nothing here". */
  empty: string;
  /** Shown when a search matches nothing (`data-no-match-text`). Default "No matches". */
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
};

/** English defaults of `TransferLabels`. */
export const TRANSFER_LABELS: TransferLabels = {
  sourceTitle: "Available",
  targetTitle: "Chosen",
  searchPlaceholder: "Search",
  search: "Search {titleLower}",
  empty: "Nothing here",
  noMatch: "No matches",
  controls: "Move items",
  allToTarget: "Move all to chosen",
  toTarget: "Move selected to chosen",
  toSource: "Move selected to available",
  allToSource: "Move all to available",
};

/** Fill the `{name}` placeholders of a label. */
const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : match));

/** Height of each list: sm 12rem, md 16rem, lg 24rem. */
export type TransferSize = "sm" | "md" | "lg";

export type TransferOption = {
  /** What the form posts for this item. */
  value: string;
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
  options: TransferOption[];
  /** Heading of the available list. @default `labels.sourceTitle` ("Available") */
  sourceTitle?: string;
  /** Heading of the chosen list. @default `labels.targetTitle` ("Chosen") */
  targetTitle?: string;
  /** A search box above each list that filters its items. @default true */
  searchable?: boolean;
  /**
   * Older form of `labels.searchPlaceholder`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.searchPlaceholder`.
   */
  searchPlaceholder?: string;
  /** @default "md" */
  size?: TransferSize;
  /** At least one item must be chosen. */
  required?: boolean;
  /** Text for `required` (→ `data-msg-required` on the native select). */
  requiredMessage?: string;
  /**
   * Older form of `labels.empty`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.empty`.
   */
  emptyText?: string;
  /**
   * Older form of `labels.noMatch`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.noMatch`.
   */
  noMatchText?: string;
  disabled?: boolean;
  /** Built-in text; see `TransferLabels`. */
  labels?: Partial<TransferLabels>;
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
 * Enter moves it, arrows walk, Home/End jump, Ctrl+A marks every visible
 * item; the search box above each list filters it. Below 768px the lists
 * stack and the buttons turn into a row between them.
 */
export function Transfer(props: TransferProps): Html {
  const l = resolveLabels(TRANSFER_LABELS, props.labels, {
    sourceTitle: props.sourceTitle,
    targetTitle: props.targetTitle,
    searchPlaceholder: props.searchPlaceholder,
    empty: props.emptyText,
    noMatch: props.noMatchText,
  });
  const id = props.id;
  const size = props.size ?? "md";
  const searchable = props.searchable !== false;
  const root = classAttrs(
    "transfer",
    mergeAttrs(props.attrs, {
      id,
      "data-transfer": "",
      "data-validate-group": "",
      "data-transfer-disabled": props.disabled ? "" : undefined,
    }),
    `transfer--${size}`,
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
      "aria-label": l.targetTitle,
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
          "aria-label": fill(l.search, { title, titleLower: title.toLowerCase() }),
          autocomplete: "off",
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
        "aria-labelledby": `${id}-${side}-title`,
        tabindex: "0",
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
              tabindex: "-1",
            })}><span class="transfer__check" aria-hidden="true">${Icon("check", {
              size: 14,
            })}</span><span class="transfer__label">${o.label}</span></li>
        `
      )
    }</ul>
      <p class="transfer__empty" data-transfer-empty data-empty-text="${l.empty}" data-no-match-text="${l.noMatch}" ${
      items.length ? "hidden" : ""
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
