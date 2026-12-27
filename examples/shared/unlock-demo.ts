/**
 * The unlock form the UnlockSequence and LockScreen demos share (catalogue
 * cases, the example app's routes): one password field and a submit,
 * posting through rAPId to `action` and re-rendered in place (outer swap
 * of the form) with its error on a refusal. The demo password is
 * {@link UNLOCK_PASSWORD}.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../components/button/button.ts";
import { Card } from "../../components/card/card.ts";
import { Form } from "../../components/form/form.ts";
import { FormActions, FormField } from "../../components/form-field/form-field.ts";
import { Input } from "../../components/input/input.ts";
import { type UnlockEffect, unlockFormAttrs, UnlockOpen, UnlockSequence } from "../../components/unlock/unlock.ts";

/** What opens every demo lock. */
export const UNLOCK_PASSWORD = "letmein";

/** What the demo routes say to any other password. */
export const UNLOCK_REFUSAL = "That password is not right. Try again.";

export type UnlockDemoFormOptions = {
  /** The form's id; the field is `<id>-password`. */
  id: string;
  action: string;
  /** The refusal to show (a 422 reply). */
  error?: string;
  /** The submit's words. @default "Unlock" */
  submit?: string;
  /** `view.csrfToken`, in the app. */
  csrfToken?: string;
};

/** The bare form: a LockScreen's content, and the 422 reply of every demo route. */
export function unlockDemoForm(options: UnlockDemoFormOptions): Html {
  const id = options.id;
  return Form({
    csrfToken: options.csrfToken,
    attrs: { id, ...unlockFormAttrs({ action: options.action, target: `#${id}`, swap: "outer" }) },
    content: html`${
      FormField({
        id: `${id}-password`,
        label: "Password",
        error: options.error,
        control: (a) =>
          Input({
            id: a.id,
            name: "password",
            type: "password",
            invalid: a.invalid,
            autocomplete: "current-password",
            attrs: { "aria-describedby": a.describedBy, required: "" },
          }),
      })
    }${FormActions({ content: Button({ label: options.submit ?? "Unlock", type: "submit", block: true }) })}`,
  });
}

/** The form in a Card with a title: an UnlockSequence's card. */
export function unlockDemoCard(options: UnlockDemoFormOptions & { title?: string }): Html {
  return Card({ title: options.title ?? "Sign in", body: unlockDemoForm(options) });
}

/** One demo frame: everything the catalogue and the app's reset route render the same way. */
export type UnlockDemoFrame = {
  id: string;
  effect: UnlockEffect;
  /** The route the forms post to and "Start again" GETs (`?f=<id>&effect=<effect>` is added). */
  action: string;
  arrive?: boolean;
  state?: "locked" | "error";
  mark?: Html | false;
  brand?: Html;
  /** `view.csrfToken`, in the app. */
  csrfToken?: string;
};

/** The action of a demo frame's form, carrying the frame so a route can re-render it. */
export function unlockDemoAction(frame: Pick<UnlockDemoFrame, "id" | "effect" | "action">): string {
  const sep = frame.action.includes("?") ? "&" : "?";
  return `${frame.action}${sep}f=${frame.id}&effect=${frame.effect}`;
}

/** A demo UnlockSequence around the demo card, its form posting to {@link unlockDemoAction}. */
export function unlockDemoFrame(frame: UnlockDemoFrame): Html {
  const action = unlockDemoAction(frame);
  return UnlockSequence({
    id: frame.id,
    effect: frame.effect,
    arrive: frame.arrive,
    state: frame.state,
    mark: frame.mark,
    brand: frame.brand,
    content: unlockDemoCard({
      id: `${frame.id}-form`,
      action,
      csrfToken: frame.csrfToken,
      error: frame.state === "error" ? UNLOCK_REFUSAL : undefined,
    }),
  });
}

/**
 * The static site's stand-in replies for one frame (the demo harness picks
 * by URL and posted password): the open reply, the refusal (422), a server
 * failure (503, password "offline") and "Start again" (the frame anew).
 */
export function unlockDemoTemplates(frame: UnlockDemoFrame): Html {
  const action = unlockDemoAction(frame);
  return html`
    <template data-demo-fragment="${action}" data-demo-delay="300"
      data-demo-match="password=${UNLOCK_PASSWORD}">${UnlockOpen()}</template>
    <template data-demo-fragment="${action}" data-demo-delay="300" data-demo-match="password=offline"
      data-demo-status="503"></template>
    <template data-demo-fragment="${action}" data-demo-delay="300"
      data-demo-status="422">${unlockDemoForm({
        id: `${frame.id}-form`,
        action,
        error: UNLOCK_REFUSAL,
        csrfToken: frame.csrfToken,
      })}</template>
    <template data-demo-fragment="${action}&reset" data-demo-delay="100">${unlockDemoFrame({
      ...frame,
      state: "locked",
    })}</template>
  `;
}
