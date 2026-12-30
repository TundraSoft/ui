/// <reference lib="dom" />
/**
 * ActivityHeatmap over the hours of a week: 24 columns that fit a phone and stop growing on a wide screen, captions that
 * stand where their row or column does, and the keys, which run along a day instead of down a week.
 */
import type { Page } from "puppeteer-core";
import { ActivityHeatmap, type ActivityHour } from "../../../components/activity-heatmap/activity-heatmap.ts";
import { html } from "@tundralibs/rapid/ui";
import { bare, check, pause, r3At } from "./harness.ts";

/** Every level, and Wednesday at 14:00 the busiest. */
const hours: ActivityHour[] = [
  { weekday: 1, hour: 0, count: 1 },
  { weekday: 2, hour: 9, count: 12 },
  { weekday: 3, hour: 14, count: 40 },
  { weekday: 5, hour: 20, count: 22 },
  { weekday: 7, hour: 23, count: 31 },
];
const map = () => ActivityHeatmap({ id: "ask", title: "Clicks", hours, idle: "Idle" });

async function size(): Promise<void> {
  for (const width of [320, 390, 768, 1280, 1800]) {
    for (const dir of ["ltr", "rtl"]) {
      const p = await bare(map(), { width, root: `dir="${dir}"` });
      const at = await p.evaluate(() => {
        const box = (el: Element) => el.getBoundingClientRect();
        const rtl = document.documentElement.dir === "rtl";
        const start = (el: Element) => rtl ? -box(el).right : box(el).left;
        const all = (s: string) => [...document.querySelectorAll(`#ask ${s}`)];
        const days = all(".heatmap__day");
        const text = (el: Element) => {
          const range = document.createRange();
          range.selectNodeContents(el);
          return range.getBoundingClientRect();
        };
        const root = box(document.querySelector("#ask")!);
        const scroll = document.querySelector("#ask .heatmap__scroll")!;
        const mid = (r: DOMRect) => r.top + r.height / 2;
        const rows = all(".heatmap__weekdays > span");
        const captions = all(".heatmap__hours > span");
        return {
          width: box(days[0]).width,
          height: box(days[0]).height,
          // By row: the 24th cell is beside the first, the 25th under it.
          byRow: Math.abs(box(days[23]).top - box(days[0]).top) < 1 && box(days[24]).top > box(days[0]).top + 8 &&
            Math.abs(start(days[24]) - start(days[0])) < 1 && start(days[23]) > start(days[0]),
          inside: days.every((d) => box(d).left >= root.left - 0.5 && box(d).right <= root.right + 0.5),
          overflow: Math.max(
            document.documentElement.scrollWidth - innerWidth,
            scroll.scrollWidth - scroll.clientWidth,
          ),
          rows: rows.filter((s, i) =>
            getComputedStyle(s).visibility === "visible" && Math.abs(mid(text(s)) - mid(box(days[i * 24]))) < 1.5
          ).length,
          // From the longest weekday caption to the first cell of the day.
          beside: Math.min(...rows.map((s, i) =>
            start(days[i * 24]) - (rtl ? -text(s).left : text(s).right)
          )),
          columns: captions.map((s, i) => Math.round(start(s) - start(days[i * 6]))),
          apart: captions.slice(1).every((s, i) =>
            rtl ? text(s).right < text(captions[i]).left : text(s).left > text(captions[i]).right
          ),
        };
      });
      const where = `at ${width}, ${dir} (${JSON.stringify(at)})`;
      check(
        at.byRow && at.inside && at.overflow <= 0 && at.width > 5,
        `asks: a week of hours fits its room, a row per day, ${where}`,
      );
      check(
        at.rows === 7 && at.beside > 0 && at.beside < 24 && at.columns.length === 4 && at.columns.every((off) =>
          Math.abs(off) <= 1
        ) && at.apart,
        `asks: a caption stands off its row or column of hours, or touches the next, ${where}`,
      );
      if (width >= 768) {
        check(
          at.width > at.height * 1.5 && at.width <= at.height * 2 + 0.5,
          `asks: an hour is wider than tall on a wide screen, and no more than twice, ${where}`,
        );
      }
      await p.close();
    }
  }
}

/** Where the focus is, as the words of its hour, with the detail line and the number of Tab stops. */
const focused = (p: Page) =>
  p.evaluate(() => {
    const name = document.activeElement!.textContent!.trim().replace(/^.* on /, "");
    const line = document.querySelector("#ask-detail")!.textContent!;
    const stops = document.querySelectorAll('#ask .heatmap__day[tabindex="0"]').length;
    return `${name}${line.endsWith(name) && stops === 1 ? "" : ` (line "${line}", ${stops} stops)`}`;
  });

async function keys(): Promise<void> {
  for (const dir of ["ltr", "rtl"]) {
    const p = await bare(html`${map()}<button type="button">After</button>`, { root: `dir="${dir}"` });
    const [on, back] = dir === "rtl" ? ["ArrowLeft", "ArrowRight"] as const : ["ArrowRight", "ArrowLeft"] as const;
    const walk: string[] = [];
    const press = async (key: Parameters<Page["keyboard"]["press"]>[0]) => {
      await p.keyboard.press(key);
      walk.push(await focused(p));
    };
    await press("Tab"); // the busiest hour
    await press(on);
    await press("ArrowDown");
    await press("ArrowUp");
    await press(back);
    await press("Home");
    await press(back); // stays
    await press("ArrowUp"); // stays
    for (let i = 0; i < 23; i++) await p.keyboard.press(on);
    walk.push(await focused(p));
    await press("ArrowUp"); // stays in its column
    await press(on); // past midnight
    await press(back);
    await press("End");
    await press(on); // stays
    await press("ArrowDown"); // stays
    await press(back);
    await press("ArrowDown"); // stays in its column
    const want = [
      "Wednesday at 14:00",
      "Wednesday at 15:00",
      "Thursday at 15:00",
      "Wednesday at 15:00",
      "Wednesday at 14:00",
      "Monday at 00:00",
      "Monday at 00:00",
      "Monday at 00:00",
      "Monday at 23:00",
      "Monday at 23:00",
      "Tuesday at 00:00",
      "Monday at 23:00",
      "Sunday at 23:00",
      "Sunday at 23:00",
      "Sunday at 23:00",
      "Sunday at 22:00",
      "Sunday at 22:00",
    ];
    check(walk.join() === want.join(), `asks: the keys over a week of hours, ${dir} (${walk.join(" · ")})`);
    await p.keyboard.press("Tab");
    const after = await p.evaluate(() => [
      document.activeElement!.textContent,
      document.querySelector("#ask-detail")!.textContent,
    ]);
    check(after.join() === "After,Idle", `asks: a week of hours is one Tab stop, ${dir} (${after.join()})`);
    await (await p.$$("#ask .heatmap__day"))[33].hover();
    const hovered = await p.$eval("#ask-detail", (el) => el.textContent);
    check(
      hovered === "12 contributions on Tuesday at 09:00",
      `asks: a hovered hour in the detail line, ${dir} (${hovered})`,
    );
    await p.close();
  }
}

/** What it shares with a grid of days: the levels' shapes without colour, the entrance, and paper. */
async function shared(group: string): Promise<void> {
  const p = await bare(map());
  await p.emulateMediaFeatures([{ name: "forced-colors", value: "active" }]);
  const shapes = await p.evaluate(() =>
    [0, 1, 2, 3, 4].map((k) => {
      const day = document.querySelector(`#ask li.heatmap__day--l${k}`);
      const s = day && getComputedStyle(day);
      return s && [s.backgroundColor, s.backgroundImage, s.backgroundSize, s.borderTopColor].join("|");
    })
  );
  check(
    new Set(shapes).size === 5 && !shapes.includes(null),
    `asks: the levels of hours look alike in forced colours (${JSON.stringify(shapes)})`,
  );
  await p.close();

  await r3At(group, "activity-heatmap", { height: 300 }, async (page) => {
    const read = () =>
      page.$eval("#cat-heatmap-hours", (el) => {
        const days = [...el.querySelectorAll<HTMLElement>(".heatmap__day")];
        return {
          waits: el.classList.contains("heatmap--rise"),
          delays: [0, 23, 24].map((i) => days[i].style.getPropertyValue("--w")).join(),
          opacity: getComputedStyle(days[100]).opacity,
        };
      });
    const before = await read();
    await page.$eval("#cat-heatmap-hours", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await pause(700);
    const after = await read();
    check(
      before.waits && before.opacity === "0" && before.delays === "0,23,0" && after.opacity === "1",
      `asks: a week of hours grows in along the day (${JSON.stringify({ before, after })})`,
    );
  });
  await r3At(group, "activity-heatmap", { width: 700, print: true }, async (page) => {
    const paper = await page.$eval("#cat-heatmap-hours", (el) => {
      const root = el.getBoundingClientRect();
      const days = [...el.querySelectorAll(".heatmap__day")];
      return {
        shown: days.every((d) => getComputedStyle(d).opacity === "1"),
        inside: days.every((d) => d.getBoundingClientRect().right <= root.right + 0.5),
      };
    });
    check(paper.shown && paper.inside, `asks: a week of hours on paper (${JSON.stringify(paper)})`);
  });
}

export async function asksHeatmap(group: string): Promise<void> {
  if (group !== "data") return;
  await size();
  await keys();
  await shared(group);
}
