import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";

/** The text `Wizard` prints of its own. */
export type WizardLabels = {
  /** Read before a done step's label by screen readers (the visible mark is a check). @default "Done" */
  done: string;
  /** Read before a step with a problem (the visible mark is a "!"). @default "Needs attention" */
  error: string;
  /** The "where am I" line; `{n}` is the current step's number, `{total}` how many there are. @default "Step {n} of {total}" */
  progress: string;
};

/** English defaults of `WizardLabels`. */
export const WIZARD_LABELS: WizardLabels = {
  done: "Done",
  error: "Needs attention",
  progress: "Step {n} of {total}",
};

/** A step's state: still to come, the current one, finished, or finished with a problem to fix. */
export type WizardStepStatus = "pending" | "active" | "done" | "error";

/** `horizontal`: a strip across the top; `vertical`: a list down the side (long flows, a narrow column). */
export type WizardOrientation = "horizontal" | "vertical";

export type WizardStep = {
  /** The step's name, beside its number. */
  label: string | Html;
  /** The step's state, see {@link WizardStepStatus}. @default "pending" */
  status?: WizardStepStatus;
  /**
   * Makes the step a link back to its page — a done (or error) step a
   * person may revisit. The current step and the steps still to come are
   * never links, whatever this says.
   */
  href?: string;
  /** A line under the label ("Name, email and password"). */
  description?: string | Html;
};

export type WizardProps = {
  /** The root element's `id`. */
  id?: string;
  /** The steps, in order. */
  steps: WizardStep[];
  /**
   * The current step's body. Leave it out to draw the step strip alone —
   * a multi-page flow whose pages carry their own content.
   */
  content?: Html;
  /** A strip across the top or a list down the side, see {@link WizardOrientation}. @default "horizontal" */
  orientation?: WizardOrientation;
  /** The step list's accessible name ("Import steps"). */
  ariaLabel?: string;
  /** Built-in text; see `WizardLabels`. */
  labels?: Partial<WizardLabels>;
  /** Attributes on the `<ol>` itself (a class merges). */
  listAttrs?: Attrs;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Numbered steps of a multi-step flow, the current one marked
 * `aria-current="step"`, done ones with a check and an error one with a
 * "!" (their state also in words, for screen readers). A done or error
 * step with `href` links back to its page. "Step n of N" is always in the
 * markup: shown where the strip is narrow — there only the current step
 * keeps its label on screen (the others' labels stay readable to
 * assistive technology) — and read to screen readers everywhere. Labels
 * that do not fit end in an ellipsis instead of widening the page.
 */
export function Wizard(props: WizardProps): Html {
  const l = resolveLabels(WIZARD_LABELS, props.labels);
  const vertical = props.orientation === "vertical";
  const total = props.steps.length;
  const activeAt = props.steps.findIndex((step) => step.status === "active");
  const current = activeAt >= 0 ? activeAt + 1 : props.steps.filter((s) => s.status === "done").length + 1;

  const items = props.steps.map((step, index) => {
    const status = step.status ?? "pending";
    const settled = status === "done" || status === "error";
    const className = cx(
      "wizard__step",
      status === "active" && "wizard__step--active",
      status === "done" && "wizard__step--done",
      status === "error" && "wizard__step--error",
    );
    const mark = status === "done" ? Icon("check", { size: 14 }) : status === "error" ? html`!` : String(index + 1);
    const state = status === "done"
      ? html`<span class="sr-only">${l.done}: </span>`
      : status === "error"
      ? html`<span class="sr-only">${l.error}: </span>`
      : "";
    const text = html`<span class="wizard__step-text"><span class="wizard__step-label">${state}${step.label}</span>${
      step.description ? html`<span class="wizard__step-description">${step.description}</span>` : ""
    }</span>`;
    const body = html`<span class="wizard__step-index" aria-hidden="true">${mark}</span>${text}`;
    return html`<li class="${className}" ${renderAttrs({ "aria-current": status === "active" ? "step" : undefined })}>${
      settled && step.href ? html`<a class="wizard__step-link" href="${step.href}">${body}</a>` : body
    }</li>`;
  });

  const progress = fillLabel(l.progress, { n: Math.min(current, total), total });

  return html`
    <div ${classAttrs(
      "wizard",
      mergeAttrs(props.attrs, { id: props.id }),
      vertical && "wizard--vertical",
      props.content === undefined && "wizard--steps-only",
    )}>
      <p class="wizard__progress">${progress}</p>
      <ol ${classAttrs("wizard__steps", mergeAttrs(props.listAttrs, { "aria-label": props.ariaLabel }))}>${items}</ol>
      ${props.content === undefined ? "" : html`<div class="wizard__content">${props.content}</div>`}
    </div>
  `;
}
