/** Usage examples for components/effects — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { effectAttrs } from "../../../components/effects/effects.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/effects": [
    {
      title: "A ripple and a magnetic pull on a call to action",
      render: () =>
        Button({ label: "Start free trial", variant: "accent", attrs: effectAttrs({ ripple: true, magnetic: 0.25 }) }),
    },
    {
      title: "Confetti when a form's swap succeeds",
      render: () =>
        html`<form method="post" action="/invites" data-action="/invites" ${
          renderAttrs(effectAttrs({ burst: true }))
        }>${Button({ label: "Send invite", type: "submit" })}</form>`,
    },
    {
      title: "A tilting plan card",
      render: () => Card({ title: "Pro", body: "$24 / month", attrs: effectAttrs({ tilt: 8 }) }),
    },
  ],
};
