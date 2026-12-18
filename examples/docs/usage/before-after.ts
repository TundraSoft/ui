/** Usage examples for components/before-after — merged into examples/docs/usage.ts. */
import { html } from "@tundralibs/rapid/ui";
import { BeforeAfter } from "../../../components/before-after/before-after.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/before-after": [
    {
      title: "A photo before and after an edit",
      note:
        'Two images of the same size; the before one\'s size sets the box. Give each its own `alt`. Below the fold, `loading="lazy"` keeps both off the first load.',
      render: () =>
        BeforeAfter({
          id: "retouch",
          before:
            html`<img src="/img/kitchen-before.jpg" width="1200" height="800" alt="The kitchen before the renovation" loading="lazy">`,
          after:
            html`<img src="/img/kitchen-after.jpg" width="1200" height="800" alt="The kitchen after the renovation" loading="lazy">`,
        }),
    },
    {
      title: "Vertical, in a fixed shape, starting a third of the way down",
      render: () =>
        BeforeAfter({
          orientation: "vertical",
          ratio: "4x3",
          value: 33,
          beforeLabel: "Draft",
          afterLabel: "Final",
          before: html`<img src="/img/poster-draft.png" alt="The poster's first draft">`,
          after: html`<img src="/img/poster-final.png" alt="The finished poster">`,
        }),
    },
  ],
};
