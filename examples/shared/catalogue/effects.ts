/** Catalogue cases for components/effects — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Card } from "../../../components/card/card.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { effectAttrs, SwipeRow } from "../../../components/effects/effects.ts";
import { FloatingInput, Input } from "../../../components/input/input.ts";
import { Toast } from "../../../components/toast/toast.ts";
import { Icon } from "../../../shared/icons.ts";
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
        "SwipeRow actions — drag a row sideways (finger or mouse) to uncover its buttons: Pin on the start side, Archive and Delete on the end; a long swipe past half the row runs the outer one (fullSwipe); ←/→ on a focused row, Tab into a button, Escape or a click elsewhere closes it (#cat-fx-actions)",
        html`<div data-demo-runtime><ul class="stack stack--sm" id="cat-fx-actions">${
          ["Invoice from Northwind", "Your export is ready", "Weekly digest"].map((title, i) =>
            SwipeRow({
              id: `cat-fx-act-${i}`,
              content: Card({ title, body: "Swipe either way.", attrs: { class: "card--flat" } }),
              fullSwipe: true,
              actions: {
                start: [{ label: "Pin", icon: Icon("star", { size: 16 }), tone: "accent" }],
                end: [
                  { label: "Archive", icon: Icon("download", { size: 16 }), tone: "warning" },
                  {
                    label: "Delete",
                    icon: Icon("trash", { size: 16 }),
                    tone: "danger",
                    action: inert ? "?fx-delete" : `${routes.toast}/missing`,
                    attrs: effectAttrs({ fold: true }),
                  },
                ],
              },
            })
          )
        }</ul>${inert ? html`<template data-demo-fragment="?fx-delete" data-demo-delay="400"></template>` : ""}</div>`,
      ),
      caseOf(
        "fold — delete collapse: the row folds away as soon as its delete leaves, and comes back (with a shake) when the delete fails (#cat-fx-fold)",
        html`<div data-demo-runtime><ul class="stack stack--sm" id="cat-fx-fold">${
          [["Draft — Q3 plan", "?fx-delete"], ["Old API key", "?fx-delete"], [
            "Locked file (delete fails)",
            "?fx-delete-fails",
          ]]
            .map(([label, action], i) =>
              html`
                <li id="cat-fx-fold-${String(i)}"
                  class="cat-fold-row"><span>${label}</span><form method="post" ${renderAttrs({
                    action: inert ? action : `${routes.toast}/missing`,
                    "data-action": inert ? action : `${routes.toast}/missing`,
                    "data-target": `#cat-fx-fold-${i}`,
                    "data-swap": "outer",
                    ...effectAttrs({ fold: true }),
                  })}>${Button({ label: "Delete", size: "sm", variant: "ghost", type: "submit" })}</form></li>
              `
            )
        }</ul>${inert ? html`<template data-demo-fragment="?fx-delete" data-demo-delay="400"></template>` : ""}</div>`,
      ),
      caseOf(
        'decode — the heading scrambles and settles left to right when it scrolls into view; "hover" plays it again on pointer entry (#cat-fx-decode)',
        html`
          <div class="stack stack--sm"
            id="cat-fx-decode"><h3 class="m-0" ${renderAttrs(
              effectAttrs({ decode: "hover" }),
            )}>Ship faster with fewer meetings</h3><p class="m-0 text-muted" ${renderAttrs(
              effectAttrs({ decode: true }),
            )}>Status: all systems operational</p>${Button({
              label: "Replay",
              size: "sm",
              variant: "outline",
              attrs: { "data-demo-call": "uiEffects.decode", "data-demo-target": "#cat-fx-decode [data-decode]" },
            })}</div>
        `,
      ),
      caseOf(
        'theme wipe — data-theme-transition="wipe" on a theme toggle: the new palette grows as a circle from the button (#cat-fx-wipe)',
        Button({
          label: "Switch theme",
          variant: "outline",
          attrs: { id: "cat-fx-wipe", "data-theme-toggle": "", "data-theme-transition": "wipe" },
        }),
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
