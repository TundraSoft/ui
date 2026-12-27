/// <reference lib="dom" />
/**
 * Coverage, without a page: every component, exported function and union value is in the catalogue; inline components
 * print no whitespace around themselves; Chart reports options JSON cannot carry; the sprite holds every icon.
 */
import { readDir, readTextFile } from "@tundralibs/compat/file";
import { iconNames } from "../../../shared/icons.ts";
import { check, entries, fail } from "./harness.ts";

/* ---------------------------------------------------------- coverage */
const splitSources = await Promise.all(
  (await Array.fromAsync(readDir("examples/shared/catalogue", { includeDirs: false, exts: [".ts"] })))
    .map((e) => `examples/shared/catalogue/${e.name}`).sort().map((path) => readTextFile(path)),
);
const source = (await readTextFile("examples/shared/catalogue.ts")) +
  (await readTextFile("examples/shared/charts.ts")) +
  (await readTextFile("examples/shared/data.ts")) + splitSources.join("\n");
const catalogued = new Set(entries.map((e) => e.name));
const unionNames =
  /^export type ([A-Za-z]+(?:Variant|Size|Tone|Status|Orientation|Tag|Ratio|Type|Width|Mode|Span))\s*=\s*([^;]+);/gm;

// A union may be one of the shared vocabulary's (shared/vocabulary.ts):
// `BadgeTone = Tone`, `SwipeActionTone = Exclude<Tone, "info">`. Its values
// are then that union's, less the excluded ones, so an alias is covered
// like a union written out.
const vocabulary = new Map(
  [...(await readTextFile("shared/vocabulary.ts")).matchAll(/^export type ([A-Za-z]+)\s*=\s*([^;]+);/gm)]
    .map((m) => [m[1], [...m[2].matchAll(/"([a-zA-Z0-9-]+)"/g)].map((l) => l[1])] as const),
);
function unionValues(rhs: string): string[] {
  const own = [...rhs.matchAll(/"([a-zA-Z0-9-]+)"/g)].map((m) => m[1]);
  const excluded = /^\s*Exclude<\s*([A-Za-z]+)\s*,[^>]+>\s*$/.exec(rhs);
  if (excluded && vocabulary.has(excluded[1])) return vocabulary.get(excluded[1])!.filter((v) => !own.includes(v));
  const shared = [...vocabulary.keys()].filter((name) => new RegExp(`(^|[^A-Za-z"])${name}($|[^A-Za-z"])`).test(rhs));
  return [...own, ...shared.flatMap((name) => vocabulary.get(name)!)];
}

export async function coverage(): Promise<void> {
  for await (const dir of readDir("components", { includeFiles: false })) {
    const path = `components/${dir.name}/${dir.name}.ts`;
    let src: string;
    try {
      src = await readTextFile(path);
    } catch {
      continue; // css-only component (error-page)
    }
    if (!catalogued.has(dir.name)) fail(`coverage: components/${dir.name} has no catalogue entry`);
    for (const fn of src.matchAll(/^export function ([A-Z][A-Za-z]*)\(/gm)) {
      if (fn[1] === "ChartScript") continue; // the engine loader, not a component
      if (!new RegExp(`\\b${fn[1]}\\(`).test(source)) {
        fail(`coverage: ${dir.name}/${fn[1]}() is never rendered by the catalogue`);
      }
    }
    for (const u of src.matchAll(unionNames)) {
      for (const lit of unionValues(u[2])) {
        // As a string literal, or as an object key (`chartSamples` keys types).
        if (!new RegExp(`"${lit}"|\\b${lit}\\s*:`).test(source)) {
          fail(`coverage: ${dir.name}.${u[1]} value "${lit}" is never used by the catalogue`);
        }
      }
    }
  }

  /* ------------------------------------------------- inline whitespace */
  {
    // Inline components sit in running text and in rows of their own kind:
    // whitespace around their markup renders as a gap (shared/inline.ts).
    const { render } = await import("@tundralibs/rapid/ui");
    const { Avatar, AvatarGroup } = await import("../../../components/avatar/avatar.ts");
    const { Badge, Chip, Count } = await import("../../../components/badge/badge.ts");
    const { Button, ButtonGroup, CopyButton } = await import("../../../components/button/button.ts");
    const { InfoTip } = await import("../../../components/tooltip/tooltip.ts");
    const { Meter, Progress, ProgressRing, Spinner } = await import("../../../components/progress/progress.ts");
    const { Switch } = await import("../../../components/switch/switch.ts");
    const { LiveStatus } = await import("../../../components/live-status/live-status.ts");
    const { RollingNumber } = await import("../../../components/rolling-number/rolling-number.ts");
    const { NotificationBell } = await import("../../../components/notification-bell/notification-bell.ts");
    const { LikeButton } = await import("../../../components/like-button/like-button.ts");
    const { PullRefreshButton } = await import("../../../components/pull-refresh/pull-refresh.ts");
    const { ShortcutKeys } = await import("../../../components/shortcuts/shortcuts.ts");
    const { StatusMark } = await import("../../../components/status-mark/status-mark.ts");
    const { ThemeToggle } = await import("../../../components/theme-toggle/theme-toggle.ts");
    const { Icon } = await import("../../../shared/icons.ts");
    const inlines = {
      Avatar: Avatar({ initials: "AB" }),
      AvatarGroup: AvatarGroup({ avatars: [] }),
      AvatarGroupFanout: AvatarGroup({ avatars: [], fanout: true, names: ["x"] }),
      StatusMark: StatusMark({ tone: "success", caption: "x" }),
      Badge: Badge({ label: "x" }),
      Chip: Chip({ label: "x" }),
      Count: Count({ value: 3 }),
      Button: Button({ label: "x" }),
      ButtonLink: Button({ label: "x", href: "#" }),
      ButtonGroup: ButtonGroup({ buttons: [] }),
      CopyButton: CopyButton({ value: "x" }),
      Progress: Progress({ value: 1 }),
      ProgressField: Progress({ value: 1, label: "x", showValue: true }),
      ProgressInline: Progress({ value: 1, showValue: true, inline: true }),
      ProgressRing: ProgressRing({ value: 1, label: "x", showValue: true }),
      Meter: Meter({ value: 1 }),
      MeterField: Meter({ value: 1, label: "x", showValue: true }),
      Spinner: Spinner(),
      Switch: Switch({ label: "x" }),
      RollingNumber: RollingNumber({ value: 1 }),
      NotificationBell: NotificationBell({ count: 1 }),
      NotificationBellBare: NotificationBell({ count: 1, bare: true }),
      LikeButton: LikeButton({ id: "l", count: 1 }),
      InfoTip: InfoTip({ id: "i", content: "x" }),
      LiveStatus: LiveStatus({ variant: "inline" }),
      LiveStatusBar: LiveStatus(),
      PullRefreshButton: PullRefreshButton({ for: "p" }),
      Icon: Icon("x"),
      ShortcutKeys: ShortcutKeys({ keys: "g b / ⌘+K" }),
      ThemeToggle: ThemeToggle(),
      ThemeToggleText: ThemeToggle({ text: true }),
    };
    for (const [name, markup] of Object.entries(inlines)) {
      const text = render(markup);
      if (text !== text.trim()) fail(`inline: ${name}() emits whitespace around its markup`);
    }
    const tip = render(InfoTip({ id: "t2", content: "y", attrs: { class: "own" } }));
    if (!/^<span class="tooltip info-tip own"/.test(tip)) {
      fail(`inline: InfoTip does not merge attrs.class (${tip.slice(0, 40)})`);
    }
  }

  /* --------------------------------------------- chart: JSON-only options */
  {
    // A function in Chart options cannot reach the page (JSON); Chart says so
    // on the server, naming the path, instead of the chart silently losing it.
    const { render } = await import("@tundralibs/rapid/ui");
    const { Chart } = await import("../../../components/chart/chart.ts");
    const warns: string[] = [];
    const warn = console.warn;
    console.warn = (...args: unknown[]) => void warns.push(args.join(" "));
    const out = render(
      Chart({
        id: "fn-probe",
        type: "line",
        series: [{ data: [1, 2] }],
        format: "currency:EUR",
        options: { yaxis: { labels: { formatter: (v: number) => `$${v}` } } },
      }),
    );
    console.warn = warn;
    check(
      warns.some((w) => w.includes("fn-probe options.yaxis.labels.formatter")),
      `chart: a function in options is not reported (${warns})`,
    );
    check(/data-chart-format="[^"]*currency:EUR/.test(out), "chart: format does not reach data-chart-format");
  }

  /* ------------------------------------------------------------ sprite */
  {
    const sprite = await readTextFile("dist/icons.svg");
    const missing = iconNames.filter((n) => !sprite.includes(`<symbol id="icon-${n}"`));
    check(missing.length === 0, `sprite: dist/icons.svg lacks ${missing.join(", ")}`);
  }
}
