/** Catalogue cases for components/loading-bar — see examples/shared/catalogue.ts. */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { LoadingBar } from "../../../components/loading-bar/loading-bar.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** What the slow route answers with (the app serves it late; the static page waits on a timer). */
export const slowFragment: Html = html`<p class="cat-lb-done">Loaded. The bar ran to the end and faded.</p>`;

const on = (label: string, event: string, target: string, detail: unknown, id: string): Html =>
  Button({
    id,
    label,
    variant: "outline",
    size: "sm",
    attrs: { "data-demo-event": event, "data-demo-target": target, "data-demo-detail": JSON.stringify(detail) },
  });

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  const a = { url: "/region-a", method: "GET" };
  const b = { url: "/region-b", method: "GET" };
  return {
    name: "loading-bar",
    cases: [
      caseOf(
        "a slow swap — the bar at the top of the page starts after 120 ms, creeps towards 90%, completes when the fragment lands (#cat-lb)",
        html`
          ${LoadingBar({ id: "cat-lb" })}<div data-demo-runtime
            class="stack">${caseRow(
              Button({
                id: "cat-lb-slow",
                label: "Load a slow fragment",
                attrs: { "data-action": routes.slow, "data-target": "#cat-lb-out" },
              }),
            )}<div id="cat-lb-out"><p class="text-muted">Nothing loaded yet.</p></div><template data-demo-fragment="${routes
              .slow}" data-demo-delay="1500">${slowFragment}</template></div>
        `,
      ),
      caseOf(
        "overlapping requests — it stays until the last one settles; an error settles one too (rapid:request / rapid:swapped / rapid:error on two regions)",
        html`${
          caseRow(
            html`<span id="cat-lb-a" class="cat-swatch" data-demo-states="${
              JSON.stringify({
                "rapid:request": "Region A: loading…",
                "rapid:swapped": "Region A: done",
                "rapid:error": "Region A: failed",
              })
            }">Region A: idle</span>`,
            html`<span id="cat-lb-b" class="cat-swatch" data-demo-states="${
              JSON.stringify({
                "rapid:request": "Region B: loading…",
                "rapid:swapped": "Region B: done",
                "rapid:error": "Region B: failed",
              })
            }">Region B: idle</span>`,
            html`
              <span class="text-muted" id="cat-lb-state" data-demo-states-any
                data-demo-states="${JSON.stringify({
                  "loading-bar:start": "↑ The bar at the top of the window is running",
                  "loading-bar:done": "The bar finished: nothing is pending",
                })}">The bar at the top of the window is idle</span>
            `,
          )
        }${
          caseRow(
            on("Start A", "rapid:request", "#cat-lb-a", a, "cat-lb-a-start"),
            on("Start B", "rapid:request", "#cat-lb-b", b, "cat-lb-b-start"),
            on("Finish A", "rapid:swapped", "#cat-lb-a", { ...a, status: 200, swap: "replace" }, "cat-lb-a-end"),
            on("Fail B", "rapid:error", "#cat-lb-b", { status: 500, body: "" }, "cat-lb-b-fail"),
          )
        }`,
      ),
    ],
  };
}
