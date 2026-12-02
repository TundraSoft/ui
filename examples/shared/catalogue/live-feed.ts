/** Catalogue cases for components/live-feed — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Empty } from "../../../components/empty/empty.ts";
import {
  LiveFeed,
  type LiveFeedInsert,
  LiveFeedItem,
  type LiveFeedMode,
} from "../../../components/live-feed/live-feed.ts";
import { Icon } from "../../../shared/icons.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";
import { fire } from "./live-status.ts";

const modes: LiveFeedMode[] = ["auto", "manual"];
const inserts: LiveFeedInsert[] = ["prepend", "append"];

/** The channels the cases listen on — the example app declares each (`app.channel`). */
export const feedChannels = [
  "cat-feed-auto",
  "cat-feed-manual",
  "cat-feed-log",
  "cat-feed-action",
  "cat-feed-empty",
  "cat-feed-safe",
  "cat-feed-rtl",
] as const;

const lead = (initials: string) => Avatar({ initials, size: "sm" });

const seed = (count: number, noun = "Deploy"): Html[] =>
  Array.from({ length: count }, (_, i) =>
    LiveFeedItem({
      lead: lead("CI"),
      title: `${noun} #${String(count - i)} finished`,
      text: "main → production",
      time: `${String((i + 1) * 4)} min ago`,
      datetime: `2026-10-01T09:${String(56 - i * 4).padStart(2, "0")}:00Z`,
    }));

/** A push for the sample item template: `{n}` counts the button's clicks (the demo harness). */
const push = (channel: string, label = "Push an item") =>
  fire(label, "rapid:push", {
    channel,
    data: {
      title: "Deploy #10{n} finished",
      text: "pushed over the channel",
      time: "just now",
      datetime: "2026-10-01T10:00:0{n}Z",
      href: "https://example.com/deploys/10{n}",
    },
  }, `${channel}-push`);

/** What the `action` route renders for a push that carries `n` — the app's route and the static templates. */
export function feedItemFragment(n: string): Html {
  return LiveFeedItem({
    lead: lead("SR"),
    title: `Build ${n} passed`,
    text: "This row was rendered by the server.",
    time: "just now",
  });
}

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  const template = LiveFeedItem({ fields: true, lead: lead("CI") });
  return {
    name: "live-feed",
    cases: [
      caseOf(
        `mode ${modes[0]} · insert ${
          inserts[0]
        } · template · max 6 — a push lands on top; scroll past the top of the list and pushes wait behind "Show N new" (#cat-feed-auto)`,
        html`${caseRow(push("cat-feed-auto"))}${
          LiveFeed({
            id: "cat-feed-auto",
            channel: "cat-feed-auto",
            ariaLabel: "Deploys",
            mode: "auto",
            insert: "prepend",
            max: 6,
            items: seed(3),
            template,
          })
        }`,
      ),
      caseOf(
        `mode ${
          modes[1]
        } — every push waits behind the button, which reveals them and moves focus to the first (#cat-feed-manual)`,
        html`${caseRow(push("cat-feed-manual"))}${
          LiveFeed({
            id: "cat-feed-manual",
            channel: "cat-feed-manual",
            ariaLabel: "Deploys, on request",
            mode: "manual",
            items: seed(2),
            template,
          })
        }`,
      ),
      caseOf(
        `insert ${
          inserts[1]
        } · scroll · max 8 — a log that grows at the end inside its own box; scrolled up, new lines wait (#cat-feed-log)`,
        html`${caseRow(push("cat-feed-log", "Append a line"))}${
          LiveFeed({
            id: "cat-feed-log",
            channel: "cat-feed-log",
            ariaLabel: "Build log",
            insert: "append",
            scroll: true,
            max: 8,
            items: seed(6, "Step").reverse(),
            template: LiveFeedItem({ fields: true, lead: Icon("terminal", { size: 16 }) }),
            attrs: { class: "cat-feed-short" },
          })
        }`,
      ),
      caseOf(
        "action — each push names an item and rAPId fetches it, rendered by the server (#cat-feed-action)",
        html`<div data-demo-runtime>${
          caseRow(
            fire(
              "Push an id",
              "rapid:push",
              { channel: "cat-feed-action", data: { n: "{n}" } },
              "cat-feed-action-push",
            ),
          )
        }${
          LiveFeed({
            id: "cat-feed-action",
            channel: "cat-feed-action",
            ariaLabel: "Builds",
            action: routes.feedItem,
            items: seed(1, "Build"),
          })
        }${
          Array.from({ length: 8 }, (_, i) =>
            html`<template data-demo-fragment="${
              routes.feedItem.replace("{n}", String(i + 1))
            }" data-demo-delay="300">${feedItemFragment(String(i + 1))}</template>`)
        }</div>`,
      ),
      caseOf(
        "empty slot — the empty state goes when the first item lands (#cat-feed-empty)",
        html`${caseRow(push("cat-feed-empty"))}${
          LiveFeed({
            id: "cat-feed-empty",
            channel: "cat-feed-empty",
            ariaLabel: "Activity",
            template,
            empty: Empty({
              variant: "inline",
              icon: "bell",
              title: "No activity yet",
              text: "Deploys show up here as they finish.",
            }),
          })
        }`,
      ),
      caseOf(
        "own template + labels — a push carrying markup and a javascript: link lands as plain text, with no link (#cat-feed-safe)",
        html`${
          caseRow(
            fire("Push something hostile", "rapid:push", {
              channel: "cat-feed-safe",
              data: {
                who: '<img src=x onerror="document.body.dataset.pwned=1">',
                what: "<b>bold</b> & <script>alert(1)</script>",
                url: "javascript:alert(1)",
                when: "2026-10-01T10:00:00Z",
              },
            }, "cat-feed-safe-bad"),
            fire("Push something ordinary", "rapid:push", {
              channel: "cat-feed-safe",
              data: {
                who: "Grace Hopper",
                what: "commented on the release",
                url: "https://example.com/c/{n}",
                when: "2026-10-01T10:0{n}:00Z",
              },
            }, "cat-feed-safe-good"),
          )
        }${
          LiveFeed({
            id: "cat-feed-safe",
            channel: "cat-feed-safe",
            ariaLabel: "Comments",
            mode: "manual",
            labels: { show: "{n} new comments", pending: "Comments waiting: {n}" },
            template: html`
              <div
                class="live-feed__item"><div class="live-feed__body"><p class="live-feed__title"><strong data-field="who"></strong></p><p class="live-feed__text" data-field="what"></p><p class="live-feed__text"><a data-field-href="url">Open</a></p></div><time class="live-feed__time" data-field="when" data-field-datetime="when"></time></div>
            `,
          })
        }`,
      ),
      caseOf(
        "LiveFeedItem — lead, a title that links, text and a time; and one with a title alone",
        html`<div class="cat-narrow">${
          LiveFeedItem({
            lead: lead("AL"),
            title: "Ada merged the release branch",
            href: "#cat-live-feed",
            text: "12 commits, 3 files changed",
            time: "2 min ago",
            datetime: "2026-10-01T09:58:00Z",
          })
        }${LiveFeedItem({ title: "Nightly backup finished" })}</div>`,
      ),
      caseOf(
        "right-to-left (#cat-feed-rtl)",
        html`<div dir="rtl">${
          caseRow(
            fire("أضف عنصرًا", "rapid:push", {
              channel: "cat-feed-rtl",
              data: { title: "اكتمل النشر رقم {n}", text: "الفرع الرئيسي", time: "الآن" },
            }, "cat-feed-rtl-push"),
          )
        }${
          LiveFeed({
            id: "cat-feed-rtl",
            channel: "cat-feed-rtl",
            ariaLabel: "النشاط",
            mode: "manual",
            labels: { show: "عرض {n} جديد", pending: "عناصر جديدة: {n}" },
            items: [
              LiveFeedItem({ lead: lead("ن"), title: "اكتمل النشر", text: "الفرع الرئيسي", time: "قبل دقيقتين" }),
            ],
            template: LiveFeedItem({ fields: true, lead: lead("ن") }),
          })
        }</div>`,
      ),
    ],
  };
}
