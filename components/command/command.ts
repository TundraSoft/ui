import { type Html, html } from "@tundralibs/rapid/ui";
import { renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

export type CommandItem = {
  label: string;
  group?: string;
  href?: string;
  icon?: IconName;
  /** Two-letter badge instead of an icon — used for record results. */
  badge?: string;
  meta?: string;
  shortcut?: string;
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
  /** Footer hint after the arrows. @default "move" */
  move: string;
  /** Footer hint after the return sign. @default "run" */
  run: string;
  /** Shown when nothing matches. @default "Nothing matches that." */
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
  move: "move",
  run: "run",
  empty: "Nothing matches that.",
  resultsOne: "{n} result",
  resultsOther: "{n} results",
};

export type CommandProps = {
  /** Required: the result list is the swap target. */
  id: string;
  query?: string;
  items: CommandItem[];
  /**
   * URL that returns a fresh `CommandList(...)` fragment for `?q=<text>`;
   * command.js debounces `input` and swaps it in via `window.rapid.swap()`.
   * Without it the rendered items are filtered client-side.
   */
  action?: string;
  open?: boolean;
  /** Renders in normal flow instead of over an overlay. */
  inline?: boolean;
  /**
   * Placeholder of the search input. Deprecated: use `labels.placeholder`.
   * @deprecated Use `labels.placeholder`.
   */
  placeholder?: string;
  /**
   * Shown when nothing matches. Deprecated: use `labels.empty`.
   * @deprecated Use `labels.empty`.
   */
  emptyText?: string;
  /** Accessible name of the floating palette dialog. @default `labels.label`, "Command palette" */
  ariaLabel?: string;
  /**
   * The old name of `ariaLabel`, which wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  label?: string;
  /** Built-in text, any subset replaced (see {@link CommandLabels}). */
  labels?: Partial<CommandLabels>;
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

export type CommandListProps = Pick<CommandProps, "id" | "items" | "query" | "emptyText" | "labels">;

/** The result list alone — what a route returns for a swap of `#<id>-list`. */
export function CommandList(props: CommandListProps): Html {
  const l = resolveLabels(COMMAND_LABELS, props.labels, { empty: props.emptyText });
  let lastGroup: string | undefined;
  const rows = props.items.flatMap((item, i) => {
    const out: Html[] = [];
    if (item.group && item.group !== lastGroup) {
      lastGroup = item.group;
      out.push(html`
        <div class="command__group" role="presentation">${item.group}</div>
      `);
    }
    const inner = html`
      ${item.badge
        ? html`
          <span class="command__item-badge">${item.badge}</span>
        `
        : html`
          <span class="command__item-icon">${Icon(item.icon ?? "chevronRight", { size: 16 })}</span>
        `}<span class="command__item-label">${withMatch(item.label, props.query)}</span>${item.meta
        ? html`
          <span class="command__item-meta">${item.meta}</span>
        `
        : ""}${item.shortcut
        ? html`
          <span class="command__kbd">${item.shortcut}</span>
        `
        : ""}
    `;

    out.push(
      item.href
        ? html`
          <a class="command__item" id="${props.id}-item-${i}" href="${item.href}" role="option">${inner}</a>
        `
        : html`
          <button type="button" class="command__item" id="${props.id}-item-${i}" role="option">${inner}</button>
        `,
    );
    return out;
  });

  return html`
    ${rows.length ? rows : html`
      <div class="command__empty" role="option" aria-disabled="true">${l.empty}</div>
    `}
  `;
}

export function Command(props: CommandProps): Html {
  const listId = `${props.id}-list`;
  const floating = !props.inline;
  const l = resolveLabels(COMMAND_LABELS, props.labels, {
    label: props.ariaLabel ?? props.label,
    placeholder: props.placeholder,
    empty: props.emptyText,
  });
  const count = (n: number) => (n === 1 ? l.resultsOne : l.resultsOther).replace("{n}", String(n));

  return html`
    <div class="${cx("command", props.inline && "command--inline")}" id="${props
      .id}" data-command${renderAttrs(
        labelAttrs({ empty: l.empty, resultsOne: l.resultsOne, resultsOther: l.resultsOther }),
      )}${props.open || props.inline ? "" : html`
      hidden
    `}>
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
          ><button type="button" class="command__kbd command__esc" data-command-dismiss>${l.dismiss}</button>
        </div>
        <div class="command__list" id="${listId}" role="listbox">${CommandList({ ...props, labels: l })}</div>
        <div
          class="command__footer"
        >
          <span>&uarr;&darr; ${l.move}</span><span>&crarr; ${l.run}</span><span class="command__count">${count(
            props.items.length,
          )}</span>
        </div>
      </div>
    </div>
  `;
}
