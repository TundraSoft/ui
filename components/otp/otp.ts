import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { nameAttrs } from "../form-field/form-field.ts";
import { Resend, type ResendProps } from "../resend/resend.ts";

/** The text `Otp` prints of its own. */
export type OtpLabels = {
  /** Accessible name of each cell; `{n}` and `{total}` are filled. Default "Digit {n} of {total}". */
  cell: string;
  /** The same for `mode: "alphanumeric"`. Default "Character {n} of {total}". */
  cellAlphanumeric: string;
  /** The cell group's accessible name when neither `ariaLabel` nor a text `label` gives one. Default "One-time code". */
  name: string;
  /** Announced while the code is being checked. Default "Checking the code". */
  checking: string;
  /** Announced when the code was accepted. Default "Code accepted". */
  ok: string;
  /** Announced when the code was refused, before the cells clear. Default "That code did not work. Try again." */
  bad: string;
};

/** English defaults of `OtpLabels`. */
export const OTP_LABELS: OtpLabels = {
  cell: "Digit {n} of {total}",
  cellAlphanumeric: "Character {n} of {total}",
  name: "One-time code",
  checking: "Checking the code",
  ok: "Code accepted",
  bad: "That code did not work. Try again.",
};

/**
 * The result of checking a code: `checking` (the cells tint and bob while
 * the request runs), `ok` (they close in to a tick), `bad` (they shake,
 * turn the danger colour, then clear and focus goes back to the first).
 */
export type OtpState = "checking" | "ok" | "bad";

export type OtpProps = {
  /** Required: cells are `<id>-1 … <id>-N` (a click on the label focuses the first), the field that posts is `<id>-value`. */
  id: string;
  /** The submitted field — ONE value, the joined code. */
  name: string;
  /** Number of cells. Default 6. */
  length?: number;
  /** Prefilled code (e.g. re-rendered after a failed attempt). */
  value?: string;
  /** The visible label above the cells. */
  label?: string | Html;
  /**
   * Accessible name of the cell group when there is no visible `label`
   * (or the label is markup); wins over `labelledBy`.
   * @default the text `label`, else `labels.name`
   */
  ariaLabel?: string;
  /**
   * Id of the visible label that names the code (a FormField passes it):
   * on the group and the field a page without the script shows, and before
   * each cell's own name ("Code Digit 1 of 6").
   */
  labelledBy?: string;
  /** Help text under the cells (`<id>-hint`). */
  hint?: string | Html;
  /** Set from `RapidFormError.fields[name]` (§6). */
  error?: string;
  /**
   * The danger frame without a message of the Otp's own — when the message
   * is rendered elsewhere (an error summary, `describedBy`). `error` implies it.
   */
  invalid?: boolean;
  /** Ids added to the cells' `aria-describedby`, after the Otp's own help or error. */
  describedBy?: string;
  /**
   * The code must be entered. The validator (and a plain form's own check)
   * reports on the first cell; the message is `requiredMessage`, else the
   * browser's.
   */
  required?: boolean;
  /** The message for an empty `required` code. */
  requiredMessage?: string;
  /** `numeric` (default) uses the numeric keyboard and accepts digits only. */
  mode?: "numeric" | "alphanumeric";
  /** Visual separator after every `groups` cells, e.g. 3 → `123 · 456`. */
  groups?: number;
  /** Focuses the first cell when the page loads. Without the script the cells are not shown, and nothing is focused. */
  autofocus?: boolean;
  /** Disables the cells and the field that posts the code, so nothing is posted. */
  disabled?: boolean;
  /** Submit the surrounding form as soon as every cell is filled. */
  autosubmit?: boolean;
  /**
   * Render in a result state: a reply that swaps the Otp back in with
   * `state: "bad"` plays the refusal (shake, clear, focus the first cell)
   * as it arrives, `"ok"` shows the tick. Without it, otp.js still plays
   * `checking` while the surrounding `form[data-action]` request runs and
   * `ok` / `bad` when it answers in place; an app can also set
   * `data-otp-state` on the root itself, or dispatch `otp:checking`,
   * `otp:ok`, `otp:bad` on it.
   */
  state?: OtpState;
  /**
   * "Send a new code" under the cells, resting `seconds` (30) with the
   * count in its label before it works again; see `Resend`. Give it
   * `action` (a POST the surrounding form's fields go to) or `href`.
   */
  resend?: ResendProps;
  /** Built-in text; see `OtpLabels`. */
  labels?: Partial<OtpLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * One-time code entry. Progressive: without JS a single
 * `autocomplete="one-time-code"` input is what the user sees and
 * submits; with JS (otp.js) it becomes the hidden value carrier behind
 * N cells that auto-advance, accept a pasted/autofilled code across all
 * cells, and walk back on Backspace. The form always submits exactly one
 * field, `name`, whichever way it was entered.
 */
export function Otp(props: OtpProps): Html {
  const l = resolveLabels(OTP_LABELS, props.labels, {
    name: props.ariaLabel ?? (typeof props.label === "string" ? props.label : undefined),
  });
  const length = Math.max(1, props.length ?? 6);
  const value = (props.value ?? "").slice(0, length);
  const numeric = props.mode !== "alphanumeric";
  const own = props.error ? `${props.id}-error` : props.hint ? `${props.id}-hint` : undefined;
  const describedBy = [own, props.describedBy].filter(Boolean).join(" ") || undefined;
  const invalid = Boolean(props.error || props.invalid);

  // The field's label from outside; the Otp's own `label` names it natively.
  const labelledBy = props.ariaLabel ? undefined : props.labelledBy;

  const cells: Html[] = [];
  for (let i = 0; i < length; i++) {
    if (props.groups && i > 0 && i % props.groups === 0) {
      cells.push(html`<span class="otp__sep" aria-hidden="true"></span>`);
    }
    cells.push(html`
      <input class="otp__cell" id="${props.id}-${i + 1}" type="text" value="${value[i] ?? ""}"
        aria-label="${fillLabel(numeric ? l.cell : l.cellAlphanumeric, {
          n: i + 1,
          total: length,
        })}" autocapitalize="off" autocorrect="off" spellcheck="false" tabindex="-1" data-validate-skip
        ${renderAttrs({
          inputmode: numeric ? "numeric" : "text",
          pattern: numeric ? "[0-9]*" : undefined,
          // SMS/password-manager autofill targets the focused cell; the
          // script spreads a multi-character fill across the rest.
          autocomplete: i === 0 ? "one-time-code" : "off",
          autofocus: props.autofocus && i === 0 ? "" : undefined,
          disabled: props.disabled ? "" : undefined,
          "aria-labelledby": labelledBy && `${labelledBy} ${props.id}-${i + 1}`,
          "aria-invalid": invalid ? "true" : undefined,
          "aria-describedby": describedBy,
          // A click on a FormField's label focuses the first cell (label-control.js).
          "data-field-control": i === 0 ? "" : undefined,
          "data-field-named": i === 0 && props.ariaLabel ? "" : undefined,
        })}>
    `);
  }

  return html`
    <div${classAttrs(
      "otp",
      mergeAttrs(props.attrs, { id: props.id }),
      invalid && "otp--invalid",
      props.disabled && "otp--disabled",
    )}
      data-otp data-validate-field
      data-validate-group${renderAttrs({
        "data-otp-mode": numeric ? "numeric" : "alphanumeric",
        "data-otp-submit": props.autosubmit ? "" : undefined,
        "data-otp-state": props.state,
        ...labelAttrs({ checking: l.checking, ok: l.ok, bad: l.bad }),
      })}>${props.label &&
        html`<label class="form-field__label" for="${props.id}-value">${props.label}</label>`}<input class="otp__value" id="${props
        .id}-value" name="${props
        .name}" type="text" value="${value}" maxlength="${length}" autocomplete="one-time-code" autocapitalize="off" spellcheck="false"${renderAttrs(
          {
            inputmode: numeric ? "numeric" : "text",
            pattern: numeric ? `[0-9]{${length}}` : undefined,
            disabled: props.disabled ? "" : undefined,
            required: props.required ? "" : undefined,
            "data-msg-required": props.requiredMessage,
            ...nameAttrs({ ariaLabel: props.ariaLabel, labelledBy }),
            // The carrier is out of sight: its errors are reported on the first cell.
            "data-validate-proxy": `#${props.id}-1`,
            "aria-invalid": invalid ? "true" : undefined,
            "aria-describedby": describedBy,
          },
        )}><div class="otp__cells" role="group"${renderAttrs(
          nameAttrs({ ariaLabel: labelledBy ? undefined : l.name, labelledBy }),
        )}>${cells}<span class="otp__done" aria-hidden="true">${Icon("check", {
          size: 22,
        })}</span></div><span class="sr-only" aria-live="polite" data-otp-live>${props.state
        ? l[props.state]
        : ""}</span>${props.error
        ? html`<p class="form-field__error" id="${props.id}-error" role="alert">${props.error}</p>`
        : props.hint && html`<p class="form-field__help" id="${props.id}-hint">${props.hint}</p>`}${props.resend &&
        html`<div class="otp__resend">${Resend(props.resend)}</div>`}</div>
  `;
}
