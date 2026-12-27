import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import type { HeadingLevel } from "../../shared/vocabulary.ts";
import { dialogHeading } from "../modal/modal.ts";

/** The text `Tour` prints of its own. */
export type TourLabels = {
  /** The button that ends the tour early. Default "Skip". */
  skip: string;
  /** The button to the previous step. Default "Back". */
  back: string;
  /** The button to the next step (tour.js writes it from `data-label-next`). Default "Next". */
  next: string;
  /** The same button on the last step (`data-label-done`). Default "Done". */
  done: string;
  /** The progress line; `{n}` and `{total}` are filled by tour.js (`data-label-progress`). Default "{n} of {total}". */
  progress: string;
  /** What the tour is called when `ariaLabel` is not given: read before each step's title. Default "Tour". */
  name: string;
};

/** English defaults of `TourLabels`. */
export const TOUR_LABELS: TourLabels = {
  skip: "Skip",
  back: "Back",
  next: "Next",
  done: "Done",
  progress: "{n} of {total}",
  name: "Tour",
};

/** Where the card sits relative to the step's target; flipped by the script when there is no room. */
export type TourPlacement = "top" | "bottom" | "start" | "end";

/** `load`: starts on page load (once, when `storageKey` says it has not been finished); `manual`: a `[data-tour-start]` starts it. */
export type TourStart = "load" | "manual";

export type TourStep = {
  /**
   * CSS selector of the element this step points at; none → the card is
   * centred. A step whose target is not on the page is passed over and not
   * counted in "2 of 5".
   */
  target?: string;
  /** The step's heading. */
  title: string | Html;
  /** The step's content, under the heading. */
  body: string | Html;
  /** The side of the target the card sits on, see {@link TourPlacement}. @default "bottom" */
  placement?: TourPlacement;
};

export type TourProps = {
  /** Required: `data-tour-start="#<id>"` on any element starts it. */
  id: string;
  /** The steps, in order. */
  steps: TourStep[];
  /** What the tour is called: read before each step's title. @default `labels.name` ("Tour") */
  ariaLabel?: string;
  /** The level of each step's heading. @default 3 */
  headingLevel?: HeadingLevel;
  /** What starts the tour, see {@link TourStart}. @default "manual" */
  startOn?: TourStart;
  /**
   * A `localStorage` key under which finishing (or skipping) is recorded,
   * so a `load` tour runs once per browser. Omit it and a `load` tour runs
   * on every visit.
   */
  storageKey?: string;
  /** Built-in text — the buttons, the progress line, the dialog's name; see `TourLabels`. */
  labels?: Partial<TourLabels>;
  /** Extra attributes on the root; a `class` merges. */
  attrs?: Attrs;
};

/**
 * A guided walk through a page: one card at a time, pointed at an element
 * through a spotlight cut from a page scrim. The steps are rendered up
 * front (hidden); tour.js shows one, scrolls its target into view,
 * places the card with shared/js/float.js, traps Tab inside it, moves on
 * with Next or →, back with Back or ←, ends with Done, Skip or Escape
 * (focus returns to what started it). It fires `tour:step` ({ index,
 * total, target }) on each step and `tour:done` ({ completed }) at the end.
 * A tour is script-only by nature: without JS nothing shows and the start
 * button does nothing.
 */
export function Tour(props: TourProps): Html {
  const id = props.id;
  const labels = resolveLabels(TOUR_LABELS, props.labels, {
    name: props.ariaLabel,
  });
  const root = classAttrs(
    "tour",
    mergeAttrs(props.attrs, {
      id,
      hidden: "",
      "data-tour": "",
      "data-tour-start-on": props.startOn ?? "manual",
      "data-tour-key": props.storageKey,
    }),
  );
  const steps = props.steps.map((step, i) =>
    html`
      <li ${classAttrs("tour__step", {
        "data-tour-step": "",
        "data-tour-target": step.target,
        "data-placement": step.placement ?? "bottom",
        hidden: "",
        id: `${id}-step-${i + 1}`,
      })}>
        ${dialogHeading(props.headingLevel ?? 3, "tour__title", `${id}-step-${i + 1}-title`, step.title)}
        <div class="tour__body" id="${id}-step-${i + 1}-body">${step.body}</div>
      </li>
    `
  );
  return html`
    <div ${root}>
      <div class="tour__scrim" data-tour-scrim></div>
      <div class="tour__spot" aria-hidden="true"></div>
      <div class="tour__card" id="${id}-card" role="dialog" aria-modal="true" aria-label="${labels.name}" tabindex="-1">
        <ol class="tour__steps">${steps}</ol>
        <div class="tour__footer">
          <span class="tour__progress" data-tour-progress${renderAttrs(
            labelAttrs({ progress: labels.progress }),
          )}></span>
          <div class="tour__actions">
            <button type="button" class="btn btn--ghost btn--sm" data-tour-skip>${labels.skip}</button>
            <button type="button" class="btn btn--outline btn--sm" data-tour-back>${labels.back}</button>
            <button type="button" class="btn btn--sm" data-tour-next${renderAttrs(
              labelAttrs({ next: labels.next, done: labels.done }),
            )}>${labels.next}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}
