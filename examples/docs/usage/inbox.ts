/** Usage examples for components/inbox — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Inbox, InboxItem } from "../../../components/inbox/inbox.ts";
import { Icon } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/inbox": [
    {
      title: "A bell in the navbar, with live arrivals",
      note:
        "The bell opens the panel. `action` and `markAllAction` are POST routes: with rAPId the first answers with the row (read) and the second with every row (read); without it they redirect back. `itemAction` renders one pushed notification; `href` is where the bell goes when the page has no script.",
      render: () =>
        Inbox({
          id: "notifications",
          channel: "notifications",
          itemAction: "/notifications/{id}",
          action: "/notifications/{id}/read",
          markAllAction: "/notifications/read-all",
          csrfToken: "token-from-the-session",
          href: "/notifications",
          items: [
            {
              id: "41",
              href: "/pages/pricing#comment-41",
              text: html`<b>Mina</b> mentioned you in <b>Pricing page</b>`,
              time: "2 min ago",
              datetime: "2026-12-18T09:58:00Z",
              unread: true,
              avatar: Avatar({ initials: "MK", size: "sm" }),
            },
            {
              id: "40",
              href: "/billing/invoices/INV-2041",
              text: html`Invoice <b>INV-2041</b> was paid`,
              time: "Mon",
              icon: Icon("invoice", { size: 16 }),
            },
          ],
          footer: html`<a href="/notifications">View all notifications</a>`,
        }),
    },
    {
      title: "The notifications page",
      note:
        "Inline, in the page. The tab the server renders comes from the query (`view`), and `viewHrefs` keep the page's other query keys.",
      render: () =>
        Inbox({
          id: "inbox-page",
          panel: "inline",
          view: "all",
          viewHrefs: { unread: "/notifications?inbox=unread", all: "/notifications?inbox=all" },
          action: "/notifications/{id}/read",
          markAllAction: "/notifications/read-all",
          items: [
            { id: "41", href: "/pages/pricing", text: "Mina mentioned you", time: "2 min ago", unread: true },
            { id: "40", href: "/billing", text: "Invoice INV-2041 was paid", time: "Mon" },
          ],
        }),
    },
    {
      title: "The fragment a route answers with",
      note:
        "What `itemAction` renders for a push, and what the mark-as-read route answers (the same row with `unread` off). Pass the inbox's `id` as `inbox`, and the same `action`.",
      render: () =>
        InboxItem({
          inbox: "notifications",
          id: "42",
          href: "/reviews/42",
          text: html`<b>Linus</b> requested your review`,
          time: "just now",
          unread: true,
          action: "/notifications/{id}/read",
          avatar: Avatar({ initials: "LT", size: "sm" }),
        }),
    },
  ],
};
