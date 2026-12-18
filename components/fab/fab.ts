import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

/** Which bottom corner (or the centre) the button sits in. */
export type FabPosition = "end" | "start" | "center";
export type FabVariant = "primary" | "accent";
/** `sm` 40px, `md` 56px, `lg` 64px (`--fab-size`). */
export type FabSize = "sm" | "md" | "lg";

/** One action of a speed dial (`Fab({ actions })`). */
export type FabAction = {
  /** Shown beside the action's round button, and its accessible name. */
  label: string;
  icon: Html;
  /** A link; otherwise a button (hook it up through `attrs`). */
  href?: string;
  /** Off: announced as unavailable, dimmed, a press does nothing. */
  disabled?: boolean;
  /** Attributes on the action's link or button. */
  attrs?: Attrs;
};

export type FabProps = {
  id?: string;
  icon: Html;
  /** The accessible name; shown beside the icon when `extended`. */
  label: string;
  /** A pill with the label visible. */
  extended?: boolean;
  /** Makes it a link. Ignored with `actions`. */
  href?: string;
  position?: FabPosition;
  variant?: FabVariant;
  /** @default "md" */
  size?: FabSize;
  /** fab.js hides it while the page scrolls down and shows it on the way up; keyboard focus brings it back. */
  hideOnScroll?: boolean;
  /**
   * A speed dial: two to five secondary actions the button opens, stacked
   * above it, each a labelled round button (`items[0]` nearest the FAB).
   * The FAB is then a menu button (`aria-haspopup="menu"`,
   * `aria-expanded`): a click, Enter, Space or ↑/↓ opens the menu with
   * focus on the first action; ↑/↓ walk it (wrapping), Home/End jump,
   * Escape or a press outside closes it and focus returns to the FAB, Tab
   * closes it and moves on. Its icon turns 45° while open (a plus becomes
   * a ×; `--fab-dial-turn` retunes it). Without the script the actions are
   * shown as a plain list of links and buttons. `attrs` (and `fab--static`)
   * then go on the `.fab-dial` wrapper, which is what sits in the corner.
   * Needs `id`.
   */
  actions?: FabAction[];
  attrs?: Attrs;
};

/**
 * Floating action button: the one primary action a screen keeps within
 * thumb's reach — fixed to a bottom corner, above the content, clear of a
 * phone's home indicator and of a `RailLayout` tab bar
 * (`--layout-tabbar-height`). Add `attrs: { class: "fab--static" }` to show
 * it in flow (docs, a catalogue). With `actions` it is a speed dial.
 */
export function Fab(props: FabProps): Html {
  if (props.actions?.length) return fabDial(props);
  const attrs = classAttrs(
    "fab",
    mergeAttrs(props.attrs, {
      id: props.id,
      "aria-label": props.extended ? undefined : props.label,
      "data-fab": "",
      "data-fab-hide-on-scroll": props.hideOnScroll ? "" : undefined,
    }),
    ...placement(props),
    ...look(props),
  );
  const inner = fabInner(props);
  return props.href
    ? html`
      <a href="${props.href}" ${attrs}>${inner}</a>
    `
    : html`
      <button type="button" ${attrs}>${inner}</button>
    `;
}

const placement = (props: FabProps) => [props.position && props.position !== "end" && `fab--${props.position}`];
const look = (props: FabProps) => [
  props.variant === "accent" && "fab--accent",
  props.size && props.size !== "md" && `fab--${props.size}`,
  props.extended && "fab--extended",
];
const fabInner = (props: FabProps) =>
  html`<span class="fab__icon" aria-hidden="true">${props.icon}</span>${
    props.extended && html`<span class="fab__label">${props.label}</span>`
  }`;

function fabDial(props: FabProps): Html {
  const id = props.id ?? "fab";
  const menuId = `${id}-menu`;
  const root = classAttrs(
    "fab-dial",
    mergeAttrs(props.attrs, {
      id: `${id}-dial`,
      "data-fab-dial": "",
      "data-fab-hide-on-scroll": props.hideOnScroll ? "" : undefined,
    }),
    ...placement(props),
  );
  const trigger = classAttrs(
    "fab",
    {
      id,
      "aria-label": props.extended ? undefined : props.label,
      "aria-haspopup": "menu",
      "aria-expanded": "false",
      "aria-controls": menuId,
      "data-fab": "",
      "data-fab-dial-trigger": "",
    },
    ...look(props),
  );
  const item = (a: FabAction) => {
    const body =
      html`<span class="fab-dial__label">${a.label}</span><span class="fab-dial__icon" aria-hidden="true">${a.icon}</span>`;
    const own = mergeAttrs(a.attrs, { role: "menuitem", "aria-disabled": a.disabled ? "true" : undefined });
    return a.href && !a.disabled
      ? html`<li role="none"><a href="${a.href}" ${classAttrs("fab-dial__item", own)}>${body}</a></li>`
      : html`<li role="none"><button type="button" ${classAttrs("fab-dial__item", own)}>${body}</button></li>`;
  };
  return html`
    <div ${root}><ul class="fab-dial__menu" id="${menuId}" role="menu" aria-labelledby="${id}" hidden
        data-noscript-open>${props.actions!.map(item)}</ul><button type="button" ${trigger}>${fabInner(
          props,
        )}</button></div>
  `;
}
