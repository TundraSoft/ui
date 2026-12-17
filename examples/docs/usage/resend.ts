/** Usage examples for components/resend — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Otp } from "../../../components/otp/otp.ts";
import { Resend } from "../../../components/resend/resend.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/resend": [
    {
      title: "A new magic link, after a rest",
      note:
        "Counts down from the first render (the link was just sent) and again after each press. The server rate-limits regardless: without JS this is an ordinary link.",
      render: () => Resend({ label: "Send a new link", seconds: 30, href: "/login/resend" }),
    },
    {
      title: "Under a one-time code",
      note:
        "`action` posts the surrounding form's fields (its CSRF field included) to the resend route — a submit button, never a nested form.",
      render: () =>
        html`<form method="post" action="/verify" data-action="/verify">${
          Otp({
            id: "code",
            name: "code",
            label: "Enter the code we sent",
            resend: { label: "Send a new code", seconds: 30, action: "/verify/resend", target: "#code-note" },
          })
        }</form>`,
    },
  ],
};
