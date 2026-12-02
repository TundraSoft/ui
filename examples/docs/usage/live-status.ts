/** Usage examples for components/live-status — merged into examples/docs/usage.ts. */
import { LiveStatus } from "../../../components/live-status/live-status.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/live-status": [
    {
      title: "A bar at the top of every page",
      note:
        "Empty until rAPId's `rapid:live` event (or the browser's `offline`) says the connection has been down for a second and a half.",
      render: () => LiveStatus(),
    },
    {
      title: "Between a navbar's actions, in the app's own words",
      render: () =>
        LiveStatus({
          id: "nav-live",
          variant: "inline",
          delay: 3000,
          labels: { lost: "Reconnecting…", restored: "Live again" },
        }),
    },
  ],
};
