import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { ComboboxList, type ComboboxListLabels, type ComboboxOption } from "../combobox/combobox.ts";
import { Select, type SelectLabels } from "../select/select.ts";
import { Textarea } from "../textarea/textarea.ts";

/**
 * `"markdown"`: a textarea with a formatting toolbar that inserts
 * Markdown syntax, plus a Preview view the *server* renders (the
 * `previewAction` route receives `text` and answers with HTML — this
 * library ships no Markdown parser, and rendering user text is the
 * server's job anyway). `"html"`: a WYSIWYG surface (`contenteditable`)
 * whose HTML is mirrored into the hidden textarea that submits.
 */
export type EditorMode = "markdown" | "html";

/**
 * Which toolbar groups render. `full` is everything the mode supports;
 * `basic` is text, headings, lists, quote, code and link (a comment box);
 * `minimal` is bold, italic and link (a caption). The status bar and the
 * Preview view follow their own props.
 */
export type EditorToolbar = "full" | "basic" | "minimal";

/**
 * How a markdown editor shows the server's preview. `"tab"`: Write and
 * Preview take turns in one place. `"split"`: a third button, Split, puts
 * the source and the preview side by side under ONE scrollbar — both
 * panes move together, the preview keyed to the source by heading, and
 * the preview is fetched again a moment after typing stops. Write stays
 * the default view either way; `false` renders no preview at all.
 */
export type EditorPreview = "tab" | "split";

/**
 * Saving while someone writes: after `delay` ms without a keystroke the
 * editor POSTs its value to `action` (urlencoded, the field named like
 * the editor, with the CSRF and swap headers read from `<body data-*>`)
 * and says so in the status bar — Saving…, Saved, or Not saved with a
 * Try again button. Any 2xx reply is a save; the body is not read. A draft
 * still waiting goes out as the page is left, and the browser asks before
 * leaving only while the last save failed.
 */
export type EditorAutosave = {
  /** The route that stores a draft. */
  action: string;
  /** Quiet time after the last keystroke before a save, in ms. @default 1500 */
  delay?: number;
};

/**
 * The words an `Editor` prints of its own: every toolbar button, the
 * link / image / code-block form, the table tools, the status bar, and
 * what editor.js says and inserts. `{…}` marks a value filled in.
 */
export type EditorLabels = {
  /** Accessible name of the text field, in either mode, when no label, `ariaLabel` or `placeholder` names it. @default "Editor" */
  label: string;
  /** Accessible name of the toolbar. @default "Formatting" */
  toolbar: string;
  /** Toolbar button (name and tooltip). @default "Undo" */
  undo: string;
  /** Toolbar button. @default "Redo" */
  redo: string;
  /** Toolbar button. @default "Heading" */
  heading: string;
  /** Toolbar button. @default "Quote" */
  quote: string;
  /** Toolbar button (inline code in markdown, a code paragraph in html). @default "Code" */
  code: string;
  /** Toolbar button. @default "Code block" */
  codeblock: string;
  /** Toolbar button. @default "Bold" */
  bold: string;
  /** Toolbar button. @default "Italic" */
  italic: string;
  /** Toolbar button (html mode). @default "Underline" */
  underline: string;
  /** Toolbar button. @default "Strikethrough" */
  strike: string;
  /** Toolbar button. @default "Bulleted list" */
  ul: string;
  /** Toolbar button. @default "Numbered list" */
  ol: string;
  /** Toolbar button. @default "Task list" */
  task: string;
  /** Toolbar button. @default "Link" */
  link: string;
  /** Toolbar button. @default "Image" */
  image: string;
  /** Toolbar button. @default "Table" */
  table: string;
  /** Toolbar button. @default "Horizontal rule" */
  hr: string;
  /** Toolbar button (html mode). @default "Align left" */
  alignLeft: string;
  /** Toolbar button (html mode). @default "Align centre" */
  alignCenter: string;
  /** Toolbar button (html mode). @default "Align right" */
  alignRight: string;
  /** Toolbar button (html mode). @default "Indent" */
  indent: string;
  /** Toolbar button (html mode). @default "Outdent" */
  outdent: string;
  /** Toolbar button. @default "Clear formatting" */
  clear: string;
  /** Tooltip of a button that has a shortcut: `{label}` its name, `{key}` the keys. @default "{label} ({key})" */
  shortcut: string;
  /** The Control key in a shortcut ("Ctrl+B"). @default "Ctrl" */
  ctrl: string;
  /** The Shift key in a shortcut. @default "Shift" */
  shift: string;
  /** Accessible name of the block-style select. @default "Block style" */
  blockStyle: string;
  /** Block-style option. @default "Paragraph" */
  paragraph: string;
  /** Block-style option. @default "Heading 1" */
  heading1: string;
  /** Block-style option. @default "Heading 2" */
  heading2: string;
  /** Block-style option. @default "Heading 3" */
  heading3: string;
  /** Accessible name of the Write / Preview group (markdown). @default "View" */
  views: string;
  /** The Write view's button. @default "Write" */
  write: string;
  /** The Preview view's button. @default "Preview" */
  preview: string;
  /** The Visual view's button (html mode with `sourceView`). @default "Visual" */
  visual: string;
  /** The HTML source view's button (html mode with `sourceView`). @default "HTML" */
  source: string;
  /** Accessible name of the full-screen button. @default "Full screen" */
  fullscreen: string;
  /** Tooltip of the full-screen button. @default "Full screen (Esc leaves)" */
  fullscreenTitle: string;
  /** Accessible name of the full-screen button while in full screen (editor.js). @default "Leave full screen" */
  fullscreenLeave: string;
  /** Accessible name of the link / image / code-block form. @default "Insert" */
  dialog: string;
  /** The form's address field, for a link. @default "URL" */
  url: string;
  /** Placeholder of the address field. @default "https://" */
  urlPlaceholder: string;
  /** The form's text field, for a link. @default "Text" */
  text: string;
  /** The form's language field, for a code block. @default "Language" */
  language: string;
  /** The language option that means none. @default "plain" */
  languagePlain: string;
  /** The form's Cancel button. @default "Cancel" */
  cancel: string;
  /** The form's confirm button before a command names it. @default "Insert" */
  insert: string;
  /** The form's confirm button for a link (editor.js). @default "Insert link" */
  insertLink: string;
  /** The form's address field, for an image (editor.js). @default "Image URL" */
  imageUrl: string;
  /** The form's text field, for an image (editor.js). @default "Alt text" */
  imageAlt: string;
  /** The form's confirm button for an image (editor.js). @default "Insert image" */
  insertImage: string;
  /** The form's confirm button for a code block (editor.js). @default "Insert code block" */
  insertCodeblock: string;
  /** Accessible name of the table tools (html mode). @default "Table" */
  tableTools: string;
  /** Table tool. @default "+ Row" */
  rowAdd: string;
  /** Table tool. @default "+ Column" */
  columnAdd: string;
  /** Table tool. @default "− Row" */
  rowRemove: string;
  /** Table tool. @default "− Column" */
  columnRemove: string;
  /** A header cell of the table the Table button inserts in markdown (editor.js). @default "Column" */
  tableColumn: string;
  /** A body cell of that table (editor.js). @default "Cell" */
  tableCell: string;
  /** Accessible name of a task-list checkbox in the html surface (editor.js). @default "Done" */
  taskDone: string;
  /** The status bar's count: `{words}` and `{characters}` are the two parts below. @default "{words} · {characters}" */
  count: string;
  /** The word count for exactly one word; `{n}` is the number. @default "{n} word" */
  wordsOne: string;
  /** The word count otherwise. @default "{n} words" */
  wordsOther: string;
  /** The character count for exactly one character. @default "{n} character" */
  charactersOne: string;
  /** The character count otherwise. @default "{n} characters" */
  charactersOther: string;
  /** The character count against `maxLength`: `{n}` typed, `{max}` allowed (editor.js). @default "{n} / {max} characters" */
  charactersMax: string;
  /** The Preview view's note when the page has no preview route (editor.js). @default "No preview route on this page — showing the Markdown source." */
  previewMissing: string;
  /** The status message while the server checks the HTML source on the way back to Visual (editor.js). @default "Checking the HTML…" */
  sanitizing: string;
  /** The status message when that check fails; the editor stays in the HTML view (editor.js). @default "The HTML could not be checked. Still showing the source." */
  sanitizeFailed: string;
  /** The placeholder shown while an image uploads; `{name}` is the file (editor.js). @default "Uploading {name}…" */
  uploading: string;
  /** What a pasted image without a file name is called (editor.js). @default "image" */
  uploadName: string;
  /** The status message for an upload that failed with no other reason (editor.js). @default "Upload failed" */
  uploadFailed: string;
  /** The status message for an upload the server refused; `{status}` is the HTTP status (editor.js). @default "Upload failed ({status})" */
  uploadFailedStatus: string;
  /** The status message for an upload whose reply held no usable URL (editor.js). @default "The image was sent, but no address came back." */
  uploadNoUrl: string;
  /** Title and accessible name of the `/` list (`slash`). @default "Blocks" */
  slashList: string;
  /** Title and accessible name of the `@` list (`mentions`, `mentionAction`). @default "People" */
  mentionList: string;
  /** Title and accessible name of the `:` list (`emoji`). @default "Emoji" */
  emojiList: string;
  /* -- split preview, bubble toolbar, upload progress, autosave -- */
  /** The Split view's button (markdown with `preview: "split"`). @default "Split" */
  split: string;
  /** Accessible name of the toolbar that floats over a selection (`bubble`). @default "Selection formatting" */
  bubble: string;
  /** An upload's line while it streams: `{name}` the file, `{percent}` how far (editor.js). @default "{name} · {percent}%" */
  uploadProgress: string;
  /** Accessible name of the button that removes a failed upload's placeholder. @default "Remove" */
  uploadRemove: string;
  /** Autosave: what the status bar shows between a keystroke and the save (editor.js). @default "Unsaved changes" */
  autosaveUnsaved: string;
  /** Autosave: while the draft is on its way (editor.js). @default "Saving…" */
  autosaveSaving: string;
  /** Autosave: once the server took it (editor.js). @default "Saved" */
  autosaveSaved: string;
  /** Autosave: the save failed; the button that tries again shows beside it (editor.js). @default "Not saved" */
  autosaveFailed: string;
  /** Autosave: the button that tries a failed save again. @default "Try again" */
  autosaveRetry: string;
  /** Under the link or image form's address field when it is empty (editor.js). @default "Enter an address." */
  urlMissing: string;
  /** Under it when the address is refused: a script address, or no address at all (editor.js). @default "Enter an address that starts with https:// or /." */
  urlInvalid: string;
  /** The field's error, announced once, when the text passes `maxLength`: `{max}` allowed (editor.js). @default "Use {max} characters or fewer." */
  tooLong: string;
  /** Read with the markdown textarea's name, for keyboard users: Tab indents a list and moves between a table's cells there. @default "In a list, Tab indents. In a table, it moves to the next cell. Press Escape, then Tab, to leave the text." */
  keyboardHelp: string;
  /** The same for the html surface, where Tab moves between a table's cells. @default "In a table, Tab moves to the next cell. Press Escape, then Tab, to leave the text." */
  surfaceKeyboardHelp: string;
};

/** English defaults of {@link EditorLabels}. */
export const EDITOR_LABELS: EditorLabels = {
  label: "Editor",
  toolbar: "Formatting",
  undo: "Undo",
  redo: "Redo",
  heading: "Heading",
  quote: "Quote",
  code: "Code",
  codeblock: "Code block",
  bold: "Bold",
  italic: "Italic",
  underline: "Underline",
  strike: "Strikethrough",
  ul: "Bulleted list",
  ol: "Numbered list",
  task: "Task list",
  link: "Link",
  image: "Image",
  table: "Table",
  hr: "Horizontal rule",
  alignLeft: "Align left",
  alignCenter: "Align centre",
  alignRight: "Align right",
  indent: "Indent",
  outdent: "Outdent",
  clear: "Clear formatting",
  shortcut: "{label} ({key})",
  ctrl: "Ctrl",
  shift: "Shift",
  blockStyle: "Block style",
  paragraph: "Paragraph",
  heading1: "Heading 1",
  heading2: "Heading 2",
  heading3: "Heading 3",
  views: "View",
  write: "Write",
  preview: "Preview",
  visual: "Visual",
  source: "HTML",
  fullscreen: "Full screen",
  fullscreenTitle: "Full screen (Esc leaves)",
  fullscreenLeave: "Leave full screen",
  dialog: "Insert",
  url: "URL",
  urlPlaceholder: "https://",
  text: "Text",
  language: "Language",
  languagePlain: "plain",
  cancel: "Cancel",
  insert: "Insert",
  insertLink: "Insert link",
  imageUrl: "Image URL",
  imageAlt: "Alt text",
  insertImage: "Insert image",
  insertCodeblock: "Insert code block",
  tableTools: "Table",
  rowAdd: "+ Row",
  columnAdd: "+ Column",
  rowRemove: "− Row",
  columnRemove: "− Column",
  tableColumn: "Column",
  tableCell: "Cell",
  taskDone: "Done",
  count: "{words} · {characters}",
  wordsOne: "{n} word",
  wordsOther: "{n} words",
  charactersOne: "{n} character",
  charactersOther: "{n} characters",
  charactersMax: "{n} / {max} characters",
  previewMissing: "No preview route on this page — showing the Markdown source.",
  sanitizing: "Checking the HTML…",
  sanitizeFailed: "The HTML could not be checked. Still showing the source.",
  uploading: "Uploading {name}…",
  uploadName: "image",
  uploadFailed: "Upload failed",
  uploadFailedStatus: "Upload failed ({status})",
  uploadNoUrl: "The image was sent, but no address came back.",
  slashList: "Blocks",
  mentionList: "People",
  emojiList: "Emoji",
  split: "Split",
  bubble: "Selection formatting",
  uploadProgress: "{name} · {percent}%",
  uploadRemove: "Remove",
  autosaveUnsaved: "Unsaved changes",
  autosaveSaving: "Saving…",
  autosaveSaved: "Saved",
  autosaveFailed: "Not saved",
  autosaveRetry: "Try again",
  urlMissing: "Enter an address.",
  urlInvalid: "Enter an address that starts with https:// or /.",
  tooLong: "Use {max} characters or fewer.",
  keyboardHelp:
    "In a list, Tab indents. In a table, it moves to the next cell. Press Escape, then Tab, to leave the text.",
  surfaceKeyboardHelp: "In a table, Tab moves to the next cell. Press Escape, then Tab, to leave the text.",
};

/* ------------------------------------------------------ suggestions */

/**
 * A block the `/` list offers (`Editor({ slash })`) — the toolbar's own
 * commands: `h1`–`h3` set the line's heading level, `quote`, `ul`, `ol`
 * and `task` prefix it, `table` and `hr` insert one, and `codeblock`,
 * `image` and `link` open the editor's insert form.
 */
export type EditorSlashCommand =
  | "h1"
  | "h2"
  | "h3"
  | "quote"
  | "codeblock"
  | "ul"
  | "ol"
  | "task"
  | "table"
  | "image"
  | "link"
  | "hr";

/** Every {@link EditorSlashCommand}, in the order `slash: true` lists them. */
export const editorSlashCommands: EditorSlashCommand[] = [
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

/**
 * A tool of your own: a toolbar button (`Editor({ tools })`), a row of the
 * `/` list (`slash`), or both from one definition. With `insert` the
 * editor writes the snippet itself; without it a press only fires
 * `editor:tool`, for a picker of yours to answer with `editor:insert`.
 */
export type EditorCustomTool = {
  /** Names it in `editor:tool`. Unique in this editor, and not a built-in command's name. */
  id: string;
  /** Its name: the button's accessible name and tooltip, and the text of its `/` row. */
  label: string;
  /** An icon of the kit's, or one of yours (`registerIcons`). */
  icon?: IconName;
  /** One or two characters in place of the icon. With neither, the button shows its `label`. */
  glyph?: string;
  /** Toolbar only: neighbours with the same group stand together, a line divides them from the next. */
  group?: string;
  /**
   * What it writes at the caret, in the editor's own format: Markdown in
   * markdown mode; in html mode HTML, trusted as `value` is. Every
   * `{selection}` becomes the selected text, and the caret ends up there;
   * without one the snippet replaces the selection. One undo step.
   */
  insert?: string;
  /**
   * Markdown only: the snippet stands on lines of its own, an empty line
   * on each side. @default true for a snippet of several lines
   */
  block?: boolean;
  /** `/` list only: a short note at the end of the row, what it writes, say. */
  hint?: string;
  /**
   * Toolbar only: extra attributes on the button, `data-sheet-open="#media"`
   * say; a `class` merges. A `/` row without `insert` presses the button
   * that shares its `id`, so it opens the same picker.
   */
  attrs?: Attrs;
};

/** A person the `@` list offers. */
export type EditorMention = {
  /** What the mention stores: `data-mention-id` in html mode, the `mention:` target in markdown. */
  id: string;
  /** The name shown in the list and written into the text (after an `@`). */
  name: string;
  /** A second line of the row, beside the name: a handle, an email, a team. */
  hint?: string;
  /** Before the name: an `Avatar({ size: "sm" })`, say. */
  lead?: Html;
};

/** An emoji the `:` list offers: its shortcode (without colons) and the character inserted. */
export type EditorEmoji = {
  /** The shortcode, without colons: the list shows it as `:name:`. */
  name: string;
  /** The emoji itself, what a pick inserts. */
  char: string;
};

/**
 * The shortlist `emoji: true` offers: two dozen of the reactions people
 * reach for in a comment, by their common shortcodes. Small on purpose —
 * a full set is several thousand entries of data the kit would ship to
 * every page; pass your own list (`emoji: [...]`) for more.
 */
export const EDITOR_EMOJI: EditorEmoji[] = [
  { name: "smile", char: "\u{1F604}" },
  { name: "grin", char: "\u{1F601}" },
  { name: "joy", char: "\u{1F602}" },
  { name: "wink", char: "\u{1F609}" },
  { name: "heart_eyes", char: "\u{1F60D}" },
  { name: "thinking", char: "\u{1F914}" },
  { name: "sweat_smile", char: "\u{1F605}" },
  { name: "sob", char: "\u{1F62D}" },
  { name: "thumbsup", char: "\u{1F44D}" },
  { name: "thumbsdown", char: "\u{1F44E}" },
  { name: "clap", char: "\u{1F44F}" },
  { name: "pray", char: "\u{1F64F}" },
  { name: "wave", char: "\u{1F44B}" },
  { name: "eyes", char: "\u{1F440}" },
  { name: "tada", char: "\u{1F389}" },
  { name: "rocket", char: "\u{1F680}" },
  { name: "fire", char: "\u{1F525}" },
  { name: "sparkles", char: "\u{2728}" },
  { name: "heart", char: "\u{2764}\u{FE0F}" },
  { name: "check", char: "\u{2705}" },
  { name: "x", char: "\u{274C}" },
  { name: "warning", char: "\u{26A0}\u{FE0F}" },
  { name: "bulb", char: "\u{1F4A1}" },
  { name: "memo", char: "\u{1F4DD}" },
];

/** The label key, icon (or glyph) and Markdown hint of each `/` command. */
const SLASH: Record<EditorSlashCommand, { label: keyof EditorLabels; icon: IconName; glyph?: string; hint: string }> = {
  h1: { label: "heading1", icon: "heading", glyph: "H1", hint: "#" },
  h2: { label: "heading2", icon: "heading", glyph: "H2", hint: "##" },
  h3: { label: "heading3", icon: "heading", glyph: "H3", hint: "###" },
  quote: { label: "quote", icon: "quote", hint: ">" },
  codeblock: { label: "codeblock", icon: "terminal", hint: "```" },
  ul: { label: "ul", icon: "list", hint: "-" },
  ol: { label: "ol", icon: "list", glyph: "1.", hint: "1." },
  task: { label: "task", icon: "listChecks", hint: "- [ ]" },
  table: { label: "table", icon: "table", hint: "| |" },
  image: { label: "image", icon: "image", hint: "![ ]( )" },
  link: { label: "link", icon: "link", hint: "[ ]( )" },
  hr: { label: "hr", icon: "minus", hint: "---" },
};

/** The words of a suggestion list's hint bar and notes: the Combobox list's own. */
const listLabels = (labels?: Partial<SelectLabels>): Partial<ComboboxListLabels> | undefined =>
  labels
    ? {
      empty: labels.empty,
      navigate: labels.navigate,
      select: labels.select,
      matchOne: labels.matchOne,
      matchOther: labels.matchOther,
    }
    : undefined;

const mentionOptions = (people: EditorMention[]): ComboboxOption[] =>
  people.map((p) => ({ value: p.id, label: p.name, meta: p.hint, lead: p.lead }));

export type EditorMentionListProps = {
  /** The editor's `id`: the options' ids derive from it. */
  id: string;
  /** The people that match the query. */
  people: EditorMention[];
  /** What was typed after the `@` (the `q` the route received): marked in each name. */
  query?: string;
  /** The list's notes and hint bar (the same words as the editor's `selectLabels`). */
  labels?: Partial<SelectLabels>;
};

/**
 * What a `mentionAction` route answers: the `@` list's options for the
 * text typed after the `@` (`?q=`), swapped into the editor's people
 * list (`#<id>-mention-list`) by rAPId's runtime. The same markup as a
 * `ComboboxList`, so a Combobox's own route can serve both. A run of
 * options with no element around them, so there is no root for `attrs`.
 */
export function EditorMentionList(props: EditorMentionListProps): Html {
  return ComboboxList({
    id: `${props.id}-mention`,
    options: mentionOptions(props.people),
    query: props.query,
    labels: listLabels(props.labels),
  });
}

/** One suggestion list: hidden until its trigger is typed (shared/js/suggest.js places it at the caret). */
function suggestPanel(id: string, trigger: string, name: string, list: Html, action?: string): Html {
  return html`
    <div class="editor__suggest" id="${id}" data-suggest-list="${trigger}" ${renderAttrs({
      "data-suggest-min": trigger === ":" ? "2" : undefined,
      "data-suggest-spaces": trigger === "@" ? "" : undefined,
      "data-suggest-action": action || undefined,
    })} hidden>
      <div class="editor__suggest-title" aria-hidden="true">${name}</div>
      <div class="combobox__options editor__suggest-options" role="listbox" id="${id}-list"
        aria-label="${name}">${list}</div>
    </div>
  `;
}

export type EditorProps = {
  /** Required: the textarea's id; its parts' ids derive from it, and the root is `<id>-editor`. */
  id: string;
  /** The form field the text submits as. */
  name: string;
  /**
   * What it edits and submits: Markdown source in a textarea, or HTML on a
   * formatted surface. @default "markdown"
   */
  mode?: EditorMode;
  /** Markdown source, or (html mode) trusted HTML the server already sanitised. */
  value?: string;
  /** Hint text while it is empty. */
  placeholder?: string;
  /**
   * Accessible name of the editing surface in html mode, and of the
   * textarea in markdown mode, when no `<label for="<id>">` names it. A
   * FormField's label does: in html mode label-control.js points the
   * surface's `aria-labelledby` at it and a click on it focuses the
   * surface. Wins over that label and `labelledBy`.
   * @default the placeholder, else `labels.label` ("Editor")
   */
  ariaLabel?: string;
  /** Id of the visible label that names it (a FormField passes it) → `aria-labelledby`. */
  labelledBy?: string;
  /** Built-in text, any subset replaced (see {@link EditorLabels}). */
  labels?: Partial<EditorLabels>;
  /**
   * The text of the two kit `Select`s inside the editor (the toolbar's
   * block style, the code block's language): the list's notes and hint
   * bar, passed on as their `labels`.
   */
  selectLabels?: Partial<SelectLabels>;
  /**
   * The textarea's visible lines: the Markdown source, and the HTML view of
   * html mode. What the formatted surface and the preview show sets their
   * own height, from `--editor-min-height` (8rem) up; with
   * `--editor-max-height` set, on the editor or around it, every view stops
   * there and scrolls inside. @default 8
   */
  rows?: number;
  /** Cannot be edited, and is left out of the submit. */
  disabled?: boolean;
  /**
   * Something must be written. In html mode the hidden textarea that
   * submits reports on the surface (`data-validate-proxy`): the validator
   * (`Form({ validate })`) and a plain form's own check both show the
   * message and focus the surface; an editor holding only empty paragraphs
   * counts as empty. In the HTML view (`sourceView`) the textarea reports
   * on itself, by the same rules.
   */
  required?: boolean;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field): the danger frame and `aria-invalid`. */
  invalid?: boolean;
  /** Ids for the text's `aria-describedby` (a FormField's help or error) — the surface's in html mode. */
  describedBy?: string;
  /**
   * Markdown only: a route that renders `text` (posted as a form field)
   * to an HTML fragment for the Preview view — swapped in through rAPId's
   * runtime. Without it (or without the runtime) Preview shows the raw text.
   */
  previewAction?: string;
  /**
   * Html mode only: a Visual / HTML switch beside the toolbar. The HTML
   * view is the editor's own textarea (the field that submits), showing
   * the markup as text to read and edit by hand. Going back to Visual the
   * source is cleaned before it becomes live markup again: by the server
   * when `sanitizeAction` is set, otherwise by the editor's own whitelist
   * (the one a rich paste goes through) — never raw. Implied by
   * `sanitizeAction`. @default false
   */
  sourceView?: boolean;
  /**
   * Html mode only: a route that sanitises hand-written source. Switching
   * from HTML back to Visual posts the source as the form field `html`
   * (urlencoded, with the CSRF and swap headers read from `<body data-*>`)
   * and puts the route's reply — an HTML fragment — into the editing
   * surface; the reply is trusted exactly as the initial `value` is. If
   * the request fails the editor stays in the HTML view and says so.
   * Rendering or accepting someone's markup is the server's decision, as
   * with `previewAction`; the route must still sanitise again on save.
   */
  sanitizeAction?: string;
  /**
   * A route that stores an image dropped or pasted into the editor: it
   * receives the file as multipart `file` (with the CSRF and swap headers
   * read from `<body data-*>`) and answers with the stored image's URL as
   * plain text. Meanwhile a placeholder holds the image's place — in the
   * text where the caret was (html), or in a tray above the status bar
   * (markdown, where the text keeps an `![Uploading…]()` marker) — with a
   * thumbnail, the name and a `<progress>` bar filled from the upload's
   * own progress (XMLHttpRequest, so it works without the runtime). On
   * success it becomes the image (`<img>` or `![name](url)`); on failure
   * it stays, in an error state with the reason and a Remove button.
   * Without this prop a dropped file is ignored.
   */
  uploadAction?: string;
  /**
   * Slash commands: `/` typed at the start of a line or after a space
   * opens a list of blocks at the caret — headings, lists, quote, code
   * block, table, image, link, rule; the toolbar's own commands. Typing
   * filters it, ↑/↓ move, Enter or Tab runs one, Escape closes it and
   * keeps the text. `true` offers every {@link EditorSlashCommand}; a list
   * offers those, in that order, and takes tools of your own among them
   * (`[...editorSlashCommands, tip]`). Both modes. @default false
   */
  slash?: boolean | (EditorSlashCommand | EditorCustomTool)[];
  /**
   * Buttons of your own after the toolbar's, in every preset and both
   * modes (see {@link EditorCustomTool}). They look and move like the
   * others, and rest with them in the HTML view.
   */
  tools?: EditorCustomTool[];
  /**
   * Mentions: `@` (at the start of a line or after a space) opens a list
   * of people at the caret. These are rendered into it and filtered as
   * you type; with `mentionAction` and rAPId's runtime the server filters
   * instead. A pick writes `[@Name](mention:<id>)` in markdown mode (a
   * Markdown link whose `mention:` target your renderer resolves; the id
   * URL-encoded, `[`, `]` and `\` in the name escaped) and a chip in html
   * mode: `<a class="mention" data-mention-id="<id>">@Name</a>`, not
   * editable as text, kept by the submitted HTML and the paste whitelist.
   */
  mentions?: EditorMention[];
  /**
   * A route that answers `?q=<text after the @>` with
   * {@link EditorMentionList} for the people who match — fetched as you
   * type (debounced) through `rapid.swap`. Without the runtime the
   * rendered `mentions` are filtered in the browser.
   */
  mentionAction?: string;
  /**
   * Emoji: `:` and two letters (at the start of a line or after a space)
   * open a list of emoji matching the shortcode; a pick inserts the
   * character. `true` offers {@link EDITOR_EMOJI} (two dozen); pass a list
   * for your own set. @default false
   */
  emoji?: boolean | EditorEmoji[];
  /**
   * Markdown only: how the server-rendered preview is shown (see
   * {@link EditorPreview}). @default "tab"
   */
  preview?: EditorPreview | false;
  /**
   * A small toolbar that floats over selected text (bold, italic,
   * strikethrough, link, plus underline in html mode and inline code in
   * markdown), placed beside the selection and closed by Escape or a
   * click elsewhere. Alt+F10 moves focus into it while it shows; the main
   * toolbar stays the keyboard path to every command. @default false
   */
  bubble?: boolean;
  /**
   * Save drafts to the server after a pause (see {@link EditorAutosave}).
   * In a `Form({ guard })` a stored draft clears the unsaved mark when this
   * text is the only thing changed.
   */
  autosave?: EditorAutosave;
  /**
   * Other people's carets and selections, as coloured markers with their
   * names. Name of the rAPId live channel (`ui.live: true`) whose
   * `rapid:push` events carry them: `data` is `{ id, name, offset, end?,
   * tone? }` (or a list of those, or `{ cursors: [...] }`), offsets in
   * characters of the text — the textarea's value in markdown, the
   * visible text in html mode — `tone` 1–6 picks a colour (else one is
   * derived from `id`), and `{ id, gone: true }` removes one. Presence
   * only: nothing here merges edits. The editor reports its own caret as
   * `editor:caret` (`detail: { start, end }`, same offsets) for the app
   * to publish.
   */
  cursors?: string;
  /** Which toolbar groups render. @default "full" */
  toolbar?: EditorToolbar;
  /** The footer with the live word and character count. @default true */
  statusBar?: boolean;
  /**
   * Longest text accepted, in characters of the visible text in html mode:
   * the status bar counts against it and the markdown textarea carries
   * `maxlength`. Text past it (a tool or a link can add some, and the html
   * surface does not stop typing) makes the field invalid, with
   * `labels.tooLong`, so the form does not submit. The HTML view counts the
   * text its markup makes, so both views agree.
   */
  maxLength?: number;
  /** Extra attributes on the root (`<id>-editor`); a `class` merges. */
  attrs?: Attrs;
};

type Group = "history" | "block" | "inline" | "lists" | "insert" | "layout" | "misc";
/** A toolbar command; each is also the key of its name in {@link EditorLabels}. */
type ToolName =
  | "undo"
  | "redo"
  | "heading"
  | "quote"
  | "code"
  | "codeblock"
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "ul"
  | "ol"
  | "task"
  | "link"
  | "image"
  | "table"
  | "hr"
  | "alignLeft"
  | "alignCenter"
  | "alignRight"
  | "indent"
  | "outdent"
  | "clear";
type Tool = {
  cmd: ToolName;
  /** The shortcut, `{ctrl}` / `{shift}` standing for the key names in the labels. */
  key?: string;
  icon: IconName;
  /** A text glyph instead of the icon (the icon set has no numbered list). */
  glyph?: string;
  group: Group;
  /** Modes that render it (both when omitted). */
  mode?: EditorMode;
  /** Presets that render it (`full` always does). */
  presets: EditorToolbar[];
};

const ALL: EditorToolbar[] = ["basic", "minimal"];
const BASIC: EditorToolbar[] = ["basic"];
const NONE: EditorToolbar[] = [];

const TOOLS: Tool[] = [
  { cmd: "undo", key: "{ctrl}+Z", icon: "undo", group: "history", presets: NONE },
  { cmd: "redo", key: "{ctrl}+{shift}+Z", icon: "redo", group: "history", presets: NONE },
  { cmd: "heading", icon: "heading", group: "block", presets: BASIC },
  { cmd: "quote", icon: "quote", group: "block", presets: BASIC },
  { cmd: "code", icon: "code", group: "block", presets: BASIC },
  { cmd: "codeblock", icon: "terminal", group: "block", presets: NONE },
  { cmd: "bold", key: "{ctrl}+B", icon: "bold", group: "inline", presets: ALL },
  { cmd: "italic", key: "{ctrl}+I", icon: "italic", group: "inline", presets: ALL },
  { cmd: "underline", key: "{ctrl}+U", icon: "underline", group: "inline", mode: "html", presets: BASIC },
  { cmd: "strike", icon: "strike", group: "inline", presets: BASIC },
  { cmd: "ul", icon: "list", group: "lists", presets: BASIC },
  { cmd: "ol", icon: "list", glyph: "1.", group: "lists", presets: BASIC },
  { cmd: "task", icon: "listChecks", group: "lists", presets: NONE },
  { cmd: "link", key: "{ctrl}+K", icon: "link", group: "insert", presets: ALL },
  { cmd: "image", icon: "image", group: "insert", presets: NONE },
  { cmd: "table", icon: "table", group: "insert", presets: NONE },
  { cmd: "hr", icon: "minus", group: "insert", presets: NONE },
  { cmd: "alignLeft", icon: "alignLeft", group: "layout", mode: "html", presets: NONE },
  { cmd: "alignCenter", icon: "alignCenter", group: "layout", mode: "html", presets: NONE },
  { cmd: "alignRight", icon: "alignRight", group: "layout", mode: "html", presets: NONE },
  { cmd: "indent", icon: "indent", group: "layout", mode: "html", presets: NONE },
  { cmd: "outdent", icon: "outdent", group: "layout", mode: "html", presets: NONE },
  { cmd: "clear", icon: "x", group: "misc", presets: BASIC },
];

const LEVELS: { value: string; label: "paragraph" | "heading1" | "heading2" | "heading3" }[] = [
  { value: "p", label: "paragraph" },
  { value: "h1", label: "heading1" },
  { value: "h2", label: "heading2" },
  { value: "h3", label: "heading3" },
];

const LANGUAGES = ["plain", "js", "ts", "html", "css", "json", "bash", "sql", "python"];

/** One toolbar button; `disabled` follows the editor. */
function tool(t: Tool, disabled: boolean | undefined, l: EditorLabels): Html {
  const label = l[t.cmd];
  return html`
    <button type="button" class="editor__tool" data-editor-cmd="${t.cmd}" aria-label="${label}" title="${t.key
      ? fillLabel(l.shortcut, { label, key: fillLabel(t.key, { ctrl: l.ctrl, shift: l.shift }) })
      : label}"
      ${renderAttrs({ disabled: disabled ? "" : undefined })}>${t.glyph
        ? html`<span class="editor__glyph" aria-hidden="true">${t.glyph}</span>`
        : Icon(t.icon, { size: 15 })}</button>
  `;
}

/** What editor.js reads of a tool of the page's own: its name and the snippet it writes. */
const customData = (t: EditorCustomTool): Attrs => ({
  "data-editor-tool": t.id,
  "data-editor-insert": t.insert,
  "data-editor-block": t.block === undefined ? undefined : String(t.block),
});

/** The page's own buttons, a line before each group. */
function customTools(tools: EditorCustomTool[], disabled: boolean | undefined, first: boolean): Html[] {
  return tools.flatMap((t, i) => {
    const text = !t.icon && !t.glyph;
    const divided = i === 0 ? !first : t.group !== tools[i - 1].group;
    const button = html`
      <button${classAttrs(
        "editor__tool",
        mergeAttrs({ title: t.label, ...t.attrs }, {
          type: "button",
          ...customData(t),
          "aria-label": text ? undefined : t.label,
          disabled: disabled ? "" : undefined,
        }),
        text && "editor__tool--text",
      )}>${t.glyph
        ? html`<span class="editor__glyph" aria-hidden="true">${t.glyph}</span>`
        : t.icon
        ? Icon(t.icon, { size: 15 })
        : t.label}</button>
    `;
    return divided ? [html`<span class="editor__sep" aria-hidden="true"></span>`, button] : [button];
  });
}

/** The `/`, `@` and `:` lists the props ask for, or nothing (the markup is then unchanged). */
function suggestions(props: EditorProps, l: EditorLabels, mode: EditorMode): Html | undefined {
  const panels: Html[] = [];
  const lists = listLabels(props.selectLabels);
  if (props.slash) {
    const commands = props.slash === true ? editorSlashCommands : props.slash;
    const lead = (icon?: IconName, glyph?: string) =>
      glyph
        ? html`<span class="editor__suggest-glyph" aria-hidden="true">${glyph}</span>`
        : icon && Icon(icon, { size: 15 });
    const options: ComboboxOption[] = commands.map((cmd) => {
      if (typeof cmd !== "string") {
        return { value: cmd.id, label: cmd.label, meta: cmd.hint, lead: lead(cmd.icon, cmd.glyph) };
      }
      const c = SLASH[cmd];
      return {
        value: cmd,
        label: l[c.label],
        // The Markdown each one writes, as a reminder of the shortcut (markdown mode).
        meta: mode === "markdown" ? c.hint : undefined,
        lead: lead(c.icon, c.glyph),
      };
    });
    // What a pick of the page's own writes: editor.js finds it by the row's value.
    const own = commands.filter((cmd) => typeof cmd !== "string");
    panels.push(
      suggestPanel(
        `${props.id}-slash`,
        "/",
        l.slashList,
        ComboboxList({ id: `${props.id}-slash`, options, labels: lists }),
      ),
      ...own.map((t) => html`<template ${renderAttrs(customData(t))}></template>`),
    );
  }
  if (props.mentions || props.mentionAction) {
    panels.push(
      suggestPanel(
        `${props.id}-mention`,
        "@",
        l.mentionList,
        EditorMentionList({ id: props.id, people: props.mentions ?? [], labels: props.selectLabels }),
        props.mentionAction,
      ),
    );
  }
  if (props.emoji) {
    const set = props.emoji === true ? EDITOR_EMOJI : props.emoji;
    const options: ComboboxOption[] = set.map((e) => ({
      value: e.char,
      label: `:${e.name}:`,
      lead: html`<span class="editor__suggest-emoji" aria-hidden="true">${e.char}</span>`,
    }));
    panels.push(
      suggestPanel(
        `${props.id}-emoji`,
        ":",
        l.emojiList,
        ComboboxList({ id: `${props.id}-emoji`, options, labels: lists }),
      ),
    );
  }
  return panels.length ? html`${panels}` : undefined;
}

/** The commands the floating selection toolbar carries, per mode. */
const BUBBLE: Record<EditorMode, ToolName[]> = {
  html: ["bold", "italic", "underline", "strike", "link"],
  markdown: ["bold", "italic", "strike", "code", "link"],
};

/** The floating selection toolbar (`bubble`): the same tools as the main toolbar, so the same handlers run them. */
function bubbleBar(mode: EditorMode, disabled: boolean | undefined, l: EditorLabels): Html {
  const tools = BUBBLE[mode].map((cmd) => TOOLS.find((t) => t.cmd === cmd)!);
  return html`<div class="editor__bubble" data-editor-bubble role="toolbar" aria-label="${l.bubble}" hidden>${
    tools.map((t) => tool(t, disabled, l))
  }</div>`;
}

/**
 * The upload placeholder, drawn once and cloned by editor.js for every
 * image (inline in html mode, in the tray in markdown).
 */
function uploadTemplate(l: EditorLabels): Html {
  return html`<template data-editor-upload-template><span class="editor__upload" contenteditable="false"
      data-editor-uploading><img class="editor__upload-thumb" alt="" data-editor-upload-thumb><span
        class="editor__upload-body"><span class="editor__upload-name" data-editor-upload-name></span><progress
          class="progress progress--sm progress--accent editor__upload-bar" max="100"
          data-editor-upload-bar></progress></span><button type="button"
        class="editor__upload-remove" data-editor-upload-remove aria-label="${l.uploadRemove}" hidden>${
    Icon("x", { size: 14 })
  }</button></span></template>`;
}

/** The autosave state in the status bar: a dot, the words (editor.js announces the outcome), the try-again button. */
function saveState(l: EditorLabels, disabled: boolean | undefined): Html {
  return html`<span class="editor__save" data-editor-save data-state="idle"><span class="editor__save-dot"
      aria-hidden="true"></span><span class="editor__save-text" data-editor-save-text aria-hidden="true"></span><button type="button" class="editor__save-retry"
      data-editor-save-retry hidden${
    renderAttrs({ disabled: disabled ? "" : undefined })
  }>${l.autosaveRetry}</button></span>`;
}

/** Other people's carets: the layer over the text and the marker each one clones. */
const CURSORS = html`
  <div class="editor__cursors" data-editor-cursors-layer aria-hidden="true"></div>
  <template
    data-editor-cursor-template><span class="editor__cursor"><span class="editor__cursor-sel"
          data-editor-cursor-sel hidden></span><span class="editor__cursor-caret" data-editor-cursor-caret><span
            class="editor__cursor-name" data-field="name"></span></span></span></template>
`;

/**
 * A text editor with a toolbar over one textarea, for Markdown or for HTML
 * (`mode`). The textarea is what submits, and what a page without the script
 * shows. Rendering and sanitising the text is the server's job.
 */
export function Editor(props: EditorProps): Html {
  const l = resolveLabels(EDITOR_LABELS, props.labels);
  const name = props.ariaLabel;
  // With no label known here: the placeholder's words, else `labels.label`.
  // The surface carries it (a page's own <label for> wins, label-control.js);
  // a textarea would keep it over that label, so editor.js puts it there.
  const fallback = name || props.labelledBy ? undefined : props.placeholder ?? l.label;
  const mode = props.mode ?? "markdown";
  const preset = props.toolbar ?? "full";
  const shown = TOOLS.filter((t) => (!t.mode || t.mode === mode) && (preset === "full" || t.presets.includes(preset)));
  const groups: Group[] = ["history", "block", "inline", "lists", "insert", "layout", "misc"];
  const toolbar: Html[] = [];
  for (const g of groups) {
    const tools = shown.filter((t) => t.group === g);
    if (!tools.length) continue;
    if (toolbar.length) toolbar.push(html`<span class="editor__sep" aria-hidden="true"></span>`);
    if (g === "block" && preset === "full") {
      // The kit's Select, like every other dropdown: its native control
      // carries `data-editor-level` and fires `change` on a pick.
      toolbar.push(Select({
        id: `${props.id}-level`,
        size: "sm",
        searchable: false,
        value: "p",
        disabled: props.disabled,
        ariaLabel: l.blockStyle,
        options: LEVELS.map((level) => ({ value: level.value, label: l[level.label] })),
        extraClass: "editor__select",
        attrs: { "data-editor-level": "" },
        labels: props.selectLabels,
      }));
    }
    toolbar.push(...tools.map((t) => tool(t, props.disabled, l)));
  }
  toolbar.push(...customTools(props.tools ?? [], props.disabled, !toolbar.length));
  const sourceView = mode === "html" && Boolean(props.sourceView || props.sanitizeAction);
  const viewButton = (view: string, text: string, pressed: boolean) =>
    html`
      <button type="button" class="editor__view" data-editor-view="${view}" aria-pressed="${pressed ? "true" : "false"}"
        ${renderAttrs({ disabled: props.disabled ? "" : undefined })}>${text}</button>
    `;
  const previewKind = mode === "markdown" ? props.preview ?? "tab" : false;
  const views = previewKind === "split"
    ? html`
      <span class="editor__views" role="group"
        aria-label="${l.views}">${viewButton(
          "write",
          l.write,
          true,
        )}<button type="button" class="editor__view editor__view--split" data-editor-view="split" aria-pressed="false"
              ${renderAttrs({ disabled: props.disabled ? "" : undefined })}>${l.split}</button>${viewButton(
                "preview",
                l.preview,
                false,
              )}</span>
    `
    : previewKind === false && mode === "markdown"
    ? ""
    : mode === "markdown"
    ? html`
      <span class="editor__views" role="group"
        aria-label="${l.views}">${viewButton("write", l.write, true)}${viewButton("preview", l.preview, false)}</span>
    `
    : sourceView
    ? html`<span class="editor__views" role="group" aria-label="${l.views}">${viewButton("visual", l.visual, true)}${
      viewButton("source", l.source, false)
    }</span>`
    : "";
  const fullscreen = preset === "full"
    ? html`
      <button type="button" class="editor__tool" data-editor-fullscreen aria-pressed="false" aria-label="${l
        .fullscreen}"
        title="${l.fullscreenTitle}"
        ${renderAttrs(
          { disabled: props.disabled ? "" : undefined },
        )}><span class="editor__icon-on">${Icon("maximize", { size: 15 })}</span><span class="editor__icon-off">${Icon(
          "minimize",
          { size: 15 },
        )}</span></button>
    `
    : "";

  const suggest = suggestions(props, l, mode);

  // The hidden textarea of html mode reports on the surface.
  const proxied = mode === "html" && Boolean(props.required || props.maxLength);
  const keysId = `${props.id}-keys`;
  const help = [props.describedBy, keysId].filter(Boolean).join(" ");
  const source = Textarea({
    id: props.id,
    name: props.name,
    value: props.value,
    placeholder: props.placeholder,
    rows: props.rows ?? 8,
    disabled: props.disabled,
    // They name the markdown textarea the way they name the html surface.
    ariaLabel: name,
    labelledBy: props.labelledBy,
    attrs: (suggest && mode === "markdown") || proxied
      ? {
        ...(suggest && mode === "markdown" ? { "data-suggest-field": "" } : {}),
        ...(proxied ? { "data-validate-proxy": `#${props.id}-surface` } : {}),
      }
      : undefined,
    // The HTML view shows this textarea: the field's help and error belong to it there.
    describedBy: mode === "markdown" ? help : sourceView ? props.describedBy : undefined,
    required: props.required,
    requiredMessage: props.requiredMessage,
    invalid: props.invalid,
    maxLength: mode === "markdown" ? props.maxLength : undefined,
    extraClass: "editor__source",
  });

  const surface = mode === "html"
    ? html`
      <div class="input textarea editor__surface" role="textbox" aria-multiline="true" tabindex="0"
        data-editor-surface${renderAttrs({
          id: `${props.id}-surface`,
          // A FormField's <label for="<id>"> names and focuses the surface (label-control.js).
          "data-field-control": props.id,
          "data-field-named": name ? "" : undefined,
          ...(name || fallback ? { "aria-label": name ?? fallback } : { "aria-labelledby": props.labelledBy }),
          "aria-invalid": props.invalid ? "true" : undefined,
          "aria-required": props.required ? "true" : undefined,
          "aria-describedby": help,
          "data-placeholder": props.placeholder,
          "data-suggest-field": suggest ? "" : undefined,
        })}></div>
    `
    : "";

  // One popover form per editor: the link, image and code-block dialogs
  // reuse it (editor.js relabels the fields per command). No prompt(). Not
  // a <form>: the editor sits inside the page's form, and the parser drops
  // a nested one — Enter in a field is handled by the script instead.
  const dialog = html`
    <div class="editor__popover" data-editor-popover hidden>
      <div class="editor__dialog" data-editor-dialog role="group" aria-label="${l.dialog}">
        <label class="editor__dialog-field" data-editor-field-wrap="url"><span class="editor__dialog-label"
            data-editor-dialog-label="url">${l
              .url}</span><input class="input input--sm" type="text" data-editor-field="url"
            placeholder="${l.urlPlaceholder}" autocomplete="off" aria-describedby="${props
              .id}-url-error"></label>
        <p class="form-field__error" id="${props.id}-url-error" data-editor-url-error role="alert" hidden></p>
        <label class="editor__dialog-field" data-editor-field-wrap="text"><span class="editor__dialog-label"
            data-editor-dialog-label="text">${l
              .text}</span><input class="input input--sm" type="text" data-editor-field="text"
            autocomplete="off"></label>
        <div class="editor__dialog-field" data-editor-field-wrap="lang" hidden><label class="editor__dialog-label"
            for="${props.id}-lang">${l.language}</label>${Select({
              id: `${props.id}-lang`,
              size: "sm",
              searchable: false,
              value: "plain",
              options: LANGUAGES.map((lang) => ({ value: lang, label: lang === "plain" ? l.languagePlain : lang })),
              attrs: { "data-editor-field": "lang" },
              labels: props.selectLabels,
            })}</div>
        <div class="editor__dialog-actions">
          <button type="button" class="btn btn--ghost btn--sm" data-editor-dialog-cancel>${l.cancel}</button>
          <button type="button" class="btn btn--sm" data-editor-dialog-ok>${l.insert}</button>
        </div>
      </div>
    </div>
  `;

  const tableTools = mode === "html"
    ? html`
      <div class="editor__table-tools" data-editor-table-tools role="group" aria-label="${l.tableTools}" hidden>
        <button type="button" class="editor__tool editor__tool--text" data-editor-table="row-add">${l.rowAdd}</button>
        <button type="button" class="editor__tool editor__tool--text" data-editor-table="col-add">${l
          .columnAdd}</button>
        <button type="button" class="editor__tool editor__tool--text" data-editor-table="row-del">${l
          .rowRemove}</button>
        <button type="button" class="editor__tool editor__tool--text" data-editor-table="col-del">${l
          .columnRemove}</button>
      </div>
    `
    : "";

  const autosave = props.autosave?.action ? props.autosave : undefined;
  const status = props.statusBar === false ? "" : html`
    <div class="editor__status">
      <span class="editor__count" data-editor-count aria-live="off">${fillLabel(l.count, {
        words: fillLabel(l.wordsOther, { n: 0 }),
        characters: fillLabel(l.charactersOther, { n: 0 }),
      })}</span>
      <span class="editor__message" data-editor-message role="status" aria-live="polite"></span>${autosave
        ? saveState(l, props.disabled)
        : ""}
    </div>
  `;
  // Autosave without the status bar still needs a place to say how the save went.
  const saveBar = props.statusBar === false && autosave
    ? html`<div class="editor__status editor__status--save">${saveState(l, props.disabled)}</div>`
    : "";

  const previewPanel = previewKind === false
    ? ""
    : html`<div class="editor__preview" data-editor-preview-panel hidden aria-live="polite"></div>`;
  // Split: the source and the preview share one scroll box (editor.css, editor.js).
  const body = previewKind === "split"
    ? html`
      <div class="editor__split" data-editor-split>
        <div class="editor__panes">${source}${previewPanel}</div>
      </div>
    `
    : html`${source}${surface}${previewPanel}`;
  const extras = html`${props.bubble ? bubbleBar(mode, props.disabled, l) : ""}${
    props.uploadAction ? uploadTemplate(l) : ""
  }${props.uploadAction && mode === "markdown" ? html`<div class="editor__uploads" data-editor-uploads></div>` : ""}${
    props.cursors ? CURSORS : ""
  }`;
  const extended = Boolean(
    previewKind === "split" || previewKind === false && mode === "markdown" ||
      props.bubble || props.uploadAction || autosave || props.cursors,
  );

  return html`
    <div${classAttrs(
      "editor",
      mergeAttrs(props.attrs, { id: `${props.id}-editor` }),
      `editor--${mode}`,
      props.invalid && "editor--invalid",
      props.disabled && "editor--disabled",
    )} data-editor data-editor-mode="${mode}" data-dropdown-clip
      ${renderAttrs({
        // Focus moving between the surface and the toolbar is not leaving the field.
        "data-validate-group": proxied ? "" : undefined,
        "data-editor-preview": mode === "markdown" ? props.previewAction : undefined,
        "data-editor-source": sourceView ? "" : undefined,
        "data-editor-sanitize": mode === "html" ? props.sanitizeAction || undefined : undefined,
        "data-editor-upload": props.uploadAction,
        "data-editor-max": props.maxLength === undefined ? undefined : String(props.maxLength),
        "data-suggest": suggest ? "" : undefined,
        "data-editor-autosave": autosave?.action,
        "data-editor-autosave-delay": autosave?.delay === undefined ? undefined : String(autosave.delay),
        "data-editor-cursors": props.cursors || undefined,
        // What editor.js says and inserts (it holds English only as a fallback).
        ...labelAttrs({
          name: mode === "markdown" || sourceView ? fallback : undefined,
          fullscreen: l.fullscreen,
          fullscreenLeave: l.fullscreenLeave,
          url: l.url,
          text: l.text,
          insertLink: l.insertLink,
          imageUrl: l.imageUrl,
          imageAlt: l.imageAlt,
          insertImage: l.insertImage,
          insertCodeblock: l.insertCodeblock,
          tableColumn: l.tableColumn,
          tableCell: l.tableCell,
          taskDone: l.taskDone,
          count: l.count,
          wordsOne: l.wordsOne,
          wordsOther: l.wordsOther,
          charactersOne: l.charactersOne,
          charactersOther: l.charactersOther,
          charactersMax: l.charactersMax,
          previewMissing: l.previewMissing,
          sanitizing: sourceView ? l.sanitizing : undefined,
          sanitizeFailed: sourceView ? l.sanitizeFailed : undefined,
          urlMissing: l.urlMissing,
          urlInvalid: l.urlInvalid,
          tooLong: props.maxLength === undefined ? undefined : l.tooLong,
          uploading: l.uploading,
          uploadName: l.uploadName,
          uploadFailed: l.uploadFailed,
          uploadFailedStatus: l.uploadFailedStatus,
          uploadNoUrl: l.uploadNoUrl,
          uploadProgress: props.uploadAction ? l.uploadProgress : undefined,
          autosaveUnsaved: autosave ? l.autosaveUnsaved : undefined,
          autosaveSaving: autosave ? l.autosaveSaving : undefined,
          autosaveSaved: autosave ? l.autosaveSaved : undefined,
          autosaveFailed: autosave ? l.autosaveFailed : undefined,
        }),
      })}><div class="editor__toolbar" role="toolbar" aria-label="${l.toolbar}">${toolbar}<span
          class="editor__spacer"></span>${views}${fullscreen}</div>${tableTools}${dialog}${suggest ??
            ""}${extended
            ? html`${body}${extras}`
            : html`${source}${surface}${
              mode === "markdown"
                ? html`<div class="editor__preview" data-editor-preview-panel hidden aria-live="polite"></div>`
                : ""
            }`}${status}${saveBar}<span id="${keysId}" hidden>${mode === "markdown"
            ? l.keyboardHelp
            : l.surfaceKeyboardHelp}</span></div>
  `;
}
