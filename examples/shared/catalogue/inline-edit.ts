/** Catalogue cases for components/inline-edit — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { DataTable } from "../../../components/data-table/data-table.ts";
import { FormActions } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { InlineEdit, type InlineEditBlur, type InlineEditSize } from "../../../components/inline-edit/inline-edit.ts";
import { Input } from "../../../components/input/input.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const sizes: InlineEditSize[] = ["sm", "md", "lg"];
const blurs: InlineEditBlur[] = ["save", "cancel", "keep"];

const sample: Record<InlineEditSize, { value: string; name: string }> = {
  sm: { value: "INV-2048", name: "Reference" },
  md: { value: "Northwind Traders", name: "Client" },
  lg: { value: "Quarterly report", name: "Title" },
};

const onBlur: Record<InlineEditBlur, string> = {
  save: "saves a changed value",
  cancel: "restores the value",
  keep: "leaves it open",
};

type Link = { id: string; name: string; target: string };
const links: Link[] = [
  { id: "l1", name: "Spring sale", target: "acme.com/spring" },
  { id: "l2", name: "Docs", target: "acme.com/docs" },
  { id: "l3", name: "Careers", target: "acme.com/jobs" },
];

export function entry(routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "inline-edit",
    cases: [
      caseOf(
        "size sm / md / lg — the text is a button; it opens the field with Save and Cancel (#cat-ie-sm, #cat-ie-md, #cat-ie-lg)",
        html`
          <div class="stack">${sizes.map((size) =>
            InlineEdit({
              id: `cat-ie-${size}`,
              csrfToken: routes.csrfToken,
              name: "title",
              value: sample[size].value,
              ariaLabel: sample[size].name,
              size,
              action: "?rename",
            })
          )}</div>
        `,
      ),
      caseOf(
        "placeholder — an empty value reads as an invitation (#cat-ie-empty)",
        InlineEdit({
          id: "cat-ie-empty",
          csrfToken: routes.csrfToken,
          name: "tagline",
          ariaLabel: "Tagline",
          placeholder: "Add a tagline",
          action: "?rename",
        }),
      ),
      caseOf(
        "multiline — a textarea; Enter adds a line, Ctrl/Cmd+Enter saves (#cat-ie-notes)",
        InlineEdit({
          id: "cat-ie-notes",
          csrfToken: routes.csrfToken,
          name: "notes",
          label: "Notes",
          multiline: true,
          rows: 3,
          value: "Ship the redesign on Friday.\nTell support the day before.",
          placeholder: "Add a note",
          action: "?rename",
        }),
      ),
      caseOf(
        "required, maxLength, inputAttrs — native constraints, reported in the error slot by form.js (#cat-ie-required)",
        InlineEdit({
          id: "cat-ie-required",
          csrfToken: routes.csrfToken,
          name: "handle",
          label: "Handle",
          value: "acme",
          required: true,
          requiredMessage: "A handle is required.",
          maxLength: 12,
          inputAttrs: { pattern: "[a-z0-9]+", "data-msg-pattern": "Lowercase letters and digits only." },
          action: "?rename",
        }),
      ),
      caseOf(
        "error from the server — renders open with the message; Cancel goes back to savedValue (#cat-ie-error)",
        InlineEdit({
          id: "cat-ie-error",
          csrfToken: routes.csrfToken,
          name: "slug",
          ariaLabel: "Slug",
          value: "spring sale",
          savedValue: "spring-sale",
          error: "A slug cannot contain spaces.",
          action: "?rename",
        }),
      ),
      ...blurs.map((blur) =>
        caseOf(
          `blur ${blur} — focus leaving the editor ${onBlur[blur]} (#cat-ie-blur-${blur})`,
          InlineEdit({
            id: `cat-ie-blur-${blur}`,
            csrfToken: routes.csrfToken,
            name: "label",
            ariaLabel: `Label, blur ${blur}`,
            value: "Draft",
            blur,
            action: "?rename",
          }),
        )
      ),
      caseOf(
        "icons, in table cells — Save and Cancel as icon buttons (#cat-ie-cells)",
        DataTable<Link>({
          id: "cat-ie-cells",
          rows: links,
          rowKey: (row) => row.id,
          columns: [
            {
              key: "name",
              label: "Name",
              render: (row) =>
                InlineEdit({
                  id: `cat-ie-cell-${row.id}`,
                  csrfToken: routes.csrfToken,
                  name: "name",
                  value: row.name,
                  ariaLabel: `Name of ${row.target}`,
                  size: "sm",
                  icons: true,
                  required: true,
                  action: `?rename=${row.id}`,
                }),
            },
            { key: "target", label: "Target", mono: true },
          ],
        }),
      ),
      caseOf(
        "rAPId attributes, csrfToken, labels — data-action / data-target / data-swap swap the reply in place; pending and failed follow the runtime's events (#cat-ie-rapid)",
        InlineEdit({
          id: "cat-ie-rapid",
          name: "project",
          label: "Project name",
          value: "Apollo",
          required: true,
          csrfToken: routes.csrfToken ?? "catalogue-token",
          action: "?rename",
          attrs: { "data-action": "?rename", "data-target": "#cat-ie-rapid", "data-swap": "outer" },
          labels: { edit: "Rename {label}", save: "Rename", cancel: "Keep", failed: "The name was not saved." },
        }),
      ),
      caseOf(
        "form: false — inside a form: a bare field and buttons, posted by the form around it (#cat-ie-inform in #cat-ie-form)",
        Form({
          id: "cat-ie-form",
          csrfToken: routes.csrfToken,
          action: "?profile",
          attrs: { class: "stack" },
          content: html`${
            Input({
              id: "cat-ie-form-email",
              name: "email",
              type: "email",
              value: "ada@example.com",
              attrs: { "aria-label": "Email" },
            })
          }${
            InlineEdit({
              id: "cat-ie-inform",
              name: "display-name",
              label: "Display name",
              value: "Ada Lovelace",
              required: true,
              form: false,
            })
          }${FormActions({ content: Button({ label: "Save profile", type: "submit" }) })}`,
        }),
      ),
      caseOf(
        "disabled — the value as text, nothing to open (#cat-ie-off)",
        InlineEdit({
          id: "cat-ie-off",
          csrfToken: routes.csrfToken,
          name: "plan",
          ariaLabel: "Plan",
          value: "Enterprise",
          disabled: true,
        }),
      ),
    ],
  };
}
