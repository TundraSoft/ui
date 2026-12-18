/** Usage examples for components/status-mark — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { StatusMark } from "../../../components/status-mark/status-mark.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/status-mark": [
    {
      title: "The reply to a payment",
      note:
        "Return it from the route the payment form posts to: the swap brings it in and it draws itself, ring first, then the tick. The tone is in the glyph's shape as well as its colour.",
      render: () =>
        html`<div id="payment-result">${
          StatusMark({ tone: "success", size: "lg", caption: "Payment sent — receipt on its way" })
        }</div>`,
    },
    {
      title: "A failure and a warning",
      render: () =>
        html`${StatusMark({ tone: "danger", caption: "Card declined" })}${
          StatusMark({ tone: "warning", caption: "Check the billing address" })
        }`,
    },
  ],
};
