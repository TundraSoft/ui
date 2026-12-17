/** Usage examples for components/uptime-bar — merged into examples/docs/usage.ts. */
import { UptimeBar } from "../../../components/uptime-bar/uptime-bar.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/uptime-bar": [
    {
      title: "A quarter of uptime on a status page",
      note:
        "Oldest day first. Each day's `label` is what a screen reader reads for its bar; `text` is the shorter hover line. On a phone only the newest half shows, so give `phoneStart` for its caption.",
      render: () =>
        UptimeBar({
          id: "redirects-uptime",
          title: "Redirects",
          summary: "99.98% uptime",
          days: [
            { label: "3 days ago · No incidents" },
            { label: "2 days ago · Slower answers for 22 minutes", tone: "warning", text: "Slower · 22 min" },
            { label: "Yesterday · Down for 9 minutes", tone: "danger", text: "Down · 9 min" },
            { label: "Today · No incidents" },
          ],
          start: "4 days ago",
          end: "Today",
          idle: "Hover a day for its incidents",
        }),
    },
  ],
};
