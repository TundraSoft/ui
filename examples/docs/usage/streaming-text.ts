/** Usage examples for components/streaming-text — merged into examples/docs/usage.ts. */
import { StreamingText } from "../../../components/streaming-text/streaming-text.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/streaming-text": [
    {
      title: "An assistant's reply, streamed over a live channel",
      render: () => StreamingText({ id: "reply-42", channel: "reply-42" }),
    },
    {
      title: "A finished reply rendered whole",
      render: () => StreamingText({ text: "Your three busiest links are all from the spring campaign.", tag: "p" }),
    },
  ],
};
