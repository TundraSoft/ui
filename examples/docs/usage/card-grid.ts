/** Usage examples for components/card-grid — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { CardGrid } from "../../../components/card-grid/card-grid.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/card-grid": [
    {
      title: "Links as cards, acted on in bulk",
      note:
        "Each card's checkbox joins the bulk form by its `form` attribute; the bar turns to ink with the count once a card is ticked and posts `selected` + `op`.",
      render: () =>
        CardGrid({
          id: "links",
          ariaLabel: "Links",
          selectable: true,
          bulkAction: "/links/bulk",
          csrfToken: "token-from-view",
          bulkActions: html`
            <button type="submit" class="btn btn--outline btn--sm" name="op" value="archive">Archive</button><button
              type="submit" class="btn btn--danger btn--sm" name="op" value="delete"
              data-confirm="They stop redirecting at once.">Delete</button>
          `,
          items: [
            { key: "launch", label: "Launch post", title: "Launch post", subtitle: "lnk.test/launch" },
            { key: "price", label: "Pricing page", title: "Pricing page", subtitle: "lnk.test/price" },
          ],
        }),
    },
    {
      title: "Dashboard widgets in a new order",
      note:
        "A grip per card (Space + arrows from the keyboard); the order posts as hidden `order` fields with the form.",
      render: () =>
        html`<form method="post" action="/dashboard/order">${
          CardGrid({
            id: "widgets",
            ariaLabel: "Dashboard widgets",
            sortable: { autosubmit: true },
            items: [
              { key: "clicks", label: "Clicks", title: "Clicks", body: "4,812 this week" },
              { key: "countries", label: "Countries", title: "Countries", body: "38 countries" },
            ],
          })
        }</form>`,
    },
  ],
};
