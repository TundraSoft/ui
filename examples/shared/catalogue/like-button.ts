/** Catalogue cases for components/like-button — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { LikeButton, type LikeButtonEffect } from "../../../components/like-button/like-button.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const effects: LikeButtonEffect[] = ["liquid", "pop", "burst"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "like-button",
    cases: [
      ...effects.map((effect) =>
        caseOf(
          `effect ${effect} · heart and star (#cat-like-${effect})`,
          caseRow(
            LikeButton({ id: `cat-like-${effect}`, count: 128, effect }),
            LikeButton({
              id: `cat-like-${effect}-star`,
              effect,
              shape: "star",
              showLabel: true,
              labels: { like: "Save" },
            }),
          ),
        )
      ),
      caseOf(
        "pressed · a submit button in a form (posts like=0 to unlike)",
        html`<form method="post" action="#" class="cluster">${
          LikeButton({ id: "cat-like-pressed", count: 9, pressed: true, shape: "heart" })
        }${LikeButton({ id: "cat-like-form", name: "like", count: 41 })}</form>`,
      ),
    ],
  };
}
