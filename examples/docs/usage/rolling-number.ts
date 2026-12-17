/** Usage examples for components/rolling-number — merged into examples/docs/usage.ts. */
import { Badge } from "../../../components/badge/badge.ts";
import { RollingNumber } from "../../../components/rolling-number/rolling-number.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/rolling-number": [
    {
      title: "A live total, updated by pushes",
      render: () => RollingNumber({ id: "clicks-today", value: 12480, channel: "stats", key: "clicks" }),
    },
    {
      title: "Revenue in a currency",
      render: () => RollingNumber({ id: "mrr", value: 4210.5, format: { style: "currency", currency: "USD" } }),
    },
    {
      title: "An odometer for a counter that jumps",
      note:
        '`effect: "odometer"` turns every wheel as far as its place travelled: from 1,280 to 1,337 the ones spin several laps, the tens five steps, the hundreds one. Without it each digit takes the short way.',
      render: () => RollingNumber({ id: "visitors", value: 1280, effect: "odometer" }),
    },
    {
      title: "A count in a badge",
      render: () => Badge({ label: RollingNumber({ id: "inbox-count", value: 7 }), variant: "danger" }),
    },
  ],
};
