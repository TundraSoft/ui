/** Usage examples for components/unlock — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { Form } from "../../../components/form/form.ts";
import { FormActions, FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { unlockFormAttrs, UnlockOpen, UnlockSequence } from "../../../components/unlock/unlock.ts";
import { AuthLayout } from "../../../layouts/auth/auth.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/unlock": [
    {
      title: "A sign-in page behind doors",
      note:
        "The form posts through rAPId and re-renders itself (outer swap) with its error on a 422; a 200 answers UnlockOpen({ next }) and the doors part onto that page. Without JS it is a plain post.",
      render: () =>
        AuthLayout({
          brand: "Acme",
          sequence: { effect: "doors", arrive: true },
          content: Card({
            title: "Sign in",
            body: Form({
              attrs: { id: "signin", ...unlockFormAttrs({ action: "/login", target: "#signin", swap: "outer" }) },
              content: html`${
                FormField({
                  id: "signin-email",
                  label: "Email",
                  control: Input({ id: "signin-email", name: "email", type: "email" }),
                })
              }${
                FormField({
                  id: "signin-password",
                  label: "Password",
                  control: Input({ id: "signin-password", name: "password", type: "password" }),
                })
              }${FormActions({ content: Button({ label: "Sign in", type: "submit", block: true }) })}`,
            }),
          }),
        }),
    },
    {
      title: "The card breaks into particles",
      note: "Any effect works in a frame of its own; `mark: false` leaves only the status pill above the card.",
      render: () =>
        UnlockSequence({
          id: "vault",
          effect: "disintegrate",
          mark: false,
          content: Card({
            body: Form({
              attrs: {
                id: "vault-form",
                ...unlockFormAttrs({ action: "/vault", target: "#vault-form", swap: "outer" }),
              },
              content: html`${
                FormField({
                  id: "vault-code",
                  label: "Code",
                  control: Input({ id: "vault-code", name: "code", autocomplete: "one-time-code" }),
                })
              }${FormActions({ content: Button({ label: "Open", type: "submit" }) })}`,
            }),
          }),
        }),
    },
    {
      title: "The reply that opens it",
      note:
        "What the route answers a swap with once the password checked out (a plain post gets a redirect to the same place).",
      render: () => UnlockOpen({ next: "/dashboard" }),
    },
  ],
};
