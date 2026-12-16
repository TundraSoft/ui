import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon, type IconName } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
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
 * The words an `Editor` prints of its own: every toolbar button, the
 * link / image / code-block form, the table tools, the status bar, and
 * what editor.js says and inserts. `{…}` marks a value filled in.
 */
export type EditorLabels = {
  /** Accessible name of the editing surface when neither `ariaLabel` nor `placeholder` names it. @default "Editor" */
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
  /** The status message for an upload whose reply held no usable URL (editor.js). @default "Upload failed: no URL returned" */
  uploadNoUrl: string;
  /** Title and accessible name of the `/` list (`slash`). @default "Blocks" */
  slashList: string;
  /** Title and accessible name of the `@` list (`mentions`, `mentionAction`). @default "People" */
  mentionList: string;
  /** Title and accessible name of the `:` list (`emoji`). @default "Emoji" */
  emojiList: string;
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
  uploadNoUrl: "Upload failed: no URL returned",
  slashList: "Blocks",
  mentionList: "People",
  emojiList: "Emoji",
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

/** A person the `@` list offers. */
export type EditorMention = {
  /** What the mention stores: `data-mention-id` in html mode, the `mention:` target in markdown. */
  id: string;
  /** The name shown in the list and written into the text (after an `@`). */
  name: string;
  /** A second line of the row, beside the name: a handle, an email, a team. */
  hint?: string;
  /** Before the name: an `Avatar({ size: "xs" })`, say. */
  lead?: Html;
};

/** An emoji the `:` list offers: its shortcode (without colons) and the character inserted. */
export type EditorEmoji = { name: string; char: string };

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
 * `ComboboxList`, so a Combobox's own route can serve both.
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
  id: string;
  name: string;
  mode?: EditorMode;
  /** Markdown source, or (html mode) trusted HTML the server already sanitised. */
  value?: string;
  placeholder?: string;
  /**
   * Accessible name of the editing surface in html mode (a `<label for>`
   * reaches the textarea, not the surface), and of the textarea in
   * markdown mode. @default the placeholder, else `labels.label` ("Editor")
   */
  ariaLabel?: string;
  /**
   * The old name of `ariaLabel`, which wins when both are set.
   * @deprecated Use `ariaLabel`.
   */
  label?: string;
  /** Built-in text, any subset replaced (see {@link EditorLabels}). */
  labels?: Partial<EditorLabels>;
  /**
   * The text of the two kit `Select`s inside the editor (the toolbar's
   * block style, the code block's language): the list's notes and hint
   * bar, passed on as their `labels`.
   */
  selectLabels?: Partial<SelectLabels>;
  rows?: number;
  disabled?: boolean;
  required?: boolean;
  invalid?: boolean;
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
   * receives the file as multipart `file` (with the CSRF header read
   * from `<body data-*>`) and answers with the stored image's URL as plain
   * text. The editor shows an "Uploading…" placeholder meanwhile and then
   * inserts `![name](url)` (markdown) or an `<img>` (html). Plain `fetch`,
   * so it works without the runtime; without this prop a dropped file is
   * ignored.
   */
  uploadAction?: string;
  /**
   * Slash commands: `/` typed at the start of a line or after a space
   * opens a list of blocks at the caret — headings, lists, quote, code
   * block, table, image, link, rule; the toolbar's own commands. Typing
   * filters it, ↑/↓ move, Enter or Tab runs one, Escape closes it and
   * keeps the text. `true` offers every {@link EditorSlashCommand}; a list
   * offers those, in that order. Both modes. @default false
   */
  slash?: boolean | EditorSlashCommand[];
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
  /** Which toolbar groups render. @default "full" */
  toolbar?: EditorToolbar;
  /** The footer with the live word and character count. @default true */
  statusBar?: boolean;
  /**
   * Longest text accepted: the status bar counts down to it and the
   * textarea carries `maxlength` (markdown mode — in html mode the limit
   * applies to the visible text and is reported in the status bar only).
   */
  maxLength?: number;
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

/** `{key}` placeholders of a label replaced by their values. */
const fill = (text: string, values: Record<string, string | number>) =>
  text.replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));

/** One toolbar button; `disabled` follows the editor. */
function tool(t: Tool, disabled: boolean | undefined, l: EditorLabels): Html {
  const label = l[t.cmd];
  return html`
    <button type="button" class="editor__tool" data-editor-cmd="${t.cmd}" aria-label="${label}" title="${t.key
      ? fill(l.shortcut, { label, key: fill(t.key, { ctrl: l.ctrl, shift: l.shift }) })
      : label}"
      ${renderAttrs({ disabled: disabled ? "" : undefined })}>${t.glyph
        ? html`<span class="editor__glyph" aria-hidden="true">${t.glyph}</span>`
        : Icon(t.icon, { size: 15 })}</button>
  `;
}

/** The `/`, `@` and `:` lists the props ask for, or nothing (the markup is then unchanged). */
function suggestions(props: EditorProps, l: EditorLabels, mode: EditorMode): Html | undefined {
  const panels: Html[] = [];
  const lists = listLabels(props.selectLabels);
  if (props.slash) {
    const commands = props.slash === true ? editorSlashCommands : props.slash;
    const options: ComboboxOption[] = commands.map((cmd) => {
      const c = SLASH[cmd];
      return {
        value: cmd,
        label: l[c.label],
        // The Markdown each one writes, as a reminder of the shortcut (markdown mode).
        meta: mode === "markdown" ? c.hint : undefined,
        lead: c.glyph
          ? html`<span class="editor__suggest-glyph" aria-hidden="true">${c.glyph}</span>`
          : Icon(c.icon, { size: 15 }),
      };
    });
    panels.push(
      suggestPanel(
        `${props.id}-slash`,
        "/",
        l.slashList,
        ComboboxList({ id: `${props.id}-slash`, options, labels: lists }),
      ),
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

export function Editor(props: EditorProps): Html {
  const l = resolveLabels(EDITOR_LABELS, props.labels);
  const name = props.ariaLabel ?? props.label;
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
  const sourceView = mode === "html" && Boolean(props.sourceView || props.sanitizeAction);
  const viewButton = (view: string, text: string, pressed: boolean) =>
    html`
      <button type="button" class="editor__view" data-editor-view="${view}" aria-pressed="${pressed ? "true" : "false"}"
        ${renderAttrs({ disabled: props.disabled ? "" : undefined })}>${text}</button>
    `;
  const views = mode === "markdown"
    ? html`
      <span class="editor__views" role="group"
        aria-label="${l
          .views}"><button type="button" class="editor__view" data-editor-view="write" aria-pressed="true">${l
          .write}</button><button type="button" class="editor__view" data-editor-view="preview" aria-pressed="false">${l
          .preview}</button></span>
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

  const source = Textarea({
    id: props.id,
    name: props.name,
    value: props.value,
    placeholder: props.placeholder,
    rows: props.rows ?? 8,
    disabled: props.disabled,
    // `ariaLabel` names the markdown textarea the way it names the html surface.
    attrs: name || (suggest && mode === "markdown")
      ? {
        ...(name ? { "aria-label": name } : {}),
        ...(suggest && mode === "markdown" ? { "data-suggest-field": "" } : {}),
      }
      : undefined,
    required: props.required,
    invalid: props.invalid,
    maxLength: mode === "markdown" ? props.maxLength : undefined,
    extraClass: "editor__source",
  });

  const surface = mode === "html"
    ? html`
      <div class="input textarea editor__surface" role="textbox" aria-multiline="true" tabindex="0"
        data-editor-surface${renderAttrs({
          "aria-label": name ?? props.placeholder ?? l.label,
          "aria-invalid": props.invalid ? "true" : undefined,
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
            placeholder="${l.urlPlaceholder}" autocomplete="off"></label>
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

  const status = props.statusBar === false ? "" : html`
    <div class="editor__status">
      <span class="editor__count" data-editor-count aria-live="off">${fill(l.count, {
        words: fill(l.wordsOther, { n: 0 }),
        characters: fill(l.charactersOther, { n: 0 }),
      })}</span>
      <span class="editor__message" data-editor-message role="status" aria-live="polite"></span>
    </div>
  `;

  return html`
    <div${classAttrs(
      "editor",
      mergeAttrs(props.attrs, { id: `${props.id}-editor` }),
      `editor--${mode}`,
      props.invalid && "editor--invalid",
      props.disabled && "editor--disabled",
    )} data-editor data-editor-mode="${mode}" data-dropdown-clip
      ${renderAttrs({
        "data-editor-preview": mode === "markdown" ? props.previewAction : undefined,
        "data-editor-source": sourceView ? "" : undefined,
        "data-editor-sanitize": mode === "html" ? props.sanitizeAction || undefined : undefined,
        "data-editor-upload": props.uploadAction,
        "data-editor-max": props.maxLength === undefined ? undefined : String(props.maxLength),
        "data-suggest": suggest ? "" : undefined,
        // What editor.js says and inserts (it holds English only as a fallback).
        ...labelAttrs({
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
          uploading: l.uploading,
          uploadName: l.uploadName,
          uploadFailed: l.uploadFailed,
          uploadFailedStatus: l.uploadFailedStatus,
          uploadNoUrl: l.uploadNoUrl,
        }),
      })}><div class="editor__toolbar" role="toolbar" aria-label="${l.toolbar}">${toolbar}<span
          class="editor__spacer"></span>${views}${fullscreen}</div>${tableTools}${dialog}${suggest ??
            ""}${source}${surface}${mode ===
              "markdown"
            ? html`<div class="editor__preview" data-editor-preview-panel hidden aria-live="polite"></div>`
            : ""}${status}</div>
  `;
}
