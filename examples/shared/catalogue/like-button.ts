/** Catalogue cases for components/like-button — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { LikeButton, type LikeButtonEffect, type LikeButtonSize } from "../../../components/like-button/like-button.ts";
import { CsrfField } from "../../../components/form/form.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const effects: LikeButtonEffect[] = ["liquid", "pop", "burst"];
const sizes: LikeButtonSize[] = ["sm", "md", "lg"];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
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
        `size ${sizes.join(" / ")} (#cat-like-size-sm…)`,
        caseRow(...sizes.map((size) => LikeButton({ id: `cat-like-size-${size}`, size, count: 12, effect: "pop" }))),
      ),
      caseOf(
        "disabled — off and on (#cat-like-off, #cat-like-off-on)",
        caseRow(
          LikeButton({ id: "cat-like-off", count: 3, disabled: true }),
          LikeButton({ id: "cat-like-off-on", count: 4, pressed: true, disabled: true, effect: "pop" }),
        ),
      ),
      caseOf(
        "pressed · a submit button in a form (posts like=0 to unlike)",
        html`<form method="post" action="#" class="cluster">${CsrfField({ token: routes.csrfToken })}${
          LikeButton({ id: "cat-like-pressed", count: 9, pressed: true, shape: "heart" })
        }${LikeButton({ id: "cat-like-form", name: "like", count: 41 })}</form>`,
      ),
    ],
  };
}
