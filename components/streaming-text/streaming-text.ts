import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";

export type StreamingTextProps = {
  /** The root element's `id`. */
  id?: string;
  /** What is already there (a reply rendered whole, or the part streamed so far). */
  text?: string | Html;
  /**
   * Still arriving: the caret blinks at the end and the region is
   * `aria-busy`, so a screen reader waits for the whole reply instead of
   * reading every word. @default true when `channel` is set
   */
  streaming?: boolean;
  /**
   * The live channel the words come on: each `rapid:push` on it appends
   * `data.text` (plain text — pushed data is never markup) and
   * `data.done: true` ends the stream. A push with `data.replace` sets the
   * whole text instead.
   */
  channel?: string;
  /** Element to render. @default "div" */
  tag?: "div" | "p";
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Text that arrives a few words at a time — an AI reply, a log, a live
 * transcript. Each new run of words sharpens into place and a caret
 * marks the end while it streams. Fed by pushes on `channel`, or by a
 * script through `uiStreamingText.append(el, text)` / `uiStreamingText.done(el)`.
 * Without the script it shows the text the server rendered.
 */
export function StreamingText(props: StreamingTextProps): Html {
  const streaming = props.streaming ?? Boolean(props.channel);
  const attrs = mergeAttrs(props.attrs, {
    id: props.id,
    "data-streaming-text": "",
    "data-live-channel": props.channel,
    "aria-live": "polite",
    "aria-busy": streaming ? "true" : undefined,
  });
  const tag = props.tag ?? "div";
  const body = html`<span class="streaming-text__body">${
    props.text ?? ""
  }</span><span class="streaming-text__caret" aria-hidden="true"></span>`;
  return tag === "p"
    ? html`<p ${classAttrs("streaming-text", attrs, streaming && "is-streaming")}>${body}</p>`
    : html`<div ${classAttrs("streaming-text", attrs, streaming && "is-streaming")}>${body}</div>`;
}
