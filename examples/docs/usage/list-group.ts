/** Usage examples for components/list-group — merged into examples/docs/usage.ts. */
import { Badge } from "../../../components/badge/badge.ts";
import { ListGroup } from "../../../components/list-group/list-group.ts";
import { Icon } from "../../../shared/icons.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/list-group": [
    {
      title: "Notifications you can swipe away",
      note:
        "Drag a row sideways, hover it for a ×, or press Delete on it. With `dismissAction` the dismissal is posted and the reply replaces the row.",
      render: () =>
        ListGroup({
          id: "notifications",
          dismissible: true,
          items: [
            { label: "Ava commented", text: "“Can we shorten this one?”", icon: Icon("mail", { size: 16 }) },
            {
              label: "Invoice paid",
              text: "INV-2047",
              href: "/invoices/2047",
              rowId: "note-7",
              dismissAction: "/notifications/7/dismiss",
            },
          ],
        }),
    },
    {
      title: "A folder list with counts",
      note: "Links fill their rows; the current one carries `aria-current` and the accent bar.",
      render: () =>
        ListGroup({
          id: "folders",
          items: [
            {
              label: "Inbox",
              href: "/mail/inbox",
              icon: Icon("mail", { size: 16 }),
              badge: Badge({ label: "12", variant: "accent" }),
              active: true,
            },
            { label: "Sent", href: "/mail/sent", icon: Icon("send", { size: 16 }) },
            { label: "Archive", href: "/mail/archive", icon: Icon("folder", { size: 16 }), meta: "1.2 GB" },
          ],
        }),
    },
    {
      title: "Numbered steps inside a card",
      note: "`flush` drops the frame so the card's own border does the work.",
      render: () =>
        ListGroup({
          id: "setup-steps",
          variant: "flush",
          numbered: true,
          items: [
            { label: "Connect a repository", text: "GitHub, GitLab or Bitbucket." },
            { label: "Pick a plan", text: "Free while you evaluate.", active: true },
            { label: "Invite your team", text: "Up to five seats on the free plan.", disabled: true },
          ],
        }),
    },
  ],
};
