import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";

/** A line's part in the change: added, removed, unchanged context, or a hunk header. */
export type DiffLineType = "add" | "remove" | "context" | "meta";

export type DiffLine = {
  /**
   * The line's part in the change, which picks its tone and marker (see {@link DiffLineType}); a `meta` line spans the
   * row.
   */
  type: DiffLineType;
  /** The line's text, without its newline. */
  text: string;
  /** Line number in the old text (context and removed lines). */
  oldNo?: number;
  /** Line number in the new text (context and added lines). */
  newNo?: number;
  /**
   * The line's text split into the words that stayed and the words that
   * changed, for a removed line paired with the added line that replaced
   * it ({@link diffLines} with `granularity: "word"`). A removed line holds
   * `same` and `remove` parts, an added one `same` and `add` parts; their
   * texts joined are `text`. Without it the whole line is the change.
   */
  words?: DiffWord[];
};

/** A run of text in a word diff: unchanged, only in the new text, or only in the old one. */
export type DiffWordType = "same" | "add" | "remove";

/** One run of a word diff (see {@link diffWords}). */
export type DiffWord = {
  /** Whether the run is unchanged, added (`<ins>`) or removed (`<del>`). */
  type: DiffWordType;
  /** The run's text, whitespace included. */
  text: string;
};

/** Whether changed lines are marked whole (`line`) or down to the words that changed in them (`word`). */
export type DiffGranularity = "line" | "word";

export type DiffLinesOptions = {
  /**
   * `"word"` pairs each removed line with the added line that replaced it
   * (in order, within a run of changes) and gives both their
   * {@link DiffLine.words}, so the view marks the changed words inside the
   * changed lines. @default "line"
   */
  granularity?: DiffGranularity;
};

/**
 * `unified`: one column of changes. `split`: old beside new, always (a
 * narrow box scrolls sideways). `inline`: a changed line and its
 * replacement drawn once, the removed words struck and the added ones
 * underlined in place (for prose: two versions of a note); it needs
 * {@link DiffLine.words}, and a line without them is drawn as in
 * `unified`. `auto`: split while the view is at least 40rem wide, and below
 * that the same rows stacked into one column (each old line above its
 * new one) — the choice for a page a phone also opens.
 */
export type DiffViewMode = "unified" | "split" | "inline" | "auto";
/** How tall the view may grow before it scrolls inside itself: the kit's `maxHeight` scale, 15 / 24 / 36rem. */
export type DiffViewSize = "sm" | "md" | "lg";

/** The words a `DiffView` prints of its own. */
export type DiffViewLabels = {
  /** The scroll box's name while it is a tab stop: the view's `title` wins. @default "Changes" */
  region: string;
  /** The header's `+N` for a screen reader. @default "{n} added" */
  added: string;
  /** The header's `−N` for a screen reader. @default "{n} removed" */
  removed: string;
};

/** English defaults of {@link DiffViewLabels}. */
export const DIFF_VIEW_LABELS: DiffViewLabels = {
  region: "Changes",
  added: "{n} added",
  removed: "{n} removed",
};

export type DiffViewProps = {
  /** The view's `id`, on its root. */
  id?: string;
  /** The lines, in order — from {@link diffLines} or a parsed patch. */
  lines: DiffLine[];
  /** How the old and new text are laid out, see {@link DiffViewMode}. @default "unified" */
  view?: DiffViewMode;
  /** The file's path, shown in the header. */
  title?: string;
  /** Show `+N −M` in the header. @default true */
  stats?: boolean;
  /** Wrap long lines instead of scrolling sideways. */
  wrap?: boolean;
  /** Cap the height; the view scrolls inside itself past it. */
  maxHeight?: DiffViewSize;
  /** Built-in text, any subset replaced — see {@link DiffViewLabels}. */
  labels?: Partial<DiffViewLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A line diff of two short texts — a config file, a template, a note —
 * for the server to compute and {@link DiffView} to draw. Plain
 * longest-common-subsequence over lines, deterministic, no heuristics;
 * it is O(n·m) in memory, so keep it to texts of a few hundred lines and
 * use a real diff engine beyond that. Unchanged lines come back as
 * `context` with both numbers; in a run of changes the removed lines come
 * before the ones that replaced them.
 */
export function diffLines(before: string, after: string, options: DiffLinesOptions = {}): DiffLine[] {
  const a = before.replace(/\n$/, "").split("\n");
  const b = after.replace(/\n$/, "").split("\n");
  const n = a.length;
  const m = b.length;
  // lcs[i][j] = length of the LCS of a[i..] and b[j..]
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const out: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      out.push({ type: "context", text: a[i], oldNo: i + 1, newNo: j + 1 });
      i++;
      j++;
    } else if (j < m && (i >= n || lcs[i][j + 1] > lcs[i + 1][j])) {
      out.push({ type: "add", text: b[j], newNo: j + 1 });
      j++;
    } else {
      out.push({ type: "remove", text: a[i], oldNo: i + 1 });
      i++;
    }
  }
  return options.granularity === "word" ? withWords(out) : out;
}

/** Each removed line of a run paired with the added line in the same place, both given their words. */
function withWords(lines: DiffLine[]): DiffLine[] {
  let i = 0;
  while (i < lines.length) {
    if (lines[i].type !== "remove" && lines[i].type !== "add") {
      i++;
      continue;
    }
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    while (i < lines.length && (lines[i].type === "remove" || lines[i].type === "add")) {
      (lines[i].type === "remove" ? removed : added).push(lines[i]);
      i++;
    }
    for (let k = 0; k < Math.min(removed.length, added.length); k++) {
      const words = diffWords(removed[k].text, added[k].text);
      removed[k].words = words.filter((w) => w.type !== "add");
      added[k].words = words.filter((w) => w.type !== "remove");
    }
  }
  return lines;
}

/**
 * A word diff of two short texts (a sentence, a paragraph, one line of a
 * {@link diffLines} pair): the runs in order, each `same`, `remove` (only
 * in `before`) or `add` (only in `after`). A word is a run of
 * non-space characters, punctuation included ("Monday." is one word), and
 * whitespace is kept, so joining the `same` and `remove` runs gives
 * `before` back and the `same` and `add` runs give `after`. Inside a
 * stretch of changes the removed words come out as one run and the added
 * words as the next — "<del>link and</del><ins>tracked link,</ins>", not
 * a word-by-word interleave. Plain longest-common-subsequence over words,
 * O(n·m) in memory: a paragraph, not a book.
 */
export function diffWords(before: string, after: string): DiffWord[] {
  const a = before.match(/\s+|\S+/g) ?? [];
  const b = after.match(/\s+|\S+/g) ?? [];
  const n = a.length;
  const m = b.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const ops: DiffWord[] = [];
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      ops.push({ type: "same", text: a[i] });
      i++;
      j++;
    } else if (i < n && (j >= m || lcs[i + 1][j] >= lcs[i][j + 1])) {
      ops.push({ type: "remove", text: a[i] });
      i++;
    } else {
      ops.push({ type: "add", text: b[j] });
      j++;
    }
  }
  // A space kept between two changes is part of the change: the stretch
  // reads as one removal and one addition rather than word confetti.
  const blank = (w: DiffWord) => w.type === "same" && !/\S/.test(w.text);
  for (let k = 1; k < ops.length - 1; k++) {
    if (blank(ops[k]) && ops[k - 1].type !== "same" && ops[k + 1].type !== "same") {
      ops.splice(k, 1, { type: "remove", text: ops[k].text }, { type: "add", text: ops[k].text });
      k++;
    }
  }
  const out: DiffWord[] = [];
  let k = 0;
  while (k < ops.length) {
    if (ops[k].type === "same") {
      let text = "";
      while (k < ops.length && ops[k].type === "same") text += ops[k++].text;
      out.push({ type: "same", text });
      continue;
    }
    let removed = "";
    let added = "";
    while (k < ops.length && ops[k].type !== "same") {
      if (ops[k].type === "remove") removed += ops[k].text;
      else added += ops[k].text;
      k++;
    }
    // The space both versions end the stretch with is not part of the change.
    let tail = "";
    while (removed && added && /\s$/.test(removed) && removed.at(-1) === added.at(-1)) {
      tail = removed.slice(-1) + tail;
      removed = removed.slice(0, -1);
      added = added.slice(0, -1);
    }
    if (removed) out.push({ type: "remove", text: removed });
    if (added) out.push({ type: "add", text: added });
    if (tail) {
      if (ops[k]?.type === "same") ops[k] = { type: "same", text: tail + ops[k].text };
      else out.push({ type: "same", text: tail });
    }
  }
  return out;
}

/** A line's text, its changed words marked: `<del>` / `<ins>` runs between the unchanged ones. */
function textOf(line: DiffLine, words = line.words): Html | string {
  if (!words) return line.text;
  return html`${
    words.map((w) =>
      w.type === "same"
        ? w.text
        : w.type === "add"
        ? html`<ins class="diff__word diff__word--add">${w.text}</ins>`
        : html`<del class="diff__word diff__word--remove">${w.text}</del>`
    )
  }`;
}

const no = (value: number | undefined) => value === undefined ? "" : String(value);

function unifiedRow(line: DiffLine): Html {
  if (line.type === "meta") {
    return html`
      <tr class="diff__line diff__line--meta">
        <td class="diff__text" colspan="3">${line.text}</td>
      </tr>
    `;
  }
  return html`
    <tr class="diff__line diff__line--${line.type}">
      <td class="diff__no">${no(line.oldNo)}</td>
      <td
        class="diff__no">${no(line.newNo)}</td>
      <td class="diff__text">${textOf(line)}</td>
    </tr>
  `;
}

/** A removed line's words and its replacement's as one run: unchanged, then removed, then added, in reading order. */
function joined(a: DiffWord[], b: DiffWord[]): DiffWord[] {
  const out: DiffWord[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    while (i < a.length && a[i].type !== "same") out.push(a[i++]);
    while (j < b.length && b[j].type !== "same") out.push(b[j++]);
    if (i < a.length && j < b.length) {
      out.push(a[i]);
      i++;
      j++;
    } else {
      out.push(...a.slice(i), ...b.slice(j));
      break;
    }
  }
  return out;
}

/** Inline: a removed line and the added line paired with it (both with words) drawn once; the rest as unified. */
function inlineRows(lines: DiffLine[]): Html[] {
  const rows: Html[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].type !== "remove" && lines[i].type !== "add") {
      rows.push(unifiedRow(lines[i]));
      i++;
      continue;
    }
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    while (i < lines.length && (lines[i].type === "remove" || lines[i].type === "add")) {
      (lines[i].type === "remove" ? removed : added).push(lines[i]);
      i++;
    }
    for (let k = 0; k < Math.max(removed.length, added.length); k++) {
      const old = removed[k];
      const next = added[k];
      if (old?.words && next?.words) {
        rows.push(html`
          <tr class="diff__line diff__line--change">
            <td class="diff__no">${no(old.oldNo)}</td>
            <td class="diff__no">${no(next.newNo)}</td>
            <td class="diff__text">${textOf(old, joined(old.words, next.words))}</td>
          </tr>
        `);
      } else {
        if (old) rows.push(unifiedRow(old));
        if (next) rows.push(unifiedRow(next));
      }
    }
  }
  return rows;
}

/** Pair removed and added runs side by side; context on both sides; meta spans. */
function splitRows(lines: DiffLine[]): Html[] {
  const rows: Html[] = [];
  const cell = (line: DiffLine | undefined, side: "old" | "new") =>
    line
      ? html`
        <td class="${cx("diff__no", `diff__no--${line.type}`)}">${no(side === "old" ? line.oldNo : line.newNo)}</td>
        <td class="${cx("diff__text", `diff__text--${line.type}`)}">${textOf(line)}</td>
      `
      : html`
        <td class="diff__no diff__no--empty"></td>
        <td class="diff__text diff__text--empty"></td>
      `;
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.type === "meta") {
      rows.push(html`
        <tr class="diff__line diff__line--meta">
          <td class="diff__text" colspan="4">${line.text}</td>
        </tr>
      `);
      i++;
      continue;
    }
    if (line.type === "context") {
      rows.push(html`<tr class="diff__line diff__line--context">${cell(line, "old")}${cell(line, "new")}</tr>`);
      i++;
      continue;
    }
    const removed: DiffLine[] = [];
    const added: DiffLine[] = [];
    while (i < lines.length && (lines[i].type === "remove" || lines[i].type === "add")) {
      (lines[i].type === "remove" ? removed : added).push(lines[i]);
      i++;
    }
    const count = Math.max(removed.length, added.length);
    for (let k = 0; k < count; k++) {
      rows.push(
        html`<tr class="diff__line diff__line--change">${cell(removed[k], "old")}${cell(added[k], "new")}</tr>`,
      );
    }
  }
  return rows;
}

/**
 * A line diff as a table: number gutters, `+` / `−` markers drawn by CSS
 * (so a copied selection is the text alone), added and removed lines on
 * the status tones, hunk headers muted. `unified` is one column of
 * changes, `split` is old beside new with removed and added runs paired
 * row by row, `inline` draws a changed line once with its removed words
 * struck and its added words underlined. Lines that carry
 * {@link DiffLine.words} mark the changed words inside them in every view
 * (`<del>` / `<ins>`, on a stronger tone than the line's). Rendered by the
 * server from {@link DiffLine}s — {@link diffLines} makes them from two
 * strings, with `granularity: "word"` for the words.
 */
export function DiffView(props: DiffViewProps): Html {
  const l = resolveLabels(DIFF_VIEW_LABELS, props.labels);
  const view = props.view ?? "unified";
  const adds = props.lines.filter((l) => l.type === "add").length;
  const removes = props.lines.filter((l) => l.type === "remove").length;
  const stat = (sign: string, n: number, words: string) =>
    html`<span aria-hidden="true">${sign}${String(n)}</span><span class="sr-only">${fillLabel(words, { n })}</span>`;
  const header = props.title || props.stats !== false
    ? html`
      <div class="diff__header">${props.title ? html`<span class="diff__title">${props.title}</span>` : ""}${props
          .stats !== false
        ? html`<span class="diff__stats"><span class="diff__stat diff__stat--add">${
          stat("+", adds, l.added)
        }</span><span
            class="diff__stat diff__stat--remove">${stat("−", removes, l.removed)}</span></span>`
        : ""}</div>
    `
    : "";
  const rows = view === "split" || view === "auto"
    ? splitRows(props.lines)
    : view === "inline"
    ? inlineRows(props.lines)
    : props.lines.map(unifiedRow);
  return html`
    <div ${classAttrs(
      "diff",
      mergeAttrs(props.attrs, { id: props.id }),
      view === "auto" ? "diff--split diff--auto" : `diff--${view}`,
      props.wrap && "diff--wrap",
      props.maxHeight && `diff--${props.maxHeight}`,
    )}
      data-diff>${header}<div ${renderAttrs({
        class: "diff__scroll",
        // Capped, or unwrapped (long lines scroll sideways): the server
        // renders the tab stop and shared/js/scroll.js drops it while nothing
        // overflows.
        tabindex: props.maxHeight || !props.wrap ? "0" : undefined,
        role: "group",
        "aria-label": props.title ?? l.region,
        "data-scroll-focus": "",
      })}><table class="diff__table"><tbody>${rows}</tbody></table></div></div>
  `;
}
