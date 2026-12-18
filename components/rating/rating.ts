import { type Html, html } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs, renderAttrs } from "../../shared/attrs.ts";
import { Icon } from "../../shared/icons.ts";
import { resolveLabels } from "../../shared/labels.ts";
import { Liquid } from "../../shared/liquid.ts";

export type RatingSize = "sm" | "md" | "lg";

/**
 * How a pick fills the stars. `pop`: each newly filled star pops in, one
 * after another. `sweep`: the fill wipes across the row. `spark`: the
 * picked star pops and throws a ring of sparks. `liquid`: each star fills
 * with liquid poured from the top that sloshes and settles under a slow
 * wave — and a read-only liquid rating shows fractions (4.3 is a third
 * of a fifth star). None of them run on the server-rendered state, only
 * on a pick (rating.js), and none under reduced motion.
 */
export type RatingEffect = "pop" | "sweep" | "spark" | "liquid";

/** What each step of a `Rating` is drawn as. */
export type RatingShape = "star" | "heart";

/** The text `Rating` prints of its own. */
export type RatingLabels = {
  /** Accessible name and tooltip of each star; `{n}` and `{max}` are filled. Default "{n} of {max} stars". */
  star: string;
  /** A name per star, first star first, over `star` ("Poor", "Fair", "Good" …). */
  stars?: string[];
  /** Accessible name of a read-only rating; `{label}`, `{value}` and `{max}` are filled. Default "{label}: {value} out of {max}". */
  value: string;
  /** The group's accessible name when neither `ariaLabel` nor `label` is given. Default "Rating". */
  name: string;
};

/** English defaults of `RatingLabels`. */
export const RATING_LABELS: RatingLabels = {
  star: "{n} of {max} stars",
  value: "{label}: {value} out of {max}",
  name: "Rating",
};

/** Fill the `{name}` placeholders of a label. */
const fill = (text: string, values: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : match));

export type RatingProps = {
  id: string;
  /** Field name; the picked star submits as its number. */
  name?: string;
  /** Current value, 0–`max`; a half (4.5) shows as a half star when `readOnly`. */
  value?: number;
  /** @default 5 */
  max?: number;
  /** Display only: no inputs, a `role="img"` with the value as its name. */
  readOnly?: boolean;
  size?: RatingSize;
  /** The group's accessible name ("Your rating", "Average rating"). @default `labels.name` ("Rating") */
  ariaLabel?: string;
  /** Built-in text; see `RatingLabels` (`stars`: one accessible name per star). */
  labels?: Partial<RatingLabels>;
  /** How a pick fills the stars; see `RatingEffect`. Without it a pick simply fills. */
  effect?: RatingEffect;
  /** @default "star" — a heart also takes the danger colour. */
  shape?: RatingShape;
  /** Clicking the picked star again clears the rating (rating.js). */
  clearable?: boolean;
  disabled?: boolean;
  /** A star must be picked: every radio carries `required`, so the browser or `Form({ validate })` reports none. */
  required?: boolean;
  /** Text shown when `required` fails, instead of the browser's wording. */
  requiredMessage?: string;
  /** Paint the error state (a server-side `RapidFormError` for this field). */
  invalid?: boolean;
  /** Id of the text that describes the group (a `FormField`'s help or error) → `aria-describedby`. */
  describedBy?: string;
  attrs?: Attrs;
};

/**
 * Stars. Interactive, it is a real radiogroup — visually hidden radios,
 * star labels, arrows move the pick like any radio group — and the fill
 * is pure CSS (the stars sit reversed in the DOM so the sibling
 * combinator can colour "every star up to the picked one"). Read-only, it
 * is an image with the value as its name, halves included. Nothing here
 * needs the script.
 */
export function Rating(props: RatingProps): Html {
  const l = resolveLabels(RATING_LABELS, props.labels, { name: props.ariaLabel });
  const max = props.max ?? 5;
  const size = props.size ?? "md";
  const value = Math.max(0, Math.min(max, props.value ?? 0));
  const shape = props.shape ?? "star";
  const effect = props.effect;
  const px = size === "sm" ? 14 : size === "lg" ? 28 : 20;
  const icon = () => Icon(shape, { size: px });
  const star = (cls: string, liquidId?: string, fraction = 0) =>
    effect === "liquid" && liquidId
      ? html`<span class="${cls} rating__star--liquid" aria-hidden="true">${
        Liquid({ id: liquidId, shape, fraction })
      }</span>`
      : effect === "sweep"
      ? html`<span class="${cls}" aria-hidden="true">${icon()}<span class="rating__sweep">${icon()}</span></span>`
      : html`<span class="${cls}" aria-hidden="true">${icon()}</span>`;
  const rootClasses = [
    `rating--${size}`,
    shape === "heart" && "rating--heart",
    effect && `rating--${effect}`,
  ];

  if (props.readOnly) {
    const stars = Array.from({ length: max }, (_, i) => {
      const n = i + 1;
      if (effect === "liquid") {
        const fraction = Math.max(0, Math.min(1, value - i));
        const kind = fraction >= 1
          ? "rating__star rating__star--full"
          : fraction > 0
          ? "rating__star rating__star--part"
          : "rating__star";
        return star(kind, `${props.id}-r${n}`, fraction);
      }
      const kind = value >= n
        ? "rating__star rating__star--full"
        : value >= n - 0.5
        ? "rating__star rating__star--half"
        : "rating__star";
      return kind.includes("--half")
        ? html`<span class="${kind}" aria-hidden="true">${icon()}<span class="rating__half">${icon()}</span></span>`
        : html`<span class="${kind}" aria-hidden="true">${icon()}</span>`;
    });
    return html`<span${
      classAttrs(
        "rating rating--readonly",
        mergeAttrs(props.attrs, {
          id: props.id,
          role: "img",
          "aria-label": fill(l.value, { label: l.name, value, max }),
        }),
        ...rootClasses,
      )
    }>${stars}</span>`;
  }

  // Reversed order: the last star in the DOM is star 1, so `input:checked ~ label`
  // (later siblings) are the stars *below* the pick — the ones that fill.
  const items = Array.from({ length: max }, (_, i) => max - i).map((n) => {
    const inputId = `${props.id}-${n}`;
    const name = l.stars?.[n - 1] ?? fill(l.star, { n, max });
    return html`
      <input type="radio" class="rating__input sr-only" id="${inputId}" ${renderAttrs({
        name: props.name,
        value: String(n),
        checked: value === n ? "" : undefined,
        disabled: props.disabled ? "" : undefined,
        required: props.required ? "" : undefined,
        "data-msg-required": props.required ? props.requiredMessage : undefined,
      })}><label class="rating__label"
        for="${inputId}" title="${name}"><span class="sr-only">${name}</span>${star(
          "rating__star",
          inputId,
          value >= n ? 1 : 0,
        )}</label>
    `;
  });

  return html`<fieldset${
    classAttrs(
      "rating",
      mergeAttrs(props.attrs, {
        id: props.id,
        role: "radiogroup",
        "aria-label": l.name,
        "data-rating": "",
        "data-rating-clearable": props.clearable ? "" : undefined,
        "data-rating-value": String(value),
        disabled: props.disabled ? "" : undefined,
        "aria-invalid": props.invalid ? "true" : undefined,
        "aria-describedby": props.describedBy,
        "aria-required": props.required ? "true" : undefined,
      }),
      ...rootClasses,
      props.disabled && "rating--disabled",
      props.invalid && "rating--invalid",
    )
  }><legend class="sr-only">${l.name}</legend>${items}</fieldset>`;
}
