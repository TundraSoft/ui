import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { Icon } from "../../shared/icons.ts";
import { fillLabel, resolveLabels } from "../../shared/labels.ts";
import { Count } from "../badge/badge.ts";
import { InfoTip } from "../tooltip/tooltip.ts";

/**
 * What a table with more than two plans does where it cannot fit (below
 * 768px; below 992px from five plans): `switch` shows one plan column at
 * a time behind a row of plan tabs, `scroll` keeps every column and
 * scrolls sideways with the feature column pinned.
 */
export type CompareTableNarrow = "switch" | "scroll";

/** One column: a plan or a product. */
export type ComparePlan = {
  /** The column's title, and its tab in the phone switcher. */
  name: string;
  /** The price as shown — "$24", "Free", "Let's talk". */
  price?: string | Html;
  /** The line beside the price — "per seat / month". */
  period?: string;
  /** The call to action — a `Button({ href })`. */
  action?: Html;
  /** The plan to steer towards: its column is tinted, under a ribbon that says so. */
  recommended?: boolean;
  /** The ribbon's text on a recommended plan. @default labels.recommended */
  badge?: string;
};

/**
 * One cell: `true` is a tick, `false` a cross (each with its words for a
 * screen reader), a string is text — "5 seats", "Unlimited" — and `Html`
 * is rendered as it is.
 */
export type CompareValue = boolean | string | Html;

/** One row: a feature and what each plan gives for it. */
export type CompareFeature = {
  /** The row's header. */
  label: string;
  /** A sentence about the feature, in an `InfoTip` (a help button) beside the label. */
  hint?: string | Html;
  /** Makes the label a link — to the feature's own page. */
  href?: string;
  /** One value per plan, in the plans' order; a missing one is a cross. */
  values: CompareValue[];
};

/** Rows under one heading row. Without a `title` the rows carry no heading. */
export type CompareGroup = {
  /** The heading row over the group's features; without it the rows have none. */
  title?: string | Html;
  /** The group's rows, in order. */
  features: CompareFeature[];
  /**
   * Render the group folded, only its title showing (with `collapsible`; a
   * group without a `title` cannot fold). @default false
   */
  collapsed?: boolean;
};

/** The component's built-in text. */
export type CompareTableLabels = {
  /** The first column's header. @default "Features" */
  features: string;
  /** What a screen reader hears for a tick. @default "Included" */
  included: string;
  /** What a screen reader hears for a cross. @default "Not included" */
  excluded: string;
  /** The ribbon on a recommended plan. @default "Recommended" */
  recommended: string;
  /** The name of a plan's tab in the phone switcher; `{plan}` is the plan's name. @default "Show the {plan} plan" */
  show: string;
  /** The name of a feature's help button; `{feature}` is the feature's label. @default "About {feature}" */
  hint: string;
  /** `collapsible`: what a screen reader hears for a group's count; `{n}` is the number. @default "{n} features" */
  count: string;
  /** The same for a group of one row. @default "{n} feature" */
  countOne: string;
};

/** English defaults of {@link CompareTableLabels}. */
export const COMPARE_TABLE_LABELS: CompareTableLabels = {
  features: "Features",
  included: "Included",
  excluded: "Not included",
  recommended: "Recommended",
  show: "Show the {plan} plan",
  hint: "About {feature}",
  count: "{n} features",
  countOne: "{n} feature",
};

/** The heading level of the group titles, when they should be headings. */
export type CompareTableHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type CompareTableProps = {
  /**
   * Names the plan tabs' radio group and every hint (`<id>-plan-<n>`,
   * `<id>-hint-<group>-<row>`), and the groups that fold (`<id>-group-<n>`).
   */
  id: string;
  /** The table's accessible name (a visually hidden `<caption>`). */
  caption: string;
  /** The columns. The phone switcher handles up to six; a table of more scrolls sideways instead. */
  plans: ComparePlan[];
  /** The feature rows, in groups, each a `<tbody>`. */
  groups: CompareGroup[];
  /**
   * What a table of more than two plans does on a phone. `switch` is the
   * default on purpose: scrolled sideways, a phone shows the feature and
   * one and a bit plans, the reader loses the pinned plan header (an
   * overflow box captures `position: sticky`) and has to scrub to read a
   * row; the switcher keeps every row on one line and its plan tabs
   * pinned, so tapping a tab flips the same rows to another plan. Choose
   * `scroll` when every plan has to stay side by side — a spec sheet.
   * Two plans fit a phone as they are, so neither applies to them.
   * @default "switch"
   */
  narrow?: CompareTableNarrow;
  /** The plan the phone switcher starts on, from 0. @default the recommended plan, else the first */
  selected?: number;
  /**
   * Keep the plan header (and the phone's plan tabs) under the sticky
   * page header while the rows scroll: `--compare-table-sticky-top`,
   * `--scroll-padding-top` by default. @default true
   */
  stickyHeader?: boolean;
  /**
   * Make each group title a heading of this level too (inside its row
   * header cell), so a reader moving by headings finds the groups — one
   * below the title the table sits under. Without it a group title is a
   * row-group header only.
   */
  headingLevel?: CompareTableHeadingLevel;
  /**
   * Groups that fold: each group's title becomes a button that shows and
   * hides its rows, with the number of rows beside it. A group starts open
   * unless it says `collapsed`. For a table too long to read in one go. The
   * plan shown on a phone and the folded groups do not affect each other.
   * Needs the script: with scripting off, and on paper, every group is open.
   * Fires `compare-table:group` (`detail: { group, collapsed }`, `group`
   * counted from 0). @default false
   */
  collapsible?: boolean;
  /** Built-in text, any subset replaced (see {@link CompareTableLabels}). */
  labels?: Partial<CompareTableLabels>;
  /** Extra attributes on the root; a `class` merges, and `id` wins over `attrs.id`. */
  attrs?: Attrs;
};

function groupHeading(level: CompareTableHeadingLevel | undefined, title: string | Html): string | Html {
  if (level === 2) return html`<h2 class="compare-table__group-heading">${title}</h2>`;
  if (level === 3) return html`<h3 class="compare-table__group-heading">${title}</h3>`;
  if (level === 4) return html`<h4 class="compare-table__group-heading">${title}</h4>`;
  if (level === 5) return html`<h5 class="compare-table__group-heading">${title}</h5>`;
  if (level === 6) return html`<h6 class="compare-table__group-heading">${title}</h6>`;
  return title;
}

function mark(value: CompareValue | undefined, labels: CompareTableLabels): Html {
  if (value === true) {
    return html`<span class="compare-table__mark compare-table__mark--yes">${
      Icon("check", { size: 14 })
    }<span class="sr-only">${labels.included}</span></span>`;
  }
  if (value === false || value === undefined) {
    return html`<span class="compare-table__mark compare-table__mark--no">${
      Icon("x", { size: 14 })
    }<span class="sr-only">${labels.excluded}</span></span>`;
  }
  return html`<span class="compare-table__value">${value}</span>`;
}

/**
 * Plans or products against features, as a real `<table>`: plan columns
 * with a name, a price and a call to action (one of them recommended),
 * feature rows under group heading rows, and cells that are a tick, a
 * cross, text or markup. Column headers are `scope="col"`, feature labels
 * `scope="row"`, group headings `scope="rowgroup"` in a `<tbody>` each;
 * a tick and a cross differ by shape and carry words for a screen reader.
 *
 * The plan header stays under the sticky page header while the rows
 * scroll. Where more than two plans cannot fit, the table either shows
 * one plan at a time (`narrow: "switch"` — radios and sibling selectors,
 * no script) or scrolls sideways with the feature column pinned
 * (`narrow: "scroll"`). Neither needs a script; groups that fold
 * (`collapsible`) do, and are all open without it.
 */
export function CompareTable(props: CompareTableProps): Html {
  const labels = resolveLabels(COMPARE_TABLE_LABELS, props.labels);
  const plans = props.plans;
  const narrow = props.narrow ?? "switch";
  // Two plans fit as they are. The switcher's sibling selectors cover six
  // columns; anything wider scrolls, whatever was asked for.
  const switched = narrow === "switch" && plans.length > 2 && plans.length <= 6;
  const scrolls = plans.length > 2 && !switched;
  const recommended = plans.findIndex((p) => p.recommended);
  const selected = props.selected !== undefined && props.selected >= 0 && props.selected < plans.length
    ? props.selected
    : Math.max(recommended, 0);

  // The phone switcher: a radio and its tab per plan, siblings of the
  // table so `:checked ~` reaches the columns.
  const picks = switched && plans.map((p, i) => {
    const pickId = `${props.id}-plan-${i + 1}`;
    return html`
      <input class="compare-table__pick" type="radio" name="${props.id}-plan" id="${pickId}" value="${String(i + 1)}"
        aria-label="${fillLabel(labels.show, { plan: p.name })}" ${renderAttrs({
          checked: i === selected ? "" : undefined,
        })}><label class="compare-table__tab"
        for="${pickId}"><span class="compare-table__tab-label">${p.name}</span></label>
    `;
  });

  const head = plans.map((p, i) =>
    html`
      <th scope="col" class="${cx(
        "compare-table__plan",
        p.recommended && "compare-table__plan--recommended",
      )}" data-plan="${String(i + 1)}"
        abbr="${p.name}">${p.recommended &&
          html`<div class="compare-table__badge">${
            p.badge ?? labels.recommended
          }</div>`}<div class="compare-table__name">${p.name}</div>${(p.price !== undefined || p.period) &&
          html`<div class="compare-table__amount">${
            p.price !== undefined && html`<span class="compare-table__price">${p.price}</span>`
          }${p.period && html`<span class="compare-table__period">${p.period}</span>`}</div>`}${p.action &&
          html`<div class="compare-table__action">${p.action}</div>`}</th>
    `
  );

  const row = (f: CompareFeature, g: number, r: number) => {
    const tipId = `${props.id}-hint-${g + 1}-${r + 1}`;
    const label = f.href ? html`<a class="compare-table__link" href="${f.href}">${f.label}</a>` : f.label;
    const hint = f.hint && InfoTip({
      id: tipId,
      icon: Icon("help", { size: 15 }),
      ariaLabel: fillLabel(labels.hint, { feature: f.label }),
      buttonAttrs: { class: "compare-table__hint" },
      delay: 150,
      content: f.hint,
    });
    return html`
      <tr
        class="compare-table__row"><th scope="row" class="compare-table__feature"><span class="compare-table__label">${label}</span>${hint}</th>${plans
          .map((p, i) =>
            html`<td class="${
              cx("compare-table__cell", p.recommended && "compare-table__cell--recommended")
            }" data-plan="${String(i + 1)}">${mark(f.values[i], labels)}</td>`
          )}</tr>
    `;
  };

  // A group heading sits in the feature column, with an empty cell under
  // each plan: no colspan, so the row has exactly the columns every other
  // row has — the recommended column's tint runs through it, and the
  // phone switcher (which hides plan cells) never leaves a phantom column.
  //
  // `collapsible`: the title is a button, and the <tbody> it folds carries
  // `data-collapsed`, which the stylesheet reads.
  const folds = (group: CompareGroup) => props.collapsible === true && Boolean(group.title);
  const groupId = (g: number) => `${props.id}-group-${g + 1}`;
  const groupTitle = (group: CompareGroup, g: number): string | Html => {
    if (!folds(group)) return group.title ?? "";
    const n = group.features.length;
    const count = Count({
      value: html`<span aria-hidden="true">${String(n)}</span><span class="sr-only">${
        fillLabel(n === 1 ? labels.countOne : labels.count, { n })
      }</span>`,
      attrs: { class: "compare-table__group-count" },
    });
    const label = html`<span class="compare-table__group-label">${group.title} ${count}</span>`;
    return html`
      <button type="button" class="compare-table__group-toggle"
        ${renderAttrs({
          "aria-expanded": group.collapsed ? "false" : "true",
          "aria-controls": groupId(g),
          "data-compare-group-toggle": "",
        })}>${Icon("chevronDown", { size: 14 })}${label}</button>
    `;
  };
  const body = props.groups.map((group, g) =>
    html`<tbody${
      classAttrs(
        "compare-table__body",
        folds(group) ? { id: groupId(g), "data-collapsed": group.collapsed ? "" : undefined } : {},
      )
    }>${
      group.title &&
      html`
        <tr
          class="compare-table__group"><th scope="rowgroup" class="compare-table__group-title">${groupHeading(
            props.headingLevel,
            groupTitle(group, g),
          )}</th>${plans.map((p, i) =>
            html`<td class="${
              cx("compare-table__cell", p.recommended && "compare-table__cell--recommended")
            }" data-plan="${String(i + 1)}"></td>`
          )}</tr>
      `
    }${group.features.map((f, r) => row(f, g, r))}</tbody>`
  );

  const cls = cx(
    "compare-table",
    `compare-table--plans-${Math.min(plans.length, 6)}`,
    switched && "compare-table--switch",
    scrolls && "compare-table--scroll",
    plans.length > 4 && "compare-table--many",
    props.stickyHeader === false && "compare-table--static",
    props.collapsible && "compare-table--collapsible",
  );
  // A sideways-scrolling box is a region a keyboard can reach and scroll.
  const scrollAttrs = renderAttrs(
    scrolls ? { role: "region", "aria-label": props.caption, tabindex: "0" } : {},
  );
  return html`
    <div${classAttrs(
      cls,
      mergeAttrs(props.attrs, { id: props.id }),
    )}>${picks}<div class="compare-table__scroll"${scrollAttrs}>
        <table class="compare-table__table">
          <caption class="sr-only">${props.caption}</caption>
          <thead class="compare-table__head">
            <tr><th scope="col" class="compare-table__corner">${labels.features}</th>${head}</tr>
          </thead>
          ${body}
        </table>
      </div></div>
  `;
}
