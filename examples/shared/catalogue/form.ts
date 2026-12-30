/**
 * Cases for a form that follows its fields: a refused field in a closed row,
 * a stepper that submits, a panel that follows tokens and rows, and an input
 * that asks the server while someone types. Beside them, fields of several
 * lines: a Textarea's `rows` and an Editor's height.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { Accordion } from "../../../components/collapsible/collapsible.ts";
import { Combobox } from "../../../components/combobox/combobox.ts";
import { Editor } from "../../../components/editor/editor.ts";
import { FormActions, FormField } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { Input } from "../../../components/input/input.ts";
import { NumberInput } from "../../../components/number-input/number-input.ts";
import { Repeater } from "../../../components/repeater/repeater.ts";
import { Select } from "../../../components/select/select.ts";
import { Textarea } from "../../../components/textarea/textarea.ts";
import { renderAttrs } from "../../../shared/attrs.ts";
import { caseOf, type CatalogueCase } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

export function formCases(): CatalogueCase[] {
  return [
    caseOf(
      "validate, with fields in closed rows — a refused submit opens the row the first wrong field is in, then focuses it (#cat-form-rows)",
      Form({
        id: "cat-form-rows",
        action: "?rows",
        method: "get",
        validate: true,
        content: html`
          ${Accordion({
            id: "cat-form-rows-acc",
            items: [
              {
                title: "Workspace",
                open: true,
                content: FormField({
                  id: "cat-form-rows-name",
                  label: "Name",
                  required: true,
                  control: (a) => Input({ ...a, name: "name", value: "Acme" }),
                }),
              },
              {
                title: "Billing",
                content: FormField({
                  id: "cat-form-rows-plan",
                  label: "Plan",
                  required: true,
                  control: (a) =>
                    Select({
                      ...a,
                      name: "plan",
                      placeholder: "Pick a plan",
                      requiredMessage: "Pick a plan.",
                      options: [{ value: "team", label: "Team" }, { value: "business", label: "Business" }],
                    }),
                }),
              },
            ],
          })}${FormActions({ content: Button({ label: "Create workspace", type: "submit" }) })}
        `,
      }),
    ),
    caseOf(
      "autosubmit with a NumberInput — − and + submit once, when a run of presses has settled; a typed number waits for Enter (#cat-autosubmit-seats)",
      Form({
        id: "cat-autosubmit-seats",
        action: "?seats",
        method: "get",
        autosubmit: true,
        attrs: { "data-cat-autosubmit": "" },
        content: FormField({
          id: "cat-autosubmit-seats-n",
          label: "Seats",
          control: (a) => NumberInput({ ...a, name: "seats", value: 5, min: 1, max: 50, scrub: true }),
        }),
      }),
    ),
    caseOf(
      "data-show-when following tokens and rows — a tag field by its name, a Repeater by its count (#cat-show-picked)",
      Form({
        id: "cat-show-picked",
        action: "?save",
        method: "get",
        content: html`
          ${FormField({
            id: "cat-show-teams",
            label: "Teams",
            control: Combobox({
              id: "cat-show-teams",
              name: "teams",
              multi: true,
              options: [{ value: "design", label: "Design" }, { value: "ops", label: "Operations" }],
            }),
          })}<div id="cat-show-teams-note" data-show-when="[name=teams]">${FormField({
            id: "cat-show-teams-why",
            label: "Note to the teams",
            control: (a) => Input({ ...a, name: "note" }),
          })}</div>${Repeater({
            id: "cat-show-guests",
            name: "guests",
            label: "Guests",
            rows: [],
            row: (index) =>
              Input({ id: `guests-${index}-email`, name: `guests-${index}-email`, attrs: { "aria-label": "Email" } }),
          })}<div
            id="cat-show-guests-note" data-show-unless="[name=guests-count]" data-show-value="0">${FormField({
              id: "cat-show-guests-until",
              label: "Guests can stay until",
              control: (a) => Input({ ...a, name: "until", type: "date" }),
            })}</div>
        `,
      }),
    ),
  ];
}

/** What the address route answers, and the static page's stand-in for it. */
export const addressReply = (slug: string | Html, state: "empty" | "free" | "taken"): Html =>
  state === "empty"
    ? html`Type a name to see its address.`
    : html`acme.test/<strong>${slug}</strong> is ${state === "free" ? "free" : "taken"}.`;

export function inputCases(routes: DemoRoutes): CatalogueCase[] {
  const typed = html`<span data-demo-field="slug"></span>`;
  // `data-demo-query`: the stand-in fills the fields from the address it is asked for.
  const stand = { "data-demo-fragment": routes.address, "data-demo-query": "", "data-demo-delay": "100" };
  return [
    caseOf(
      "action / target — asks the server while someone types and shows the answer beside the field, in a live region (#cat-in-ask)",
      html`
        <div
          data-demo-runtime>${FormField({
            id: "cat-in-ask",
            label: "Page address",
            help: html`<span id="cat-in-ask-reply" aria-live="polite">${addressReply("", "empty")}</span>`,
            control: (a) =>
              Input({ ...a, name: "slug", autocomplete: "off", action: routes.address, target: "#cat-in-ask-reply" }),
          })}<template ${renderAttrs(stand)}>${addressReply(typed, "free")}</template><template ${renderAttrs({
            ...stand,
            "data-demo-match": "slug=",
          })}>${addressReply("", "empty")}</template><template ${renderAttrs({
            ...stand,
            "data-demo-match": "slug=admin",
          })}>${addressReply(typed, "taken")}</template></div>
      `,
    ),
  ];
}

export function textareaCases(): CatalogueCase[] {
  return [
    caseOf(
      "rows is the height — 3 rows, 12 rows (#cat-ta-rows-3, #cat-ta-rows-12)",
      html`
        <div class="stack stack--sm">${[3, 12].map((rows) =>
          Textarea({
            id: `cat-ta-rows-${rows}`,
            name: `rows-${rows}`,
            rows,
            value: `${rows} rows`,
            attrs: { "aria-label": `${rows} rows` },
          })
        )}</div>
      `,
    ),
  ];
}

export function editorCases(): CatalogueCase[] {
  return [
    caseOf(
      "--editor-max-height — the surface grows with its text up to it, then scrolls inside (#cat-ed-capped)",
      html`
        <div class="cat-ed-capped">${Editor({
          id: "cat-ed-capped",
          name: "terms",
          mode: "html",
          toolbar: "basic",
          ariaLabel: "Terms",
          value: Array.from({ length: 12 }, (_, i) => `<p>${i + 1}. Either side may end this with notice.</p>`)
            .join(""),
        })}</div>
      `,
    ),
  ];
}
