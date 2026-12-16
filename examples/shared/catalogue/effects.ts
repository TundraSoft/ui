/** Catalogue cases for components/effects — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { effectAttrs, SwipeRow } from "../../../components/effects/effects.ts";
import { FloatingInput, Input } from "../../../components/input/input.ts";
import { Toast } from "../../../components/toast/toast.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  // Static pages have no server: a stand-in runtime answers `?fx-save` from
  // its template and `?fx-save-fails` (no template) with a rapid:error. The
  // app sends the same buttons to its toast route and to a route it lacks.
  const inert = routes.toast === "#";
  const saveOk = inert ? "?fx-save" : routes.toast;
  const saveFails = inert ? "?fx-save-fails" : `${routes.toast}/missing`;
  const swap = { "data-target": "#toast-region", "data-swap": "append" };
  return {
    name: "effects",
    cases: [
      caseOf(
        "ripple — a press spreads from the pointer (#cat-fx-ripple)",
        caseRow(
          Button({ label: "Primary", attrs: { id: "cat-fx-ripple", ...effectAttrs({ ripple: true }) } }),
          Button({ label: "Outline", variant: "outline", attrs: effectAttrs({ ripple: true }) }),
          Button({ label: "Danger", variant: "danger", attrs: effectAttrs({ ripple: true }) }),
        ),
      ),
      caseOf(
        "magnetic — leans towards a nearby pointer (#cat-fx-magnetic)",
        Button({
          label: "Get started",
          variant: "accent",
          attrs: { id: "cat-fx-magnetic", ...effectAttrs({ magnetic: true }) },
        }),
      ),
      caseOf(
        "burst — confetti on every click (#cat-fx-burst)",
        Button({
          label: "Celebrate",
          variant: "outline",
          attrs: { id: "cat-fx-burst", ...effectAttrs({ burst: "click" }) },
        }),
      ),
      caseOf(
        "burst on success — confetti only when the save it starts comes back and is swapped in (#cat-fx-burst-ok, #cat-fx-burst-fail)",
        html`<div data-demo-runtime>${
          caseRow(
            Button({
              label: "Save",
              attrs: { id: "cat-fx-burst-ok", "data-action": saveOk, ...swap, ...effectAttrs({ burst: true }) },
            }),
            Button({
              label: "Save (fails)",
              variant: "outline",
              attrs: { id: "cat-fx-burst-fail", "data-action": saveFails, ...swap, ...effectAttrs({ burst: true }) },
            }),
          )
        }${
          inert
            ? html`<template data-demo-fragment="${saveOk}" data-demo-delay="600">${
              Toast({ variant: "success", body: "Saved.", meta: "just now", dismissible: true })
            }</template>`
            : ""
        }</div>`,
      ),
      caseOf(
        "tilt — a card that leans with the pointer and catches the light (#cat-fx-tilt)",
        html`<div class="cat-room">${
          Card({
            attrs: { id: "cat-fx-tilt", ...effectAttrs({ tilt: true }) },
            title: "Pro",
            body: "$24 / month",
          })
        }</div>`,
      ),
      caseOf(
        "spotlight — a glow follows the pointer across a group of cards (#cat-fx-spotlight)",
        html`<div class="grid grid--3" id="cat-fx-spotlight" ${renderAttrs(effectAttrs({ spotlight: true }))}>${
          ["Fast", "Private", "Open"].map((title) => Card({ title, body: "Hover across the row." }))
        }</div>`,
      ),
      caseOf(
        "focus glide — one focus ring that glides between fields, floating labels included, red on an invalid one (#cat-fx-glide)",
        html`<form class="stack stack--sm" id="cat-fx-glide" ${renderAttrs(effectAttrs({ focusGlide: true }))}>${
          Input({ id: "cat-fx-glide-1", name: "first", placeholder: "First" })
        }${Input({ id: "cat-fx-glide-2", name: "second", placeholder: "Second", invalid: true })}${
          FloatingInput({ id: "cat-fx-glide-3", name: "company", label: "Company" })
        }</form>`,
      ),
      caseOf(
        "SwipeRow — any row, dismissed by a sideways drag, a hover ×, or Delete; tag li (in a list) / div (on its own) (#cat-fx-swipe)",
        html`<div class="stack stack--sm"><ul class="stack stack--sm" id="cat-fx-swipe">${
          ["Draft saved", "Link expired", "Domain verified"].map((title, i) =>
            SwipeRow({
              id: `cat-fx-swipe-${i}`,
              item: title,
              content: Card({ title, body: "Swipe me away.", attrs: { class: "card--flat" } }),
            })
          )
        }</ul>${
          SwipeRow({
            tag: "div",
            item: "Tip",
            content: html`<p class="cat-swatch">A lone row: a div, not a list item.</p>`,
          })
        }</div>`,
      ),
      caseOf(
        "morph — a shared name lets a swap grow one element into the next (#cat-fx-morph)",
        Card({
          attrs: { id: "cat-fx-morph", ...effectAttrs({ morph: "plan-pro" }) },
          title: "Pro",
          body: "Open it to grow into its page.",
        }),
      ),
    ],
  };
}
