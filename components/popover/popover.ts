import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Button, type ButtonSize, type ButtonVariant } from "../button/button.ts";

export type PopoverProps = {
  /** Required: the panel can be lazily loaded into, so it needs an id. */
  id: string;
  /**
   * The button that opens it. Omit it for a panel that triggers elsewhere
   * open — `PopoverTrigger({ controls: id, detached: true })` in a cell, a
   * toolbar or a card — and the panel then floats under whichever opened it.
   */
  trigger?: Html;
  /** Panel contents. Omit and pass `loadFrom` to fetch on first open. */
  content?: Html;
  align?: "center" | "start" | "end";
  open?: boolean;
  /** Lazy-load the panel body on mount (rAPId `data-action` + `data-load`, GET only). */
  loadFrom?: string;
  /** Accessible name for the dialog panel. */
  ariaLabel?: string;
  /**
   * Extra attributes on the panel, after its own (which they cannot
   * replace: `id`, `role`, `hidden`, the lazy-load pair); a `class` merges.
   */
  panelAttrs?: Attrs;
};

export function Popover(props: PopoverProps): Html {
  const { class: panelClass, ...panelRest } = props.panelAttrs ?? {};
  for (const own of ["id", "role", "hidden", "data-action", "data-load"]) delete panelRest[own];
  const extra = props.panelAttrs ? renderAttrs(panelRest) : "";
  return html`
    <div class="${cx(
      "popover",
      props.align === "start" && "popover--start",
      props.align === "end" && "popover--end",
    )}" data-popover>
      ${props.trigger ?? ""}<div class="${cx("popover__panel", panelClass)}" id="${props
        .id}" role="dialog" ${renderAttrs({
          "aria-label": props.ariaLabel,
          hidden: props.open ? undefined : "",
          // rAPId reads the URL from data-action; data-load is only the marker.
          "data-action": props.loadFrom,
          "data-load": props.loadFrom ? "" : undefined,
        })}${extra}>
        <span class="popover__arrow"></span>${props.content ?? ""}
      </div>
    </div>
  `;
}

export type PopoverTriggerProps = {
  controls: string;
  label: string;
  open?: boolean;
  /** @default "outline" */
  variant?: ButtonVariant;
  /** @default "sm" */
  size?: ButtonSize;
  /** Attributes on the button; a `class` merges with the button's own. */
  attrs?: Attrs;
  /**
   * Outside the popover: name the panel (`data-popover-trigger="#<controls>"`)
   * so this button opens it from anywhere — one panel, many triggers.
   */
  detached?: boolean;
};

/** Convenience trigger (a `Button`); any element with data-popover-trigger works. */
export function PopoverTrigger(props: PopoverTriggerProps): Html {
  const own: Attrs = {
    "aria-expanded": props.open ? "true" : "false",
    "aria-controls": props.controls,
    "data-popover-trigger": props.detached ? `#${props.controls}` : "",
  };
  return Button({
    label: props.label,
    variant: props.variant ?? "outline",
    size: props.size ?? "sm",
    attrs: mergeAttrs(props.attrs, own),
  });
}
