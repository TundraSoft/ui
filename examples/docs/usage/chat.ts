/** Usage examples for components/chat — merged into examples/docs/usage.ts. */
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Button } from "../../../components/button/button.ts";
import { Chat, ChatComposer, ChatList, ChatMessage, ChatTyping } from "../../../components/chat/chat.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/chat": [
    {
      title: "A support conversation sent through rAPId",
      note:
        'The composer\'s `action` and `target` give the form `data-action`, `data-target` and `data-swap="append"`: the runtime posts it and appends the reply to the log. Without script it is a form that posts. Pass the times in — the template never reads the clock.',
      render: () =>
        Chat({
          id: "support",
          list: ChatList({
            id: "support-log",
            ariaLabel: "Conversation with Ana Lima",
            entries: [
              { day: "Today", datetime: "2026-12-01" },
              {
                author: "Ana Lima",
                avatar: Avatar({ initials: "AL", size: "sm" }),
                content: "Hi Priya — what can I help with?",
                time: "09:41",
                datetime: "2026-12-01T09:41:00Z",
              },
              {
                direction: "out",
                content: "Invoice INV-2041 shows as unpaid.",
                time: "09:43",
                datetime: "2026-12-01T09:43:00Z",
                status: "read",
              },
            ],
          }),
          typing: ChatTyping({ label: "Ana is typing…" }),
          composer: ChatComposer({ id: "support-composer", action: "/support/42/messages", target: "#support-log" }),
        }),
    },
    {
      title: "The fragment a send returns",
      note:
        "The route answers the post with the new message alone; `continued` when it follows one from the same author. A message that could not be delivered carries a retry control the server renders.",
      render: () =>
        ChatMessage({
          id: "message-981",
          direction: "out",
          content: "Here is the receipt.",
          time: "09:44",
          datetime: "2026-12-01T09:44:00Z",
          status: "failed",
          retry: Button({ label: "Try again", variant: "outline", size: "sm", href: "/support/42/messages/981/retry" }),
          continued: true,
        }),
    },
    {
      title: "An assistant the page talks to itself",
      note:
        '`mode: "event"`: with script the form is never submitted. chat.js clones the `echo` into the log with the text the reader typed and dispatches `chat:send` (`detail: { text, list }`); the page\'s listener streams the answer in.',
      render: () =>
        Chat({
          id: "assistant",
          list: ChatList({
            id: "assistant-log",
            ariaLabel: "Conversation with the assistant",
            entries: [{ author: "Assistant", content: "Ask me anything about your invoices." }],
          }),
          composer: ChatComposer({
            id: "assistant-composer",
            action: "/assistant",
            target: "#assistant-log",
            mode: "event",
            echo: ChatMessage({ direction: "out", content: "" }),
            labels: { placeholder: "Ask a question…", send: "Ask" },
          }),
        }),
    },
  ],
};
