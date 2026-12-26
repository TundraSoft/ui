import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";

/** What a `StatusIsland` is saying: nothing (`idle`, hidden), working, finished or failed. */
export type StatusIslandState = "idle" | "busy" | "done" | "error";

/** Where on the screen the island floats. */
export type StatusIslandPosition = "top" | "bottom";

/** The text a `StatusIsland` prints of its own. */
export type StatusIslandLabels = {
  /** Accessible name of the button that opens the detail. @default "Show details" */
  expand: string;
  /** …and closes it again. @default "Hide details" */
  collapse: string;
};

/** English defaults of `StatusIslandLabels`. */
export const STATUS_ISLAND_LABELS: StatusIslandLabels = { expand: "Show details", collapse: "Hide details" };

export type StatusIslandProps = {
  /** The island's id; its line is `<id>-text` and its detail `<id>-detail`. @default "status-island" */
  id?: string;
  /** The state it renders in, see {@link StatusIslandState}; `idle` renders it hidden. @default "idle" */
  state?: StatusIslandState;
  /** The one line: "Uploading 3 files", "Published". */
  text?: string | Html;
  /** More, shown when the island is opened (a list of files, a link). */
  detail?: Html;
  /** Floats it at the top or the bottom middle of the screen. @default "top" */
  position?: StatusIslandPosition;
  /**
   * Follow a live channel: a `rapid:push` on it whose data carries
   * `{ state, text, detail?, progress? }` (detail as plain lines) updates it.
   */
  channel?: string;
  /** Built-in text; see `StatusIslandLabels`. */
  labels?: Partial<StatusIslandLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

// Every state's icon is in the markup; CSS shows the one for the state,
// so a script changing the state never builds markup.
const ICONS = html`
  <span class="status-island__spinner" data-for="busy"></span><span data-for="done">${Icon("check", {
    size: 14,
  })}</span><span
    data-for="error">${Icon("x", { size: 14 })}</span>
`;

/**
 * A small pill floating at the top (or bottom) middle of the screen that
 * says what the app is doing in the background — and morphs, rather than
 * pops, from one state to the next: it widens for a longer line, its icon
 * turns from a spinner into a tick, and with `detail` it opens into a
 * card. A page renders one; the server sets its state with a swap of the
 * whole island, a `channel` push, or `uiStatusIsland.show(el, { state, text })`
 * from a script. `idle` hides it.
 *
 * It speaks through `uiLive.announce` rather than being a live region
 * itself: a region that was hidden while idle is not yet known to a screen
 * reader when its first line arrives, and one behind an open modal dialog
 * is inert. Every new line is said politely, an `error` at once
 * (assertive), and from inside an open dialog too.
 *
 * Which to use: the island is for one piece of background work that runs
 * a while (an upload, a publish) and changes state in place; a `Toast` is
 * for a one-off result ("Saved", "Deleted — Undo").
 */
export function StatusIsland(props: StatusIslandProps = {}): Html {
  const l = resolveLabels(STATUS_ISLAND_LABELS, props.labels);
  const state = props.state ?? "idle";
  const id = props.id ?? "status-island";
  const attrs = mergeAttrs(props.attrs, {
    id,
    "data-status-island": "",
    "data-state": state,
    "data-live-channel": props.channel,
    hidden: state === "idle" ? "" : undefined,
    ...labelAttrs({ expand: l.expand, collapse: l.collapse }),
  });
  return html`
    <div
      ${classAttrs(
        "status-island",
        attrs,
        props.position === "bottom" && "status-island--bottom",
      )}><div class="status-island__bar"><span class="status-island__icon" aria-hidden="true">${ICONS}</span><span class="status-island__text" id="${id}-text" data-island-text>${props
        .text ??
        ""}</span><button type="button" class="status-island__toggle" data-island-toggle aria-expanded="false" aria-controls="${id}-detail" aria-label="${l
        .expand}"${props.detail ? "" : html`
        hidden
      `}>${Icon("chevronDown", {
        size: 14,
      })}</button></div><div class="status-island__detail" id="${id}-detail" data-island-detail hidden>${props.detail ??
        ""}</div><span class="status-island__progress" role="progressbar" aria-labelledby="${id}-text" aria-valuemin="0" aria-valuemax="100" hidden></span></div>
  `;
}
