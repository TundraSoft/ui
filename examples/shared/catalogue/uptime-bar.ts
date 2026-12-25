/** Catalogue cases for components/uptime-bar — see examples/shared/catalogue.ts. */
import { UptimeBar, type UptimeDay } from "../../../components/uptime-bar/uptime-bar.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** Ninety days, oldest first, with a few bad ones and two days before monitoring began. */
export const uptimeDays = (count = 90): UptimeDay[] =>
  Array.from({ length: count }, (_, i) => {
    const ago = count - 1 - i;
    const when = ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`;
    if (i < 2) return { label: `${when} · No data`, tone: "neutral" };
    if (ago === 29) {
      return { label: `${when} · Slower answers for 22 minutes`, tone: "warning", text: "Slower answers · 22 min" };
    }
    if (ago === 61) {
      return { label: `${when} · Down for 9 minutes`, tone: "danger", text: "Down · 9 min" };
    }
    if (ago === 4) {
      return { label: `${when} · Slower answers for 6 minutes`, tone: "warning", text: "Slower answers · 6 min" };
    }
    return { label: `${when} · No incidents`, tone: "success" };
  });

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "uptime-bar",
    cases: [
      caseOf(
        "detail slot — hover or focus a day (←/→ walk them); a phone shows the newest 45 (#cat-uptime)",
        UptimeBar({
          id: "cat-uptime",
          title: "Redirects",
          summary: "99.98% uptime",
          days: uptimeDays(),
          start: "90 days ago",
          phoneStart: "45 days ago",
          end: "Today",
          idle: "Hover a day for its incidents",
        }),
      ),
      caseOf(
        "detail: tip — the day's text in the kit's tooltip; tones success / warning / danger / neutral (#cat-uptime-tip)",
        UptimeBar({
          id: "cat-uptime-tip",
          title: "API",
          summary: "99.95%",
          days: uptimeDays(30),
          detail: "tip",
          start: "30 days ago",
          end: "Today",
        }),
      ),
      caseOf(
        "detail: slot with no captions or title — just the bars (#cat-uptime-bare)",
        UptimeBar({
          id: "cat-uptime-bare",
          detail: "slot",
          days: uptimeDays(60),
          ariaLabel: "Dashboard, last 60 days",
        }),
      ),
      caseOf(
        "entrance: false — the bars never rise or ring, even below the fold (#cat-uptime-still)",
        UptimeBar({
          id: "cat-uptime-still",
          title: "Webhooks",
          days: uptimeDays(30),
          entrance: false,
        }),
      ),
    ],
  };
}
