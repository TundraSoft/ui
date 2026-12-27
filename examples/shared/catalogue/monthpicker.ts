/** Catalogue cases for components/monthpicker — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FormActions, FormField } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { MonthPicker, YearPicker } from "../../../components/monthpicker/monthpicker.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

/** Every case names the current month itself: a picker that read the clock would render differently each month. */
const today = "2026-09";

const french = {
  placeholder: "Choisir un mois",
  panel: "Mois",
  previous: "Année précédente",
  next: "Année suivante",
  months: [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
  ],
  monthsShort: ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."],
};

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "monthpicker",
    cases: [
      caseOf(
        "MonthPicker — a month, closed (#cat-mp-1); empty with min/max, March 2026 to June 2027 (#cat-mp-bounds)",
        caseRow(
          MonthPicker({ id: "cat-mp-1", name: "m1", value: "2026-09", today }),
          MonthPicker({ id: "cat-mp-bounds", name: "m2", min: "2026-03", max: "2027-06", today }),
        ),
      ),
      caseOf(
        "MonthPicker size sm, clearable (#cat-mp-sm); YearPicker size lg, clearable (#cat-yp-lg)",
        caseRow(
          MonthPicker({ id: "cat-mp-sm", name: "msm", value: "2026-09", size: "sm", clearable: true, today }),
          YearPicker({ id: "cat-yp-lg", name: "ylg", value: 2026, size: "lg", clearable: true, today: 2026 }),
        ),
      ),
      caseOf(
        "MonthPicker — range, inline, open (#cat-mp-range): the first pick is the start, the next one the end",
        MonthPicker({
          id: "cat-mp-range",
          name: "span",
          range: true,
          inline: true,
          open: true,
          value: "2026-03",
          valueEnd: "2026-06",
          today,
        }),
      ),
      caseOf(
        "required, in a validated form (#cat-mp-req, #cat-yp-req) — Save with nothing picked shows each message on its picker; a pick clears it",
        Form({
          id: "cat-mp-form",
          csrfToken: routes.csrfToken,
          action: "#",
          validate: true,
          content: html`
            ${FormField({
              id: "cat-mp-req",
              label: "Billing month",
              required: true,
              help: "The month the invoice covers.",
              control: ({ describedBy }) =>
                MonthPicker({
                  id: "cat-mp-req",
                  name: "billing",
                  required: true,
                  requiredMessage: "Pick a billing month.",
                  min: "2026-01",
                  describedBy,
                  today,
                }),
            })}${FormField({
              id: "cat-yp-req",
              label: "Tax year",
              required: true,
              control: ({ describedBy }) =>
                YearPicker({
                  id: "cat-yp-req",
                  name: "tax_year",
                  required: true,
                  requiredMessage: "Pick a tax year.",
                  max: 2026,
                  describedBy,
                  today: 2026,
                }),
            })}${FormActions({ content: Button({ label: "Save", type: "submit" }) })}
          `,
        }),
      ),
      caseOf(
        "required range in a plain form (#cat-mp-req-range) — the browser's own check is shown on the picker, and a start without an end is not an answer",
        html`
          <form id="cat-mp-plain" action="#" method="get">${FormField({
            id: "cat-mp-req-range",
            label: "Reporting period",
            required: true,
            control: MonthPicker({
              id: "cat-mp-req-range",
              name: "period",
              range: true,
              required: true,
              requiredMessage: "Pick the months the report covers.",
              messages: { incomplete: "Pick the last month too." },
              today,
            }),
          })}${FormActions({ content: Button({ label: "Run report", type: "submit" }) })}</form>
        `,
      ),
      caseOf(
        "invalid — a server-side error for the field; disabled; align end with an accessible name (a toolbar filter)",
        caseRow(
          FormField({
            id: "cat-mp-invalid",
            label: "Start month",
            error: "That month is closed.",
            control: ({ describedBy }) =>
              MonthPicker({
                id: "cat-mp-invalid",
                name: "starts",
                value: "2026-05",
                invalid: true,
                describedBy,
                today,
              }),
          }),
          MonthPicker({ id: "cat-mp-disabled", name: "locked", value: "2026-08", disabled: true, today }),
          MonthPicker({ id: "cat-mp-end", name: "filter", align: "end", ariaLabel: "Statement month", today }),
        ),
      ),
      caseOf(
        "labels — French names set on the template (the script keeps them), inline and open (#cat-mp-fr)",
        MonthPicker({
          id: "cat-mp-fr",
          name: "mois",
          inline: true,
          open: true,
          value: "2026-08",
          today,
          labels: french,
        }),
      ),
      caseOf(
        "right to left (#cat-mp-rtl): the grid runs from the right, and the arrow keys follow it",
        html`
          <div dir="rtl">${MonthPicker({
            id: "cat-mp-rtl",
            name: "rtl",
            inline: true,
            open: true,
            value: "2026-02",
            today,
          })}</div>
        `,
      ),
      caseOf(
        "YearPicker — a year, closed (#cat-yp-1); inline and open with min/max, 2020 to 2030 (#cat-yp-inline)",
        caseRow(
          YearPicker({ id: "cat-yp-1", name: "y1", value: 2026, today: 2026 }),
          YearPicker({
            id: "cat-yp-inline",
            name: "y2",
            inline: true,
            open: true,
            min: 2020,
            max: 2030,
            today: 2026,
          }),
        ),
      ),
      caseOf(
        "YearPicker — invalid, disabled, and its own wording (labels)",
        caseRow(
          FormField({
            id: "cat-yp-invalid",
            label: "Graduation year",
            error: "That is in the future.",
            control: ({ describedBy }) =>
              YearPicker({ id: "cat-yp-invalid", name: "grad", value: 2031, invalid: true, describedBy, today: 2026 }),
          }),
          YearPicker({ id: "cat-yp-disabled", name: "fixed", value: 2024, disabled: true, today: 2026 }),
          YearPicker({
            id: "cat-yp-labels",
            name: "vintage",
            today: 2026,
            labels: { placeholder: "Any vintage", panel: "Vintages", previous: "Earlier", next: "Later" },
          }),
        ),
      ),
    ],
  };
}
