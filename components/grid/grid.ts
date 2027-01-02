import { type Html, html, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs } from "../../shared/attrs.ts";

export type GridColSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

/**
 * The grid's breakpoints, mobile first: `xs` is every width, `sm` from
 * 576px, `md` from 768px, `lg` from 992px, `xl` from 1200px, `xxl` from
 * 1400px — the same bands the layouts and the `.hide-*` helpers use
 * (`xl` was 1400px in earlier releases; `xxl` is that width now).
 */
export type GridBreakpoint = "xs" | "sm" | "md" | "lg" | "xl" | "xxl";

/**
 * A span per breakpoint, mobile first: a width applies from its
 * breakpoint upward until a larger one sets another. `{ sm: 6, lg: 3 }`
 * is full width on a phone, half from 576px and a quarter from 992px.
 */
export type GridColSpans = Partial<Record<GridBreakpoint, GridColSpan>>;

/** Columns below 768px, where every `col-N` otherwise collapses to one. */
export type GridPhoneColumns = "1" | "2";

/** The gutter between cells: `--space-2`, `--space-4` (default) or `--space-6`. */
export type GridGap = "sm" | "md" | "lg";

/**
 * `Grid({ minItem })`: the narrowest an item gets before the grid drops a
 * column — 12rem / 16rem / 20rem (`--grid-min-item` retunes it).
 */
export type GridItemSize = "sm" | "md" | "lg";

export type GridProps = {
  /** The cells, in order, usually one `GridCol` each. */
  items: Html[];
  /**
   * Below 768px the grid is one column (every item full width) unless
   * this says `"2"`: then items sit two-up — stat tiles, small cards —
   * instead of stacking one tall tile per row, as long as each has room
   * for enlarged text (7rem). @default "1"
   */
  phoneColumns?: GridPhoneColumns;
  /** The gutter between cells. @default "md" */
  gap?: GridGap;
  /**
   * Auto-fit tiles instead of 12 columns: as many equal columns as fit,
   * each at least this wide, a phone getting one. `GridCol` spans are
   * ignored in this mode — every item takes one column. For tiles that
   * are not cards (stats, links, logos); a set of cards is a `CardGrid`.
   */
  minItem?: GridItemSize;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/** A cell with a span of its own below 768px (`col-xs-N`, `col-sm-N`). */
const spansOnPhone = (item: Html) => /\bcol-(?:xs|sm)-\d/.test(render(item));

/**
 * A 12-column grid for composing a page: a main column beside an aside, a
 * row of stat tiles, a form beside its help (`GridCol` spans, one column
 * below 768px). `minItem` turns it into auto-fit tiles. A collection of
 * cards someone browses, selects or reorders is a `CardGrid` instead (its
 * own auto-fill columns, bulk selection and sorting).
 */
export function Grid(props: GridProps): Html {
  return html`
    <div ${classAttrs(
      "grid",
      props.attrs,
      props.phoneColumns === "2" && "grid--phone-2",
      props.phoneColumns === "2" && props.items.some(spansOnPhone) && "grid--phone-spans",
      props.gap && props.gap !== "md" && `grid--gap-${props.gap}`,
      props.minItem && `grid--fit grid--fit-${props.minItem}`,
    )}>${props.items}</div>
  `;
}

export type GridColProps = {
  /**
   * How many of the 12 columns the cell spans. A number applies from
   * 768px (`col-N`; below that every cell is full width, or two-up with
   * `phoneColumns`). An object sets a span per breakpoint, mobile first
   * (`col-xs-N` … `col-xxl-N`): `{ xs: 6, md: 4, xl: 3 }`.
   */
  span?: GridColSpan | GridColSpans;
  /** What the cell holds. */
  content: Html;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

const breakpoints: GridBreakpoint[] = ["xs", "sm", "md", "lg", "xl", "xxl"];

/** The `col-*` classes for a span, as `GridCol` renders them. */
export function gridColClasses(span: GridColProps["span"]): string | undefined {
  if (span === undefined) return undefined;
  if (typeof span === "number") return `col-${span}`;
  const classes = breakpoints.flatMap((bp) => span[bp] ? [`col-${bp}-${span[bp]}`] : []);
  return classes.length ? classes.join(" ") : undefined;
}

/** Wraps `content` with `col-*` span classes for direct placement inside a Grid. */
export function GridCol(props: GridColProps): Html {
  return html`
    <div ${classAttrs(gridColClasses(props.span), props.attrs)}>${props.content}</div>
  `;
}
