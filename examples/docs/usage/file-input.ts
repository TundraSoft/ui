/** Usage examples for components/file-input — merged into examples/docs/usage.ts. */
import { FileInput } from "../../../components/file-input/file-input.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/file-input": [
    {
      title: "An attachment with a type and a size limit",
      note:
        "`accept` and `maxSize` are checked in the page after a pick and reported by `Form({ validate })`; the server checks again, and rAPId refuses every upload until the app declares `uploads.allowedExtensions`.",
      render: () =>
        FormField({
          id: "contract",
          label: "Signed contract",
          help: "A PDF, 5 MB at most.",
          control: (a) =>
            FileInput({
              id: a.id,
              name: "contract",
              accept: ".pdf",
              maxSize: 5 * 1024 * 1024,
              required: true,
              describedBy: a.describedBy,
            }),
        }),
    },
    {
      title: "A profile picture that is already set",
      note:
        "`value` only describes the stored file. Remove posts `avatar-remove=1`; a new pick posts the file under `avatar`. The preview is an object URL, so a Content-Security-Policy needs `img-src blob:`.",
      render: () =>
        FileInput({
          id: "avatar",
          name: "avatar",
          accept: "image/*",
          preview: "avatar",
          ariaLabel: "Profile picture",
          value: { name: "amara.png", url: "/uploads/amara.png" },
          labels: { choose: "Upload" },
        }),
    },
  ],
};
