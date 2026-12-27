import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { iconOf } from "../../shared/icons.ts";
import type { HeadingLevel, IconSlot } from "../../shared/vocabulary.ts";

/** Where it stands: a card of its own, a line inside a list or table, or a whole route. */
export type EmptyVariant = "card" | "inline" | "page";

/**
 * An empty state's tone: `neutral` (nothing here yet) or `danger`
 * (something failed, with a `code`). There is no other reason for a region
 * to be empty, so the kit's other tones are left out.
 */
export type EmptyTone = "neutral" | "danger";

/** The heading level an empty state's title can take. */
export type EmptyHeadingLevel = HeadingLevel;

export type EmptyProps = {
  /** The root's id. */
  id?: string;
  /** Names what is missing. */
  title: string;
  /**
   * Render the title as `<h2>`…`<h6>` so heading navigation finds the empty
   * state and it sits in the page outline (pick the level under the
   * region's own heading). Without it the title is a `<span>`: an empty
   * state inside a list or a table is rarely a section of its own, and a
   * default heading would add one to every page that shows one.
   */
  headingLevel?: EmptyHeadingLevel;
  /** The explanation under the title. */
  text?: string | Html;
  /** Between the text and the actions: a plan line, a note, a small list. */
  details?: Html;
  /** One of the library's icons by name, or your own markup (another icon set). */
  icon?: IconSlot;
  /** The buttons or links that put it right, after the text. */
  actions?: Html;
  /**
   * `card` is a bordered panel, `inline` a compact one for inside a list or
   * table, `page` a tall one without a border for a route with nothing to show.
   * @default "card"
   */
  variant?: EmptyVariant;
  /** `danger` colours the border and icon for something that failed. @default "neutral" */
  tone?: EmptyTone;
  /** A request id or a status, shown monospaced under the text; most useful with the `danger` tone. */
  code?: string;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * Every empty state names what is missing and offers the action that
 * fixes it. An icon alone is not an empty state.
 */
export function Empty(props: EmptyProps): Html {
  const inline = props.variant === "inline";
  const heading = props.headingLevel !== undefined;
  const body = html`${titleTag(props.headingLevel, props.title)}${
    props.text ? html`<span class="empty__text">${props.text}</span>` : ""
  }${props.details ? html`<span class="empty__details">${props.details}</span>` : ""}${
    props.code ? html`<span class="empty__code">${props.code}</span>` : ""
  }`;

  return html`<div${
    classAttrs(
      "empty",
      mergeAttrs(props.attrs, { id: props.id }),
      inline && "empty--inline",
      props.variant === "page" && "empty--page",
      props.tone === "danger" && "empty--danger",
    )
  }>${props.icon ? html`<span class="empty__icon">${iconOf(props.icon, inline ? 16 : 21)}</span>` : ""}${
    inline
      ? heading ? html`<div class="empty__body">${body}</div>` : html`<span class="empty__body">${body}</span>`
      : body
  }${props.actions ? html`<span class="empty__actions">${props.actions}</span>` : ""}</div>`;
}

/** The title: a `<span>`, or the heading the level names (fixed templates, never a level spliced into markup). */
function titleTag(level: EmptyHeadingLevel | undefined, title: string): Html {
  switch (level) {
    case 2:
      return html`<h2 class="empty__title">${title}</h2>`;
    case 3:
      return html`<h3 class="empty__title">${title}</h3>`;
    case 4:
      return html`<h4 class="empty__title">${title}</h4>`;
    case 5:
      return html`<h5 class="empty__title">${title}</h5>`;
    case 6:
      return html`<h6 class="empty__title">${title}</h6>`;
    default:
      return html`<span class="empty__title">${title}</span>`;
  }
}
