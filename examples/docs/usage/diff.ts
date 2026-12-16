/** Usage examples for components/diff — merged into examples/docs/usage.ts. */
import { diffLines, DiffView, diffWords } from "../../../components/diff/diff.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/diff": [
    {
      title: "What changed in a config file",
      note:
        "`diffLines` is a plain line LCS for short texts; feed `DiffView` a real engine's output beyond a few hundred lines.",
      render: () =>
        DiffView({
          title: "deno.json",
          lines: diffLines(
            '{\n  "version": "0.23.0",\n  "private": false\n}',
            '{\n  "version": "0.24.0",\n  "private": false,\n  "sideEffects": false\n}',
          ),
        }),
    },
    {
      title: "Old beside new",
      render: () =>
        DiffView({
          view: "split",
          maxHeight: "md",
          lines: [
            { type: "meta", text: "@@ -1,3 +1,3 @@" },
            { type: "context", text: ".btn {", oldNo: 1, newNo: 1 },
            { type: "remove", text: "  padding: 6px 12px;", oldNo: 2 },
            { type: "add", text: "  padding: var(--space-2) var(--space-3);", newNo: 2 },
            { type: "context", text: "}", oldNo: 3, newNo: 3 },
          ],
        }),
    },
    {
      title: "Two versions of an editor's text, word by word",
      note:
        '`granularity: "word"` pairs each changed line with its replacement and marks the words that changed; `view: "inline"` draws the pair once, removed words struck and added ones underlined. This is the Editor\'s compare: diff the Markdown (or the text of the HTML) of two saved versions on the server.',
      render: () =>
        DiffView({
          title: "v3 → v4",
          view: "inline",
          wrap: true,
          lines: diffLines(
            "Our spring launch goes live on Monday.\nReports refresh hourly.",
            "Our spring launch goes live on Tuesday at 9am.\nReports refresh hourly.",
            { granularity: "word" },
          ),
        }),
    },
    {
      title: "The word runs alone",
      note:
        "`diffWords` returns `same` / `remove` / `add` runs; join `same` + `remove` for the old text, `same` + `add` for the new.",
      render: () => {
        const runs = diffWords("a link and a QR code", "a tracked link, a QR code");
        return DiffView({
          stats: false,
          lines: [
            { type: "remove", text: "a link and a QR code", oldNo: 1, words: runs.filter((r) => r.type !== "add") },
            {
              type: "add",
              text: "a tracked link, a QR code",
              newNo: 1,
              words: runs.filter((r) => r.type !== "remove"),
            },
          ],
        });
      },
    },
  ],
};
