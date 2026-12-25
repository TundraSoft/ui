/** Usage examples for components/monthpicker — merged into examples/docs/usage.ts. */
import { FormField } from "../../../components/form-field/form-field.ts";
import { MonthPicker, YearPicker } from "../../../components/monthpicker/monthpicker.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/monthpicker": [
    {
      title: "A billing month",
      note:
        'Posts ISO `YYYY-MM` under `name`. Without the script the control is the native `<input type="month">` in the markup; `Input({ type: "month" })` renders this. Pass `today` from the request\'s clock (here it is fixed so the example renders the same every day).',
      render: () =>
        FormField({
          id: "billing",
          label: "Billing month",
          required: true,
          control: ({ describedBy }) =>
            MonthPicker({
              id: "billing",
              name: "billing",
              value: "2026-09",
              min: "2026-01",
              required: true,
              requiredMessage: "Pick a billing month.",
              describedBy,
              today: "2026-09",
            }),
        }),
    },
    {
      title: "A reporting period",
      note:
        "`range` posts `period` and `period_end`. Month names follow the page's language on their own (`Intl`, in the script); `labels` words the rest of the picker's text, and the names too (`months`, `monthsShort`) when the page's language is not what you want.",
      render: () =>
        MonthPicker({
          id: "period",
          name: "period",
          range: true,
          value: "2026-04",
          valueEnd: "2026-06",
          align: "end",
          today: "2026-09",
          labels: { start: "From", end: "To" },
        }),
    },
    {
      title: "A year",
      note: 'Posts `YYYY`. The no-script control is `<input type="number">` with the same `min` and `max`.',
      render: () => YearPicker({ id: "tax-year", name: "tax_year", value: 2025, min: 2015, max: 2026, today: 2026 }),
    },
  ],
};
