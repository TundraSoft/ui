import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** The text `Wizard` prints of its own. */
export type WizardLabels = {
  /** Read before a done step's label by screen readers (the visible mark is a check). Default "Done". */
  done: string;
};

/** English defaults of `WizardLabels`. */
export const WIZARD_LABELS: WizardLabels = { done: "Done" };

export type WizardStepStatus = "pending" | "active" | "done";

export type WizardStep = {
  label: string | Html;
  status?: WizardStepStatus;
};

export type WizardProps = {
  id?: string;
  steps: WizardStep[];
  /**
   * The current step's body. Leave it out to draw the step strip alone —
   * a multi-page flow whose pages carry their own content.
   */
  content?: Html;
  /** The step list's accessible name ("Import steps"). */
  ariaLabel?: string;
  /**
   * Older name of `ariaLabel`: still honoured, and `ariaLabel` wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  label?: string;
  /**
   * Older form of `labels.done`: still honoured, and wins over it when both are set.
   * @deprecated Use `labels.done`.
   */
  doneLabel?: string;
  /** Built-in text; see `WizardLabels`. */
  labels?: Partial<WizardLabels>;
  /** Attributes on the `<ol>` itself (a class merges). */
  listAttrs?: Attrs;
  attrs?: Attrs;
};

export function Wizard(props: WizardProps): Html {
  const l = resolveLabels(WIZARD_LABELS, props.labels, { done: props.doneLabel });
  const items = props.steps.map((step, index) => {
    const status = step.status ?? "pending";
    const className = cx(
      "wizard__step",
      status === "active" && "wizard__step--active",
      status === "done" && "wizard__step--done",
    );
    return html`
      <li
        class="${className}"
        ${renderAttrs({
          "aria-current": status === "active" ? "step" : undefined,
        })}><span class="wizard__step-index" aria-hidden="true">${status ===
            "done"
          ? html`&#10003;`
          : String(index + 1)}</span><span class="wizard__step-label">${status === "done"
          ? html`<span class="sr-only">${l.done}: </span>`
          : ""}${step.label}</span></li>
    `;
  });

  return html`
    <div ${classAttrs(
      "wizard",
      mergeAttrs(props.attrs, { id: props.id }),
      props.content === undefined && "wizard--steps-only",
    )}>
      <ol ${classAttrs(
        "wizard__steps",
        mergeAttrs(props.listAttrs, { "aria-label": props.ariaLabel ?? props.label }),
      )}>${items}</ol>
      ${props.content === undefined ? "" : html`<div class="wizard__content">${props.content}</div>`}
    </div>
  `;
}
