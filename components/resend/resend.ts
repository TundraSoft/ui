import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button, type ButtonSize, type ButtonVariant } from "../button/button.ts";

/** The text `Resend` prints of its own. */
export type ResendLabels = {
  /** Shown while it waits; `{s}` is the seconds left. @default "Send again in {s}s" */
  wait: string;
};

/** English defaults of `ResendLabels`. */
export const RESEND_LABELS: ResendLabels = { wait: "Send again in {s}s" };

export type ResendProps = {
  /** The button's id. */
  id?: string;
  /** What it does once the wait is over: "Send a new code". */
  label: string;
  /** How long it rests, in seconds, after it renders and after each press. @default 30 */
  seconds?: number;
  /**
   * A GET link that sends again (a magic-link page that re-sends on load).
   * Without `href` and `action` it is a plain button for the app to wire
   * through `attrs` (`data-action`, …).
   */
  href?: string;
  /**
   * A POST route that sends again. Rendered as a submit button for the
   * surrounding form, never a form of its own (it usually sits inside the
   * sign-in form, and HTML has no nested forms): with rAPId's runtime its
   * `data-action` posts it, without the runtime its `formaction` posts the
   * form's fields there, unvalidated (the form's CSRF field rides along).
   */
  action?: string;
  /** With `action`: the region the reply replaces (`data-target`) and how (`data-swap`). */
  target?: string;
  /**
   * With `action`: how the reply goes into `target` (`data-swap`). Without it
   * the reply replaces the target's contents.
   */
  swap?: "outer" | "append" | "prepend";
  /** Count down from the first render (the code was just sent). `false` starts ready. @default true */
  waiting?: boolean;
  /** The button's look. @default "ghost" */
  variant?: ButtonVariant;
  /** The button's size. @default "sm" */
  size?: ButtonSize;
  /** Built-in text; see `ResendLabels`. */
  labels?: Partial<ResendLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A "send it again" control that rests for a while before it works again,
 * with the seconds left in its label ("Send again in 24s"): a new magic
 * link, a new one-time code. resend.js keeps it `aria-disabled` (it stays
 * focusable and in place) and refuses the press until the time is up, then
 * restores the label; each press starts the wait again. Without JS it is
 * an ordinary control — the server must rate-limit regardless. Any element
 * can take the behaviour with `data-resend-wait="<seconds>"` (its text, or
 * a `[data-resend-label]` inside it, is what counts down).
 */
export function Resend(props: ResendProps): Html {
  const l = resolveLabels(RESEND_LABELS, props.labels);
  const action = props.action;
  const own: Attrs = {
    "data-resend-wait": String(Math.max(1, Math.round(props.seconds ?? 30))),
    "data-resend-start": props.waiting === false ? "false" : undefined,
    ...labelAttrs({ wait: l.wait }),
    ...(action
      ? {
        "data-action": action,
        "data-method": "post",
        "data-target": props.target,
        "data-swap": props.swap,
        formaction: action,
        formmethod: "post",
        formenctype: "application/x-www-form-urlencoded",
        formnovalidate: "",
      }
      : {}),
  };
  return Button({
    id: props.id,
    label: html`<span class="resend__label" data-resend-label>${props.label}</span>`,
    href: action ? undefined : props.href,
    type: action ? "submit" : "button",
    variant: props.variant ?? "ghost",
    size: props.size ?? "sm",
    attrs: mergeAttrs(props.attrs, { ...own, class: cx("resend", props.attrs?.class as string | undefined) }),
  });
}
