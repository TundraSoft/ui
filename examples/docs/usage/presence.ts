/** Usage examples for components/presence — merged into examples/docs/usage.ts. */
import { Presence } from "../../../components/presence/presence.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/presence": [
    {
      title: "Who has this document open",
      note:
        "The server publishes `{ join: { id, name } }`, `{ leave: id }` or `{ presence: [...] }` on the channel; the stack follows.",
      render: () =>
        Presence({
          id: "editors",
          channel: "doc-42-presence",
          max: 3,
          users: [
            { id: "u1", name: "Ada Lovelace" },
            { id: "u2", name: "Grace Hopper", avatar: "/avatars/u2.png" },
            { id: "u3", name: "Alan Turing" },
            { id: "u4", name: "Linus Torvalds" },
          ],
        }),
    },
    {
      title: "Small, quiet, in the app's words",
      render: () =>
        Presence({
          id: "viewers",
          channel: "board-7-presence",
          size: "sm",
          announce: false,
          labels: { count: "{n} viewing", one: "1 viewing", none: "Just you" },
        }),
    },
  ],
};
