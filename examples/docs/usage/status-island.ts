/** Usage examples for components/status-island — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { StatusIsland } from "../../../components/status-island/status-island.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/status-island": [
    {
      title: "One per page, fed by a live channel",
      render: () => StatusIsland({ id: "status-island", channel: "jobs" }),
    },
    {
      title: "Rendered by the server in a state, with details",
      render: () =>
        StatusIsland({
          id: "export-island",
          state: "busy",
          text: "Exporting 1,204 links",
          detail: html`<div>links-2026-12.csv</div>`,
        }),
    },
  ],
};
