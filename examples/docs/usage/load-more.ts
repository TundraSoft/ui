/** Usage examples for components/load-more — merged into examples/docs/usage.ts. */
import { html, withQuery } from "@tundralibs/rapid/ui";
import { LoadMore } from "../../../components/load-more/load-more.ts";
import type { UsageExample } from "../usage.ts";

const comments = ["Looks good to me.", "Can we ship this on Monday?"];

export const usage: Record<string, UsageExample[]> = {
  "components/load-more": [
    {
      title: "What a route answers a swap with: the next items, then the next LoadMore",
      note:
        "`withQuery` keeps the sort the page already has. The reply replaces the LoadMore it came from; the last page leaves it out.",
      render: () =>
        html`${comments.map((text) => html`<li>${text}</li>`)}${
          LoadMore({
            id: "comments-more",
            tag: "li",
            href: withQuery("/posts/42/comments", { sort: "newest", page: "2" }, { page: 3 }),
          })
        }`,
    },
    {
      title: "Infinite scroll that stops for the footer",
      note: "Three pages load as the reader nears them, then it is a button again until it is pressed.",
      render: () =>
        LoadMore({
          id: "orders-more",
          tag: "tr",
          colspan: 4,
          auto: true,
          autoLimit: 3,
          href: withQuery("/orders", {}, { page: 2 }),
          label: "Show older orders",
        }),
    },
  ],
};
