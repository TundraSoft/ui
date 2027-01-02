/**
 * Usage examples for the Editor's own tools — appended to the editor's
 * examples in examples/docs/usage.ts.
 */
import { Editor, editorSlashCommands } from "../../../components/editor/editor.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/editor": [
    {
      title: "Blocks of your own in the toolbar and the / list",
      note:
        "`insert` is the snippet, `{selection}` the selected text and where the caret ends up. The Media button has no `insert`: it opens a Sheet, and the Sheet's script sends the editor `editor:insert` with the choice.",
      render: () => {
        const tip = { id: "tip", label: "Tip", glyph: "i", hint: ":::tip", insert: ":::tip\n{selection}\n:::" };
        return Editor({
          id: "post",
          name: "post",
          tools: [
            tip,
            { id: "media", label: "Media library", icon: "folder", attrs: { "data-sheet-open": "#media" } },
          ],
          slash: [...editorSlashCommands, tip],
        });
      },
    },
  ],
};
