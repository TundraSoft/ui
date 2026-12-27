/** Usage examples for components/lock-screen — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Form } from "../../../components/form/form.ts";
import { FormActions, FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { LockScreen } from "../../../components/lock-screen/lock-screen.ts";
import { unlockFormAttrs } from "../../../components/unlock/unlock.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/lock-screen": [
    {
      title: "Lock after fifteen quiet minutes",
      note:
        "Usually passed to createCoreTemplate({ lockScreen }) as a function of the request. The unlock route answers UnlockOpen() (200) or the form again with its error (422); lockAction tells the server the browser locked.",
      render: () =>
        LockScreen({
          user: { name: "Ada Lovelace", detail: "ada@example.com", avatar: { initials: "AL" } },
          idle: 15,
          lockAction: "/session/lock",
          signOut: { action: "/logout", csrfToken: "token-from-the-session" },
          content: Form({
            attrs: {
              id: "unlock-form",
              ...unlockFormAttrs({ action: "/session/unlock", target: "#unlock-form", swap: "outer" }),
            },
            csrfToken: "token-from-the-session",
            content: html`${
              FormField({
                id: "unlock-password",
                label: "Password",
                control: Input({ id: "unlock-password", name: "password", type: "password" }),
              })
            }${FormActions({ content: Button({ label: "Unlock", type: "submit", block: true }) })}`,
          }),
        }),
    },
    {
      title: "Lock now",
      note: "Any element with data-lock-now locks the page's lock screen (its value may name one).",
      render: () => Button({ label: "Lock", variant: "ghost", attrs: { "data-lock-now": "" } }),
    },
  ],
};
