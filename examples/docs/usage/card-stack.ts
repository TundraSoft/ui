/** Usage examples for components/card-stack — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { CardStack } from "../../../components/card-stack/card-stack.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/card-stack": [
    {
      title: "Review expiring links, one at a time",
      note:
        "Each card posts `card` and `choice` (keep or skip) with the CSRF field to the action; a swipe clicks the same submit button a press does. The reply lands under the deck.",
      render: () =>
        CardStack({
          id: "review",
          label: "Review expiring links",
          action: "/links/review",
          csrfToken: "token-from-the-session",
          cards: [
            {
              id: "launch",
              label: "Product launch page",
              content: html`
                <h4>Product launch page</h4>
                <p>Expires in 3 days</p>
              `,
            },
            {
              id: "promo-q4",
              label: "Q4 promotion",
              content: html`
                <h4>Q4 promotion</h4>
                <p>Expired yesterday</p>
              `,
            },
          ],
          reset: html`<a class="btn btn--ghost btn--sm" href="/links/review?again=1">Review again</a>`,
        }),
    },
  ],
};
