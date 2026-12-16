/**
 * Catalogue cases for the Editor's suggestion lists (`/` blocks, `@`
 * people, `:` emoji) and for comparing two versions of its text with a
 * word diff — spread into the editor entry of examples/shared/catalogue.ts.
 * `mentionFragment` is what the example app's mention route answers.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Avatar } from "../../../components/avatar/avatar.ts";
import { diffLines, DiffView, type DiffWordType } from "../../../components/diff/diff.ts";
import {
  Editor,
  type EditorMention,
  EditorMentionList,
  type EditorSlashCommand,
} from "../../../components/editor/editor.ts";
import { caseOf, type CatalogueCase } from "../catalogue.ts";
import { type DemoRoutes, matches, mentionPeople } from "../data.ts";

/** The demo's people, each with an avatar before the name. */
export const mentionList = (): EditorMention[] =>
  mentionPeople.map((p) => ({
    id: p.id,
    name: p.name,
    hint: p.hint,
    lead: Avatar({ initials: p.initials, size: "sm" }),
  }));

/** The app's `mentionAction` reply: the people whose name or address matches `q`. */
export const mentionFragment = (editorId: string, q: string): Html =>
  EditorMentionList({
    id: editorId,
    query: q,
    people: mentionList().filter((p) => matches(p.name, q) || matches(p.hint ?? "", q)),
  });

/** Every `/` command, written out (the union's literals): what `slash: true` offers. */
const ALL_SLASH: EditorSlashCommand[] = [
  "h1",
  "h2",
  "h3",
  "quote",
  "codeblock",
  "ul",
  "ol",
  "task",
  "table",
  "image",
  "link",
  "hr",
];

/** The three kinds of run a word diff marks (`DiffWordType`). */
export const diffWordTypes: DiffWordType[] = ["same", "add", "remove"];

const V3 = `Our spring launch goes live on Monday.
Every partner gets a link and a QR code for the poster.
Reports refresh hourly and are emailed on Fridays.`;

const V4 = `Our spring launch goes live on Tuesday at 9am.
Every partner gets a tracked link, a QR code and a short guide.
Reports refresh hourly and are emailed on Fridays.
Questions go to the launch channel.`;

export function editorSuggestCases(routes: DemoRoutes): CatalogueCase[] {
  return [
    caseOf(
      "slash: true · mentions + mentionAction · emoji: true — markdown: / at a line start lists blocks, @ lists people (the server filters when there is a route), :sm lists emoji; ↑/↓, Enter, Escape (#cat-ed-suggest-md)",
      Editor({
        id: "cat-ed-suggest-md",
        name: "update",
        ariaLabel: "Status update",
        rows: 5,
        slash: true,
        mentions: mentionList(),
        mentionAction: routes.mentions("cat-ed-suggest-md") || undefined,
        emoji: true,
        value: "Launch notes\n\n",
      }),
    ),
    caseOf(
      "the same in html mode — a mention is a chip (<a class=\"mention\" data-mention-id>) the submitted HTML keeps (#cat-ed-suggest-html)",
      Editor({
        id: "cat-ed-suggest-html",
        name: "update-html",
        mode: "html",
        ariaLabel: "Status update (rich text)",
        rows: 5,
        slash: ALL_SLASH,
        mentions: mentionList(),
        mentionAction: routes.mentions("cat-ed-suggest-html") || undefined,
        emoji: true,
        value: '<p>Thanks <a class="mention" data-mention-id="jon">@Jon Reyes</a> for the copy.</p><p><br></p>',
      }),
    ),
    caseOf(
      "a chosen slash list and your own emoji set — slash: [\"h2\", \"ul\", \"task\", \"hr\"], emoji: [{ name, char }] (#cat-ed-suggest-few)",
      Editor({
        id: "cat-ed-suggest-few",
        name: "checklist",
        ariaLabel: "Checklist",
        toolbar: "minimal",
        statusBar: false,
        rows: 4,
        slash: ["h2", "ul", "task", "hr"],
        emoji: [{ name: "ship", char: "\u{1F6A2}" }, { name: "shield", char: "\u{1F6E1}\u{FE0F}" }, {
          name: "stopwatch",
          char: "\u{23F1}\u{FE0F}",
        }],
      }),
    ),
    caseOf(
      "versions — two saved versions of an editor's text compared word by word: DiffView inline + diffLines(v3, v4, { granularity: \"word\" }), and the same lines unified (#cat-ed-versions)",
      html`
        <div class="stack">${DiffView({
          id: "cat-ed-versions",
          title: "v3 · Tue → v4 · today",
          view: "inline",
          wrap: true,
          lines: diffLines(V3, V4, { granularity: "word" }),
        })}${DiffView({
          id: "cat-ed-versions-unified",
          title: "unified",
          wrap: true,
          lines: diffLines(V3, V4, { granularity: "word" }),
        })}</div>
      `,
    ),
  ];
}
