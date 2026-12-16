/** Catalogue cases for components/status-island — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { StatusIsland, type StatusIslandState } from "../../../components/status-island/status-island.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const states: StatusIslandState[] = ["idle", "busy", "done", "error"];
const pushes: Record<StatusIslandState, Record<string, unknown>> = {
  idle: { state: "idle" },
  busy: { state: "busy", text: "Uploading 2 files", progress: 0.4, detail: ["banner.png", "hero.webp"] },
  done: { state: "done", text: "Uploaded 2 files", detail: [] },
  error: { state: "error", text: "Upload failed — hero.webp is too large" },
};

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "status-island",
    cases: [
      caseOf(
        "the page's island (#cat-island, top middle, channel cat-island) — each button pushes a state",
        html`${
          caseRow(
            ...states.map((state) =>
              Button({
                label: state,
                size: "sm",
                variant: "outline",
                attrs: {
                  id: `cat-island-${state}`,
                  "data-demo-event": "rapid:push",
                  "data-demo-detail": JSON.stringify({ channel: "cat-island", data: pushes[state] }),
                },
              })
            ),
          )
        }${
          StatusIsland({
            id: "cat-island",
            channel: "cat-island",
            detail: html`
              <div>banner.png</div>
              <div>hero.webp</div>
            `,
          })
        }`,
      ),
      caseOf(
        "position bottom (#cat-island-bottom, channel cat-island-bottom)",
        html`${
          caseRow(
            Button({
              label: "Show at the bottom",
              size: "sm",
              variant: "outline",
              attrs: {
                id: "cat-island-bottom-show",
                "data-demo-event": "rapid:push",
                "data-demo-detail": JSON.stringify({
                  channel: "cat-island-bottom",
                  data: { state: "done", text: "Published" },
                }),
              },
            }),
            Button({
              label: "Hide",
              size: "sm",
              variant: "outline",
              attrs: {
                "data-demo-event": "rapid:push",
                "data-demo-detail": JSON.stringify({ channel: "cat-island-bottom", data: { state: "idle" } }),
              },
            }),
          )
        }${StatusIsland({ id: "cat-island-bottom", position: "bottom", channel: "cat-island-bottom" })}`,
      ),
    ],
  };
}
