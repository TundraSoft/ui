/** Usage examples for components/liquid-gauge — merged into examples/docs/usage.ts. */
import { LiquidGauge } from "../../../components/liquid-gauge/liquid-gauge.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/liquid-gauge": [
    {
      title: "Storage used",
      render: () =>
        LiquidGauge({
          id: "storage",
          value: 6.4,
          max: 10,
          label: "Storage used",
          detail: "6.4 of 10 GB",
          valueText: "6.4 of 10 GB",
        }),
    },
    {
      title: "A goal in a jug, live",
      render: () =>
        LiquidGauge({ id: "goal", value: 30, label: "Monthly goal", shape: "jug", size: "lg", channel: "goal" }),
    },
  ],
};
