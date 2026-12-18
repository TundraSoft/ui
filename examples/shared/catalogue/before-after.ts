/** Catalogue cases for components/before-after — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { BeforeAfter, type BeforeAfterOrientation } from "../../../components/before-after/before-after.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** A landscape drawn twice: flat and grey ("before"), graded and warm ("after"). */
const scene = (graded: boolean, label: string) => {
  const c = graded
    ? { sky: "#f4a261", glow: "#ffe8b0", sun: "#fff3c4", far: "#5b6f8f", near: "#2f4560", ground: "#1d2a3a" }
    : { sky: "#b9b9b9", glow: "#d0d0d0", sun: "#e6e6e6", far: "#8c8c8c", near: "#6b6b6b", ground: "#545454" };
  return html`
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}">
      <rect width="400" height="250" fill="${c.sky}" />
      <rect y="120" width="400" height="130" fill="${c.glow}" />
      <circle cx="290" cy="92" r="34" fill="${c.sun}" />
      <polygon points="0,190 70,110 130,170 190,96 260,180 320,130 400,190 400,250 0,250" fill="${c.far}" />
      <polygon points="0,215 90,160 170,210 250,150 330,205 400,175 400,250 0,250" fill="${c.near}" />
      <rect y="222" width="400" height="28" fill="${c.ground}" />
    </svg>
  `;
};

const photo = (seed: string, grey: boolean, alt: string) =>
  html`
    <img src="https://picsum.photos/seed/${seed}/800/500${grey
      ? "?grayscale"
      : ""}" width="800" height="500" alt="${alt}"
      loading="lazy" decoding="async">
  `;

const orientations: BeforeAfterOrientation[] = ["horizontal", "vertical"];

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "before-after",
    cases: [
      caseOf(
        "drag anywhere on the picture, or Tab to it and use the arrow keys, Page Up/Down, Home/End (#cat-ba-scene)",
        BeforeAfter({
          id: "cat-ba-scene",
          ratio: "16x9",
          before: scene(false, "The landscape before grading: flat and grey"),
          after: scene(true, "The landscape after grading: warm and clear"),
        }),
      ),
      caseOf(
        "photographs, no ratio — the before image's own size sets the box; it starts at 30% (#cat-ba-photo)",
        BeforeAfter({
          id: "cat-ba-photo",
          value: 30,
          before: photo("ba-harbour", true, "The harbour photo in black and white"),
          after: photo("ba-harbour", false, "The harbour photo in colour"),
          beforeLabel: "Black and white",
          afterLabel: "Colour",
        }),
      ),
      ...orientations.map((orientation) =>
        caseOf(
          `orientation ${orientation} · ratio 4x3 · value 65 (#cat-ba-${orientation})`,
          html`<div class="cat-narrow">${
            BeforeAfter({
              id: `cat-ba-${orientation}`,
              orientation,
              ratio: "4x3",
              value: 65,
              before: scene(false, "Before: flat and grey"),
              after: scene(true, "After: warm and clear"),
              ariaLabel: `Compare the landscape, ${orientation}`,
            })
          }</div>`,
        )
      ),
    ],
  };
}
