import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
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

export type SkeletonProps = {
  variant?: "text" | "title" | "block" | "avatar" | "circle";
  width?: SkeletonWidth;
};

/**
 * Pairs with data-load: render the skeleton server-side, let the lazy GET
 * swap in the real fragment. Match the real content's box or it will jump.
 */
export function Skeleton(props: SkeletonProps = {}): Html {
  return html`<span class="${
    cx("skeleton", `skeleton--${props.variant ?? "text"}`, props.width && `skeleton--w-${props.width}`)
  }" aria-hidden="true"></span>`;
}

export type SkeletonTableProps = {
  rows?: number;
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
    <div ${classAttrs("skeleton-table", { role: "status", "aria-busy": "true", ...props.attrs })}><span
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
    classAttrs("skeleton-card", { role: "status", "aria-busy": "true", ...props.attrs })
  }><span class="sr-only">${l.loading}</span>${Skeleton({ variant: "block" })}${Skeleton({ variant: "title" })}${
    Skeleton({ width: "full" })
  }${Skeleton({ width: "half" })}</div>`;
}
