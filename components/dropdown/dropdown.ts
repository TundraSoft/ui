import { type Html, html, raw } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import type { ButtonSize } from "../button/button.ts";
import { Menu, type MenuItem } from "../menu/menu.ts";

/** The words a `Dropdown` prints of its own. */
export type DropdownLabels = {
  /** Accessible name of the search box. @default "Search items" */
  search: string;
  /** Placeholder of the search box. @default "Search…" */
  searchPlaceholder: string;
  /** Shown when nothing matches the search. @default "No matches." */
  empty: string;
};

/** English defaults of {@link DropdownLabels}. */
export const DROPDOWN_LABELS: DropdownLabels = {
  search: "Search items",
  searchPlaceholder: "Search…",
  empty: "No matches.",
};

export type DropdownProps = {
  /**
   * The root's id; the panel, menu and search box take theirs from it
   * (`<id>-panel`, `<id>-menu`, `<id>-search`).
   */
  id: string;
  /**
   * What the trigger button holds: a string becomes an outline button with a
   * chevron, `Html` is used as it is (style it with `triggerClass`).
   */
  trigger: string | Html;
  /** The panel's content: any markup. Give `items` instead for a menu of actions. */
  content?: Html;
  /**
   * The panel as a menu (`role="menu"`) of the kit's shared item model —
   * links, buttons with `attrs`, POSTs (`post`, with `csrfToken`), `danger`
   * and `disabled` items, choices (`type: "checkbox" | "radio"`),
   * separators and `shortcut` hints (see `MenuItem`). Wins over `content`.
   */
  items?: MenuItem[];
  /** Accessible name of the `items` menu. @default the trigger's text, when it is a string */
  ariaLabel?: string;
  /** `view.csrfToken`, for `items` that `post`. */
  csrfToken?: string;
  /** The form field rAPId's `csrf()` middleware reads. @default "_csrf" */
  csrfField?: string;
  /** Size of a plain-text trigger (`btn--sm` / `btn--lg`). @default "md" */
  size?: ButtonSize;
  /**
   * Which edge of the trigger the panel lines up with; `"end"` is the right, or
   * the left in a right-to-left page. @default "start"
   */
  align?: "start" | "end";
  /** Extra classes on the trigger, e.g. `btn btn--outline btn--icon` to
   * make it the caret half of a split button inside a `ButtonGroup`. */
  triggerClass?: string;
  /**
   * A search box above the content that filters its items as you type —
   * the `<li>`s of a `Menu` (a parent stays while any child matches) or
   * any `[data-dropdown-item]`. dropdown.js hides the box when the panel
   * holds nothing to filter (a notifications panel, a form). It belongs to
   * no form and is unnamed, so it never submits. @default true
   */
  searchable?: boolean;
  /** Built-in text, any subset replaced (see {@link DropdownLabels}). */
  labels?: Partial<DropdownLabels>;
  /**
   * Extra attributes on the trigger button (an `aria-label` for an icon
   * trigger, a `data-*` hook). The trigger's own `data-toggle`,
   * `aria-expanded` and `aria-controls` cannot be replaced; `class` merges.
   */
  triggerAttrs?: Attrs;
  /** Extra attributes on the panel (a `role` and `aria-label`, a `data-*` hook); `class` merges. */
  panelAttrs?: Attrs;
  /**
   * Opened from the keyboard (Enter or Space), move focus to the panel's
   * first item. A search box that is shown takes the focus instead. ↓ / ↑
   * on the trigger always open the panel with focus on the first / last
   * item. @default true for `items` with `searchable: false`, else false
   */
  focusFirst?: boolean;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A trigger button and a floating panel. The panel caps at
 * `--dropdown-max-height` and scrolls its content (the search box stays on
 * top); every Dropdown is searchable unless `searchable: false`.
 *
 * Keyboard (APG menu button): ↓ / ↑ on the trigger open the panel with
 * focus on the first / last item; in the panel ↑ ↓ walk the items, Home /
 * End jump, a letter jumps to the next item starting with it (or goes to
 * the search box), → / ← open and close a submenu, Escape closes with
 * focus back on the trigger, and the panel closes once focus moves out of
 * the dropdown. `dropdown:open` and `dropdown:close` (`detail.trigger`)
 * bubble from its root.
 */
export function Dropdown(props: DropdownProps): Html {
  const l = resolveLabels(DROPDOWN_LABELS, props.labels);
  const panelId = `${props.id}-panel`;
  const panelClass = cx(
    "dropdown__panel",
    props.align === "end" && "dropdown__panel--end",
  );

  // A plain-text trigger is a real button with a caret; a custom trigger
  // (an icon, a split-button half) styles itself via `triggerClass`.
  const plain = typeof props.trigger === "string";
  const size = props.size && props.size !== "md" ? `btn--${props.size}` : undefined;
  const triggerClass = props.triggerClass ?? (plain ? cx("btn btn--outline", size) : undefined);
  const trigger = plain ? html`${props.trigger}${Icon("chevronDown", { size: 14 })}` : props.trigger;

  // Extra attributes go after the dropdown's own, which they cannot replace.
  const extra = (attrs: Attrs | undefined, reserved: string[]): Attrs => {
    const rest: Attrs = { ...attrs };
    for (const name of ["class", ...reserved]) delete rest[name];
    return rest;
  };
  const buttonAttrs = renderAttrs({
    type: "button",
    class: cx("dropdown__trigger", triggerClass, props.triggerAttrs?.class),
    "data-toggle": `#${panelId}`,
    "aria-expanded": "false",
    "aria-controls": panelId,
    "aria-haspopup": props.items ? "menu" : undefined,
    ...extra(props.triggerAttrs, ["type", "data-toggle", "aria-expanded", "aria-controls"]),
  });
  const panelAttrs = renderAttrs({
    class: cx(panelClass, props.panelAttrs?.class),
    id: panelId,
    ...extra(props.panelAttrs, ["id", "data-toggle-panel", "hidden"]),
  });
  const focusFirst = props.focusFirst ?? (!!props.items && props.searchable === false)
    ? raw(" data-dropdown-focus-first")
    : "";
  const button = html`<button${buttonAttrs}>${trigger}</button>`;
  const empty = props.searchable === false
    ? ""
    : html`<p class="dropdown__empty" data-dropdown-empty hidden>${l.empty}</p>`;
  const menuName = props.ariaLabel ?? (typeof props.trigger === "string" ? props.trigger : undefined);
  const content = props.items
    ? html`
      <div class="dropdown__body" ${renderAttrs({ role: "menu", "aria-label": menuName })}>${Menu({
        items: props.items,
        id: `${props.id}-menu`,
        menu: true,
        csrfToken: props.csrfToken,
        csrfField: props.csrfField,
      })}</div>
    `
    : html`<div class="dropdown__body">${props.content ?? ""}</div>`;
  const body = html`${search(props, l)}${content}${empty}`;
  const panel = html`<div${panelAttrs} data-toggle-panel${focusFirst} hidden>${body}</div>`;
  return html`<div${classAttrs("dropdown", mergeAttrs(props.attrs, { id: props.id }))}>${button}${panel}</div>`;
}

// `form` names no form, so the box has no form owner: a Dropdown inside a
// form never gains a field that blocks implicit submission.
function search(props: DropdownProps, l: DropdownLabels): Html | string {
  if (props.searchable === false) return "";
  return html`
    <div
      class="dropdown__search">${Icon("search", {
        size: 14,
      })}<input type="search" class="dropdown__search-input" id="${props.id}-search" form="${props
        .id}-search-scope" placeholder="${l.searchPlaceholder}" aria-label="${l.search}" aria-controls="${props
        .id}-panel" autocomplete="off" spellcheck="false" data-dropdown-search data-validate-skip></div>
  `;
}
