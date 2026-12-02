/** Catalogue cases for components/live-status — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { Button } from "../../../components/button/button.ts";
import { LiveStatus, type LiveStatusVariant } from "../../../components/live-status/live-status.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const variants: LiveStatusVariant[] = ["bar", "inline"];

/**
 * A button that dispatches one of the events the component listens for
 * (the demo harness: `data-demo-event`). Every indicator on the page
 * follows the one connection, so any of these buttons moves them all.
 */
export const fire = (label: string, event: string, detail: unknown = {}, id?: string): Html =>
  Button({
    id,
    label,
    variant: "outline",
    size: "sm",
    attrs: { "data-demo-event": event, "data-demo-detail": JSON.stringify(detail) },
  });

const drop = (id: string) => fire("Drop the connection", "rapid:live", { connected: false }, `${id}-drop`);
const back = (id: string) => fire("Reconnect", "rapid:live", { connected: true }, `${id}-back`);

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "live-status",
    cases: [
      caseOf(
        `variant ${
          variants[0]
        } · delay 0 — "Drop the connection" shows it, "Reconnect" says Back online, then it leaves (#cat-live-bar)`,
        html`${LiveStatus({ id: "cat-live-bar", variant: "bar", delay: 0, linger: 1500 })}${
          caseRow(drop("cat-live-bar"), back("cat-live-bar"))
        }`,
      ),
      caseOf(
        `variant ${variants[1]} · delay 0 — between a navbar's actions, no room taken while idle (#cat-live-inline)`,
        html`<div class="cat-live-actions">${Button({ label: "Search", variant: "ghost", size: "sm" })}${
          LiveStatus({ id: "cat-live-inline", variant: "inline", delay: 0, linger: 1500 })
        }${Avatar({ initials: "AL", size: "sm" })}</div>${caseRow(drop("cat-live-inline"), back("cat-live-inline"))}`,
      ),
      caseOf(
        "default delay (1500 ms) — Drop then Reconnect inside a second and a half shows nothing; wait and it shows (#cat-live-grace)",
        html`${LiveStatus({ id: "cat-live-grace" })}${caseRow(drop("cat-live-grace"), back("cat-live-grace"))}`,
      ),
      caseOf(
        "the browser's own offline / online events — useful with no rAPId on the page (#cat-live-net)",
        html`${LiveStatus({ id: "cat-live-net", delay: 0, linger: 1500 })}${
          caseRow(
            fire("Go offline", "offline", {}, "cat-live-net-off"),
            fire("Back online", "online", {}, "cat-live-net-on"),
          )
        }`,
      ),
      caseOf(
        "labels — every message in the app's own words (#cat-live-words)",
        html`${
          LiveStatus({
            id: "cat-live-words",
            delay: 0,
            linger: 1500,
            labels: {
              lost: "Live updates paused. Trying again…",
              offline: "No network.",
              restored: "Live updates are back",
            },
          })
        }${caseRow(drop("cat-live-words"), back("cat-live-words"))}`,
      ),
      caseOf(
        "right-to-left · inline (#cat-live-rtl)",
        html`<div dir="rtl" class="cat-live-actions">${Button({ label: "بحث", variant: "ghost", size: "sm" })}${
          LiveStatus({
            id: "cat-live-rtl",
            variant: "inline",
            delay: 0,
            linger: 1500,
            labels: { lost: "انقطع الاتصال. جارٍ إعادة المحاولة…", restored: "عاد الاتصال" },
          })
        }</div>${caseRow(drop("cat-live-rtl"), back("cat-live-rtl"))}`,
      ),
    ],
  };
}
