import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { resolveLabels } from "../../shared/labels.ts";

/** What a skeleton block says while it stands in for content. */
export type SkeletonLabels = {
  /** Read by a screen reader in place of the shimmering shapes. @default "Loading…" */
  loading: string;
};

/** English defaults of {@link SkeletonLabels}. */
export const SKELETON_LABELS: SkeletonLabels = { loading: "Loading…" };

/**
 * Width steps map to `.skeleton--w-*` classes (see skeleton.css) — a
 * fixed scale rather than an arbitrary length, so no inline style is
 * ever emitted (CSP). Pick the step closest to the content's box.
 */
export type SkeletonWidth = "xs" | "sm" | "md" | "lg" | "xl" | "half" | "full";

/** What the placeholder stands in for: a line of text, a heading, a picture, a face, an icon. */
export type SkeletonVariant = "text" | "title" | "block" | "avatar" | "circle";

export type SkeletonProps = {
  /** The shape and height of the placeholder; see {@link SkeletonVariant}. @default "text" */
  variant?: SkeletonVariant;
  /**
   * A width from the fixed scale; see {@link SkeletonWidth}. An `avatar` keeps
   * its own size. @default the box's full width, 60% for a `title`
   */
  width?: SkeletonWidth;
  /** Attributes for the element; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Pairs with data-load: render the skeleton server-side, let the lazy GET
 * swap in the real fragment. Match the real content's box or it will jump.
 */
export function Skeleton(props: SkeletonProps = {}): Html {
  return html`
    <span${classAttrs(
      "skeleton",
      mergeAttrs(props.attrs, { "aria-hidden": "true" }),
      `skeleton--${props.variant ?? "text"}`,
      props.width && `skeleton--w-${props.width}`,
    )}>
      </span>
  `;
}

export type SkeletonTableProps = {
  /** How many body rows are drawn. @default 4 */
  rows?: number;
  /**
   * The widths of each row's blocks, one list per row, repeated in turn down the
   * table.
   * @default four patterns of two blocks
   */
  columns?: SkeletonWidth[][];
  /** Built-in text (see {@link SkeletonLabels}). */
  labels?: Partial<SkeletonLabels>;
  /** Attributes for the block; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A table-shaped placeholder: a polite `role="status"` that says
 * "Loading…" to a screen reader, the shapes hidden from it.
 */
export function SkeletonTable(props: SkeletonTableProps = {}): Html {
  const l = resolveLabels(SKELETON_LABELS, props.labels);
  const rows = props.rows ?? 4;
  const widths: SkeletonWidth[][] = props.columns ??
    [["lg", "sm"], ["md", "md"], ["xl", "xs"], ["lg", "md"]];

  return html`
    <div ${classAttrs("skeleton-table", mergeAttrs(props.attrs, { role: "status", "aria-busy": "true" }))}><span
        class="sr-only">${l.loading}</span><div class="skeleton-table__head">${Skeleton({ width: "sm" })}${Skeleton({
          width: "xs",
        })}</div>${Array.from({ length: rows }, (_, i) => {
          const w = widths[i % widths.length];
          return html`<div class="skeleton-table__row">${w.map((x) => Skeleton({ width: x }))}</div>`;
        })}</div>
  `;
}

export type SkeletonCardProps = {
  /** Built-in text (see {@link SkeletonLabels}). */
  labels?: Partial<SkeletonLabels>;
  /** Attributes for the block; a `class` merges. */
  attrs?: Attrs;
};

/** A card-shaped placeholder, a `role="status"` like {@link SkeletonTable}. */
export function SkeletonCard(props: SkeletonCardProps = {}): Html {
  const l = resolveLabels(SKELETON_LABELS, props.labels);
  return html`<div${
    classAttrs("skeleton-card", mergeAttrs(props.attrs, { role: "status", "aria-busy": "true" }))
  }><span class="sr-only">${l.loading}</span>${Skeleton({ variant: "block" })}${Skeleton({ variant: "title" })}${
    Skeleton({ width: "full" })
  }${Skeleton({ width: "half" })}</div>`;
}
