/** Usage examples for components/inline-edit — merged into examples/docs/usage.ts. */
import { InlineEdit } from "../../../components/inline-edit/inline-edit.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/inline-edit": [
    {
      title: "A project title that saves in place",
      note:
        "The component is a `<form method=post>`: with `data-action` / `data-target` / `data-swap` rAPId swaps the reply — this component re-rendered with the new `value`, or with `error` — into place. Without the runtime, or the script, the same form posts normally. It cannot sit inside another form.",
      render: () =>
        InlineEdit({
          id: "project-title",
          name: "title",
          value: "Apollo",
          ariaLabel: "Project title",
          size: "lg",
          required: true,
          maxLength: 60,
          action: "/projects/42/title",
          csrfToken: "…",
          attrs: { "data-action": "/projects/42/title", "data-target": "#project-title", "data-swap": "outer" },
        }),
    },
    {
      title: "A description that may be empty",
      note:
        '`placeholder` is the text shown while there is no value. `blur: "save"` submits a changed value when focus leaves; Ctrl/Cmd+Enter saves from the textarea, Escape restores.',
      render: () =>
        InlineEdit({
          id: "project-notes",
          name: "notes",
          label: "Description",
          multiline: true,
          placeholder: "Add a description",
          blur: "save",
          action: "/projects/42/notes",
        }),
    },
    {
      title: "The server rejected the value",
      note:
        "`error` renders the editor open with the message in the field's error slot; `savedValue` is what Cancel goes back to when `value` is the rejected submission.",
      render: () =>
        InlineEdit({
          id: "project-slug",
          name: "slug",
          ariaLabel: "Slug",
          value: "spring sale",
          savedValue: "spring-sale",
          error: "A slug cannot contain spaces.",
          action: "/projects/42/slug",
        }),
    },
    {
      title: "A field of a larger form",
      note:
        "`form: false` renders no form of its own — a bare field and buttons — so it is valid inside your `Form`, which posts it with everything else.",
      render: () =>
        InlineEdit({
          id: "display-name",
          name: "display-name",
          label: "Display name",
          value: "Ada Lovelace",
          required: true,
          form: false,
        }),
    },
  ],
};
