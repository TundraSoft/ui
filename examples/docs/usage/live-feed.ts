/** Usage examples for components/live-feed — merged into examples/docs/usage.ts. */
import { Empty } from "../../../components/empty/empty.ts";
import { LiveFeed, LiveFeedItem } from "../../../components/live-feed/live-feed.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/live-feed": [
    {
      title: "Items the server renders, one fetch per push",
      note:
        "The push carries an id (`app.publish('activity', { id })`); rAPId fetches `/activity/<id>` and the fragment goes on top.",
      render: () =>
        LiveFeed({
          id: "activity",
          channel: "activity",
          ariaLabel: "Activity",
          action: "/activity/{id}",
          max: 50,
          items: [
            LiveFeedItem({
              title: "Ada merged the release branch",
              href: "/activity/981",
              text: "12 commits",
              time: "2 min ago",
              datetime: "2026-10-01T09:58:00Z",
            }),
          ],
        }),
    },
    {
      title: "Filled in the page from a template, on request",
      note:
        "`fields: true` marks the parts a push fills as text (`title`, `text`, `time`, `datetime`, `href`); `manual` keeps arrivals behind a button.",
      render: () =>
        LiveFeed({
          id: "deploys",
          channel: "deploys",
          ariaLabel: "Deploys",
          mode: "manual",
          template: LiveFeedItem({ fields: true }),
          empty: Empty({ variant: "inline", title: "No deploys yet" }),
        }),
    },
  ],
};
