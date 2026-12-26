import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";

/** The level of a row's heading (`<h2>` … `<h6>`). */
export type CollapsibleHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type CollapsibleProps = {
  /**
   * The row's own id, on its root: `#<id>` (or the id of anything inside
   * the row) in the address opens the row on arrival and on hashchange.
   * The panel is `<id>-panel`.
   */
  id: string;
  /** The trigger's text, set as a heading. */
  title: string | Html;
  /**
   * Beside the title, before the open/close mark: a count, a status
   * `Badge`, a short value ("3 filters"). Part of the trigger, so it is
   * read with the title.
   */
  meta?: string | Html;
  /** What the panel holds, shown while the row is open. */
  content: Html;
  /** Rendered open. @default false */
  open?: boolean;
  /**
   * Rows sharing a name are exclusive: opening one closes the others — the
   * native `<details name>`, so it holds without the script in a browser
   * that supports it. `Accordion` sets it to its own id.
   */
  name?: string;
  /**
   * The level of the title's heading, to fit the page's outline (an FAQ
   * under an `<h3>` section is `4`). The row keeps its own type size at
   * any level. @default 3
   */
  headingLevel?: CollapsibleHeadingLevel;
  /** Extra attributes on the root `<details>`; a `class` merges. */
  attrs?: Attrs;
};

/** `<hN class="collapsible__heading">`: fixed templates, never a level spliced into markup. */
function headingTag(level: CollapsibleHeadingLevel | undefined, title: string | Html): Html {
  switch (level) {
    case 2:
      return html`<h2 class="collapsible__heading">${title}</h2>`;
    case 4:
      return html`<h4 class="collapsible__heading">${title}</h4>`;
    case 5:
      return html`<h5 class="collapsible__heading">${title}</h5>`;
    case 6:
      return html`<h6 class="collapsible__heading">${title}</h6>`;
    default:
      return html`<h3 class="collapsible__heading">${title}</h3>`;
  }
}

/**
 * A disclosure row: a native `<details>` whose `<summary>` is the trigger,
 * so it opens and closes with no script at all. collapsible.js adds the
 * height animation, animated accordion exclusivity and hash deep links.
 */
export function Collapsible(props: CollapsibleProps): Html {
  return html`
    <details ${classAttrs(
      "collapsible",
      mergeAttrs(props.attrs, {
        id: props.id,
        name: props.name,
        open: props.open ? "" : undefined,
      }),
    )}>
      <summary class="collapsible__trigger">
        ${headingTag(props.headingLevel, props.title)}${props.meta
          ? html`<span class="collapsible__meta">${props.meta}</span>`
          : ""}<span class="collapsible__icon" aria-hidden="true">${Icon(
            "chevronDown",
            { size: 14 },
          )}</span>
      </summary>
      <div class="collapsible__panel" id="${props.id}-panel">
        <div class="collapsible__inner">${props.content}</div>
      </div>
    </details>
  `;
}

export type AccordionProps = {
  /** The accordion's id: the rows share it as their `name` (unless `multiple`), and their default ids start with it. */
  id: string;
  /** Each row's `id` (default `<accordion id>-<index>`) is its deep-link target. */
  items: Array<Omit<CollapsibleProps, "id" | "name" | "attrs" | "headingLevel"> & { id?: string }>;
  /**
   * Any number of rows open at once (filters, settings groups) instead of
   * one at a time: the rows share no `name`. @default false
   */
  multiple?: boolean;
  /** The level of every row's heading — see `CollapsibleProps.headingLevel`. @default 3 */
  headingLevel?: CollapsibleHeadingLevel;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Rows of which one is open at a time: `Collapsible`s sharing the
 * accordion's id as their `name`. With `multiple`, a stack of independent
 * rows drawn as one group.
 */
export function Accordion(props: AccordionProps): Html {
  const panels = props.items.map((item, index) =>
    Collapsible({
      ...item,
      id: item.id ?? `${props.id}-${index}`,
      name: props.multiple ? undefined : props.id,
      headingLevel: props.headingLevel,
    })
  );

  return html`
    <div ${classAttrs(
      "accordion",
      mergeAttrs(props.attrs, {
        id: props.id,
        "data-accordion-group": props.multiple ? undefined : "",
      }),
      props.multiple && "accordion--multiple",
    )}>${panels}</div>
  `;
}
