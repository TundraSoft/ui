/** Usage examples for components/notification-bell — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { NotificationBell } from "../../../components/notification-bell/notification-bell.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/notification-bell": [
    {
      title: "A bell that follows a live channel",
      render: () => NotificationBell({ id: "bell", count: 3, channel: "notifications", href: "/notifications" }),
    },
    {
      title: "As a dropdown's trigger",
      render: () =>
        Dropdown({
          id: "notifications",
          trigger: NotificationBell({ id: "bell-menu", count: 2, bare: true }),
          triggerClass: "btn btn--ghost btn--icon",
          searchable: false,
          content: html`<p class="dropdown__item">Ava commented on Spring launch</p>`,
        }),
    },
  ],
};
