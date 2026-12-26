import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, iconOf } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { IconSlot } from "../../shared/vocabulary.ts";
import { shortcutAttrs, ShortcutKeys } from "../shortcuts/shortcuts.ts";

/**
 * One result of the palette: a link (`href`) or a command — a button whose
 * `attrs` make it do something (`data-theme-toggle`, `data-modal-open`,
 * `data-action` + `data-target`, `data-confirm`), or that the app runs on
 * the cancelable `command:run` event.
 */
export type CommandItem = {
  /** The result's text, which the browser-side filter matches along with `keywords`. */
  label: string;
  /** A heading shown above the item; consecutive items with the same `group` share one. */
  group?: string;
  /** Makes the item a link to this URL; without it the item is a button. */
  href?: string;
  /** A kit icon name, or your own `Html`. @default `chevronRight` */
  icon?: IconSlot;
  /** A two-letter mark drawn where the icon would be ("AK"), for record results. */
  mark?: string;
  /** Small text shown after the label. */
  meta?: string;
  /**
   * A keyboard shortcut (`"mod+N"`, `"g p"`): drawn as `ShortcutKeys` and
   * bound through `shortcutAttrs({ activate: true, whenHidden: true })`, so
   * typing it runs the command with the palette closed, and the page's `?`
   * dialog lists it (under `group`).
   */
  shortcut?: string;
  /** Other words the client-side filter matches on ("theme", "night" for "Toggle dark mode"). */
  keywords?: string[];
  /** In `command:run`'s `detail.value`. @default the label */
  value?: string;
  /** Extra attributes on the option; its own (`id`, `role`, `href`) win, `class` merges. */
  attrs?: Attrs;
};

/** The words a `Command` palette prints of its own. */
export type CommandLabels = {
  /** Accessible name of the floating palette's dialog, when `ariaLabel` gives none. @default "Command palette" */
  label: string;
  /** Accessible name of the search input. @default "Run a command" */
  input: string;
  /** Placeholder of the search input. @default "Search commands" */
  placeholder: string;
  /** The key cap on the dismiss button. @default "esc" */
  dismiss: string;
  /** Accessible name of the dismiss button (an × on a touch screen). @default "Close" */
  close: string;
  /** The `?` dialog's entry for the ⌘K / Ctrl+K shortcut that opens a floating palette. @default "Open the command palette" */
  open: string;
  /** Footer hint after the arrows. @default "move" */
  move: string;
  /** Footer hint after the return sign. @default "run" */
  run: string;
  /** Shown when nothing matches. @default "No matches." */
  empty: string;
  /** The footer's count for exactly one result; `{n}` is the number. @default "{n} result" */
  resultsOne: string;
  /** The footer's count otherwise. @default "{n} results" */
  resultsOther: string;
};

/** English defaults of {@link CommandLabels}. */
export const COMMAND_LABELS: CommandLabels = {
  label: "Command palette",
  input: "Run a command",
  placeholder: "Search commands",
  dismiss: "esc",
  close: "Close",
  open: "Open the command palette",
  move: "move",
  run: "run",
  empty: "No matches.",
  resultsOne: "{n} result",
  resultsOther: "{n} results",
};

export type CommandProps = {
  /** Required: the result list is the swap target. */
  id: string;
  /**
   * The text the search field starts with; its first match in each label is marked, and the items are not filtered by
   * it.
   */
  query?: string;
  /** The results, in the order shown. */
  items: CommandItem[];
  /**
   * URL that returns a fresh `CommandList(...)` fragment for `?q=<text>`;
   * command.js debounces `input` and swaps it in via `window.rapid.swap()`.
   * Without it the rendered items are filtered client-side.
   */
  action?: string;
  /**
   * Renders the floating palette open; without it the palette is `hidden` until something opens it. An `inline` one
   * always shows.
   */
  open?: boolean;
  /** Renders in normal flow instead of over an overlay. */
  inline?: boolean;
  /** Accessible name of the floating palette dialog. @default `labels.label`, "Command palette" */
  ariaLabel?: string;
  /** Built-in text, any subset replaced (see {@link CommandLabels}). */
  labels?: Partial<CommandLabels>;
  /** Extra attributes on the root; its own (`id`, `data-command`) win, `class` merges. */
  attrs?: Attrs;
};

function withMatch(label: string, query?: string): Html {
  if (!query) {
    return html`
      ${label}
    `;
  }
  const i = label.toLowerCase().indexOf(query.toLowerCase());
  if (i < 0) {
    return html`
      ${label}
    `;
  }
  return html`
    ${label.slice(0, i)}<strong class="command__match">${label.slice(i, i + query.length)}</strong>${label.slice(
      i + query.length,
    )}
  `;
}

export type CommandListProps = Pick<CommandProps, "id" | "items" | "query" | "labels">;

/**
 * The result list alone — what a route returns for a swap of `#<id>-list`.
 * A fragment of rows without an element of its own, so it takes no `attrs`:
 * `CommandItem.attrs` reach a row, `Command({ attrs })` the root.
 */
export function CommandList(props: CommandListProps): Html {
  const l = resolveLabels(COMMAND_LABELS, props.labels);
  let lastGroup: string | undefined;
  const rows = props.items.flatMap((item, i) => {
    const out: Html[] = [];
    if (item.group && item.group !== lastGroup) {
      lastGroup = item.group;
      out.push(html`
        <div class="command__group" role="presentation">${item.group}</div>
      `);
    }
    const icon = iconOf(item.icon ?? "chevronRight", 16);
    const inner = html`${
      item.mark
        ? html`<span class="command__item-mark">${item.mark}</span>`
        : html`<span class="command__item-icon">${icon}</span>`
    }<span class="command__item-label">${withMatch(item.label, props.query)}</span>${
      item.meta ? html`<span class="command__item-meta">${item.meta}</span>` : ""
    }${
      item.shortcut
        ? html`<span class="command__shortcut">${ShortcutKeys({ keys: item.shortcut, size: "sm" })}</span>`
        : ""
    }`;
    const own: Attrs = {
      id: `${props.id}-item-${i}`,
      role: "option",
      // The field drives the list (aria-activedescendant): one Tab stop, not one per result.
      tabindex: "-1",
      href: item.href,
      type: item.href ? undefined : "button",
      "data-command-keywords": item.keywords?.length ? item.keywords.join(" ") : undefined,
      "data-command-value": item.value,
      ...(item.shortcut
        ? shortcutAttrs({
          keys: item.shortcut,
          label: item.label,
          group: item.group,
          activate: true,
          whenHidden: true,
        })
        : {}),
    };
    const attrs = classAttrs("command__item", mergeAttrs(item.attrs, own));
    out.push(item.href ? html`<a${attrs}>${inner}</a>` : html`<button${attrs}>${inner}</button>`);
    return out;
  });

  return html`
    ${rows}<div class="command__empty" ${renderAttrs({
      role: "option",
      "aria-disabled": "true",
      hidden: rows.length ? "" : undefined,
    })}>${l.empty}</div>
  `;
}

/**
 * The command palette: a search field over a list of links and commands.
 * Floating (⌘K, Ctrl+K or `[data-command-open]` opens it; the page behind
 * is inert and does not scroll while it is open) or `inline` in the page.
 * Filtered in the browser, or by the server with `action`.
 */
export function Command(props: CommandProps): Html {
  const listId = `${props.id}-list`;
  const floating = !props.inline;
  const l = resolveLabels(COMMAND_LABELS, props.labels, { label: props.ariaLabel });
  const count = (n: number) => fillLabel(n === 1 ? l.resultsOne : l.resultsOther, { n });

  return html`
    <div${classAttrs(
      "command",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-command": "",
        ...labelAttrs({ resultsOne: l.resultsOne, resultsOther: l.resultsOther }),
        hidden: props.open || props.inline ? undefined : "",
      }),
      props.inline && "command--inline",
    )}>
      <div class="command__sheet" ${renderAttrs({
        role: floating ? "dialog" : undefined,
        "aria-modal": floating ? "true" : undefined,
        "aria-label": floating ? l.label : undefined,
      })}>
        <div
          class="command__search"
        >
          <span class="command__search-icon">${Icon("search", {
            size: 17,
          })}</span><input
            class="command__input"
            type="text"
            role="combobox"
            autocomplete="off"
            aria-label="${l.input}"
            aria-controls="${listId}"
            aria-expanded="true"
            value="${props
              .query ?? ""}"
            placeholder="${l.placeholder}"
            ${renderAttrs({
              "data-command-action": props.action,
              "data-command-target": props.action ? `#${listId}` : undefined,
            })}
          ><button type="button" class="command__esc" data-command-dismiss aria-label="${l.close}"><span
            class="command__esc-key" aria-hidden="true">${ShortcutKeys({
              keys: l.dismiss,
              size: "sm",
            })}</span><span class="command__esc-icon" aria-hidden="true">${Icon("x", { size: 16 })}</span></button>
        </div>
        ${floating
          ? html`<span hidden ${renderAttrs(shortcutAttrs({ keys: "mod+K", label: l.open }))}></span>`
          : ""}<div class="command__list" id="${listId}" role="listbox">${CommandList({ ...props, labels: l })}</div>
        <div
          class="command__footer"
        >
          <span class="command__hint">&uarr;&darr; ${l.move}</span><span class="command__hint">&crarr; ${l
            .run}</span><span class="command__count" role="status" aria-live="polite" aria-atomic="true">${count(
              props.items.length,
            )}</span>
        </div>
      </div>
      </div>
  `;
}
