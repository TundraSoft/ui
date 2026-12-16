/** Catalogue cases for components/streaming-text — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { StreamingText } from "../../../components/streaming-text/streaming-text.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const WORDS = '{"channel": "cat-stream", "data": {"text": "part {n}, a few more words arrive, "}}';
const DONE = '{"channel": "cat-stream", "data": {"done": true}}';

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "streaming-text",
    cases: [
      caseOf(
        "words arrive a few at a time — pushes on its channel (#cat-stream, channel cat-stream)",
        html`<div class="stack stack--sm">${
          StreamingText({
            id: "cat-stream",
            tag: "p",
            channel: "cat-stream",
            streaming: false,
            text: "Here is the summary: ",
          })
        }${
          caseRow(
            Button({
              label: "Push words",
              size: "sm",
              variant: "outline",
              attrs: { "data-demo-event": "rapid:push", "data-demo-detail": WORDS },
            }),
            Button({
              label: "Finish",
              size: "sm",
              variant: "outline",
              attrs: { "data-demo-event": "rapid:push", "data-demo-detail": DONE },
            }),
          )
        }</div>`,
      ),
      caseOf(
        "still streaming (caret) · finished",
        html`<div class="stack stack--sm">${
          StreamingText({ text: "The deploy finished in 42 seconds and", streaming: true })
        }${StreamingText({ text: "Three links were shortened today.", tag: "p" })}</div>`,
      ),
    ],
  };
}
