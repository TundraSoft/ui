import { type Html, html } from "@tundralibs/rapid/ui";
import { cx } from "../../shared/classnames.ts";
import { Icon, type IconName } from "../../shared/icons.ts";

/** An empty state's tone: `neutral` (nothing here yet) or `danger` (something failed — with a `code`). */
export type EmptyTone = "neutral" | "danger";

/** The heading level an empty state's title can take. */
export type EmptyHeadingLevel = 2 | 3 | 4 | 5 | 6;

export type EmptyProps = {
  title: string;
  /**
   * Render the title as `<h2>`…`<h6>` so heading navigation finds the empty
   * state and it sits in the page outline (pick the level under the
   * region's own heading). Without it the title is a `<span>`: an empty
   * state inside a list or a table is rarely a section of its own, and a
   * default heading would add one to every page that shows one.
   */
  headingLevel?: EmptyHeadingLevel;
  text?: string | Html;
  /** Between the text and the actions: a plan line, a note, a small list. */
  details?: Html;
  /** One of the library's icons by name, or your own markup (another icon set). */
  icon?: IconName | Html;
  actions?: Html;
  /** inline = inside a list/table region; page = a whole route. */
  variant?: "card" | "inline" | "page";
  /** @default "neutral" */
  tone?: EmptyTone;
  /** Request id / status, shown monospaced. Danger tone only. */
  code?: string;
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

  return html`<div class="${
    cx(
      "empty",
      inline && "empty--inline",
      props.variant === "page" && "empty--page",
      props.tone === "danger" && "empty--danger",
    )
  }">${
    props.icon
      ? html`<span class="empty__icon">${
        typeof props.icon === "string" ? Icon(props.icon, { size: inline ? 16 : 21 }) : props.icon
      }</span>`
      : ""
  }${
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
