/** Catalogue cases for components/diff — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import {
  type DiffGranularity,
  type DiffLine,
  diffLines,
  DiffView,
  type DiffViewMode,
  diffWords,
} from "../../../components/diff/diff.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const BEFORE = `{
  "name": "@tundralibs/ui",
  "version": "0.23.0",
  "exports": {
    ".": "./mod.ts",
    "./card": "./components/card/card.ts"
  },
  "private": false
}
`;

const AFTER = `{
  "name": "@tundralibs/ui",
  "version": "0.24.0",
  "exports": {
    ".": "./mod.ts",
    "./card": "./components/card/card.ts",
    "./code": "./components/code/code.ts",
    "./diff": "./components/diff/diff.ts"
  },
  "private": false,
  "sideEffects": false
}
`;

/* Lines as a parsed patch hands them over — with hunk headers. */
const PATCH: DiffLine[] = [
  { type: "meta", text: "@@ -1,6 +1,6 @@" },
  { type: "context", text: ".btn {", oldNo: 1, newNo: 1 },
  { type: "remove", text: "  padding: 6px 12px;", oldNo: 2 },
  { type: "remove", text: "  border-radius: 4px;", oldNo: 3 },
  { type: "add", text: "  padding: var(--space-2) var(--space-3);", newNo: 2 },
  { type: "add", text: "  border-radius: var(--radius-md);", newNo: 3 },
  { type: "context", text: "  font: inherit;", oldNo: 4, newNo: 4 },
  { type: "context", text: "}", oldNo: 5, newNo: 5 },
  { type: "meta", text: "@@ -40,3 +40,4 @@" },
  { type: "context", text: ".btn--danger {", oldNo: 40, newNo: 40 },
  { type: "add", text: "  --btn-bg: var(--color-danger);", newNo: 41 },
  { type: "context", text: "}", oldNo: 41, newNo: 42 },
];

const LONG_BEFORE = Array.from({ length: 40 }, (_, i) => `line ${i + 1}`).join("\n");
const LONG_AFTER = Array.from({ length: 40 }, (_, i) => (i % 7 === 3 ? `line ${i + 1} changed` : `line ${i + 1}`))
  .join("\n");

/* Prose: two versions of a paragraph, compared word by word. */
const PROSE_BEFORE = "Reports refresh hourly and are emailed on Fridays.\nThe archive keeps ninety days.";
const PROSE_AFTER =
  "Reports refresh every 15 minutes and are emailed on Fridays to the whole team.\nThe archive keeps ninety days.";
const granularities: DiffGranularity[] = ["line", "word"];
const views: DiffViewMode[] = ["unified", "split", "inline", "auto"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  const lines = diffLines(BEFORE, AFTER);
  return {
    name: "diff",
    cases: [
      caseOf(
        "unified — diffLines(before, after), title and stats (#cat-diff-unified)",
        DiffView({ id: "cat-diff-unified", title: "deno.json", lines, view: "unified" }),
      ),
      caseOf(
        "split — the same change, old beside new (#cat-diff-split)",
        DiffView({ id: "cat-diff-split", title: "deno.json", lines, view: "split" }),
      ),
      caseOf(
        "auto — split while the view is 40rem or wider; in a narrow box each old line stacks above its new one (#cat-diff-auto, here in a narrow column)",
        html`<div class="stack">${
          DiffView({ id: "cat-diff-auto", title: "deno.json", lines, view: "auto", maxHeight: "sm" })
        }<div class="cat-narrow">${
          DiffView({ id: "cat-diff-auto-narrow", title: "deno.json", lines, view: "auto" })
        }</div></div>`,
      ),
      caseOf(
        "a parsed patch with hunk headers (meta lines) · stats: false · wrap: true",
        html`
          <div class="stack">${DiffView({ lines: PATCH, title: "button.css", stats: false })}${DiffView({
            lines: [
              {
                type: "remove",
                text: "A very long line " + "that should wrap ".repeat(12) + "rather than scroll.",
                oldNo: 1,
              },
              {
                type: "add",
                text: "A very long line " + "that now wraps ".repeat(12) + "rather than scroll.",
                newNo: 1,
              },
            ],
            wrap: true,
          })}</div>
        `,
      ),
      caseOf(
        `granularity ${
          granularities.join(" / ")
        } — diffLines(a, b, { granularity: "word" }) marks the changed words inside each changed line, in every view: ${
          views.join(" / ")
        } (#cat-diff-words)`,
        html`
          <div class="stack" id="cat-diff-words">${views.map((view) =>
            DiffView({
              id: `cat-diff-words-${view}`,
              title: `view: "${view}"`,
              view,
              wrap: true,
              lines: diffLines(PROSE_BEFORE, PROSE_AFTER, { granularity: "word" }),
            })
          )}${DiffView({
            id: "cat-diff-words-line",
            title: 'granularity: "line" (the default)',
            wrap: true,
            lines: diffLines(PROSE_BEFORE, PROSE_AFTER, { granularity: "line" }),
          })}</div>
        `,
      ),
      caseOf(
        "diffWords(before, after) standalone — the runs a sentence's two versions share and differ by, drawn by the caller (#cat-diff-runs)",
        html`
          <p id="cat-diff-runs">${diffWords(
            "Every partner gets a link and a QR code.",
            "Every partner gets a tracked link, a QR code and a guide.",
          )
            .map((w) =>
              w.type === "same"
                ? w.text
                : w.type === "add"
                ? html`<ins class="diff__word diff__word--add">${w.text}</ins>`
                : html`<del class="diff__word diff__word--remove">${w.text}</del>`
            )}</p>
        `,
      ),
      caseOf(
        "maxHeight sm / md / lg — the view scrolls inside itself (#cat-diff-sm)",
        html`
          <div class="stack">${DiffView({
            id: "cat-diff-sm",
            title: "sm",
            lines: diffLines(LONG_BEFORE, LONG_AFTER),
            maxHeight: "sm",
          })}${DiffView({ title: "md", lines: diffLines(LONG_BEFORE, LONG_AFTER), maxHeight: "md" })}${DiffView({
            title: "lg",
            lines: diffLines(LONG_BEFORE, LONG_AFTER),
            maxHeight: "lg",
            view: "split",
          })}</div>
        `,
      ),
    ],
  };
}
