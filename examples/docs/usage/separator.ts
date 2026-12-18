/** Usage examples for components/separator — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Separator } from "../../../components/separator/separator.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/separator": [
    {
      title: '"or" between two ways to sign in',
      note: "A separator has no margin of its own: the `.stack` around it spaces the rule and the buttons.",
      render: () =>
        html`
          <div class="stack">${Button({ label: "Continue with Google", variant: "outline", block: true })}${Separator({
            label: "or",
          })}${Button({ label: "Email me a link", variant: "primary", block: true })}</div>
        `,
    },
    {
      title: "A rule with a passing light",
      note: "`beam` sweeps a soft light along the rule and lights the label as it passes; reduced motion turns it off.",
      render: () => html`${Separator({ label: "New since your last visit", beam: true })}`,
    },
    {
      title: "A vertical rule in a toolbar",
      note: "`decorative` hides it from assistive tech; the buttons already read as groups.",
      render: () =>
        html`
          <div class="cluster">${Button({ label: "Undo", variant: "ghost", size: "sm" })}${Separator({
            orientation: "vertical",
            decorative: true,
          })}${Button({ label: "Redo", variant: "ghost", size: "sm" })}</div>
        `,
    },
  ],
};
