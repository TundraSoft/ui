/** Catalogue cases for components/inbox — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Inbox, type InboxEntry, InboxItem, type InboxPanel, type InboxView } from "../../../components/inbox/inbox.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { fire } from "./live-status.ts";

const panels: InboxPanel[] = ["popover", "inline"];
const views: InboxView[] = ["unread", "all"];

/** The channel the live case follows — the example app declares it (`app.channel`). */
export const inboxChannels = ["cat-inbox"] as const;

const avatar = (initials: string) => Avatar({ initials, size: "sm" });

/** The sample notifications, newest first. */
export const inboxSamples: InboxEntry[] = [
  {
    id: "n1",
    href: "#cat-inbox",
    text: html`<b>Mina</b> mentioned you in <b>Pricing page</b>`,
    time: "2 min ago",
    datetime: "2026-12-18T09:58:00Z",
    unread: true,
    avatar: avatar("MK"),
  },
  {
    id: "n2",
    href: "#cat-inbox",
    text: html`CI passed on <b>#169</b>`,
    time: "14 min ago",
    unread: true,
    icon: Icon("check", { size: 16 }),
  },
  {
    id: "n3",
    href: "#cat-inbox",
    text: html`<b>Acme</b> reported a checkbox tick that shrinks`,
    time: "1 h ago",
    unread: true,
    avatar: avatar("BR"),
  },
  {
    id: "n4",
    href: "#cat-inbox",
    text: html`<b>Jordan</b> approved <b>Otp states</b>`,
    time: "Yesterday",
    avatar: avatar("JR"),
  },
  {
    id: "n5",
    href: "#cat-inbox",
    text: html`Invoice <b>INV-2041</b> was paid`,
    time: "Mon",
    icon: Icon("invoice", { size: 16 }),
  },
];

const pushed: { who: string; text: Html }[] = [
  { who: "AL", text: html`<b>Ada</b> replied to your comment` },
  { who: "GH", text: html`<b>Grace</b> assigned you <b>Release 0.39</b>` },
  { who: "LT", text: html`<b>Linus</b> requested your review` },
];

/** What the `itemAction` route renders for a pushed `p<n>`: the app's route and the static templates. */
export function inboxPushedItem(inbox: string, id: string): Html {
  const n = Number(id.replace(/\D/g, "")) || 1;
  const sample = pushed[(n - 1) % pushed.length];
  return InboxItem({
    id,
    inbox,
    href: "#cat-inbox",
    text: sample.text,
    time: "just now",
    unread: true,
    avatar: avatar(sample.who),
  });
}

/** What the mark-as-read route answers: the row, read. */
export function inboxReadItem(inbox: string, id: string): Html {
  const sample = inboxSamples.find((item) => item.id === id);
  if (!sample) return inboxPushedReadItem(inbox, id);
  return InboxItem({ ...sample, unread: false, inbox });
}

function inboxPushedReadItem(inbox: string, id: string): Html {
  const n = Number(id.replace(/\D/g, "")) || 1;
  const sample = pushed[(n - 1) % pushed.length];
  return InboxItem({ id, inbox, href: "#cat-inbox", text: sample.text, time: "just now", avatar: avatar(sample.who) });
}

/** What the mark-all route answers: every row, read. */
export function inboxReadRows(inbox: string): Html {
  return html`${inboxSamples.map((item) => InboxItem({ ...item, unread: false, inbox }))}`;
}

const inboxActions = (routes: DemoRoutes, inbox: string) => ({
  action: routes.inboxRead(inbox),
  markAllAction: routes.inboxReadAll(inbox),
  csrfToken: routes.csrfToken,
});

/** The stand-in replies of a static page: one per row it can mark read, plus mark all. */
function replies(routes: DemoRoutes, inbox: string): Html {
  return html`${
    inboxSamples.filter((item) => item.unread).map((item) =>
      html`<template data-demo-fragment="${routes.inboxRead(inbox).replace("{id}", item.id)}" data-demo-delay="300">${
        inboxReadItem(inbox, item.id)
      }</template>`
    )
  }<template data-demo-fragment="${routes.inboxReadAll(inbox)}" data-demo-delay="300">${
    inboxReadRows(inbox)
  }</template>`;
}

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  const live = "cat-inbox-live";
  return {
    name: "inbox",
    cases: [
      caseOf(
        `panel ${panels[0]} · view ${
          views[0]
        } — the bell opens the inbox; Escape or a click outside closes it. Unread / All filter, a row's ✓ (on hover or focus) and "Mark all as read" post; a read row folds out of Unread and focus moves on (#cat-inbox-float)`,
        html`<div class="cat-room cat-room--inbox cat-inbox-bar" data-demo-runtime>${
          caseRow(
            Inbox({
              id: "cat-inbox-float",
              items: inboxSamples,
              ...inboxActions(routes, "cat-inbox-float"),
              href: "#cat-inbox-inline",
              footer: html`<a href="#cat-inbox-inline">View all notifications</a>`,
            }),
          )
        }${replies(routes, "cat-inbox-float")}</div>`,
      ),
      caseOf(
        `panel ${panels[1]} · view ${
          views[1]
        } — in the page (a notifications page); without the script the tabs are links and the forms post (#cat-inbox-inline)`,
        html`<div class="cat-inbox-width" data-demo-runtime>${
          Inbox({
            id: "cat-inbox-inline",
            panel: "inline",
            view: "all",
            items: inboxSamples,
            ...inboxActions(routes, "cat-inbox-inline"),
          })
        }${replies(routes, "cat-inbox-inline")}</div>`,
      ),
      caseOf(
        `a push on its channel — the row is rendered by the server (itemAction), slides in at the top, the bell rings and every count rolls; with no routes the buttons fire inbox:read (#cat-inbox-live, channel ${live})`,
        html`<div class="cat-room cat-room--inbox" data-demo-runtime>${
          caseRow(
            Inbox({
              id: live,
              align: "start",
              items: inboxSamples.slice(0, 2).concat(inboxSamples.slice(3)),
              channel: live,
              itemAction: routes.inboxItem(live),
            }),
            fire("Push a notification", "rapid:push", { channel: live, data: { id: "p{n}" } }, `${live}-push`),
          )
        }${
          Array.from({ length: 8 }, (_, i) =>
            html`<template data-demo-fragment="${
              routes.inboxItem(live).replace("{id}", `p${i + 1}`)
            }" data-demo-delay="250">${inboxPushedItem(live, `p${i + 1}`)}</template>`)
        }</div>`,
      ),
      caseOf(
        "nothing unread — the Unread tab says so; All still lists the read rows",
        html`<div class="cat-inbox-width">${
          Inbox({
            id: "cat-inbox-caught-up",
            panel: "inline",
            items: inboxSamples.map((item) => ({ ...item, unread: false })),
          })
        }</div>`,
      ),
      caseOf(
        "empty · no tabs — a title in their place, and the empty state",
        html`<div class="cat-inbox-width">${
          Inbox({ id: "cat-inbox-empty", panel: "inline", tabs: false, items: [] })
        }</div>`,
      ),
      caseOf(
        "markAll: false, and markRead: false on the rows — a list to work through, read by opening each one (#cat-inbox-todo)",
        html`<div class="cat-inbox-width">${
          Inbox({
            id: "cat-inbox-todo",
            panel: "inline",
            items: inboxSamples.slice(0, 3).map((item) => ({ ...item, markRead: false })),
            markAll: false,
          })
        }</div>`,
      ),
      caseOf(
        "InboxItem — the fragment a route answers with: unread (with its mark-as-read form) and read",
        html`<div class="cat-inbox-width inbox inbox--inline" data-view="all">${
          InboxItem({
            csrfToken: routes.csrfToken,
            ...inboxSamples[0],
            inbox: "cat-inbox-items",
            action: routes.inboxRead("cat-inbox-items"),
          })
        }${InboxItem({ ...inboxSamples[3], inbox: "cat-inbox-items" })}</div>`,
      ),
    ],
  };
}
