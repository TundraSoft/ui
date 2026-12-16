/** Catalogue cases for components/notification-bell — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { NotificationBell } from "../../../components/notification-bell/notification-bell.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const PUSH = '{"channel": "cat-bell", "data": {"count": {n}}}';

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "notification-bell",
    cases: [
      caseOf(
        "a new notification rings the bell and rolls the count — a push on its channel (#cat-bell, channel cat-bell)",
        caseRow(
          NotificationBell({ id: "cat-bell", channel: "cat-bell" }),
          Button({
            label: "Push a notification",
            size: "sm",
            variant: "outline",
            attrs: { "data-demo-event": "rapid:push", "data-demo-detail": PUSH },
          }),
        ),
      ),
      caseOf(
        "nothing unread · past max (99+) · a link",
        caseRow(
          NotificationBell({ id: "cat-bell-zero" }),
          NotificationBell({ id: "cat-bell-max", count: 140 }),
          NotificationBell({ id: "cat-bell-link", count: 2, href: "#notifications" }),
        ),
      ),
      caseOf(
        "bare — inside another control (here a button you style yourself)",
        html`<button type="button" class="btn btn--outline">${
          NotificationBell({ id: "cat-bell-bare", count: 5, bare: true })
        }</button>`,
      ),
    ],
  };
}
