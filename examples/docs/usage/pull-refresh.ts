/** Usage examples for components/pull-refresh — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { PullRefresh, PullRefreshButton } from "../../../components/pull-refresh/pull-refresh.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/pull-refresh": [
    {
      title: "An inbox that refreshes from its route",
      note:
        "Pulled past the line (or Refresh pressed), rAPId swaps `/inbox/list` into `#inbox-content`; the route answers with just the list. Without JS, Refresh is a link to that route.",
      render: () =>
        PullRefresh({
          id: "inbox",
          title: "Inbox",
          action: "/inbox/list",
          content: html`
            <ul class="list-group list-group--flush">
              <li class="list-group__item">Your weekly report is ready</li>
            </ul>
          `,
        }),
    },
    {
      title: "A page-long feed, Refresh in the header",
      note:
        '`scroll: "page"` pulls when the document is at its top. With no action and no runtime the page answers `pull-refresh:refresh` and calls `detail.done()`.',
      render: () =>
        html`${PullRefreshButton({ for: "feed" })}${
          PullRefresh({ id: "feed", scroll: "page", button: false, content: html`<article>Latest posts…</article>` })
        }`,
    },
  ],
};
