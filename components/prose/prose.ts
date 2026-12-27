import { type Html, html, raw } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

export type ProseSize = "sm" | "md" | "lg";

/** The words a `Prose` block hands its script. */
export type ProseLabels = {
  /** The name a code block (`<pre>`) gets while it is a tab stop (its lines overflow). @default "Code" */
  region: string;
};

/** English defaults of {@link ProseLabels}. */
export const PROSE_LABELS: ProseLabels = { region: "Code" };

export type ProseProps = {
  /** Rendered content — a document body, a Markdown preview, help text. */
  content: Html;
  /** The text size; the headings scale with it. @default "md" */
  size?: ProseSize;
  /** Cap the line length at `--layout-measure` (70ch). */
  measure?: boolean;
  /** Built-in text, any subset replaced — see {@link ProseLabels}. */
  labels?: Partial<ProseLabels>;
  /** Extra attributes on the wrapper; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Typography for flowing content the kit did not build — the HTML a
 * Markdown renderer or a CMS hands back: headings, paragraphs, lists,
 * quotes, code, tables, images, rules. Everything under `.prose` is
 * styled by element, so the content needs no classes of its own. A code
 * block whose lines run past the edge becomes a named tab stop
 * (shared/js/scroll.js), so the keyboard can scroll it.
 */
export function Prose(props: ProseProps): Html {
  const l = resolveLabels(PROSE_LABELS, props.labels);
  const size = props.size ?? "md";
  return html`
    <div ${classAttrs(
      "prose",
      mergeAttrs(props.attrs, labelAttrs({ region: l.region })),
      size !== "md" && `prose--${size}`,
      props.measure && "prose--measure",
    )}>${props
      .content}</div>
  `;
}

/**
 * Wraps an HTML string the server has ALREADY SANITISED as `Html`, so it
 * can be the `content` of `Prose`. THIS IS THE ONE PLACE A STRING BYPASSES
 * ESCAPING: pass it ONLY markup your own renderer produced from a trusted
 * source or ran through an allow-list sanitiser — NEVER user input, a
 * request body, or anything a browser sent you. If in doubt, escape it
 * normally with `html` instead.
 */
export function proseHtml(trusted: string): Html {
  return raw(trusted);
}
