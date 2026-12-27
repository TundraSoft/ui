/**
 * More usage examples for components/editor (Split preview, bubble
 * toolbar, autosave, live cursors) — appended to the editor's examples in
 * examples/docs/usage.ts.
 */
import { Editor } from "../../../components/editor/editor.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/editor": [
    {
      title: "Docs in Markdown with a side-by-side preview",
      note:
        '`preview: "split"` adds a Split button beside Write and Preview: both panes under one scrollbar, the preview re-rendered by `previewAction` a moment after typing stops. `bubble` floats bold, italic, code and link over a selection.',
      render: () =>
        Editor({
          id: "guide",
          name: "guide",
          preview: "split",
          previewAction: "/fragments/preview",
          bubble: true,
          rows: 12,
        }),
    },
    {
      title: "A shared document: autosave and other people's cursors",
      note:
        "`autosave` POSTs the draft (`doc=…`) after 1.2 s of quiet and shows Saving… / Saved / Not saved — Try again; `cursors` names the live channel whose pushes (`{ id, name, offset, end? }`) draw other people's carets. Presence only: the server merges nothing.",
      render: () =>
        Editor({
          id: "doc",
          name: "doc",
          mode: "html",
          value: "<p>Q3 plan: move every partner link to the new domain.</p>",
          autosave: { action: "/docs/42/draft", delay: 1200 },
          cursors: "doc-42-cursors",
          uploadAction: "/docs/42/images",
        }),
    },
  ],
};
