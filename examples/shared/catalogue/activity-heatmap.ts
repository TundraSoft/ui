/** Catalogue cases for components/activity-heatmap — see examples/shared/catalogue.ts. */
import {
  type ActivityDay,
  ActivityHeatmap,
  type ActivityHour,
} from "../../../components/activity-heatmap/activity-heatmap.ts";
import { caseOf, type CatalogueEntryInput, type CatalogueState } from "../catalogue.ts";
import type { DemoRoutes } from "../data.ts";

const DAY = 86_400_000;

/**
 * `count` days of made-up activity ending on `end`, the same every build
 * (a seeded generator, no clock): quieter weekends, a few busy days.
 */
export const activityDays = (end: string, count: number, seed = 7, scale = 14): ActivityDay[] => {
  const last = Date.parse(`${end}T00:00:00Z`);
  let state = seed;
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, (_, i) => {
    const date = new Date(last - (count - 1 - i) * DAY);
    const weekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
    const r = rand();
    const busy = weekend ? 0.35 : 1;
    const value = r < 0.28 * (2 - busy) ? 0 : Math.round(rand() * scale * busy + (r > 0.93 ? scale : 0));
    return { date: date.toISOString().slice(0, 10), count: value };
  });
};

/**
 * A week of made-up clicks by the hour, the same every build: office hours busy with a dip at lunch, evenings lighter,
 * nights nearly quiet. `sunday` is the number Sunday goes by: 7, or 0 as `Date#getDay()` has it.
 */
export const activityHours = (sunday: 0 | 7 = 7, seed = 5, scale = 60): ActivityHour[] => {
  let state = seed;
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const busy = (hour: number) => hour < 6 ? 0.02 : hour < 9 ? 0.3 : hour === 13 ? 0.6 : hour < 18 ? 1 : 0.35;
  return [1, 2, 3, 4, 5, 6, sunday].flatMap((weekday, day) =>
    Array.from({ length: 24 }, (_, hour) => ({
      weekday,
      hour,
      count: Math.round(scale * busy(hour) * (day > 4 ? 0.3 : 1) * (0.5 + rand() / 2)),
    }))
  );
};

export function entry(_routes: DemoRoutes, _state: CatalogueState): CatalogueEntryInput {
  return {
    name: "activity-heatmap",
    cases: [
      caseOf(
        "a year — hover or focus a day; one Tab stop, ←/→ a week, ↑/↓ a day, Home/End (#cat-heatmap-year)",
        ActivityHeatmap({
          id: "cat-heatmap-year",
          title: "Contributions in the last year",
          days: activityDays("2026-12-18", 371),
          end: "2026-12-18",
          idle: "Hover or focus a day for its count",
        }),
      ),
      caseOf(
        "weekStart monday (the default) · 26 weeks · levels [1, 3, 6, 10] · deploys in the labels (#cat-heatmap-deploys)",
        ActivityHeatmap({
          id: "cat-heatmap-deploys",
          title: "Deploys",
          days: activityDays("2026-12-18", 182, 11, 8),
          end: "2026-12-18",
          weeks: 26,
          weekStart: "monday",
          levels: [1, 3, 6, 10],
          labels: {
            day: "{count} deploys on {date}",
            dayOne: "{count} deploy on {date}",
            dayNone: "No deploys on {date}",
            summary: "{count} deploys in six months",
          },
        }),
      ),
      caseOf(
        "twelve quiet weeks — no counts, every day the empty level; the summary is the caller's, weekStart sunday (#cat-heatmap-quiet)",
        ActivityHeatmap({
          id: "cat-heatmap-quiet",
          title: "Reviews",
          days: [],
          end: "2026-12-18",
          weeks: 12,
          weekStart: "sunday",
          summary: "Nothing yet",
        }),
      ),
      caseOf(
        "entrance: false — the squares never grow in, even below the fold (#cat-heatmap-still)",
        ActivityHeatmap({
          id: "cat-heatmap-still",
          title: "Reviews",
          days: [],
          end: "2026-12-18",
          weeks: 12,
          entrance: false,
        }),
      ),
      caseOf(
        "hours — a week of 24-hour rows as wide as its room; one Tab stop on the busiest hour, ←/→ an hour, ↑/↓ a day (#cat-heatmap-hours)",
        ActivityHeatmap({
          id: "cat-heatmap-hours",
          title: "Clicks by hour",
          hours: activityHours(),
          idle: "Hover or focus an hour for its count",
          labels: {
            hour: "{count} clicks on {weekday} at {time}",
            hourOne: "{count} click on {weekday} at {time}",
            hourNone: "No clicks on {weekday} at {time}",
            summary: "{count} clicks",
          },
        }),
      ),
      caseOf(
        "hours, weekStart sunday · Sunday sent as 0 · levels [1, 10, 25, 40] · the hours named am and pm (#cat-heatmap-hours-12)",
        ActivityHeatmap({
          id: "cat-heatmap-hours-12",
          title: "Sign-ins by hour",
          hours: activityHours(0, 23, 50),
          weekStart: "sunday",
          levels: [1, 10, 25, 40],
          labels: { hours: Array.from({ length: 24 }, (_, h) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`) },
        }),
      ),
    ],
  };
}
