/**
 * The frame header every layout with a header shares: one row (the drawer
 * toggle a layout adds, then the caller's `header`) and an optional
 * full-width second row, `subheader` — an announcement or ticker strip, a
 * secondary nav. Internal to the layouts; each layout documents the slot.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { NavbarGround } from "../components/navbar/navbar.ts";
import { classAttrs } from "../shared/attrs.ts";

/**
 * How wide a frame's content column runs: `fluid` fills the frame (from
 * 1400px capped at `--layout-max-width`), `boxed` caps and centres it.
 */
export type LayoutWidth = "fluid" | "boxed";

/**
 * How wide the header's contents run: `full` spans the viewport (the
 * default); `boxed` keeps the header's ground full width but lines its
 * contents up with a boxed content column (`--layout-max-width`).
 */
export type LayoutHeaderWidth = "full" | "boxed";

/**
 * The header's ground: the page's surface, or the inverse one for the whole
 * region: the row and what stands beside it, the subheader, the rule under
 * them. What floats from it (a dropdown, a mega panel) keeps the page's palette.
 */
export type LayoutHeaderGround = NavbarGround;

/**
 * `<header class="layout__header">`, or nothing when there is neither a
 * row nor a subheader. With a subheader the header wraps
 * (`.layout__header--sub`) and the strip takes a line of its own; it never
 * widens the page — content wider than the viewport scrolls inside it,
 * and a `Dropdown` in it floats out (`data-dropdown-clip`).
 */
export function frameHeader(
  row: Html | string | false | undefined,
  subheader?: Html,
  ground?: LayoutHeaderGround,
): Html | "" {
  if (!row && !subheader) return "";
  return html`<header${
    classAttrs(
      "layout__header",
      { "data-ground": ground === "inverse" ? "inverse" : undefined },
      !!subheader && "layout__header--sub",
    )
  }>${row || ""}${subheader && html`<div class="layout__subheader" data-dropdown-clip>${subheader}</div>`}</header>`;
}
