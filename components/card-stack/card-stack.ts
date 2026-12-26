import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { fillLabel, labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Button } from "../button/button.ts";
import { CsrfField } from "../form/form.ts";

/** The text `CardStack` prints of its own. */
export type CardStackLabels = {
  /** The keep button and the stamp a card shows while it is dragged right. @default "Keep" */
  keep: string;
  /** The skip button and the stamp shown while it is dragged left. @default "Skip" */
  skip: string;
  /** Announced after a keep; `{label}` is the card's label. @default "Kept {label}." */
  kept: string;
  /** Announced after a skip. @default "Skipped {label}." */
  skipped: string;
  /** The deck's place; `{n}` and `{total}` are numbers. @default "Card {n} of {total}" */
  position: string;
  /** Shown and announced once every card is decided. @default "All done" */
  done: string;
  /** Describes the deck's keys to a screen reader. @default "Right arrow keeps, left arrow skips." */
  hint: string;
};

/** English defaults of `CardStackLabels`. */
export const CARD_STACK_LABELS: CardStackLabels = {
  keep: "Keep",
  skip: "Skip",
  kept: "Kept {label}.",
  skipped: "Skipped {label}.",
  position: "Card {n} of {total}",
  done: "All done",
  hint: "Right arrow keeps, left arrow skips.",
};

/** The two answers a card can get, posted as `choice`. */
export type CardStackChoice = "keep" | "skip";

export type CardStackCard = {
  /** Posted as `card` with the choice; also the card's id suffix (`<stack id>-card-<id>`). */
  id: string;
  /** The card's body. */
  content: Html;
  /** Plain text the announcements name the card by. @default the card's first heading, else "Card n" */
  label?: string;
};

export type CardStackProps = {
  /** The root's id, and the base of the deck's inner ids (`<id>-label`, `<id>-result`, `<id>-card-<card id>`). */
  id: string;
  /** Visible name of the deck: "Review expiring links". */
  label: string;
  /** The cards in deck order, the first on top; without any the deck shows as done. */
  cards: CardStackCard[];
  /**
   * Where each card's choice posts: every card holds a small POST form with
   * Skip and Keep submit buttons (`name="choice" value="skip|keep"`), the
   * card id (`name="card"`) and the CSRF field. The form carries rAPId's
   * `data-action`, so with the runtime a swipe or a button posts in place;
   * without it the page posts and the server answers with the deck minus
   * that card (PRG). Without an action the buttons are plain buttons and
   * the page answers the `card-stack:choose` event.
   */
  action?: string;
  /**
   * The region each post's reply replaces (`data-target`).
   * @default `#<id>-result`, a polite line under the deck
   */
  target?: string;
  /** How the reply replaces the target (`data-swap`). */
  swap?: "outer" | "append" | "prepend";
  /**
   * With `action`: the CSRF token each card's form posts as a hidden field, for
   * a post without the runtime's header.
   */
  csrfToken?: string;
  /** The name of the hidden field that carries `csrfToken`. @default "_csrf" */
  csrfField?: string;
  /** Shown with "All done" once every card is decided: a "Start over" link, a summary. */
  reset?: Html;
  /** Built-in text; see `CardStackLabels`. */
  labels?: Partial<CardStackLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A deck of cards to decide one at a time — keep or skip — by dragging the
 * top card sideways (it turns as it goes and a KEEP or SKIP stamp fades
 * in; past a third of its width, or on a flick, it flies off and the next
 * card rises from the fan), by its Skip / Keep buttons, or with ←/→ on the
 * focused deck. Each answer is announced with the next card's place.
 *
 * Plain HTML first: without JS the deck is a list of cards, each with its
 * own small POST form (never a form inside a form — so a `CardStack`
 * must not sit inside another form). With JS a swipe clicks the matching
 * submit button, so the post is the same whichever way the choice was
 * made; a cancelable `card-stack:choose` event (`detail: { card, choice,
 * element }`) comes first, and cancelling it keeps the card.
 */
export function CardStack(props: CardStackProps): Html {
  const l = resolveLabels(CARD_STACK_LABELS, props.labels);
  const id = props.id;
  const total = props.cards.length;
  const target = props.target ?? `#${id}-result`;
  const root = mergeAttrs(props.attrs, {
    id,
    role: "region",
    "aria-labelledby": `${id}-label`,
    "data-card-stack": "",
    ...labelAttrs({
      kept: l.kept,
      skipped: l.skipped,
      position: l.position,
      done: l.done,
    }),
  });
  const posted = (choice: CardStackChoice): Attrs => props.action ? { name: "choice", value: choice } : {};
  const choices = (card: CardStackCard): Html => {
    const skip = Button({
      label: l.skip,
      variant: "outline",
      size: "sm",
      type: props.action ? "submit" : "button",
      attrs: { ...posted("skip"), "data-card-stack-choice": "skip" },
    });
    const keep = Button({
      label: l.keep,
      variant: "primary",
      size: "sm",
      type: props.action ? "submit" : "button",
      attrs: { ...posted("keep"), "data-card-stack-choice": "keep" },
    });
    const both = html`${skip}${keep}`;
    if (!props.action) return html`<div class="card-stack__choices js-only">${both}</div>`;
    return html`<form ${
      classAttrs("card-stack__choices", {
        method: "post",
        action: props.action,
        "data-action": props.action,
        "data-target": target,
        "data-swap": props.swap,
      })
    }>${
      CsrfField({ token: props.csrfToken, name: props.csrfField })
    }<input type="hidden" name="card" value="${card.id}">${both}</form>`;
  };
  const cards = props.cards.map((card) =>
    html`
      <li
        ${classAttrs("card-stack__card", {
          id: `${id}-card-${card.id}`,
          "data-card-stack-card": card.id,
          "data-card-stack-label": card.label,
        })}><span class="card-stack__stamp card-stack__stamp--keep" aria-hidden="true">${l
          .keep}</span><span class="card-stack__stamp card-stack__stamp--skip" aria-hidden="true">${l
          .skip}</span><div class="card-stack__body">${card.content}</div>${choices(card)}</li>
    `
  );
  const position = total ? fillLabel(l.position, { n: 1, total }) : l.done;
  return html`
    <section
      ${classAttrs(
        "card-stack",
        root,
        !total && "card-stack--done",
      )}><div class="card-stack__head"><p class="card-stack__label" id="${id}-label">${props
        .label}</p><p class="card-stack__position" id="${id}-position">${position}</p></div><div class="card-stack__deck" data-card-stack-deck><ol class="card-stack__cards">${cards}</ol><div ${classAttrs(
          "card-stack__done",
          { hidden: total ? "" : undefined, "data-card-stack-done": "" },
        )}><p class="card-stack__done-text">${l.done}</p>${props.reset ??
        ""}</div></div><p class="sr-only" id="${id}-hint">${l
        .hint}</p>${props.action &&
          props.target === undefined
        ? html`<div class="card-stack__result" id="${id}-result" aria-live="polite"></div>`
        : ""}</section>
  `;
}
