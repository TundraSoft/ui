import { type Html, html, render } from "@tundralibs/rapid/ui";
import { type Attrs, classAttrs, mergeAttrs } from "../../shared/attrs.ts";
import { cx } from "../../shared/classnames.ts";
import { labelAttrs, resolveLabels } from "../../shared/labels.ts";
import { Rating } from "../rating/rating.ts";

/** The text `Testimonial` prints of its own. */
export type TestimonialLabels = {
  /**
   * Accessible name of the star rating; `{value}` and `{max}` are filled
   * (`{value}` exactly as given: 4.6 reads "4.6"). Default "{value} out of {max} stars".
   */
  rating: string;
  /**
   * The opening mark of a text quote (testimonial.css reads it). A quote
   * of paragraphs takes the page language's own marks (`quotes: auto`).
   * Default "“".
   */
  openQuote: string;
  /** The quote's closing mark. Default "”". */
  closeQuote: string;
  /** The link's text when `href` is set without a `source`. Default "Source". */
  source: string;
};

/** English defaults of `TestimonialLabels`. */
export const TESTIMONIAL_LABELS: TestimonialLabels = {
  rating: "{value} out of {max} stars",
  openQuote: "“",
  closeQuote: "”",
  source: "Source",
};

/** A bordered card, a plain quote on the page ground, or one large pull quote. */
export type TestimonialVariant = "card" | "plain" | "large";

export type TestimonialProps = {
  /**
   * Its id; the rating's derives from it (`<id>-rating`). Give one when a
   * page shows two testimonials by the same name with fractional ratings.
   */
  id?: string;
  /** Text, or block markup (`<p>`s) — the marks hang on its first and last paragraph. */
  quote: string | Html;
  /** Who said it, under the quote; without `id` the rating's id is made from it. */
  name: string;
  /** Title and company — "CTO, Northwind". */
  role?: string;
  /** An `Avatar(...)`. */
  avatar?: Html;
  /** The customer's logo (an `<img>` or an inline SVG), shown at the top. */
  logo?: Html;
  /**
   * 0–5, drawn as a read-only `Rating` — a fraction drawn and read as it
   * is (4.6 fills six tenths of the fifth star and reads "4.6 out of 5").
   */
  rating?: number;
  /** Where the quote was published — "G2", "Trustpilot". A link with `href`, plain text without. */
  source?: string;
  /** The page the quote was published on. */
  href?: string;
  /** When it was said, as shown — "March 2026". */
  date?: string;
  /** How the quote is drawn (see {@link TestimonialVariant}). @default "card" */
  variant?: TestimonialVariant;
  /** Built-in text; see `TestimonialLabels`. */
  labels?: Partial<TestimonialLabels>;
  /** Extra attributes on the `<figure>`; a `class` merges. */
  attrs?: Attrs;
};

/** Whether a quote is block markup (paragraphs), which hangs its marks on its first and last block. */
const blocks = (quote: string | Html): boolean =>
  typeof quote !== "string" && /^<(?:p|div|ul|ol|blockquote)[\s>]/i.test(render(quote).trim());

/** A deterministic id for a rating whose testimonial has none (liquid fills need one). */
const slug = (text: string): string => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "t";

function stars(value: number, id: string, l: TestimonialLabels): Html {
  const v = Math.max(0, Math.min(5, value));
  // A whole or half star is drawn by the plain read-only Rating; any other
  // fraction by its liquid fill, which draws tenths exactly.
  const exact = Number.isInteger(v * 2);
  return Rating({
    id,
    value: v,
    readonly: true,
    size: "sm",
    effect: exact ? undefined : "liquid",
    labels: { value: l.rating },
    attrs: { class: "testimonial__rating" },
  });
}

/** One customer's words, with who said them — and where, when `source` or `href` says. */
export function Testimonial(props: TestimonialProps): Html {
  const l = resolveLabels(TESTIMONIAL_LABELS, props.labels);
  const variant = props.variant ?? "card";
  const ratingId = props.id ? `${props.id}-rating` : `testimonial-${slug(props.name)}-rating`;
  const sourceText = props.source ?? (props.href ? l.source : undefined);
  const source = sourceText &&
    (props.href
      ? html`<a class="testimonial__source" href="${props.href}">${sourceText}</a>`
      : html`<span class="testimonial__source">${sourceText}</span>`);
  const meta = (source || props.date) &&
    html`<span class="testimonial__meta">${source || ""}${source && props.date ? " · " : ""}${
      props.date && html`<span class="testimonial__date">${props.date}</span>`
    }</span>`;
  const quoteAttrs = classAttrs(
    "testimonial__quote",
    labelAttrs({ openQuote: l.openQuote, closeQuote: l.closeQuote }),
    blocks(props.quote) && "testimonial__quote--blocks",
  );
  return html`
    <figure${classAttrs(
      cx("testimonial", `testimonial--${variant}`),
      mergeAttrs(props.attrs, { id: props.id }),
    )}>${props
      .logo &&
      html`<div class="testimonial__logo">${props.logo}</div>`}${props.rating !== undefined &&
      stars(props.rating, ratingId, l)}<blockquote${quoteAttrs}>${props.quote}</blockquote><figcaption
        class="testimonial__by">${props.avatar && html`<span class="testimonial__avatar">${props.avatar}</span>`}<span
          class="testimonial__who"><span class="testimonial__name">${props.name}</span>${props.role &&
            html`<span class="testimonial__role">${props.role}</span>`}${meta}</span></figcaption></figure>
  `;
}

/** Testimonials per row: one on a phone, two from 576px, `columns` from 992px. */
export type TestimonialGridColumns = "2" | "3";

export type TestimonialGridProps = {
  /** The testimonials, in order; each is a `card` unless it sets `variant`. */
  items: TestimonialProps[];
  /** How many sit side by side from 992px up (one on a phone, two from 576px). @default "3" */
  columns?: TestimonialGridColumns;
  /** Built-in text of every item (an item's own `labels` win); see `TestimonialLabels`. */
  labels?: Partial<TestimonialLabels>;
  /** Extra attributes on the grid; a `class` merges. */
  attrs?: Attrs;
};

/** Several testimonials in columns (one on a phone). */
export function TestimonialGrid(props: TestimonialGridProps): Html {
  return html`
    <div${classAttrs(cx("testimonial-grid", `testimonial-grid--${props.columns ?? "3"}`), props.attrs)}>${props.items
      .map(
        (item) => Testimonial({ variant: "card", ...item, labels: { ...props.labels, ...item.labels } }),
      )}</div>
  `;
}
