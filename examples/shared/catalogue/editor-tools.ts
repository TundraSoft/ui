/**
 * Catalogue cases for the Editor's tools of your own: buttons in the
 * toolbar, rows in the `/` list, and a picker in a Sheet that writes its
 * choice back at the caret — spread into the editor entry of
 * examples/shared/catalogue.ts.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Editor, type EditorCustomTool, editorSlashCommands } from "../../../components/editor/editor.ts";
import { Sheet } from "../../../components/sheet/sheet.ts";
import { caseOf, type CatalogueCase } from "../catalogue.ts";

const callout = (kind: string, label: string, glyph: string): EditorCustomTool => ({
  id: kind,
  label,
  glyph,
  group: "callouts",
  hint: `:::${kind}`,
  insert: `:::${kind}\n{selection}\n:::`,
});
const tip = callout("tip", "Tip", "i");
const warning = callout("warning", "Warning", "!");

/** A button that opens a picker, and the picker: each choice sends the editor `editor:insert`. */
const media = (sheet: string): EditorCustomTool => ({
  id: "media",
  label: "Media library",
  icon: "folder",
  group: "media",
  hint: "pick one",
  attrs: { "data-sheet-open": `#${sheet}`, "aria-haspopup": "dialog" },
});
const picker = (sheet: string, editor: string, markup: (name: string) => string): Html =>
  Sheet({
    id: sheet,
    title: "Media library",
    body: html`
      <div class="cluster">${["Harbour", "Market"].map((name) =>
        Button({
          label: name,
          variant: "outline",
          attrs: {
            "data-demo-event": "editor:insert",
            "data-demo-target": `#${editor}-editor`,
            "data-demo-detail": JSON.stringify({ text: markup(name) }),
            "data-sheet-close": "",
          },
        })
      )}</div>
    `,
  });

export function editorToolsCases(): CatalogueCase[] {
  return [
    caseOf(
      "tools and slash with your own — Tip and Warning wrap the selection in a Markdown block, Gallery writes one line, Media library opens a Sheet whose choice comes back at the caret (editor:insert); /tip, /warning and /media do the same from the text (#cat-ed-own-md)",
      html`${
        Editor({
          id: "cat-ed-own-md",
          name: "post",
          ariaLabel: "Post",
          rows: 6,
          tools: [
            tip,
            warning,
            { id: "gallery", label: "Gallery", group: "media", insert: ":::gallery[spring]", block: true },
            media("cat-ed-own-md-media"),
          ],
          slash: [...editorSlashCommands, tip, warning, media("")],
          value: "Opening hours change in spring.\n",
        })
      }${picker("cat-ed-own-md-media", "cat-ed-own-md", (name) => `![${name}](/media/${name.toLowerCase()}.jpg)`)}`,
    ),
    caseOf(
      "the same in html mode, where a snippet is HTML (#cat-ed-own-html)",
      html`${
        Editor({
          id: "cat-ed-own-html",
          name: "post-html",
          mode: "html",
          ariaLabel: "Post (rich text)",
          toolbar: "basic",
          rows: 6,
          tools: [
            { ...tip, insert: '<blockquote data-kind="tip">{selection}</blockquote>' },
            media("cat-ed-own-html-media"),
          ],
          slash: ["h2", { ...tip, hint: undefined, insert: '<blockquote data-kind="tip">{selection}</blockquote>' }],
          value: "<p>Opening hours change in spring.</p>",
        })
      }${
        picker(
          "cat-ed-own-html-media",
          "cat-ed-own-html",
          (name) => `<a href="/media/${name.toLowerCase()}">${name}</a>`,
        )
      }`,
    ),
  ];
}
