/// <reference lib="dom" />
/**
 * What the stylesheets promise on every component: grounds, hover, touch sizes, right to left, print.
 */
import { readTextFile } from "@tundralibs/compat/file";
import type { Page } from "puppeteer-core";
import { pool } from "../browser.ts";
import { browser, check, entries, fail, fileOf, pause, r3At, r3Page, root } from "./harness.ts";

/**
 * Section 3 of the library review (2026-12-02). A floating panel re-placed
 * on every scroll event restarted its fade-in, so a tooltip read opacity 0
 * while the page scrolled; every list option carried an SVG tick of its
 * own; and a revealed block kept `will-change`, which made it the
 * containing block of every fixed descendant.
 */
export async function perfFixes(group: string): Promise<void> {
  const open = async (name: string) => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (perf): pageerror: ${e}`));
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    return p;
  };
  const frame = (p: Page) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(null))));

  if (group === "actions") {
    const p = await open("tooltip");
    // A trigger large enough that 15px of scroll keeps the pointer on it.
    const trigger = (await p.$("#cat-tip-big"))!;
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await trigger.hover();
    await pause(500);
    const seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      await p.evaluate(() => scrollBy({ top: 3, behavior: "instant" }));
      await frame(p);
      seen.push(
        await p.evaluate(() => {
          const bubble = document.querySelector(".tooltip__content.is-open");
          return bubble ? getComputedStyle(bubble).opacity : "closed";
        }),
      );
    }
    check(
      seen.every((o) => Number(o) >= 0.95),
      `actions: an open tooltip stays visible while the page scrolls (opacity one frame after each 3px: ${
        seen.join(" ")
      })`,
    );
    await p.close();

    // uiFloat.fit on a panel that is still fading in neither restarts nor ends its animation. The test is the
    // animation object itself: the old fit cancelled it and a new one began, which event counts cannot tell apart.
    const q = await open("popover");
    const fit = await q.evaluate(async () => {
      const panel = document.getElementById("gh-card")!;
      const ends: EventTarget[] = [];
      panel.addEventListener("animationend", (e) => ends.push(e.target!));
      document.querySelector<HTMLElement>('[data-popover-trigger][aria-controls="gh-card"]')!.click();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const anim = document.getAnimations().find((a) => {
        const target = (a.effect as KeyframeEffect | null)?.target;
        return target instanceof Element && (target === panel || panel.contains(target));
      });
      if (!anim) return "no enter animation ran";
      const target = (anim.effect as KeyframeEffect).target as HTMLElement;
      // Pending until the compositor takes it (currentTime stays 0 until then): wait for it to tick.
      await anim.ready;
      await new Promise((r) => requestAnimationFrame(r));
      const before = anim.currentTime as number;
      if (!(before > 0)) return `the animation had not started (${before})`;
      (globalThis as unknown as { uiFloat: { fit: (el: Element) => unknown } }).uiFloat.fit(target);
      const same = target.getAnimations()[0] === anim;
      const state = `${same ? "same animation" : "replaced"}, ${anim.playState}, ${
        anim.currentTime === before ? "same time" : `${Math.round(before)} → ${anim.currentTime} ms`
      }`;
      await new Promise((r) => setTimeout(r, 800));
      return `${state}, ${ends.filter((el) => el === target).length} end`;
    });
    check(
      fit === "same animation, running, same time, 1 end",
      `actions: uiFloat.fit mid-fade leaves the animation alone (${fit})`,
    );
    await q.close();
  }

  if (group === "forms") {
    for (const name of ["select", "combobox", "timepicker"]) {
      const p = await open(name);
      const r = await p.evaluate(() => {
        const ticks = [...document.querySelectorAll(".combobox__check, .timepicker__check")];
        const picked = ticks.find((t) => t.closest('[aria-selected="true"]'));
        const mark = picked ? getComputedStyle(picked, "::before") : undefined;
        return {
          ticks: ticks.length,
          drawn: ticks.filter((t) => t.childElementCount > 0).length,
          shown: mark ? `${getComputedStyle(picked!).visibility} ${mark.borderRightWidth} ${mark.height}` : "none",
        };
      });
      check(
        r.ticks > 0 && r.drawn === 0 && /^visible 2px [1-9]/.test(r.shown),
        `forms: ${name} options draw their tick in CSS, not one element tree each (${JSON.stringify(r)})`,
      );
      await p.close();
    }
  }

  if (group === "marketing") {
    const p = await open("reveal");
    for (let i = 0; i < 24; i++) {
      await p.evaluate(() => scrollBy({ top: 600, behavior: "instant" }));
      await pause(100);
    }
    await pause(1200);
    const r = await p.evaluate(() => {
      const revealed = [...document.querySelectorAll<HTMLElement>(".reveal.is-revealed")];
      const holding = revealed.filter((el) => getComputedStyle(el).willChange !== "auto").length;
      const probe = document.createElement("div");
      probe.style.position = "fixed";
      probe.style.top = "0";
      probe.style.left = "0";
      probe.style.width = "1px";
      probe.style.height = "1px";
      revealed[0]?.append(probe);
      const at = probe.getBoundingClientRect();
      probe.remove();
      return { revealed: revealed.length, holding, fixedAt: `${Math.round(at.left)},${Math.round(at.top)}` };
    });
    check(
      r.revealed > 0 && r.holding === 0 && r.fixedAt === "0,0",
      `marketing: a revealed block lets go of will-change and of its fixed descendants (${JSON.stringify(r)})`,
    );
    await p.close();
  }
}

/**
 * Section 4: right to left. Each check sets dir="rtl" on a component's
 * page and measures what used to stay left to right: a Switch's thumb, the
 * arrows that point the way, an avatar's status dot and a stack's overlap,
 * the bulk bar's room for the select column, a command item's text, the
 * active list item's edge, the required mark's gap.
 */
export async function rtlFixes(group: string): Promise<void> {
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  const at = async (name: string, measure: (p: Page) => Promise<void>) => {
    if (groupOf(name) !== group) return;
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: "light" },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (rtl): pageerror: ${e}`));
    // file:// pages share one localStorage: start from the defaults.
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    // A thumb or an arrow that moves transitions there.
    await pause(400);
    await measure(p).catch((e) => fail(`${group}: right to left, ${name} threw: ${e}`));
    await p.close();
  };
  /**
   * Every matching icon that is drawn is mirrored (scaleX(-1) → a matrix
   * starting -1). One in a hidden subtree has no box and reads "none".
   */
  const mirrored = async (p: Page, name: string, sel: string) => {
    const t = await p.$$eval(
      sel,
      (els) => els.filter((el) => el.getClientRects().length).map((el) => getComputedStyle(el).transform),
    );
    check(
      t.length > 0 && t.every((v) => v.startsWith("matrix(-1,")),
      `${group}: right to left, ${name}'s arrows (${sel}) point the other way (${t.join(" | ") || "none found"})`,
    );
  };

  await at("switch", async (p) => {
    const s = await p.$$eval(".switch", (els) =>
      els.filter((el) => !el.querySelector("input:disabled")).map((el) => {
        const track = el.querySelector(".switch__track")!.getBoundingClientRect();
        const thumb = el.querySelector(".switch__thumb")!.getBoundingClientRect();
        return {
          on: el.querySelector<HTMLInputElement>(".switch__input")!.checked,
          left: Math.round(thumb.left - track.left),
          right: Math.round(track.right - thumb.right),
        };
      }));
    const on = s.filter((x) => x.on), off = s.filter((x) => !x.on);
    check(
      on.length > 0 && off.length > 0 && on.every((x) => x.left >= 0 && x.left < x.right) &&
        off.every((x) => x.right >= 0 && x.right < x.left),
      `${group}: right to left, a Switch's thumb starts on the right and travels left, inside its track (${
        JSON.stringify(s.slice(0, 4))
      })`,
    );
  });
  await at("carousel", (p) => mirrored(p, "Carousel", ".carousel__button > svg"));
  await at("datepicker", (p) => mirrored(p, "DatePicker", ".datepicker__nav > svg"));
  await at("monthpicker", (p) => mirrored(p, "MonthPicker", ".datepicker__nav > svg"));
  await at("lightbox", async (p) => {
    // Its arrows are drawn only while the dialog is open.
    await p.$eval("[data-lightbox]", (el) => (el as HTMLElement).click());
    await pause(400);
    await mirrored(p, "Lightbox", "dialog[open] .lightbox__nav > svg");
  });
  await at(
    "tree",
    (p) => mirrored(p, "Tree", ".tree__item:not([aria-expanded='true']) > .tree__row .tree__toggle svg"),
  );
  await at("avatar", async (p) => {
    const dots = await p.$$eval(".avatar__status", (els) =>
      els.map((el) => {
        const a = el.closest(".avatar")!.getBoundingClientRect(), d = el.getBoundingClientRect();
        return Math.round((d.left + d.right) / 2 - (a.left + a.right) / 2);
      }));
    check(
      dots.length > 0 && dots.every((x) => x < 0),
      `${group}: right to left, an Avatar's status dot sits at its inline end, the left (${dots.join(", ")})`,
    );
    const overlaps = await p.$$eval(".avatar-group", (groups) =>
      groups.flatMap((g) => {
        const boxes = [...g.querySelectorAll(":scope > .avatar")].map((a) => a.getBoundingClientRect());
        return boxes.slice(1).map((b, i) => Math.round(b.right - boxes[i].left));
      }));
    check(
      overlaps.length > 0 && overlaps.every((x) => x > 2),
      `${group}: right to left, each avatar in an AvatarGroup overlaps the one before it (${overlaps.join(", ")})`,
    );
  });
  await at("data-table", async (p) => {
    const pad = await p.$eval(".data-table__bulk", (el) => {
      const cs = getComputedStyle(el);
      return [parseFloat(cs.paddingLeft), parseFloat(cs.paddingRight)];
    });
    check(
      pad[1] > pad[0],
      `${group}: right to left, the bulk bar leaves its room for the select column on the right (padding ${pad})`,
    );
  });
  await at("command", async (p) => {
    const align = await p.$$eval(
      ".command__item",
      (els) => [...new Set(els.map((el) => getComputedStyle(el).textAlign))],
    );
    check(
      align.length > 0 && align.every((a) => a === "start" || a === "right"),
      `${group}: right to left, a Command item's text starts on the right (${align})`,
    );
  });
  await at("list-group", async (p) => {
    const shadow = await p.$eval(".list-group__item--active", (el) => getComputedStyle(el).boxShadow);
    check(
      / -\d/.test(shadow),
      `${group}: right to left, the active ListGroup item's edge is on the right (${shadow})`,
    );
  });
  await at("form-field", async (p) => {
    const m = await p.$eval(".form-field__required", (el) => {
      const cs = getComputedStyle(el);
      return [parseFloat(cs.marginLeft), parseFloat(cs.marginRight)];
    });
    check(
      m[0] === 0 && m[1] > 0,
      `${group}: right to left, a required mark keeps its gap from the label on the right (margins ${m})`,
    );
  });
}

/**
 * Section 4: paper. The dark token blocks are screen-only, so a page
 * printed in dark mode — base or any sample theme, Console included — gets
 * the light palette; charts drawn dark print light labels; the chrome is
 * left off and the content takes the page; `data-print="hide"` wins over a
 * utility's display; a capped table grows.
 */
export async function printLayer(group: string): Promise<void> {
  const open = async (name: string, scheme = "light") => {
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: "reduce" },
      { name: "prefers-color-scheme", value: scheme },
    ]);
    await p.setViewport({ width: 1280, height: 900 });
    p.on("pageerror", (e) => fail(`${fileOf(name)} (print): pageerror: ${e}`));
    // file:// pages share one localStorage: start from the defaults.
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    // Switching the theme or the media type starts colour transitions, and
    // a transition advances only with frames: a tab the runner does not
    // paint (CI's lanes) read the colours one switch behind. The check is
    // about which palette applies, so the switch takes effect at once.
    await p.bringToFront();
    await p.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    return p;
  };
  const textColour = (p: Page) => p.evaluate(() => getComputedStyle(document.body).color);
  const toPaper = async (p: Page) => {
    await p.emulateMediaType("print");
    await pause(300);
  };

  if (group === "data") {
    const p = await open("data-table");
    const light = await textColour(p);
    await p.evaluate(() => {
      document.documentElement.dataset.theme = "dark";
      const probe = document.createElement("div");
      probe.id = "print-probe";
      probe.className = "cluster";
      probe.dataset.print = "hide";
      probe.textContent = "An app's own toolbar";
      document.getElementById("main-content")!.prepend(probe);
    });
    await pause(300);
    const dark = await textColour(p);
    await toPaper(p);
    const paper = await p.evaluate(() => {
      const display = (sel: string) => {
        const el = document.querySelector(sel);
        return el ? getComputedStyle(el).display : "absent";
      };
      return {
        text: getComputedStyle(document.body).color,
        scheme: getComputedStyle(document.documentElement).colorScheme,
        sidebar: display(".sidebar"),
        probe: display("#print-probe"),
        main: document.getElementById("main-content")!.getBoundingClientRect().width /
          document.documentElement.clientWidth,
        caps: [
          ...document.querySelectorAll(".data-table__scroll--sm, .data-table__scroll--md, .data-table__scroll--lg"),
        ]
          .map((el) => getComputedStyle(el).maxHeight),
      };
    });
    check(
      dark !== light && paper.text === light && paper.scheme === "light",
      `print: a dark page reaches paper in the light palette (screen ${dark}, paper ${paper.text}, light ${light}, color-scheme ${paper.scheme})`,
    );
    check(
      paper.sidebar === "none" && paper.main > 0.85,
      `print: the sidebar is left off and the content takes the page (sidebar ${paper.sidebar}, content ${
        Math.round(paper.main * 100)
      }% wide)`,
    );
    check(
      paper.probe === "none",
      `print: data-print="hide" leaves an element off paper, even one a helper class (.cluster) displays (${paper.probe})`,
    );
    check(
      paper.caps.length > 0 && paper.caps.every((c) => c === "none"),
      `print: a capped DataTable grows to its rows on paper (${paper.caps.join(", ") || "no capped table"})`,
    );
    await p.close();
  }

  if (group === "charts") {
    const p = await open("chart", "dark");
    await p.waitForFunction(() =>
      document.querySelectorAll("[data-chart] .apexcharts-canvas").length ===
        document.querySelectorAll("[data-chart]").length, { timeout: 15000 }).catch(() => {});
    await pause(800);
    await toPaper(p);
    const labels = await p.evaluate(() => {
      const text = getComputedStyle(document.body).color;
      const fills = [...document.querySelectorAll(".apexcharts-xaxis-label, .apexcharts-yaxis-label")]
        .map((el) => getComputedStyle(el).fill);
      return { text, n: fills.length, off: [...new Set(fills.filter((f) => f !== text))] };
    });
    check(
      labels.n > 0 && labels.off.length === 0,
      `print: charts drawn in dark mode print their axis labels in the light palette (text ${labels.text}; ${labels.n} labels, others ${
        labels.off.join(" ")
      })`,
    );
    await p.close();
  }

  if (group === "forms") {
    // Every sample theme, dark on screen, light on paper: dark text on white.
    const p = await open("input");
    for (const theme of ["base", "console", "ledger", "portal", "sunset"]) {
      await p.select("#site-theme-native", theme);
      await pause(400);
      await p.evaluate(() => document.documentElement.dataset.theme = "dark");
      await pause(200);
      await toPaper(p);
      const lum = await p.evaluate(() => {
        const [r, g, b] = getComputedStyle(document.body).color.match(/\d+(\.\d+)?/g)!.map(Number);
        return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      });
      check(
        lum < 0.35,
        `print: the ${theme} theme prints dark text when the screen is dark (luminance ${lum.toFixed(2)})`,
      );
      await p.emulateMediaType("screen");
      await p.evaluate(() => delete document.documentElement.dataset.theme);
    }
    // The switch persisted the last theme: leave the next page the base.
    await p.select("#site-theme-native", "base");
    await p.evaluate(() => localStorage.clear());
    await p.close();
  }
}

/**
 * The CSS consolidation round (2026-12-21): one check per bug it fixed,
 * each measured the way the bug showed (a computed style, a box, an
 * animation sampled mid-way), each failing against the bundle before the
 * round. B02 and B06 are static and live in test-templates.ts; B05 was
 * dead code, not a bug. Each check opens a tab of its own, so a media
 * emulation (scripting off, print, reduced motion, touch) never leaks.
 */
export async function cssRound(group: string): Promise<void> {
  const groupOf = (name: string) => entries.find((e) => e.name === name)?.group;
  type Open = {
    width?: number;
    height?: number;
    rtl?: boolean;
    reduced?: boolean;
    js?: boolean;
    print?: boolean;
    touch?: boolean;
    scheme?: "light" | "dark";
    /** No transitions: the state under test, not a frame of the way to it. */
    still?: boolean;
  };
  const at = async (name: string, opts: Open, measure: (p: Page) => Promise<void>) => {
    if (groupOf(name) !== group) return;
    const p = await browser.newPage();
    await p.emulateMediaFeatures([
      { name: "prefers-reduced-motion", value: opts.reduced ? "reduce" : "no-preference" },
      { name: "prefers-color-scheme", value: opts.scheme ?? "light" },
    ]);
    await p.setViewport({ width: opts.width ?? 1280, height: opts.height ?? 900, hasTouch: !!opts.touch });
    if (opts.js === false) await p.setJavaScriptEnabled(false);
    if (opts.print) await p.emulateMediaType("print");
    p.on("pageerror", (e) => fail(`${fileOf(name)} (CSS round): pageerror: ${e}`));
    // file:// pages share one localStorage: start from the defaults.
    await p.evaluateOnNewDocument(() => {
      try {
        localStorage.clear();
      } catch { /* about:blank */ }
    });
    await p.goto(`file://${root}/${fileOf(name)}`, { waitUntil: "networkidle0", timeout: 30000 });
    await p.bringToFront();
    if (opts.still) await p.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    if (opts.rtl) await p.evaluate(() => document.documentElement.setAttribute("dir", "rtl"));
    await measure(p).catch((e) => fail(`${group}: CSS round, ${name} threw: ${e}`));
    await p.close();
  };
  /** Holds `:hover` on an element through DevTools: a touch page has no pointer that could. */
  const forceHover = async (p: Page, selector: string) => {
    const cdp = await p.createCDPSession();
    await cdp.send("DOM.enable");
    await cdp.send("CSS.enable");
    const { root: doc } = await cdp.send("DOM.getDocument");
    const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: doc.nodeId, selector });
    await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["hover"] });
  };
  /**
   * Puts the mouse on an element, near its start edge (a row strip's end
   * fade covers the end of its last button), and says whether it took.
   */
  const hover = async (p: Page, selector: string) => {
    await p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const b = (await (await p.$(selector))!.boundingBox())!;
    await p.mouse.move(b.x + Math.min(6, b.width / 4), b.y + b.height / 2);
    return p.$eval(selector, (el) => el.matches(":hover"));
  };
  /** Ground, edge and text of an element: the parts of a look a state changes. */
  const look = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      const cs = getComputedStyle(el);
      return { bg: cs.backgroundColor, border: cs.borderTopColor, color: cs.color };
    });
  /** A colour a token or an expression computes to, read off a probe inside `host`. */
  const colourOf = (p: Page, host: string, background: string) =>
    p.$eval(host, (el, background) => {
      const probe = document.createElement("span");
      probe.style.setProperty("background", background);
      // Out of the flow: a probe that moved the buttons would move them from under the pointer.
      probe.style.setProperty("position", "absolute");
      el.append(probe);
      const c = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return c;
    }, background);
  /**
   * Each bar button disabled beside a copy of itself outside any bar: the
   * kit's own disabled look for that button is what the bar must show.
   */
  const disabledLooks = (p: Page, selectors: string[]) =>
    p.evaluate((selectors) => {
      const host = document.getElementById("main-content")!;
      const read = (el: Element) => {
        const cs = getComputedStyle(el);
        return `${cs.backgroundColor} / ${cs.borderTopColor} / ${cs.color}`;
      };
      return selectors.map((sel) => {
        const el = document.querySelector(sel)!;
        const copy = el.cloneNode(true) as HTMLElement;
        copy.removeAttribute("id");
        host.prepend(copy);
        for (const b of [el, copy]) {
          if (b.tagName === "A") b.setAttribute("aria-disabled", "true");
          else b.setAttribute("disabled", "");
        }
        const out = { sel, bar: read(el), kit: read(copy) };
        copy.remove();
        return out;
      });
    }, selectors);

  // B01: with scripting off, a .js-only control is not drawn, whatever
  // display its component's own rule gives it.
  for (
    const name of [
      "input",
      "form",
      "datetimepicker",
      "data-table",
      "card-grid",
      "navbar",
      "sidebar",
      "action-strip",
      "effects",
      "alert",
      "hero",
    ]
  ) {
    for (const width of [1280, 375]) {
      await at(name, { width, js: false }, async (p) => {
        const shown = await p.$$eval(
          ".js-only",
          (els) =>
            els.filter((el) => getComputedStyle(el).display !== "none").map((el) =>
              `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} (${getComputedStyle(el).display})`
            ),
        );
        check(
          shown.length === 0,
          `${group}: B01 ${name} at ${width}px with scripting off: every .js-only control computes display none (shown: ${
            [...new Set(shown)].join(", ")
          })`,
        );
      });
    }
  }

  // B03: buttons on an ink bar. Data-table bulk bar and row strip.
  await at("data-table", { still: true }, async (p) => {
    await p.$eval("#invoices", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.click("#invoices tbody tr .data-table__select input");
    await p.waitForFunction(() => !document.querySelector<HTMLElement>("#invoices .data-table__bulk")!.hidden, {
      timeout: 3000,
    });
    const plain = "#invoices .data-table__bulk .btn:not(.btn--danger)";
    const danger = "#invoices .data-table__bulk .btn--danger";
    const wash = await colourOf(
      p,
      "#invoices .data-table__bulk",
      "color-mix(in oklab, var(--color-text-inverse) 12%, transparent)",
    );
    const strong = await colourOf(p, "#invoices .data-table__bulk", "var(--color-danger-strong)");
    check(await hover(p, plain), `${group}: B03 the mouse is on the bulk bar's plain button`);
    const plainHover = await look(p, plain);
    check(
      plainHover.bg === wash,
      `${group}: B03 a hovered bulk-bar button takes the 12% ink wash, like the row strip (${plainHover.bg}, expected ${wash})`,
    );
    check(await hover(p, danger), `${group}: B03 the mouse is on the bulk bar's danger button`);
    const dangerHover = await look(p, danger);
    check(
      dangerHover.bg === strong && dangerHover.border === strong,
      `${group}: B03 a hovered danger button on the bulk bar keeps its fill, the danger hover (${
        JSON.stringify(dangerHover)
      }, expected ${strong})`,
    );
    await p.mouse.move(0, 0);
    for (const r of await disabledLooks(p, [plain, danger])) {
      check(
        r.bar === r.kit,
        `${group}: B03 a disabled bulk-bar button has the kit's disabled look (${r.sel}: ${r.bar}, kit ${r.kit})`,
      );
    }

    // The row-actions strip.
    await p.$eval("#cat-dt-strip", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.$eval('#cat-dt-strip [data-row-actions="#cat-dt-strip-row-1-strip"]', (el) => (el as HTMLElement).click());
    await p.waitForFunction(() => {
      const s = document.querySelector<HTMLElement>("#cat-dt-strip-row-1-strip");
      return !!s && !s.hidden && s.getAnimations().length === 0;
    }, { timeout: 3000 });
    const strip = "#cat-dt-strip-row-1-strip";
    const sDanger = `${strip} .btn--danger`;
    const sPlain = `${strip} .data-table__row-actions-items .btn:not(.btn--danger):not(.btn--icon)`;
    const sStrong = await colourOf(p, strip, "var(--color-danger-strong)");
    check(await hover(p, sDanger), `${group}: B03 the mouse is on the row strip's danger button`);
    const sDangerHover = await look(p, sDanger);
    check(
      sDangerHover.bg === sStrong,
      `${group}: B03 a hovered danger button in the row strip keeps its fill, the danger hover (${sDangerHover.bg}, expected ${sStrong})`,
    );
    await p.mouse.move(0, 0);
    for (const r of await disabledLooks(p, [sPlain])) {
      check(
        r.bar === r.kit,
        `${group}: B03 a disabled row-strip button has the kit's disabled look (${r.bar}, kit ${r.kit})`,
      );
    }
  });
  // On a touch screen :hover sticks after a tap, and the wash is for a fine
  // pointer only: a hovered plain or ghost bulk-bar button keeps its rest
  // look, not .btn:hover's fill or .btn--ghost:hover's dark text.
  await at("data-table", { still: true, touch: true }, async (p) => {
    const media = await p.evaluate(() => ({
      coarse: matchMedia("(pointer: coarse)").matches,
      hover: matchMedia("(hover: hover)").matches,
    }));
    check(
      media.coarse && !media.hover,
      `${group}: B03 the touch tab reports a coarse pointer (${JSON.stringify(media)})`,
    );
    await p.evaluate(() => {
      document.querySelector<HTMLInputElement>("#invoices tbody tr .data-table__select input")!.click();
      const buttons = document.querySelectorAll("#invoices .data-table__bulk .btn:not(.btn--danger)");
      buttons[0].id = "css-round-plain";
      buttons[1].id = "css-round-ghost";
      buttons[1].classList.add("btn--ghost");
    });
    await p.waitForFunction(() => !document.querySelector<HTMLElement>("#invoices .data-table__bulk")!.hidden, {
      timeout: 3000,
    });
    for (const id of ["css-round-plain", "css-round-ghost"]) {
      const rest = await look(p, `#${id}`);
      await forceHover(p, `#${id}`);
      const hovered = await look(p, `#${id}`);
      check(
        rest.bg === "rgba(0, 0, 0, 0)" && JSON.stringify(hovered) === JSON.stringify(rest),
        `${group}: B03 on a touch screen a hovered ${id.slice(10)} bulk-bar button keeps the ink look (rest ${
          JSON.stringify(rest)
        }, hovered ${JSON.stringify(hovered)})`,
      );
    }
  });
  // The card grid's bar.
  await at("card-grid", { still: true }, async (p) => {
    await p.evaluate(() => {
      const box = document.querySelector<HTMLInputElement>(".card-grid .card__select-input")!;
      box.scrollIntoView({ block: "center", behavior: "instant" });
      box.click();
      box.closest(".card-grid")!.id ||= "css-round-grid";
      box.closest(".card-grid")!.setAttribute("data-css-round", "");
    });
    await p.waitForSelector("[data-css-round] .card-grid__bar.is-active", { timeout: 3000 });
    const bar = "[data-css-round] .card-grid__bar.is-active";
    const danger = `${bar} .btn--danger`;
    const fill = await colourOf(p, bar, "var(--color-danger)");
    check(await hover(p, danger), `${group}: B03 the mouse is on the card-grid bar's danger button`);
    const hovered = await look(p, danger);
    check(
      hovered.bg === fill,
      `${group}: B03 a hovered danger button on the card-grid bar keeps its fill (${hovered.bg}, expected ${fill})`,
    );
    await p.mouse.move(0, 0);
    for (const r of await disabledLooks(p, [`${bar} .btn--outline`])) {
      check(
        r.bar === r.kit,
        `${group}: B03 a disabled card-grid bar button has the kit's disabled look (${r.bar}, kit ${r.kit})`,
      );
    }
  });

  // B04: a toned badge set in mono keeps its tone's text colour.
  await at("badge", {}, async (p) => {
    const c = await p.evaluate(() => {
      const b = document.querySelector<HTMLElement>(".badge.badge--success:not(.badge--mono)")!;
      const tone = getComputedStyle(b).color;
      b.classList.add("badge--mono");
      return { tone, mono: getComputedStyle(b).color };
    });
    check(
      c.mono === c.tone,
      `${group}: B04 a success badge with badge--mono keeps the success text colour (${c.mono}, expected ${c.tone})`,
    );
  });

  /**
   * Starts an animation by clicking `trigger`, then holds it half way and
   * reads `property` of `target`: a keyframe end that falls back to the
   * element's own computed value (none) jumps, it never reads half way.
   */
  const midway = (p: Page, trigger: string, target: string, property: string) =>
    p.evaluate(
      async (trigger, target, property) => {
        document.querySelector<HTMLElement>(trigger)!.click();
        const el = document.querySelector<HTMLElement>(target)!;
        await new Promise((r) => requestAnimationFrame(r));
        const anim = el.getAnimations().find((a) => a instanceof CSSAnimation) as CSSAnimation | undefined;
        if (!anim) return { name: "none", value: getComputedStyle(el).getPropertyValue(property), duration: 0 };
        const duration = Number(anim.effect!.getComputedTiming().duration);
        anim.pause();
        anim.currentTime = duration / 2;
        const value = getComputedStyle(el).getPropertyValue(property);
        anim.finish();
        return { name: anim.animationName, value, duration };
      },
      trigger,
      target,
      property,
    );
  /** The four inset() edges of a clip-path, in the units it was written in. */
  const insets = (v: string) => (v.match(/^inset\((.*)\)$/)?.[1] ?? "").split(/\s+/).map((n) => parseFloat(n));
  const between = (n: number | undefined) => n !== undefined && n > 0 && n < 100;

  // B07: the collapsed ActionStrip sweeps its clip both ways, mirrored in
  // right to left, and only fades under reduced motion (in RTL too).
  for (const rtl of [false, true]) {
    await at("action-strip", { rtl }, async (p) => {
      const strip = await p.evaluate(() => {
        const s = document.querySelector(".action-strip--collapse")!;
        s.id ||= "css-round-strip";
        return s.id;
      });
      const more = `#${strip} > .action-strip__more`, items = `#${strip} > .action-strip__items`;
      const edge = rtl ? 1 : 3;
      const open = await midway(p, more, items, "clip-path");
      check(
        between(insets(open.value)[edge]),
        `${group}: B07 ${
          rtl ? "right to left, " : ""
        }an opening collapsed ActionStrip is half revealed half way (${open.name}: ${open.value})`,
      );
      await pause();
      const close = await midway(p, more, items, "clip-path");
      check(
        between(insets(close.value)[edge]),
        `${group}: B07 ${
          rtl ? "right to left, " : ""
        }a closing collapsed ActionStrip is half hidden half way (${close.name}: ${close.value})`,
      );
    });
  }
  await at("action-strip", { rtl: true, reduced: true }, async (p) => {
    const strip = await p.evaluate(() => {
      const s = document.querySelector(".action-strip--collapse")!;
      s.id ||= "css-round-strip";
      return s.id;
    });
    const open = await midway(p, `#${strip} > .action-strip__more`, `#${strip} > .action-strip__items`, "clip-path");
    check(
      open.name === "ui-fade-in",
      `${group}: B07 right to left with reduced motion, an opening collapsed ActionStrip fades in, it does not sweep (${open.name})`,
    );
  });

  // B08: the row-actions strip in right to left opens from the row's end
  // (the left) and closes on the exit timing.
  await at("data-table", { rtl: true }, async (p) => {
    await p.$eval("#cat-dt-strip", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    const kebab = '#cat-dt-strip [data-row-actions="#cat-dt-strip-row-1-strip"]';
    const strip = "#cat-dt-strip-row-1-strip";
    const open = await midway(p, kebab, strip, "clip-path");
    check(
      open.name === "ui-sweep-in-rtl" && between(insets(open.value)[1]) && insets(open.value)[3] === 0,
      `${group}: B08 right to left, the row strip's clip opens from the left (${open.name}: ${open.value})`,
    );
    await pause();
    const exit = await p.evaluate(() => {
      const v = getComputedStyle(document.documentElement).getPropertyValue("--duration-exit").trim();
      return v.endsWith("ms") ? parseFloat(v) / 1000 : parseFloat(v);
    });
    const close = await midway(p, `${strip} [data-row-actions-close]`, strip, "clip-path");
    check(
      close.name === "ui-sweep-out-rtl" && between(insets(close.value)[1]) &&
        Math.abs(close.duration / 1000 - exit) < 0.001,
      `${group}: B08 right to left, the row strip closes towards the left on --duration-exit (${close.name}: ${close.value}, ${close.duration}ms, expected ${
        exit * 1000
      }ms)`,
    );
  });

  // B09: under reduced motion a loading spinner still turns, slowly.
  const turning = (spin: { iterations: string; duration: string }) =>
    spin.iterations === "infinite" && parseFloat(spin.duration) >= 1;
  await at("status-island", { reduced: true }, async (p) => {
    const spin = await p.$eval(".status-island__spinner", (el) => {
      const cs = getComputedStyle(el);
      return { iterations: cs.animationIterationCount, duration: cs.animationDuration };
    });
    check(
      turning(spin),
      `${group}: B09 under reduced motion the status island's spinner keeps turning (${JSON.stringify(spin)})`,
    );
  });
  await at("lightbox", { reduced: true }, async (p) => {
    const spin = await p.$eval(".lightbox__figure", (el) => {
      el.setAttribute("data-loading", "");
      const cs = getComputedStyle(el, "::after");
      return { iterations: cs.animationIterationCount, duration: cs.animationDuration };
    });
    check(
      turning(spin),
      `${group}: B09 under reduced motion a loading lightbox image's spinner keeps turning (${JSON.stringify(spin)})`,
    );
  });

  // B10: a pending upload row's bar (a <progress> with no value) shows a
  // travelling segment, under reduced motion too (slowly).
  for (const reduced of [false, true]) {
    await at("dropzone", { reduced }, async (p) => {
      const bar = await p.evaluate(() => {
        const row = document.createElement("div");
        row.className = "dropzone__file dropzone__file--pending";
        row.innerHTML = '<progress id="css-round-bar" class="dropzone__bar"></progress>';
        document.getElementById("main-content")!.prepend(row);
        row.scrollIntoView({ block: "center", behavior: "instant" });
        const el = document.getElementById("css-round-bar")!;
        const anim = el.getAnimations().find((a) => a instanceof CSSAnimation) as CSSAnimation | undefined;
        const cs = getComputedStyle(el);
        if (anim) {
          // Held where the segment is under way, for the paint check.
          anim.pause();
          anim.currentTime = Number(anim.effect!.getComputedTiming().duration) / 2;
        }
        const box = el.getBoundingClientRect();
        return {
          name: cs.animationName,
          iterations: cs.animationIterationCount,
          duration: parseFloat(cs.animationDuration),
          box: { x: box.x, y: box.y, width: box.width, height: box.height },
        };
      });
      const shot = await p.screenshot({ clip: bar.box, encoding: "base64" });
      const inked = await p.evaluate(async (b64) => {
        const img = new Image();
        img.src = `data:image/png;base64,${b64}`;
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.width;
        c.height = img.height;
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0);
        const d = g.getImageData(0, Math.floor(img.height / 2), img.width, 1).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 300) n++;
        return n;
      }, shot as string);
      check(
        bar.name === "progress-travel" && bar.iterations === "infinite" && (!reduced || bar.duration >= 2) &&
          inked > 0,
        `${group}: B10 ${
          reduced ? "under reduced motion " : ""
        }a pending upload row's bar runs a travelling segment that shows (${bar.name} ${bar.duration}s × ${bar.iterations}, ${inked} inked pixels half way)`,
      );
    });
  }

  // B11: right to left, the status island's progress fills from the right.
  await at("status-island", { rtl: true }, async (p) => {
    const origins = await p.$$eval(".status-island__progress", (els) =>
      els.map((el) => {
        const v = getComputedStyle(el).transformOrigin;
        const w = el.getBoundingClientRect().width;
        return { v, end: v.startsWith("100%") || (w > 0 && Math.abs(parseFloat(v) - w) < 1) };
      }));
    check(
      origins.length > 0 && origins.every((o) => o.end),
      `${group}: B11 right to left, the status island's progress grows from the right (${
        origins.map((o) => o.v).join(", ")
      })`,
    );
  });

  // B12: right to left, a hovered Stat link's arrow nudges to the left.
  await at("stat", { rtl: true, still: true }, async (p) => {
    check(await hover(p, "a.stat__link"), `${group}: B12 the mouse is on the Stat link`);
    const t = await p.$eval("a.stat__link .stat__link-icon", (el) => getComputedStyle(el).translate);
    check(
      parseFloat(t) < 0,
      `${group}: B12 right to left, a hovered Stat link's arrow moves towards the left (translate ${t})`,
    );
  });

  // B13: on a phone a cards table with filters and selection still shows
  // its "Select all" row (no catalogue case has all three: built here).
  await at("data-table", { width: 375, height: 812 }, async (p) => {
    const r = await p.evaluate(async () => {
      const t = document.getElementById("cat-dt-all")!;
      t.classList.add("data-table--cards");
      await new Promise((r) => requestAnimationFrame(r));
      const th = t.querySelector("thead th.data-table__select")!;
      const b = th.getBoundingClientRect();
      return { cls: t.className, w: Math.round(b.width), h: Math.round(b.height) };
    });
    check(
      /data-table--filters/.test(r.cls) && /data-table--selectable/.test(r.cls) && r.w > 16 && r.h > 16,
      `${group}: B13 a phone cards table with filters and selection shows its Select all (${r.w}×${r.h}; ${r.cls})`,
    );
  });

  // B14: a selected row's sticky cells (select, pinned, actions) take the
  // selected tint like the rest of the row.
  await at("data-table", {}, async (p) => {
    const rows = await p.evaluate(() =>
      ["cat-dt-1", "cat-dt-pin"].map((id) => {
        const tr = document.querySelector(`#${id} tr.data-table__row--selected`);
        if (!tr) return { id, cells: [] as string[], tint: "" };
        const plain = [...tr.children].find((c) =>
          !/data-table__(select|cell--pinned|actions|expand)\b/.test(c.className)
        )!;
        const tint = getComputedStyle(plain).backgroundColor;
        const cells = [
          ...tr.querySelectorAll(
            ":scope > .data-table__select, :scope > .data-table__cell--pinned, :scope > .data-table__actions",
          ),
        ]
          .map((c) =>
            `${c.className.match(/data-table__(select|cell--pinned|actions)/)![1]} ${
              getComputedStyle(c).backgroundColor
            }`
          );
        return { id, cells, tint };
      })
    );
    for (const r of rows) {
      check(
        r.cells.length > 0 && r.cells.every((c) => c.endsWith(r.tint)),
        `${group}: B14 #${r.id}: a selected row's sticky cells take the selected tint ${r.tint} (${
          r.cells.join(", ") || "no selected row"
        })`,
      );
    }
  });

  // B15: one disabled look on every field, the Input's; disabled still
  // wins over invalid.
  const disabledFields: [string, string, string?][] = [
    ["select", ".select--disabled .combobox__field"],
    ["combobox", ".combobox--disabled .combobox__field", "combobox--invalid"],
    ["monthpicker", ".datepicker__trigger:disabled", "datepicker__trigger--invalid"],
    ["timepicker", ".timepicker--disabled .timepicker__field", "timepicker--invalid"],
    ["number-input", ".number-input--disabled", "number-input--invalid"],
    ["otp", ".otp__cell:disabled"],
    ["color-picker", ".color-picker__trigger:disabled"],
    ["editor", ".editor--disabled"],
  ];
  for (const [name, selector, invalid] of disabledFields) {
    await at(name, { still: true }, async (p) => {
      const r = await p.evaluate(
        (selector, invalid) => {
          const read = (el: Element) => {
            const cs = getComputedStyle(el);
            return [cs.backgroundColor, cs.borderTopColor, cs.color, cs.boxShadow, cs.opacity, cs.cursor].join(" | ");
          };
          const probe = document.createElement("input");
          probe.className = "input";
          probe.disabled = true;
          document.getElementById("main-content")!.prepend(probe);
          const el = document.querySelector(selector)!;
          const own = read(el);
          const input = read(probe);
          let both = "";
          if (invalid) {
            // The invalid class goes on the component's root, or on the trigger itself.
            const root = el.closest(`.${invalid.replace("--invalid", "")}`) ?? el;
            root.classList.add(invalid);
            both = getComputedStyle(el).borderTopColor;
          }
          return { own, input, both, border: getComputedStyle(probe).borderTopColor };
        },
        selector,
        invalid ?? "",
      );
      check(
        r.own === r.input,
        `${group}: B15 ${name}: a disabled ${selector} looks like a disabled Input (${r.own}; Input ${r.input})`,
      );
      if (invalid) {
        check(
          r.both === r.border,
          `${group}: B15 ${name}: disabled wins over ${invalid} (border ${r.both}, expected ${r.border})`,
        );
      }
    });
  }

  // B16: a compose placeholder waiting for its part has the skeleton's ground.
  await at("skeleton", {}, async (p) => {
    const g = await p.evaluate(() => {
      const d = document.createElement("div");
      d.setAttribute("data-part", "css-round");
      d.setAttribute("data-compose", "");
      d.setAttribute("aria-busy", "true");
      document.getElementById("main-content")!.append(d);
      return {
        part: getComputedStyle(d).backgroundColor,
        skeleton: getComputedStyle(document.querySelector(".skeleton")!).backgroundColor,
      };
    });
    check(
      g.part === g.skeleton,
      `${group}: B16 an empty compose placeholder has the skeleton's ground (${g.part}, skeleton ${g.skeleton})`,
    );
  });

  // B17 / B22: a row of actions wraps on a 320px phone instead of widening the page.
  await at("card", { width: 320, height: 700 }, async (p) => {
    const w = await p.evaluate(async () => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML =
        `<div class="card__header"><div class="card__heading"><h3 class="card__title">Quarterly report</h3></div><div class="card__actions">${
          ["Share with team", "Export as PDF", "Archive report", "Delete"].map((t) =>
            `<button class="btn btn--sm btn--outline" type="button">${t}</button>`
          ).join("")
        }</div></div><div class="card__body">Body</div>`;
      document.getElementById("main-content")!.prepend(card);
      await new Promise((r) => requestAnimationFrame(r));
      return { doc: document.documentElement.scrollWidth, view: innerWidth };
    });
    check(w.doc <= w.view, `${group}: B17 a card header with four actions wraps them at 320px (page ${w.doc}px wide)`);
  });
  await at("empty", { width: 320, height: 800 }, async (p) => {
    const w = await p.evaluate(async () => {
      const a = document.querySelector<HTMLElement>(".empty:not(.empty--inline) .empty__actions")!;
      const btn = a.querySelector(".btn")!;
      while (a.children.length < 3) a.append(btn.cloneNode(true));
      for (const b of a.children) b.textContent = "Import from CSV";
      await new Promise((r) => requestAnimationFrame(r));
      const r = a.getBoundingClientRect(), e = a.closest(".empty")!.getBoundingClientRect();
      return {
        doc: document.documentElement.scrollWidth,
        view: innerWidth,
        centred: Math.abs((r.left + r.right) - (e.left + e.right)) < 2,
      };
    });
    check(
      w.doc <= w.view && w.centred,
      `${group}: B22 three long Empty actions wrap, centred, at 320px (page ${w.doc}px wide, centred ${w.centred})`,
    );
  });

  // B18: a numeric column's heading and its sort link sit at the cell's end.
  await at("data-table", {}, async (p) => {
    const h = await p.$eval("#invoices th.data-table__num", (th) => {
      const t = th.getBoundingClientRect();
      const a = th.querySelector("a, .data-table__sort")!.getBoundingClientRect();
      return { align: getComputedStyle(th).textAlign, start: a.left - t.left, end: t.right - a.right };
    });
    check(
      h.align === "end" && h.end < h.start,
      `${group}: B18 a numeric column's heading is end-aligned, its sort link at the end (${h.align}; ${
        Math.round(h.start)
      }px from the start, ${Math.round(h.end)}px from the end)`,
    );
  });

  // B19: a secondary button on an inverse ground takes the remapped fill,
  // with a readable label, light and dark (no demo shows one: added here).
  for (const scheme of ["light", "dark"] as const) {
    await at("hero", { scheme, still: true }, async (p) => {
      const r = await p.evaluate(() => {
        const rgb = (s: string) => {
          const c = document.createElement("canvas").getContext("2d")!;
          c.fillStyle = s;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const lum = (s: string) =>
          rgb(s).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
            .reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i], 0);
        const contrast = (a: string, b: string) => {
          const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
          return (x + 0.05) / (y + 0.05);
        };
        const make = () => {
          const b = document.createElement("button");
          b.className = "btn btn--secondary";
          b.type = "button";
          b.textContent = "Secondary";
          return b;
        };
        const inside = make(), outside = make();
        document.querySelector('[data-ground="inverse"]')!.prepend(inside);
        document.getElementById("main-content")!.prepend(outside);
        const i = getComputedStyle(inside), o = getComputedStyle(outside);
        return {
          fill: i.backgroundColor,
          page: o.backgroundColor,
          same: rgb(i.backgroundColor).join() === rgb(o.backgroundColor).join(),
          label: contrast(i.color, i.backgroundColor),
        };
      });
      check(
        !r.same && r.label >= 4.5,
        `${group}: B19 ${scheme}, a secondary button on an inverse ground takes the remapped fill, not the page's (${r.fill} vs ${r.page}), its label ≥ 4.5:1 (${
          r.label.toFixed(2)
        })`,
      );
    });
  }

  // B20 / B23: the collapsed rail. A head button keeps room for its icon;
  // a Dropdown panel in the head is drawn as in the expanded sidebar.
  await at("sidebar", { still: true }, async (p) => {
    const read = () =>
      p.evaluate(() => {
        const panel = document.getElementById("cat-sb-full-org-panel")!;
        return [
          ...panel.querySelectorAll(".menu__link, .menu__link-label, .menu__badge, .menu__caret, .menu__shortcut"),
        ]
          .map((el) => {
            const cs = getComputedStyle(el), b = el.getBoundingClientRect();
            return `${el.className} ${cs.display} ${cs.position} ${cs.justifyContent} ${Math.round(b.width)}x${
              Math.round(b.height)
            }`;
          });
      });
    await p.evaluate(() => {
      const panel = document.getElementById("cat-sb-full-org-panel")!;
      panel.innerHTML = '<div class="dropdown__body"><ul class="menu__list">' +
        '<li><a class="menu__link" href="#"><span class="menu__link-label">Acme Inc.</span><span class="menu__badge">3</span><span class="menu__shortcut"><kbd class="kbd__key">1</kbd></span></a></li>' +
        '<li><button class="menu__link" type="button"><span class="menu__link-label">Open recent</span><span class="menu__caret" aria-hidden="true">›</span></button></li>' +
        "</ul></div>";
      panel.hidden = false;
    });
    // Measured at rest: the panel grows in.
    await p.waitForFunction(
      () => document.getElementById("cat-sb-full-org-panel")!.getAnimations().length === 0,
      { polling: 50, timeout: 5000 },
    );
    const expanded = await read();
    const rail = await p.evaluate(() => {
      const sb = document.getElementById("cat-sb-full")!;
      sb.classList.add("sidebar--collapsed");
      const btn = document.getElementById("cat-sb-full-create")!;
      const probe = document.createElement("span");
      probe.style.setProperty("padding-inline", "var(--space-2)");
      btn.after(probe);
      const want = getComputedStyle(probe).paddingInlineStart;
      probe.remove();
      const svg = btn.querySelector("svg")!;
      return {
        pad: getComputedStyle(btn).paddingInlineStart,
        want,
        icon: Math.round(svg.getBoundingClientRect().width),
        iconWant: Number(svg.getAttribute("width")),
      };
    });
    check(
      rail.pad === rail.want && rail.icon === rail.iconWant,
      `${group}: B20 a collapsed rail's head button pads by --space-2 and its icon keeps its size (padding ${rail.pad}, expected ${rail.want}; icon ${rail.icon}px, expected ${rail.iconWant}px)`,
    );
    const collapsed = await read();
    const changed = collapsed.filter((c, i) => c !== expanded[i]);
    check(
      expanded.length >= 7 && changed.length === 0,
      `${group}: B23 a Dropdown panel in a collapsed rail's head is drawn as in the expanded sidebar (changed: ${
        changed.join(" · ")
      }; expanded: ${expanded.join(" · ")})`,
    );
  });

  // B21: on paper the uptime and heatmap days are drawn at rest, even where
  // the entrance never ran (print emulated before the page loads).
  for (
    const [name, list, day, motion] of [
      ["uptime-bar", "uptime", ".uptime__day", "transform"],
      ["activity-heatmap", "heatmap", ".heatmap__day", "scale"],
    ] as const
  ) {
    await at(name, { width: 1440, height: 300, print: true }, async (p) => {
      const d = await p.evaluate(
        (list, day, motion) => {
          const waiting = document.querySelector(`.${list}--rise:not(.is-in)`) ?? (() => {
            const all = document.querySelectorAll(`.${list}`);
            const last = all[all.length - 1];
            last.classList.add(`${list}--rise`);
            return last;
          })();
          const cs = getComputedStyle(waiting.querySelector(day)!);
          return { opacity: cs.opacity, motion: cs.getPropertyValue(motion) };
        },
        list,
        day,
        motion,
      );
      check(
        d.opacity === "1" && d.motion === "none",
        `${group}: B21 printed before its entrance, a ${day} is drawn at rest (opacity ${d.opacity}, ${motion} ${d.motion})`,
      );
    });
  }

  // B24: on a phone a cards table drops its frame. The cards line up with
  // the column (no inline padding) and keep the block padding as the gap to
  // the toolbar and footer, which become plain rows; inside a frame of its
  // own (an Explorer, a flush Card body, a flush table) the inset stays.
  await at("data-table", { width: 375, height: 812 }, async (p) => {
    const f = await p.$eval("#cat-dt-cards", (t) => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.paddingTop = "var(--space-3)";
      t.append(probe);
      const space3 = getComputedStyle(probe).paddingTop;
      probe.remove();
      const cs = getComputedStyle(t), s = getComputedStyle(t.querySelector(".data-table__scroll")!);
      const foot = t.querySelector(":scope > .data-table__footer");
      const fs = foot ? getComputedStyle(foot) : undefined;
      return {
        frame: [cs.borderTopColor, cs.borderTopLeftRadius, cs.backgroundColor, s.backgroundColor],
        scroll: [s.paddingTop, s.paddingLeft],
        footer: fs ? [fs.paddingLeft, fs.borderTopWidth, fs.backgroundColor] : ["no footer"],
        space3,
      };
    });
    check(
      JSON.stringify(f.frame) === JSON.stringify(["rgba(0, 0, 0, 0)", "0px", "rgba(0, 0, 0, 0)", "rgba(0, 0, 0, 0)"]),
      `${group}: B24 below 768px a cards table has no frame (border, radius, ground, scroll ground: ${
        f.frame.join(", ")
      })`,
    );
    check(
      f.scroll[0] === f.space3 && f.scroll[1] === "0px",
      `${group}: B24 below 768px a cards table's scroll box keeps --space-3 (${f.space3}) above its cards and none beside them (${
        f.scroll.join(", ")
      })`,
    );
    check(
      JSON.stringify(f.footer) === JSON.stringify(["0px", "0px", "rgba(0, 0, 0, 0)"]),
      `${group}: B24 below 768px a cards table's footer is a plain row (padding-left, border-top, ground: ${
        f.footer.join(", ")
      })`,
    );
  });
  await at("explorer", { width: 375, height: 812 }, async (p) => {
    const e = await p.$eval("#cat-explorer-files-table", (t) => {
      const probe = document.createElement("span");
      probe.style.position = "absolute";
      probe.style.paddingLeft = "var(--space-3)";
      t.append(probe);
      const space3 = getComputedStyle(probe).paddingLeft;
      probe.remove();
      return {
        cards: t.classList.contains("data-table--cards"),
        pad: getComputedStyle(t.querySelector(".data-table__scroll")!).paddingLeft,
        space3,
      };
    });
    check(
      e.cards && e.pad === e.space3 && e.pad !== "0px",
      `${group}: B24 below 768px a cards table inside a framed Explorer keeps its --space-3 inset (${
        JSON.stringify(e)
      })`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * review3Css: the CSS sweep: grounds, offsets, disabled looks, touch, print queries.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3Css(group: string): Promise<void> {
  const catalogue = "[data-catalogue]";
  const TYPED = ':is(textarea.input, input, [contenteditable="true"])' +
    ":not([type=checkbox], [type=radio], [type=range], [type=file], [type=color], [type=hidden], [type=submit])";

  // A-05 and its siblings: iOS zooms the page in on a field under 16px.
  for (
    const name of [
      ...["input", "textarea", "combobox", "select", "timepicker", "datetimepicker", "number-input", "otp", "editor"],
      ...["chat", "inline-edit", "color-picker", "card-fields", "transfer", "dropdown", "command", "data-table"],
      ...["pricing", "shortcuts", "explorer"],
    ]
  ) {
    await r3At(group, name, { touch: true, width: 390 }, async (p) => {
      const small = await p.$$eval(`${catalogue} ${TYPED}`, (els) => ({
        coarse: matchMedia("(pointer: coarse)").matches,
        n: els.length,
        small: els.filter((el) => parseFloat(getComputedStyle(el).fontSize) < 16)
          .map((el) => `${el.className} ${getComputedStyle(el).fontSize}`),
      }));
      check(small.coarse && small.n > 0, `${name}: the touch pass found nothing to measure`);
      check(
        small.small.length === 0,
        `${name}: a typed-into field under 16px on a touch screen makes iOS zoom in: ${
          [...new Set(small.small)].slice(0, 4).join(", ")
        } — font-size: max(var(--field-font-size-min), …)`,
      );
    });
  }
  await r3At(group, "input", {}, async (p) => {
    const sizes = await p.$$eval(`${catalogue} :is(.input--sm, .input:not(.input--sm, .input--lg))`, (els) => [
      ...new Set(els.map((el) => getComputedStyle(el).fontSize)),
    ]);
    check(sizes.sort().join() === "13px,15px", `input: with a mouse the text keeps its sizes (${sizes})`);
  });

  // X2-09, E-19, F-18, G-15: 44px targets. [page, control, sides that reach out]
  const targets: [string, string, "both" | "height"][] = [
    ["select", ".select__clear", "both"],
    ["combobox", ".combobox__create-open", "height"],
    ["datepicker", ".datepicker__clear", "both"],
    ["datepicker", ".datepicker__nav", "height"],
    ["datepicker", ".datepicker__preset", "height"],
    ["datepicker", ".datepicker__apply", "height"],
    ["timepicker", ".timepicker__clear", "both"],
    ["timepicker", ".timepicker__toggle", "height"],
    ["input", ".input-clear__button", "both"],
    ["input", ".password__reveal", "both"],
    ["file-input", ".file-input__clear", "both"],
    ["dropzone", ".dropzone__remove", "both"],
    ["tooltip", ".info-tip__button", "both"],
    ["tree", ".tree__toggle", "height"],
    ["tree", ".tree__row", "both"],
    ["data-table", ".data-table__sort", "height"],
    ["explorer", ".explorer__view", "height"],
    ["breadcrumb", ".breadcrumb__more-button", "both"],
    ["menu", ".menu__disclosure", "both"],
    ["menubar", ".menubar__button", "both"],
    ["scrollspy", ".scrollspy__link", "both"],
    ["wizard", ".wizard__step-link", "both"],
    ["command", ".command__item", "both"],
    ["toast", ".toast__action", "height"],
    ["banner", ".banner__action", "both"],
    ["action-strip", ".action-strip__more", "both"],
    ["carousel", ".carousel__rotate", "both"],
    ["site-footer", ".site-footer__social-link", "both"],
    ["testimonial", "a.testimonial__source", "both"],
    ["logo-cloud", ".logo-cloud__pause", "both"],
    ["compare-table", ".compare-table__action > .btn", "height"],
  ];
  for (const name of new Set(targets.map(([n]) => n))) {
    await r3At(group, name, { touch: true, width: 390, height: 844, still: true }, async (p) => {
      for (const [, selector, sides] of targets.filter(([n]) => n === name)) {
        const got = await p.$$eval(`${catalogue} ${selector}`, (els, sides) => {
          const el = els.find((e) => {
            const r = e.getBoundingClientRect();
            return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility === "visible" &&
              !e.matches(":disabled");
          });
          if (!el) return "none on show";
          el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
          const r = el.getBoundingClientRect();
          const cx = r.left + r.width / 2;
          const cy = r.top + r.height / 2;
          // Just inside each edge of a 44px box centred on the control.
          const points: [string, number, number][] = [["top", cx, cy - 21], ["bottom", cx, cy + 21]];
          if (sides === "both") points.push(["left", cx - 21, cy], ["right", cx + 21, cy]);
          const missed = points.filter(([, x, y]) => {
            const hit = document.elementFromPoint(x, y);
            return !(hit && (el === hit || el.contains(hit)));
          }).map(([side]) => side);
          return missed.length ? `missed at the ${missed.join(", ")} (${r.width}x${r.height})` : "";
        }, sides);
        check(got === "", `${name}: ${selector} has no 44px target on a touch screen: ${got}`);
      }
    });
  }
  await r3At(group, "select", {}, async (p) => {
    const before = await p.$eval(`${catalogue} .select__clear`, (el) => getComputedStyle(el, "::before").content);
    check(before === "none", "select: the 44px target is a touch screen's only");
  });

  // X2-08: one clear button.
  for (
    const [name, selector] of [
      ["select", ".select__clear"],
      ["datepicker", ".datepicker__clear"],
      ["timepicker", ".timepicker__clear"],
      ["input", ".input-clear__button"],
      ["file-input", ".file-input__clear:not(.file-input__clear--text)"],
    ]
  ) {
    await r3At(group, name, {}, async (p) => {
      const boxes = await p.$$eval(`${catalogue} ${selector}`, (els) => [
        ...new Set(
          els.filter((el) => el.getClientRects().length > 0).map((el) => {
            const c = getComputedStyle(el);
            const icon = el.querySelector("svg")!.getBoundingClientRect();
            return `${c.width} ${c.height} icon ${icon.width} radius ${c.borderRadius} ${c.transitionProperty}`;
          }),
        ),
      ]);
      check(
        boxes.length === 1 && boxes[0] === "24px 24px icon 14 radius 5px scale",
        `${name}: the clear button is not the kit's one (24px, 14px icon, gives on a press): ${boxes.join(" | ")}`,
      );
    });
  }

  // X2-07: a Select's and a Combobox's text starts where an Input's does.
  const inset = (p: Page, selector: string) =>
    p.$eval(selector, (el) => {
      const frame = (el.closest(".combobox__field") ?? el).getBoundingClientRect();
      return el.getBoundingClientRect().left + parseFloat(getComputedStyle(el).paddingInlineStart) - frame.left;
    });
  for (const [size, x] of [["sm", 8], ["md", 12], ["lg", 16]] as const) {
    for (const name of ["select", "combobox"]) {
      await r3At(group, name, {}, async (p) => {
        await p.evaluate((size) => {
          const host = document.createElement("div");
          host.id = "r3-css-inset";
          const size_ = size === "md" ? "" : size;
          host.innerHTML = `<input class="input ${size_ && `input--${size_}`}">
            <div class="select ${size_ && `select--${size_}`}"><div class="combobox select__ui"><div
              class="combobox__field"><button type="button" class="combobox__input select__button">A</button></div></div></div>
            <div class="combobox ${size_ && `combobox--${size_}`}"><div class="combobox__field"><input
              class="combobox__input"></div></div>
            <div class="combobox combobox--multi ${size_ && `combobox--${size_}`}"><div class="combobox__field"><input
              class="combobox__input"></div></div>`;
          document.querySelector("[data-catalogue]")!.append(host);
        }, size);
        const field = await inset(p, "#r3-css-inset > .input");
        const border = await p.$eval(
          "#r3-css-inset > .input",
          (el) => parseFloat(getComputedStyle(el).borderLeftWidth),
        );
        const others = [
          await inset(p, "#r3-css-inset .select__button"),
          await inset(p, "#r3-css-inset > .combobox:not(.combobox--multi) .combobox__input"),
          await inset(p, "#r3-css-inset > .combobox--multi .combobox__input"),
        ];
        // The input's own edge is outside its border; the wrapped ones count it already.
        check(
          field === x && others.every((o) => o === x + border),
          `${name} ${size}: Select, Combobox and multi text start at ${others}, an Input's at ${field + border}`,
        );
      });
    }
  }

  // X2-04: a hovered row answers on the page's own ground, in both schemes.
  for (
    const [name, selector] of [
      ["menu", "button.menu__link:not([aria-current], :disabled), a.menu__link:not([aria-current])"],
      ["pagination", 'a.pagination__link:not([aria-current="page"], [aria-disabled="true"])'],
      ["tree", '.tree__item:not([aria-selected="true"]) > .tree__row'],
    ]
  ) {
    for (const scheme of ["light", "dark"] as const) {
      await r3At(group, name, { scheme, still: true }, async (p) => {
        const el = (await p.$(`${catalogue} :is(${selector})`))!;
        await el.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
        const ground = () =>
          el.evaluate((e) => {
            for (let n: Element | null = e; n; n = n.parentElement) {
              const bg = getComputedStyle(n).backgroundColor;
              if (bg !== "rgba(0, 0, 0, 0)") return bg;
            }
            return "";
          });
        await p.mouse.move(0, 0);
        const rest = await ground();
        await el.hover();
        const over = await ground();
        check(rest !== over, `${name} (${scheme}): a hovered row keeps its resting ground (${rest})`);
      });
    }
  }

  // X2-11, A-15: disabled looks.
  await r3At(group, "input", {}, async (p) => {
    const look = await p.evaluate(() => {
      const host = document.createElement("div");
      host.innerHTML = `<input class="input" disabled><div class="input-group"><span class="input-group__addon">$</span
        ><input class="input input-group__control" disabled></div>`;
      document.querySelector("[data-catalogue]")!.append(host);
      return [...host.children].map((el) => {
        const c = getComputedStyle(el);
        return [c.backgroundColor, c.borderTopColor, c.boxShadow, c.cursor, c.color].join(" ");
      });
    });
    check(look[0] === look[1], `input: a disabled InputGroup does not look disabled (${look.join(" | ")})`);
  });
  await r3At(group, "tabs", {}, async (p) => {
    const off = await p.$$eval(`${catalogue} .tabs__tab[aria-disabled="true"]`, (els) =>
      els.map((el) => {
        const c = getComputedStyle(el);
        return `${c.opacity} ${c.cursor}`;
      }));
    const token = await p.evaluate(() =>
      getComputedStyle(document.documentElement).getPropertyValue("--disabled-opacity")
    );
    check(
      off.length > 0 && off.every((o) => o === `${parseFloat(token)} not-allowed`),
      `tabs: a disabled tab fades by --disabled-opacity (${off}, ${token})`,
    );
  });
  await r3At(group, "rating", {}, async (p) => {
    const same = await p.evaluate(() => {
      const host = document.createElement("div");
      host.innerHTML = '<div class="rating rating--disabled"></div><i style="color: var(--color-disabled-text)"></i>';
      document.body.append(host);
      return getComputedStyle(host.children[0]).color === getComputedStyle(host.children[1]).color;
    });
    check(same, "rating: a disabled Rating's empty stars take the disabled text colour, not its ground");
  });

  // D-01, A-22: code and codes read left to right on a right-to-left page.
  for (const [name, selector] of [["code", ".code__pre"], ["diff", ".diff__text"], ["prose", ".prose pre"]]) {
    await r3At(group, name, { rtl: true }, async (p) => {
      const read = await p.$$eval(`${catalogue} ${selector}`, (els) =>
        els.map((el) => {
          const c = getComputedStyle(el);
          return `${c.direction} ${c.textAlign}`;
        }));
      check(
        read.length > 0 && read.every((r) => r === "ltr left"),
        `${name}: ${selector} follows the page right to left (${[...new Set(read)].join(", ")})`,
      );
    });
  }
  await r3At(group, "otp", { rtl: true }, async (p) => {
    const cells = await p.$$eval(
      `${catalogue} .otp:first-of-type .otp__cell`,
      (els) => els.slice(0, 2).map((el) => el.getBoundingClientRect().left),
    );
    check(cells[0] < cells[1], `otp: the first digit is not the leftmost right to left (${cells})`);
  });

  // X2 minor: a panel grows from its trigger's side right to left too.
  await r3At(group, "popover", { rtl: true }, async (p) => {
    const start = await p.evaluate(() => {
      const root = document.createElement("div");
      root.className = "popover popover--start";
      root.innerHTML = '<div class="popover__panel">A panel</div>';
      document.querySelector("[data-catalogue]")!.append(root);
      const panel = root.firstElementChild as HTMLElement;
      return [parseFloat(getComputedStyle(panel).transformOrigin), panel.offsetWidth];
    });
    check(Math.abs(start[0] - start[1]) < 1, `popover: right to left the panel still grows from its left (${start})`);
  });

  // X2-06: paper is about 718px wide and is not a phone.
  await r3At(group, "transfer", { print: true, width: 718 }, async (p) => {
    const columns = await p.$eval(`${catalogue} .transfer__ui`, (el) => getComputedStyle(el).gridTemplateColumns);
    check(columns.split(" ").length === 3, `transfer: paper gets the phone's one column (${columns})`);
  });
  await r3At(group, "explorer", { print: true, width: 718 }, async (p) => {
    const picker = await p.$eval(`${catalogue} .explorer__picker`, (el) => getComputedStyle(el).display);
    check(picker === "none", "explorer: paper gets the phone's folder picker");
  });
}

/* ---------------------------------------------------------------------------
 * review3S: what the second review found in stylesheets.
 * Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function review3S(group: string): Promise<void> {
  // A compact table on touch: the sort link's 44px target stays inside the header row.
  await r3At(group, "data-table", { width: 1024, touch: true }, async (p) => {
    const seen = await p.evaluate(() => {
      const root = document.getElementById("cat-dt-1")!;
      root.classList.add("data-table--compact");
      const row = root.querySelector<HTMLElement>("tbody tr")!;
      const sort = root.querySelector<HTMLElement>("thead .data-table__sort")!;
      sort.scrollIntoView({ block: "center", behavior: "instant" });
      const top = row.getBoundingClientRect().top;
      const at = sort.getBoundingClientRect();
      return {
        coarse: matchMedia("(pointer: coarse)").matches,
        hits: [1, 4].map((y) => document.elementFromPoint(at.left + at.width / 2, top + y)?.closest("tr") === row),
      };
    });
    check(seen.coarse, "data-table: the touch page does not report a coarse pointer");
    check(
      seen.hits.every(Boolean),
      "data-table: on a touch screen a tap on the top of a compact table's first row hits the sort link",
    );
  });
  await r3At(group, "data-table", {}, async (p) => {
    const height = await p.$eval("#cat-dt-card thead th", (el) => el.getBoundingClientRect().height);
    check(height < 30, `data-table: a compact header is ${height}px tall with a mouse, expected 28`);
  });

  // An open row menu inside a hovered row keeps the menu's own hover ground.
  await r3At(group, "data-table", { still: true }, async (p) => {
    await p.$eval("#cat-dt-menu", (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
    await p.hover("#cat-dt-menu tbody tr");
    await p.click("#cat-dt-menu tbody tr [data-row-actions]");
    await pause(400);
    const item = "#cat-dt-menu tbody tr .data-table__row-menu-item:not(.data-table__row-menu-item--danger)";
    await p.hover(item);
    await pause(100);
    const seen = await p.$eval(item, (el) => {
      const probe = document.createElement("i");
      document.body.append(probe);
      const colour = (name: string) => {
        probe.style.background = `var(${name})`;
        return getComputedStyle(probe).backgroundColor;
      };
      const out = {
        hovered: el.matches(":hover") && el.closest("tr")!.matches(":hover"),
        ground: getComputedStyle(el).backgroundColor,
        menu: colour("--color-surface-sunken"),
        row: colour("--color-border"),
      };
      probe.remove();
      return out;
    });
    check(
      seen.hovered && seen.ground === seen.menu && seen.menu !== seen.row,
      `data-table: a row menu's item hovers in the row's ground (${JSON.stringify(seen)})`,
    );
  });

  // A multi combobox's side paddings mirror.
  for (const rtl of [false, true]) {
    await r3At(group, "combobox", { rtl }, async (p) => {
      const [left, right] = await p.$eval(".combobox--multi .combobox__field", (el) => {
        const style = getComputedStyle(el);
        return [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)];
      });
      check(
        rtl ? left > right : left < right,
        `combobox: a multi field's paddings do not follow the direction (rtl ${rtl}: left ${left}, right ${right})`,
      );
    });
  }

  // The colour picker's panel: the same distance from its field on either side.
  await r3At(group, "color-picker", { still: true }, async (p) => {
    const gaps = await p.evaluate(async () => {
      const root = document.getElementById("cat-cp-1")!.closest<HTMLElement>("[data-color-picker]")!;
      const panel = root.querySelector<HTMLElement>(".color-picker__panel")!;
      root.scrollIntoView({ block: "center", behavior: "instant" });
      panel.hidden = false;
      await Promise.all(panel.getAnimations().map((a) => a.finished));
      const below = panel.getBoundingClientRect().top - root.getBoundingClientRect().bottom;
      root.classList.add("color-picker--above");
      await Promise.all(panel.getAnimations().map((a) => a.finished));
      return { below, above: root.getBoundingClientRect().top - panel.getBoundingClientRect().bottom };
    });
    check(
      Math.abs(gaps.below - gaps.above) < 0.6 && gaps.below > 0,
      `color-picker: the panel's gap differs by side (${JSON.stringify(gaps)})`,
    );
  });

  // edge-fade: the side that holds more fades, in both directions.
  for (const rtl of [false, true]) {
    await r3At(group, "tabs", { rtl }, async (p) => {
      const masks = await p.$eval(".tabs__list", (el) =>
        [["end"], ["start"], ["start", "end"]].map((sides) => {
          const copy = el.cloneNode(false) as HTMLElement;
          copy.removeAttribute("data-more-start");
          copy.removeAttribute("data-more-end");
          for (const side of sides) copy.setAttribute(`data-more-${side}`, "");
          el.after(copy);
          const mask = getComputedStyle(copy).maskImage;
          copy.remove();
          return /to left/.test(mask)
            ? "left"
            : (mask.match(/transparent|rgba\(0, 0, 0, 0\)/g) ?? []).length === 2
            ? "both"
            : "right";
        }));
      const want = rtl ? "left right both" : "right left both";
      check(masks.join(" ") === want, `tabs: more at end / start / both fades ${masks.join(" ")}, expected ${want}`);
    });
  }
}

/* ---------------------------------------------------------------------------
 * decidedTouch: touch sizes of packed controls.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedTouch(group: string): Promise<void> {
  const names = entries.filter((e) => e.group === group).map((e) => e.name);

  /** A control the 44px rule does not hold in full: what it matches, the height it still has, why, and its width when under 24. */
  const EXEMPT: [string, number, string, number?][] = [
    // Text, not a control of its own.
    [":is(p, li, dd, td, th, figcaption, label, span, small, div) > a:not([class])", 0, "a link in running text"],
    [".data-table__row-link, .inbox__footer a, .live-feed__title a, .kanban__card-title", 0, "a link that is its text"],
    [".alert__aside a", 0, "a link beside a message"],
    [".logo-cloud__link", 24, "a picture that is its own size"],
    [".editor__surface *", 0, "content being edited"],
    [
      ".stat__link, .card__title-link, .card__select, .feature-grid__link, .list-group__link",
      0,
      "stretched: its ::after covers the whole card or row",
    ],
    // Drawn by another library, or the browser's own.
    [".chart *", 0, "ApexCharts draws its legend and menu"],
    [
      ".input--sm, .input-clear > .input, .file-input__input",
      30,
      "a plain <input> has no ::before; the browser gives a near miss to the field (checked below)",
    ],
    ['[data-density="compact"] .input', 37, "the same plain <input>, where the page asks for compact fields"],
    [".datepicker__field--range .datepicker__part", 28, "the line it stands on: a range may wrap to a second one"],
    [".input, .dropdown__search-input", 42, "44px with its frame; the 1px border is the wrapper's"],
    [".combobox--multi .combobox__input", 18, "a press anywhere in the field reaches it"],
    [".select__button", 28, "a press anywhere in the field reaches it", 0],
    [".cat-row > .slider .slider__input", 44, "a sample that is given no width", 0],
    [".otp[data-otp-state] .otp__cell", 0, "closing in on the tick after the code was accepted"],
    // Rows whose neighbours leave less: the area ends half-way to the next.
    [".data-table__table *, .data-table__bulk *, .data-table__row-actions *", 24, "a table's rows are 28 to 38px"],
    [".combobox__token-remove", 24, "tokens stand 4px apart"],
    [".segmented__label", 28, "the options scroll sideways, so the frame clips what reaches past it"],
    [".pricing__features .info-tip__button", 32, "one line of a list each"],
    [
      ":is(.alert__actions, .card__actions, .card-grid__actions, .cluster, .empty__actions, .form-actions, .page-header__actions, .toolbar__end) > *, :is(.alert__actions, .card__actions, .card-grid__bar, .cluster, .page-header__actions, .toolbar, .toolbar__end) .btn--sm",
      36,
      "a row that wraps to lines 8px apart",
    ],
    [":is(.datepicker--sm, .timepicker--sm) *", 32, "a small date and time stand 8px apart when they wrap"],
    [".fab--sm.fab--static", 40, "a sample in the page: a real one is fixed, with an area"],
    [".swipe-row__close, .carousel__track, .logo-cloud__viewport", 30, "fills its row, or only scrolls"],
  ];
  /** Two press areas that may meet: what, and why. */
  const MAY_MEET: [string, string, string][] = [
    [".data-table__select-hit", ".data-table__expand-toggle, .data-table__group-toggle", "4px; the toggle is on top"],
    [
      ".select__button, .combobox__input, .file-input__input",
      ".select__clear, .combobox__clear, .file-input__clear",
      "the × lies over its own field",
    ],
    [".info-tip__button", ".info-tip__button", "two samples side by side; an (i) follows a word"],
  ];

  /** Runs in the page: each control's box, its press area (the ::before) and what is wrong with them. */
  const measure = (p: Page, scope: string) =>
    p.evaluate(
      (scope, EXEMPT, MAY_MEET) => {
        type Box = { x1: number; x2: number; y1: number; y2: number };
        const area = (el: Element): Box => {
          const r = el.getBoundingClientRect();
          const a = { x1: r.left, x2: r.right, y1: r.top, y2: r.bottom };
          const s = getComputedStyle(el, "::before");
          if (s.content === "none" || s.position !== "absolute" || !s.translate.startsWith("-50%")) return a;
          const [w, h] = [parseFloat(s.width) / 2, parseFloat(s.height) / 2];
          const [x, y] = [(a.x1 + a.x2) / 2, (a.y1 + a.y2) / 2];
          return {
            x1: Math.min(a.x1, x - w),
            x2: Math.max(a.x2, x + w),
            y1: Math.min(a.y1, y - h),
            y2: Math.max(a.y2, y + h),
          };
        };
        const clipped = (el: Element, a: Box): Box => {
          const out = { ...a };
          for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
            if (getComputedStyle(up).overflowX === "visible") continue;
            const r = up.getBoundingClientRect();
            out.x1 = Math.max(out.x1, r.left);
            out.x2 = Math.min(out.x2, r.right);
            out.y1 = Math.max(out.y1, r.top);
            out.y2 = Math.min(out.y2, r.bottom);
          }
          return out;
        };
        const NATIVE = "input[type=checkbox], input[type=radio]";
        const seen = new Set<Element>();
        const list: { el: Element; r: DOMRect; a: Box; c: Box }[] = [];
        for (
          let el of document.querySelectorAll(
            `:is(${scope}) :is(a[href], button, input:not([type=hidden]), select, textarea, summary, [role=option])`,
          )
        ) {
          // A checkbox or a radio is pressed on its label.
          if (el.matches(NATIVE)) el = el.closest("label") ?? (el as HTMLInputElement).labels?.[0] ?? el;
          if (seen.has(el) || el.closest("[inert], .site-case-meta, .cat-case__head")) continue;
          seen.add(el);
          if (el.matches(":disabled, [aria-disabled=true]") || !el.checkVisibility({ checkVisibilityCSS: true })) {
            continue;
          }
          if (
            getComputedStyle(el).pointerEvents === "none" ||
            getComputedStyle(el).opacity === "0" && !el.matches("input")
          ) {
            continue;
          }
          const r = el.getBoundingClientRect();
          if (r.width <= 2 || r.height <= 2) continue; // visually hidden: its label is the target
          const a = area(el);
          list.push({ el, r, a, c: clipped(el, a) });
        }
        const say = (el: Element) =>
          `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} (#${el.closest("[id]")?.id ?? "?"})`;
        const small: string[] = [];
        for (const { el, a } of list) {
          const need = EXEMPT.find(([selector]) => el.matches(selector));
          const [w, h] = [a.x2 - a.x1, a.y2 - a.y1];
          if (h < (need ? need[1] : 44) - 0.6) small.push(`${say(el)} is ${w.toFixed(0)}x${h.toFixed(0)}`);
          else if (w < (need?.[2] ?? 24) - 0.6 && need?.[1] !== 0) {
            small.push(`${say(el)} is only ${w.toFixed(0)} wide`);
          }
        }
        const meet: string[] = [];
        const cut = (a: Box, b: Box) => [
          Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1),
          Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1),
        ];
        const box = (r: DOMRect) => ({ x1: r.left, x2: r.right, y1: r.top, y2: r.bottom });
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const [A, B] = [list[i], list[j]];
            const [x, y] = cut(A.c, B.c);
            if (x <= 1.2 || y <= 1.2 || A.el.contains(B.el) || B.el.contains(A.el)) continue;
            const [bx, by] = cut(box(A.r), box(B.r));
            if (bx > 1.2 && by > 1.2) continue; // the controls themselves lie over each other (a stretched link)
            if (
              MAY_MEET.some(([m, n]) => A.el.matches(m) && B.el.matches(n) || A.el.matches(n) && B.el.matches(m))
            ) continue;
            meet.push(`${say(A.el)} and ${say(B.el)} share ${x.toFixed(1)}x${y.toFixed(1)}`);
          }
        }
        return { n: list.length, coarse: matchMedia("(pointer: coarse)").matches, small, meet };
      },
      scope,
      EXEMPT.map(([a, b, , d]) => [a, b, d ?? 24] as [string, number, number]),
      MAY_MEET.map(([a, b]) => [a, b] as [string, string]),
    );
  const report = (name: string, where: string, r: Awaited<ReturnType<typeof measure>>) => {
    const some = (l: string[]) => `${l.slice(0, 4).join("; ")}${l.length > 4 ? ` and ${l.length - 4} more` : ""}`;
    check(r.coarse, `${name}: the touch pass does not report a coarse pointer`);
    check(
      r.small.length === 0,
      `${name}${where}: too small for a finger (44 high, 24 wide, or its exemption in decidedTouch): ${some(r.small)}`,
    );
    check(
      r.meet.length === 0,
      `${name}${where}: press areas overlap: ${some(r.meet)}. Give the row --press-room-block / --press-room-inline`,
    );
  };

  const PANELS: Record<string, [string, string]> = {
    select: ["#cat-select .select__button", ".combobox__list.is-open, .combobox.is-open .combobox__list"],
    datepicker: ["#cat-dp-1-trigger", "#cat-dp-1-panel"],
    timepicker: ["#cat-timepicker .timepicker__toggle", ".timepicker.is-open .timepicker__list"],
    "color-picker": ["#cat-cp-alpha", "#cat-cp-alpha-panel"],
    card: ["#cat-card-menu-menu > button", "#cat-card-menu-menu-panel"],
  };
  await pool(names, (name) =>
    r3At(group, name, { touch: true, width: 390, height: 844, reduced: true }, async (p) => {
      report(name, "", await measure(p, "[data-catalogue]"));
      if (!PANELS[name]) return;
      const [opener, panel] = PANELS[name];
      await p.$eval(opener, (el) => {
        el.scrollIntoView({ block: "center", behavior: "instant" });
        (el as HTMLElement).click();
      });
      await pause(200);
      const open = await measure(p, panel);
      check(open.n > 0, `${name}: ${opener} opened nothing at ${panel}`);
      report(name, ", its panel", open);
    }));

  // A tablet keeps the table: rows as high as the text, where one row's press area must end before the next.
  for (const name of ["data-table", "explorer"]) {
    await r3At(group, name, { touch: true, width: 820, reduced: true }, async (p) => {
      report(name, " (820)", await measure(p, "[data-catalogue]"));
    });
  }

  // A mouse layout is what it is without the touch rules: every box, with the coarse blocks cut out.
  const css = await readTextFile("dist/ui.css");
  let plain = "";
  let cuts = 0;
  for (let at = 0; at < css.length;) {
    const next = css.indexOf("@media", at);
    if (next < 0) {
      plain += css.slice(at);
      break;
    }
    const open = css.indexOf("{", next);
    const query = css.slice(next + 6, open);
    plain += css.slice(at, next);
    if (query.includes("not all") || !query.split(",").every((q) => /pointer: ?coarse/.test(q))) {
      plain += css.slice(next, open + 1);
      at = open + 1;
      continue;
    }
    cuts++;
    let depth = 1;
    at = open + 1;
    while (depth) depth += css[at] === "{" ? 1 : css[at] === "}" ? -1 : 0, at++;
  }
  check(
    cuts > 20 && !/--press-room|translate:-50% -50%;?\}\s*:where/.test(plain),
    `decidedTouch: cut ${cuts} touch blocks`,
  );
  const sizes = (p: Page) =>
    p.evaluate(() =>
      [...document.querySelectorAll("[data-catalogue] *")]
        .filter((el) => !el.closest("svg, .chart, .spinner, .toast"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const scrolls = getComputedStyle(el).overflowX !== "visible";
          return `${el.tagName}.${el.getAttribute("class") ?? ""} ${
            [r.width, r.height, scrolls ? el.scrollWidth : 0, scrolls ? el.scrollHeight : 0].map((n) => n.toFixed(1))
          }`;
        })
    );
  const differs = (a: string[], b: string[]) => a.flatMap((x, i) => x === b[i] ? [] : [`${x} became ${b[i]}`]);
  const TOUCHED = ["rating", "calendar", "button", "card-grid", "timepicker", "select", "combobox", "datepicker"]
    .concat(["color-picker", "transfer", "alert", "form", "toggle", "segmented", "data-table", "slider", "choice"])
    .concat(["switch", "carousel", "editor", "file-input", "number-input", "monthpicker", "datetimepicker"]);
  await pool(
    TOUCHED.filter((n) => names.includes(n)),
    (name) =>
      r3At(group, name, { reduced: true, still: true }, async (p) => {
        const before = await sizes(p);
        await p.evaluate(async (text) => {
          const link = document.querySelector<HTMLLinkElement>('link[rel=stylesheet][href*="dist/ui.css"]')!;
          const style = document.createElement("style");
          style.textContent = text;
          link.replaceWith(style);
          await new Promise((done) => setTimeout(done, 200));
        }, plain);
        const after = await sizes(p);
        const moved = differs(before, after);
        check(
          before.length === after.length && before.length > 50 && moved.length === 0,
          `${name}: the touch rules change a mouse layout: ${moved.slice(0, 3).join("; ")}`,
        );
      }),
  );

  // The area is invisible: with it gone, nothing on a touch page is a pixel taller, wider or scrolls further.
  for (const name of ["button", "card-grid", "data-table", "action-strip", "toolbar", "calendar", "list-group"]) {
    await r3At(group, name, { touch: true, width: 390, reduced: true, still: true }, async (p) => {
      const before = await sizes(p);
      await p.addStyleTag({ content: ".btn--sm::before, .btn-group--sm .btn::before { content: none !important; }" });
      const moved = differs(before, await sizes(p)).filter((line) => !/^(BUTTON|A)\./.test(line));
      check(moved.length === 0, `${name}: a small button's press area moves the page: ${moved.slice(0, 3).join("; ")}`);
      const tall = await p.$$eval(
        "[data-catalogue] .btn--sm",
        (els) => els.map((el) => (el as HTMLElement).offsetHeight).filter((h) => h > 30).length,
      );
      check(
        name === "data-table" || tall === 0,
        `${name}: a small button is still 30px on a touch screen (${tall} taller)`,
      );
    });
  }

  // Stars fill their 44px; a mouse keeps 14, 20 and 28; a read-only rating keeps them everywhere.
  for (const touch of [true, false]) {
    await r3At(group, "rating", { touch, width: 390 }, async (p) => {
      const star = await p.evaluate(() => {
        const of = (s: string) => document.querySelector(s)?.getBoundingClientRect();
        return {
          sizes: ["sm", "md", "lg"].map((s) => Math.round(of(`#cat-rating-${s} .rating__star svg`)?.width ?? 0)),
          liquid: of(".rating--liquid:not(.rating--readonly) .liquid")?.width ?? 0,
          still: of(".rating--readonly.rating--md svg")?.width ?? 0,
        };
      });
      const want = touch ? "28,32,36" : "14,20,28";
      check(
        star.sizes.join() === want,
        `rating: ${touch ? "touch" : "mouse"} stars are ${star.sizes}, expected ${want}`,
      );
      check(!touch || star.liquid >= 28, `rating: a liquid star stays small on touch (${star.liquid})`);
      check(star.still === 20, `rating: a read-only star changed size (${star.still})`);
    });
  }

  // The calendar page: 44px events on a touch screen below tablet width, and nowhere else.
  for (
    const [touch, width, tall] of [[true, 390, true], [true, 320, true], [true, 820, false], [
      false,
      390,
      false,
    ]] as const
  ) {
    await r3At(group, "calendar", { touch, width }, async (p) => {
      const r = await p.evaluate(() => ({
        events: [...document.querySelectorAll("#cat-cal-month .calendar__event")]
          .map((el) => el.getBoundingClientRect().height).filter((h) => h > 0),
        over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      }));
      check(
        r.events.length > 0 && r.events.every((h) => tall ? h >= 44 : h < 30),
        `calendar: at ${width} with ${touch ? "touch" : "a mouse"} an event is ${Math.min(...r.events)} to ${
          Math.max(...r.events)
        }px high`,
      );
      check(r.over <= 0, `calendar: ${width} with ${touch ? "touch" : "a mouse"} scrolls sideways by ${r.over}px`);
    });
  }

  await r3At(group, "transfer", { touch: true, width: 390 }, async (p) => {
    const shown = await p.$eval("#cat-transfer .transfer__items", (list) => {
      const box = list.getBoundingClientRect();
      return [...list.children].filter((li) => li.getBoundingClientRect().bottom <= box.bottom + 0.5).length;
    });
    check(shown >= 4, `transfer: ${shown} names show on a touch screen before the list scrolls, expected 4`);
  });

  // Real taps, 5px outside the box: a small button acts, a small text field takes the focus.
  await r3At(group, "button", { touch: true, width: 390 }, async (p) => {
    const at = await p.$eval("[data-catalogue] .btn--sm:not(:disabled, [data-action], [href])", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      el.addEventListener("click", () => document.body.setAttribute("data-tapped", ""));
      const r = el.getBoundingClientRect();
      return [r.left + r.width / 2, r.bottom + 5];
    });
    await p.touchscreen.tap(at[0], at[1]);
    await pause(100);
    check(await p.$("body[data-tapped]") !== null, "button: a tap 5px under a small button does not press it");
  });
  await r3At(group, "input", { touch: true, width: 390 }, async (p) => {
    const at = await p.$eval("[data-catalogue] .input--sm", (el) => {
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect();
      return [r.left + 60, r.bottom + 5];
    });
    await p.touchscreen.tap(at[0], at[1]);
    await pause(100);
    const hit = await p.evaluate(() => document.activeElement?.classList.contains("input--sm"));
    check(!!hit, "input: a tap 5px under a small field does not reach it (the exemption in decidedTouch counts on it)");
  });

  // The hour and the minute take the field's height; the tint of the focused one does not grow.
  await r3At(group, "timepicker", { touch: true, width: 390 }, async (p) => {
    const seg = await p.$$eval(
      "#cat-timepicker .timepicker__field",
      (fields) =>
        fields.filter((f) => f.checkVisibility()).map((f) => {
          const s = f.querySelector(".timepicker__part")!;
          const css = getComputedStyle(s);
          const tint = s.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
          return {
            field: f.getBoundingClientRect().height,
            part: s.getBoundingClientRect().height,
            tint,
            clip: css.backgroundClip,
          };
        }),
    );
    check(
      seg.length > 0 &&
        seg.every((s) => s.part >= s.field && s.part >= 44 && s.tint < s.part && s.clip === "content-box"),
      `timepicker: an hour or minute part does not take the field's height (${JSON.stringify(seg)})`,
    );
  });

  // A compact colour field has no room: the × leaves the swatch its own press.
  await r3At(group, "color-picker", { touch: true, width: 390 }, async (p) => {
    const w = await p.evaluate(() => {
      const root = document.querySelector("#cat-cp-hex")!.closest(".color-picker")!;
      const x = document.createElement("button");
      x.className = "color-picker__clear";
      root.querySelector(".color-picker__ui")!.append(x);
      const read = () => parseFloat(getComputedStyle(x, "::before").width);
      const wide = read();
      root.classList.add("color-picker--compact");
      return [wide, read()];
    });
    check(
      w[0] === 44 && w[1] === 24,
      `color-picker: the × is ${w[0]} wide in a field and ${w[1]} when compact (44, 24)`,
    );
  });
}

/* ---------------------------------------------------------------------------
 * decidedHover: one hover token.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedHover(group: string): Promise<void> {
  /** The ground an element paints with the pointer really on it, beside the page's tokens as colours, read there. */
  const under = async (p: Page, selector: string) => {
    await p.mouse.move(0, 0);
    await p.evaluate(
      (s) => document.querySelector(s)?.scrollIntoView({ block: "center", behavior: "instant" }),
      selector,
    );
    await pause(100);
    const box = await (await p.$(selector))?.boundingBox();
    if (!box) return null;
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await pause(350);
    return await p.evaluate((s) => {
      const el = document.querySelector(s)!;
      const probe = document.createElement("span");
      el.parentElement!.append(probe);
      const token = (name: string) => {
        probe.style.backgroundColor = `var(${name})`;
        return getComputedStyle(probe).backgroundColor;
      };
      const out = {
        hovered: el.matches(":hover"),
        ground: getComputedStyle(el).backgroundColor,
        hover: token("--color-hover, var(--color-surface-sunken)"),
        sunken: token("--color-surface-sunken"),
        border: token("--color-border"),
      };
      probe.remove();
      return out;
    }, selector);
  };
  /** Marks the first visible match, so a check can point at it by one attribute. */
  const mark = (p: Page, selector: string, name: string) =>
    p.evaluate(
      (s, n) => {
        const el = [...document.querySelectorAll<HTMLElement>(s)].find((e) => e.getClientRects().length > 0);
        el?.setAttribute("data-hover-probe", n);
        return Boolean(el);
      },
      selector,
      name,
    );
  const at = async (p: Page, selector: string, name: string) =>
    (await mark(p, selector, name)) ? await under(p, `[data-hover-probe="${name}"]`) : null;
  const ROW = ".data-table__table tbody tr:not(.data-table__detail, .data-table__group)";
  const GHOST = `${ROW} .btn--ghost:not(:disabled, .dropdown__panel *, .data-table__row-actions *)`;

  // One token moves every plain hover: set on :root, a menu link, a row and an outline button all take it.
  for (const [name, selector] of [["menu", ".menu__link:not([aria-current])"], ["button", "main .btn--outline"]]) {
    await r3At(group, name, {}, async (p) => {
      await p.evaluate(() => document.documentElement.style.setProperty("--color-hover", "rgb(1, 2, 3)"));
      const got = await at(p, selector, "root");
      check(
        got?.hovered && got.ground === "rgb(1, 2, 3)",
        `${name}: ${selector} does not take a --color-hover set on :root (${JSON.stringify(got)})`,
      );
    });
  }

  // A region with a sunken surface of its own hovers in it, with nothing else set; the token on :root changes that, and
  // the token on the region wins over :root.
  await r3At(group, "list-group", {}, async (p) => {
    await p.evaluate(() => {
      const wrap = document.createElement("div");
      wrap.id = "hover-region";
      wrap.style.setProperty("--color-surface-sunken", "rgb(10, 200, 30)");
      const part = (tag: string, name: string) => {
        const el = document.createElement(tag);
        el.className = name;
        el.textContent = name;
        if (el instanceof HTMLAnchorElement) el.href = "#hover-region";
        return el;
      };
      const list = part("div", "list-group");
      list.textContent = "";
      list.append(part("a", "list-group__item"));
      wrap.append(part("button", "btn btn--ghost"), part("a", "menu__link"), list);
      document.querySelector("main")!.prepend(wrap);
    });
    const set = (selector: string, value: string) =>
      p.evaluate(
        (s, v) => document.querySelector<HTMLElement>(s)!.style.setProperty("--color-hover", v),
        selector,
        value,
      );
    const expect = async (colour: string, when: string) => {
      for (const part of [".btn--ghost", ".menu__link", ".list-group__item"]) {
        const got = await under(p, `#hover-region ${part}`);
        check(got?.hovered && got.ground === colour, `hover region: ${part}, ${when}: ${got?.ground}, not ${colour}`);
      }
    };
    await expect("rgb(10, 200, 30)", "with only --color-surface-sunken set on the region");
    await set(":root", "rgb(1, 2, 3)");
    await expect("rgb(1, 2, 3)", "with --color-hover set on :root");
    await set("#hover-region", "rgb(200, 10, 90)");
    await expect("rgb(200, 10, 90)", "with --color-hover set on the region too");
  });

  // A table row takes the token, and a ghost button on it the next step; on a phone's card it takes the token itself.
  await r3At(group, "data-table", {}, async (p) => {
    const cell = await at(p, `${ROW} > td:not(:has(*))`, "cell");
    check(
      cell?.hovered && cell.ground === cell.hover && cell.hover === cell.sunken,
      `data-table: a hovered row does not paint the hover ground (${JSON.stringify(cell)})`,
    );
    const ghost = await at(p, GHOST, "ghost");
    check(
      ghost?.hovered && ghost.ground === ghost.border && ghost.border !== ghost.hover,
      `data-table: a ghost button on a hovered row does not go one step further (${JSON.stringify(ghost)})`,
    );
  });
  await r3At(group, "data-table", { width: 390 }, async (p) => {
    const ghost = await at(p, `.data-table--cards ${GHOST}`, "ghost");
    check(
      ghost?.hovered && ghost.ground === ghost.hover,
      `data-table at 390: a ghost button on a card does not take the hover ground (${JSON.stringify(ghost)})`,
    );
  });
  await r3At(group, "list-group", {}, async (p) => {
    const ghost = await at(p, ".list-group__item--stretched .btn--ghost:not(:disabled, .dropdown__panel *)", "ghost");
    check(
      ghost?.hovered && ghost.ground === ghost.border,
      `list-group: a ghost button on a hovered row does not go one step further (${JSON.stringify(ghost)})`,
    );
  });

  // The inverse ground and a theme's dark sidebar re-point the surface and nothing else: hovers follow.
  await r3At(group, "hero", {}, async (p) => {
    const page = await p.evaluate(() => {
      const button = document.createElement("button");
      button.className = "btn btn--ghost";
      button.id = "hover-band";
      button.textContent = "Ghost";
      const band = document.querySelector('[data-ground="inverse"]');
      band?.append(button);
      return getComputedStyle(document.documentElement).getPropertyValue("--color-surface-sunken").trim();
    });
    const got = await under(p, "#hover-band");
    const pageGround = await p.evaluate((value) => {
      const probe = document.createElement("span");
      probe.style.backgroundColor = value;
      document.body.append(probe);
      const colour = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return colour;
    }, page);
    check(
      got?.hovered && got.ground === got.sunken && got.ground !== pageGround,
      `hero: a ghost button on an inverse ground hovers in the page's colour (${JSON.stringify(got)})`,
    );
  });
  await r3Page(group, "navigation", "admin/tables.html", {}, async (p) => {
    const link = await at(p, ".sidebar .menu__link:not([aria-current])", "side");
    check(
      link?.hovered && link.ground === link.sunken,
      `admin: a link in the theme's dark sidebar hovers in the page's colour (${JSON.stringify(link)})`,
    );
  });
}
