/** Catalogue cases for components/file-input — see examples/shared/catalogue.ts. */
import { html } from "@tundralibs/rapid/ui";
import { Button } from "../../../components/button/button.ts";
import { FileInput, type FileInputPreview, type FileInputSize } from "../../../components/file-input/file-input.ts";
import { FormActions, FormField } from "../../../components/form-field/form-field.ts";
import { Form } from "../../../components/form/form.ts";
import { caseOf, caseRow, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const sizes: FileInputSize[] = ["sm", "md", "lg"];
const previews: FileInputPreview[] = ["image", "avatar"];

/** A stand-in for a picture the server already holds: no request, the same on every run. */
const portrait = `data:image/svg+xml,${
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#8e4419"/>' +
      '<circle cx="32" cy="26" r="12" fill="#fdfcfb"/><path d="M10 64a22 22 0 0 1 44 0z" fill="#fdfcfb"/></svg>',
  )
}`;

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "file-input",
    cases: [
      caseOf(
        "sizes sm / md / lg — the native input under a face (#cat-fi-md)",
        caseRow(
          ...sizes.map((size) =>
            html`
              <div class="cat-col">${FileInput({
                id: `cat-fi-${size}`,
                name: `file-${size}`,
                size,
                ariaLabel: `Attachment (${size})`,
              })}</div>
            `
          ),
        ),
      ),
      caseOf(
        "multiple, accept, maxSize — several files read as a count; a wrong type or a file over 50 KB is refused (#cat-fi-docs)",
        html`
          <div class="cat-col">${FormField({
            id: "cat-fi-docs",
            label: "Supporting documents",
            help: "PDF or text, 50 KB each at most.",
            control: (a) =>
              FileInput({
                id: a.id,
                name: "docs",
                multiple: true,
                accept: ".pdf,.txt",
                maxSize: 50 * 1024,
                describedBy: a.describedBy,
                labels: { choose: "Choose files", files: "{n} files" },
              }),
          })}</div>
        `,
      ),
      ...previews.map((preview) =>
        caseOf(
          `preview ${preview} — the picked picture, from an object URL (#cat-fi-${preview})`,
          html`
            <div class="cat-col">${FormField({
              id: `cat-fi-${preview}`,
              label: preview === "avatar" ? "Profile picture" : "Cover image",
              control: FileInput({
                id: `cat-fi-${preview}`,
                name: `picture-${preview}`,
                accept: "image/*",
                preview,
                labels: preview === "avatar" ? { choose: "Upload" } : { choose: "Choose image" },
              }),
            })}</div>
          `,
        )
      ),
      caseOf(
        "value — a file the server holds: shown, never posted back; Remove posts <name>-remove (#cat-fi-stored, #cat-fi-stored-avatar)",
        caseRow(
          html`
            <div class="cat-col">${FormField({
              id: "cat-fi-stored",
              label: "Contract",
              control: FileInput({
                id: "cat-fi-stored",
                name: "contract",
                accept: ".pdf",
                required: true,
                value: { name: "contract-2026.pdf" },
              }),
            })}</div>
          `,
          html`
            <div class="cat-col">${FormField({
              id: "cat-fi-stored-avatar",
              label: "Profile picture",
              control: FileInput({
                id: "cat-fi-stored-avatar",
                name: "avatar",
                accept: "image/*",
                preview: "avatar",
                value: { name: "amara.png", url: portrait },
              }),
            })}</div>
          `,
        ),
      ),
      caseOf(
        "capture — a phone opens the back camera; invalid; disabled",
        caseRow(
          html`
            <div class="cat-col">${FileInput({
              id: "cat-fi-camera",
              name: "receipt",
              accept: "image/*",
              capture: "environment",
              ariaLabel: "Photo of the receipt",
              labels: { choose: "Take a photo" },
            })}</div>
          `,
          html`
            <div class="cat-col">${FormField({
              id: "cat-fi-invalid",
              label: "Invalid",
              error: "The scan could not be read.",
              control: (a) => FileInput({ id: a.id, name: "scan", invalid: true, describedBy: a.describedBy }),
            })}</div>
          `,
          html`
            <div class="cat-col">${FileInput({
              id: "cat-fi-disabled",
              name: "locked",
              disabled: true,
              ariaLabel: "Disabled",
              value: { name: "locked.pdf" },
            })}</div>
          `,
        ),
      ),
      caseOf(
        "required, in a validated form — missing, wrong type and too large are reported in the field (#cat-fi-form)",
        Form({
          id: "cat-fi-form",
          action: "?file",
          method: "get",
          validate: true,
          content: html`
            ${FormField({
              id: "cat-fi-req",
              label: "Signed form",
              required: true,
              help: "A PDF, 10 KB at most.",
              control: (a) =>
                FileInput({
                  id: a.id,
                  name: "signed",
                  accept: ".pdf",
                  maxSize: 10 * 1024,
                  required: true,
                  describedBy: a.describedBy,
                  labels: { tooLarge: "{name} is {size}; the limit is {max}.", wrongType: "{name} is not a PDF." },
                }),
            })}${FormActions({ content: Button({ label: "Send", type: "submit" }) })}
          `,
        }),
      ),
    ],
  };
}
