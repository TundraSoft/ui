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
      title: "A count in a badge",
      render: () => Badge({ label: RollingNumber({ id: "inbox-count", value: 7 }), variant: "danger" }),
    },
  ],
};
