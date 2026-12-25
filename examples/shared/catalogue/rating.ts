/** Catalogue cases for components/rating — see examples/shared/catalogue.ts. */
import { Rating, type RatingEffect, type RatingSize } from "../../../components/rating/rating.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const sizes: RatingSize[] = ["sm", "md", "lg"];
const effects: RatingEffect[] = ["pop", "sweep", "spark", "liquid"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "rating",
    cases: [
      ...sizes.map((size) =>
        caseOf(
          `size ${size} · interactive, value 3`,
          Rating({ id: `cat-rating-${size}`, name: `rating-${size}`, ariaLabel: "Your rating", value: 3, size }),
        )
      ),
      caseOf(
        "required (#cat-rating-req) and invalid from the server (#cat-rating-invalid)",
        caseRow(
          Rating({
            id: "cat-rating-req",
            name: "rating-req",
            ariaLabel: "Rate your stay",
            required: true,
            requiredMessage: "Pick a rating.",
          }),
          Rating({ id: "cat-rating-invalid", name: "rating-invalid", ariaLabel: "Rate the room", invalid: true }),
        ),
      ),
      caseOf(
        "clearable · click the picked star again",
        Rating({ id: "cat-rating-clear", name: "rating-clear", ariaLabel: "Your rating", value: 4, clearable: true }),
      ),
      caseOf(
        "custom labels · max 3",
        Rating({
          id: "cat-rating-labels",
          name: "rating-labels",
          ariaLabel: "How was it?",
          max: 3,
          labels: { stars: ["Poor", "Fine", "Great"] },
        }),
      ),
      ...effects.map((effect) =>
        caseOf(
          `effect ${effect} · pick a star (#cat-rating-${effect})`,
          caseRow(
            Rating({
              id: `cat-rating-${effect}`,
              name: `rating-${effect}`,
              ariaLabel: `Rating, ${effect}`,
              value: 2,
              effect,
            }),
            Rating({
              id: `cat-rating-${effect}-heart`,
              name: `rating-${effect}-heart`,
              ariaLabel: `Hearts, ${effect}`,
              value: 3,
              effect,
              shape: "heart",
            }),
          ),
        )
      ),
      caseOf(
        "shape heart · read-only 3.5; liquid read-only shows fractions (4.3, 2.6)",
        caseRow(
          Rating({ id: "cat-rating-ro-heart", ariaLabel: "Loved", value: 3.5, readonly: true, shape: "heart" }),
          Rating({
            id: "cat-rating-ro-liquid",
            ariaLabel: "Average rating",
            value: 4.3,
            readonly: true,
            effect: "liquid",
            size: "lg",
          }),
          Rating({
            id: "cat-rating-ro-liquid-heart",
            ariaLabel: "Loved",
            value: 2.6,
            readonly: true,
            effect: "liquid",
            shape: "heart",
          }),
        ),
      ),
      caseOf("disabled", Rating({ id: "cat-rating-disabled", ariaLabel: "Your rating", value: 2, disabled: true })),
      caseOf(
        "read-only · 4.5, 2, 0 of 5 (shape star)",
        caseRow(
          Rating({ id: "cat-rating-ro-45", ariaLabel: "Average rating", value: 4.5, readonly: true, shape: "star" }),
          Rating({ id: "cat-rating-ro-2", ariaLabel: "Average rating", value: 2, readonly: true, size: "sm" }),
          Rating({ id: "cat-rating-ro-0", ariaLabel: "Average rating", value: 0, readonly: true, size: "lg" }),
        ),
      ),
    ],
  };
}
