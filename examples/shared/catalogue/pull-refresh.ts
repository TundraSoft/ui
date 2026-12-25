/** Catalogue cases for components/pull-refresh — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { ListGroup, type ListGroupItem } from "../../../components/list-group/list-group.ts";
import { PullRefresh, PullRefreshButton } from "../../../components/pull-refresh/pull-refresh.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** The inert route the server case refreshes from; the demo harness answers it. */
export const PULL_REFRESH_ROUTE = "?inbox-refresh";

const INBOX: ListGroupItem[] = [
  { label: "Brevily", text: "Your weekly link report is ready", meta: "9:41" },
  { label: "GitHub", text: "CI passed on #169", meta: "9:12" },
  { label: "Mina", text: "Can we ship the board on Friday?", meta: "8:50" },
  { label: "Billing", text: "Invoice INV-2041 paid", meta: "Yesterday" },
  { label: "Jordan", text: "Left a comment on Pricing", meta: "Yesterday" },
  { label: "Security", text: "New sign-in from Safari on Mac", meta: "Mon" },
  { label: "Brevily", text: "12 links expire this week", meta: "Mon" },
  { label: "Team", text: "Standup notes posted", meta: "Sun" },
];

const inbox = (items: ListGroupItem[] = INBOX): Html => ListGroup({ items, variant: "flush" });

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "pull-refresh",
    cases: [
      caseOf(
        `a scroll box with an action — at its top, drag down (finger or mouse); past the line letting go refreshes through rAPId (rapid.swap of ${PULL_REFRESH_ROUTE} into the list) and the fresh list lands on top; the Refresh button does the same (#cat-pull-inbox)`,
        html`
          <div class="cat-narrow"
            data-demo-runtime>${PullRefresh({
              id: "cat-pull-inbox",
              title: "Inbox",
              size: "sm",
              action: PULL_REFRESH_ROUTE,
              content: inbox(),
            })}<template data-demo-fragment="${PULL_REFRESH_ROUTE}" data-demo-delay="700">${inbox([{
              label: "New",
              text: "A fresh message from the server",
              meta: "now",
            }, ...INBOX])}</template></div>
        `,
      ),
      caseOf(
        "no action, no runtime — the page answers the cancelable pull-refresh:refresh event and calls detail.done(); nobody answering, the cue settles back (and the console says why), never a silent reload (#cat-pull-event)",
        html`<div class="cat-narrow">${
          PullRefresh({ id: "cat-pull-event", title: "Activity", size: "md", content: inbox(INBOX.slice(0, 6)) })
        }</div>`,
      ),
      caseOf(
        "button: false with a PullRefreshButton elsewhere, threshold 48, a large box, words of its own (#cat-pull-external)",
        html`<div class="cat-narrow">${
          PullRefreshButton({ for: "cat-pull-external", href: PULL_REFRESH_ROUTE, variant: "outline" })
        }${
          PullRefresh({
            id: "cat-pull-external",
            button: false,
            size: "lg",
            threshold: 48,
            ariaLabel: "Notifications",
            action: PULL_REFRESH_ROUTE,
            labels: { pull: "Keep pulling", release: "Let go", refreshing: "Fetching…", updated: "All caught up" },
            content: inbox(),
          })
        }</div>`,
      ),
      caseOf(
        'scroll: "page" — the document is the scroller: the pull starts when the page is at its top (this case sits far down, so here only the button works) (#cat-pull-page)',
        html`<div class="cat-narrow">${
          PullRefresh({ id: "cat-pull-page", scroll: "page", title: "Feed", content: inbox(INBOX.slice(0, 3)) })
        }</div>`,
      ),
    ],
  };
}
