/** Usage examples for components/activity-heatmap — merged into examples/docs/usage.ts. */
import { ActivityHeatmap } from "../../../components/activity-heatmap/activity-heatmap.ts";
import type { UsageExample } from "../usage.ts";

export const usage: Record<string, UsageExample[]> = {
  "components/activity-heatmap": [
    {
      title: "A year of contributions",
      note:
        "The counts come from your data, one entry per day with activity; missing days count as zero. `end` is the last day shown: pass it from the request, never from the template's own clock, so the page is the same for everyone that day.",
      render: () =>
        ActivityHeatmap({
          id: "contributions",
          title: "Contributions in the last year",
          end: "2026-12-18",
          days: [
            { date: "2026-12-14", count: 3 },
            { date: "2026-12-15", count: 9 },
            { date: "2026-12-17", count: 1 },
            { date: "2026-12-18", count: 14 },
          ],
          idle: "Hover or focus a day for its count",
        }),
    },
    {
      title: "Weeks starting on Sunday, your own levels and words",
      render: () =>
        ActivityHeatmap({
          id: "deploys",
          title: "Deploys",
          end: "2026-12-18",
          weeks: 12,
          weekStart: "sunday",
          levels: [1, 3, 6, 10],
          days: [{ date: "2026-12-16", count: 4 }, { date: "2026-12-18", count: 11 }],
          labels: {
            day: "{count} deploys on {date}",
            dayOne: "{count} deploy on {date}",
            dayNone: "No deploys on {date}",
          },
        }),
    },
    {
      title: "The hours of a week",
      note:
        "Pass `hours` instead of `days` for a row per weekday and a column per hour. Count in the reader's time zone: the component draws the hours as they come. `labels.hours` holds the 24 names of an hour, here with am and pm.",
      render: () =>
        ActivityHeatmap({
          id: "clicks-by-hour",
          title: "Clicks by hour",
          hours: [
            { weekday: 1, hour: 9, count: 12 },
            { weekday: 1, hour: 14, count: 41 },
            { weekday: 5, hour: 17, count: 1 },
            { weekday: 7, hour: 20, count: 6 },
          ],
          labels: {
            hour: "{count} clicks on {weekday} at {time}",
            hourOne: "{count} click on {weekday} at {time}",
            hourNone: "No clicks on {weekday} at {time}",
            summary: "{count} clicks",
            hours: Array.from({ length: 24 }, (_, h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`),
          },
        }),
    },
  ],
};
