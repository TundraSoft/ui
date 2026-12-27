/// <reference lib="dom" />
/**
 * The editor and the chat composer.
 */
import type { Page } from "puppeteer-core";
import { browser, check, fail, fileOf, go, openPage, pause, r3At, record, root } from "./harness.ts";

/**
 * The editor's suggestion lists and the word diff (the "Markdown and
 * WYSIWYG editors" mocks, part B, 2026-12-17): `/` opens the block list
 * under the trigger character and a filtered pick sets a heading in both
 * modes, Escape closes it and keeps the text, `@` lists people and writes
 * a mention (a chip in html mode that the submitted HTML and the paste
 * whitelist keep), `:sm` lists emoji and inserts one, nothing opens while
 * an IME composes, and a word diff marks only the words that changed.
 */
export async function editorMocksB(group: string): Promise<void> {
  if (group !== "forms" && group !== "cards") return;
  const p = await openPage();
  const visible = (sel: string) =>
    p.$$eval(`${sel} [role=option]:not([hidden])`, (els) => els.map((e) => e.textContent?.trim() ?? ""));
  const shown = (sel: string) => p.$eval(sel, (el) => !(el as HTMLElement).hidden);
  const marks = (sel: string) =>
    p.$eval(sel, (el) => ({
      del: [...el.querySelectorAll("del.diff__word")].map((d) => d.textContent),
      ins: [...el.querySelectorAll("ins.diff__word")].map((d) => d.textContent),
      unmarkedRows: [...el.querySelectorAll("tr")].filter((tr) => !tr.querySelector(".diff__word")).map((tr) =>
        tr.querySelector(".diff__text")?.textContent ?? ""
      ),
    }));

  if (group === "forms") {
    await go(p, "editor");
    /* ---- markdown */
    const md = "#cat-ed-suggest-md";
    await p.evaluate((sel) => {
      document.querySelector(`${sel}-editor`)!.scrollIntoView({ block: "center", behavior: "instant" });
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    }, md);
    await p.keyboard.type("/");
    await pause();
    const opened = await p.evaluate((sel) => {
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      const panel = document.querySelector<HTMLElement>(`${sel}-slash`)!;
      const t = ta.getBoundingClientRect();
      const r = panel.getBoundingClientRect();
      const line = parseFloat(getComputedStyle(ta).lineHeight);
      const pad = parseFloat(getComputedStyle(ta).paddingLeft);
      return {
        hidden: panel.hidden,
        position: getComputedStyle(panel).position,
        // "/" is the first character of the textarea's third line.
        dx: Math.round(r.left - (t.left + ta.clientLeft + pad)),
        dy: Math.round(r.top - (t.top + ta.clientTop + parseFloat(getComputedStyle(ta).paddingTop) + 3 * line)),
        active: ta.getAttribute("aria-activedescendant"),
        options: panel.querySelectorAll("[role=option]:not([hidden])").length,
      };
    }, md);
    check(
      !opened.hidden && opened.position === "fixed" && Math.abs(opened.dx) <= 4 && opened.dy >= 0 && opened.dy <= 10 &&
        opened.active === "cat-ed-suggest-md-slash-opt-0" && opened.options === 12,
      `forms: "/" did not open the block list at the caret (${JSON.stringify(opened)})`,
    );
    await p.keyboard.type("h2");
    await pause();
    const filtered = await visible(`${md}-slash`);
    await p.keyboard.press("Enter");
    await pause();
    const afterHeading = await p.$eval(md, (el) => (el as HTMLTextAreaElement).value);
    check(
      filtered.length === 1 && filtered[0].includes("Heading 2") && afterHeading.endsWith("\n## ") &&
        !(await shown(`${md}-slash`)),
      `forms: "/h2" + Enter did not make a heading in markdown (${JSON.stringify({ filtered, afterHeading })})`,
    );
    // Escape closes the list and keeps the text; the same token stays closed while typing on.
    await p.keyboard.type("Plan /qu");
    await pause();
    const quoteOpen = await shown(`${md}-slash`);
    await p.keyboard.press("Escape");
    await pause();
    await p.keyboard.type("o");
    await pause();
    const afterEscape = {
      open: await shown(`${md}-slash`),
      value: await p.$eval(md, (el) => (el as HTMLTextAreaElement).value),
      active: await p.$eval(md, (el) => el.getAttribute("aria-activedescendant")),
    };
    check(
      quoteOpen && !afterEscape.open && afterEscape.value.endsWith("## Plan /quo") && afterEscape.active === null,
      `forms: Escape did not close the block list and keep the text (${JSON.stringify({ quoteOpen, afterEscape })})`,
    );
    for (let i = 0; i < 4; i++) await p.keyboard.press("Backspace");
    // @ lists people; the pick is a Markdown link to mention:<id>.
    await p.keyboard.type("@ma");
    await pause(400);
    const people = await visible(`${md}-mention`);
    await p.keyboard.press("Enter");
    await pause();
    // :sm lists emoji; the pick is the character.
    await p.keyboard.type(":s");
    await pause();
    const oneLetter = await shown(`${md}-emoji`);
    await p.keyboard.type("m");
    await pause();
    const emoji = await visible(`${md}-emoji`);
    await p.keyboard.press("Enter");
    await pause();
    const mdValue = await p.$eval(md, (el) => (el as HTMLTextAreaElement).value);
    check(
      people.length === 1 && people[0].includes("Maya Patel") &&
        mdValue.endsWith("## Plan [@Maya Patel](mention:maya) \u{1F604} "),
      `forms: "@ma" did not write a mention in markdown (${JSON.stringify({ people, mdValue })})`,
    );
    check(
      !oneLetter && emoji.some((e) => e.includes(":smile:")) && emoji.every((e) => e.includes("sm")),
      `forms: ":sm" did not list emoji (one letter open ${oneLetter}; ${JSON.stringify(emoji)})`,
    );
    // No list opens while an IME composes, even for a trigger character.
    await p.keyboard.press("Enter");
    const cdp = await p.createCDPSession();
    await cdp.send("Input.imeSetComposition", { text: "/", selectionStart: 1, selectionEnd: 1 });
    await pause();
    const composing = await shown(`${md}-slash`);
    await cdp.send("Input.imeSetComposition", { text: "/h", selectionStart: 2, selectionEnd: 2 });
    await pause();
    const stillComposing = await shown(`${md}-slash`);
    await cdp.send("Input.insertText", { text: "" });
    await cdp.detach();
    check(!composing && !stillComposing, "forms: a suggestion list opened in the middle of an IME composition");
    await p.keyboard.press("Escape");

    /* ---- html */
    const ht = "#cat-ed-suggest-html";
    await p.evaluate((sel) => {
      document.querySelector(`${sel}-editor`)!.scrollIntoView({ block: "center", behavior: "instant" });
    }, ht);
    await p.click(`${ht}-editor [data-editor-surface] p:last-child`);
    await p.keyboard.type("/head");
    await pause();
    const htmlList = await visible(`${ht}-slash`);
    const caretGap = await p.evaluate((sel) => {
      const panel = document.querySelector<HTMLElement>(`${sel}-slash`)!.getBoundingClientRect();
      const para = document.querySelector(`${sel}-editor [data-editor-surface] p:last-child`)!.getBoundingClientRect();
      return { dx: Math.round(panel.left - para.left), dy: Math.round(panel.top - para.bottom) };
    }, ht);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("Enter");
    await pause();
    await p.keyboard.type("Agenda");
    await pause();
    const htmlHeading = await p.$eval(`${ht}-editor [data-editor-surface]`, (el) => el.innerHTML);
    check(
      htmlList.length === 3 && Math.abs(caretGap.dx) <= 4 && caretGap.dy >= -2 && caretGap.dy <= 12 &&
        htmlHeading.endsWith("<h2>Agenda</h2>"),
      `forms: "/head", ↓, Enter did not make a heading in html mode (${
        JSON.stringify({ htmlList, caretGap, htmlHeading })
      })`,
    );
    // Escape keeps the "/" typed.
    await p.keyboard.press("Enter");
    await p.keyboard.type("Ask /");
    await pause();
    const htmlOpen = await shown(`${ht}-slash`);
    await p.keyboard.press("Escape");
    await pause();
    const htmlEscaped = {
      open: await shown(`${ht}-slash`),
      text: await p.$eval(`${ht}-editor [data-editor-surface] p:last-child`, (el) => el.textContent),
    };
    check(
      htmlOpen && !htmlEscaped.open && htmlEscaped.text?.replace(/ /g, " ") === "Ask /",
      `forms: Escape in html mode did not keep the text (${JSON.stringify({ htmlOpen, htmlEscaped })})`,
    );
    await p.keyboard.press("Backspace");
    await p.keyboard.type("@pri");
    await pause(400);
    const htmlPeople = await visible(`${ht}-mention`);
    await p.keyboard.press("Enter");
    await pause();
    await p.keyboard.type("and :tad");
    await pause();
    await p.keyboard.press("Tab");
    await pause();
    const chip = await p.evaluate((sel) => {
      const surface = document.querySelector(`${sel}-editor [data-editor-surface]`)!;
      const a = surface.querySelector<HTMLElement>('a.mention[data-mention-id="priya"]');
      const ta = document.querySelector<HTMLTextAreaElement>(sel)!;
      return {
        chip: a
          ? { text: a.textContent, editable: a.getAttribute("contenteditable"), inP: a.parentElement?.tagName }
          : null,
        line: surface.querySelector("p:last-child")?.textContent?.replace(/ /g, " "),
        submitted: ta.value,
      };
    }, ht);
    check(
      htmlPeople.length === 1 && chip.chip?.text === "@Priya Nair" && chip.chip.editable === "false" &&
        chip.chip.inP === "P" && chip.line === "Ask @Priya Nair and \u{1F389} " &&
        chip.submitted.includes('<a class="mention" data-mention-id="priya">@Priya Nair</a>') &&
        chip.submitted.includes('<a class="mention" data-mention-id="jon">@Jon Reyes</a>') &&
        !chip.submitted.includes("contenteditable"),
      `forms: the html mention chip (${JSON.stringify({ htmlPeople, chip })})`,
    );
    // A pasted chip survives the paste whitelist; a hostile one does not.
    const pasted = await p.evaluate((sel) => {
      const surface = document.querySelector<HTMLElement>(`${sel}-editor [data-editor-surface]`)!;
      surface.focus();
      const range = document.createRange();
      range.selectNodeContents(surface.querySelector("p:last-child")!);
      range.collapse(false);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(range);
      const data = new DataTransfer();
      data.setData(
        "text/html",
        '<p><a class="mention" data-mention-id="sam" onclick="window.__owned=1">@Sam Ortiz</a>' +
          '<a class="mention" data-mention-id="x&quot; onmouseover=&quot;1">@Evil</a></p>',
      );
      data.setData("text/plain", "@Sam Ortiz @Evil");
      surface.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      const sam = surface.querySelector('a.mention[data-mention-id="sam"]');
      return {
        sam: sam ? { editable: sam.getAttribute("contenteditable"), onclick: sam.hasAttribute("onclick") } : null,
        evil: surface.querySelectorAll("a.mention").length,
        submitted: document.querySelector<HTMLTextAreaElement>(sel)!.value,
      };
    }, ht);
    check(
      pasted.sam?.editable === "false" && !pasted.sam.onclick && pasted.evil === 3 &&
        pasted.submitted.includes('<a class="mention" data-mention-id="sam">@Sam Ortiz</a>') &&
        !pasted.submitted.includes("onclick") && !pasted.submitted.includes("onmouseover"),
      `forms: a pasted mention chip (${JSON.stringify(pasted).slice(0, 600)})`,
    );

    /* ---- the editor's compare: a word diff of two versions */
    const versions = await marks("#cat-ed-versions");
    check(
      JSON.stringify(versions.del) === JSON.stringify(["Monday.", "link and", "for the poster."]) &&
        JSON.stringify(versions.ins) === JSON.stringify(["Tuesday at 9am.", "tracked link,", "and a short guide."]) &&
        versions.unmarkedRows.some((t) => t === "Reports refresh hourly and are emailed on Fridays.") &&
        versions.unmarkedRows.some((t) => t === "Questions go to the launch channel."),
      `forms: the versions word diff marks more than the changed words (${JSON.stringify(versions)})`,
    );
  }

  if (group === "cards") {
    await go(p, "diff");
    for (const view of ["unified", "split", "inline"]) {
      const m = await marks(`#cat-diff-words-${view}`);
      check(
        JSON.stringify(m.del) === JSON.stringify(["hourly", "Fridays."]) &&
          JSON.stringify(m.ins) === JSON.stringify(["every 15 minutes", "Fridays to the whole team."]) &&
          m.unmarkedRows.some((t) => t.includes("The archive keeps ninety days.")),
        `cards: the ${view} word diff marks the wrong words (${JSON.stringify(m)})`,
      );
    }
    const line = await marks("#cat-diff-words-line");
    check(line.del.length === 0 && line.ins.length === 0, "cards: granularity line marked words");
  }
  await p.close();
}

/**
 * The editor ideas (the "Markdown and WYSIWYG editors" mock, part A): the
 * Split preview under one scrollbar, the bubble toolbar, an upload in
 * place with a bar, autosave and pushed cursors — on the static page,
 * through the harness's stand-ins.
 */
export async function editorMocksA(group: string): Promise<void> {
  if (group !== "forms") return;
  const p = await browser.newPage();
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "light" }]);
  await p.setViewport({ width: 1280, height: 900 });
  p.on("pageerror", (e) => fail(`${fileOf("editor")} (editor ideas): pageerror: ${e}`));
  p.on("console", (m) => {
    if (m.type() === "error") fail(`${fileOf("editor")} (editor ideas): console error: ${m.text()}`);
  });
  await p.goto(`file://${root}/${fileOf("editor")}`, { waitUntil: "networkidle0", timeout: 30000 });
  const into = (selector: string) =>
    p.$eval(selector, (el) => el.scrollIntoView({ block: "center", behavior: "instant" }));

  // 1. Split: off by default, one scrollbar when on, both panes move with it, typing re-renders.
  await into("#cat-ed-split-editor");
  const before = await p.$eval("#cat-ed-split-editor", (el) => ({
    view: el.getAttribute("data-editor-view"),
    panel: el.querySelector("[data-editor-preview-panel]")!.hasAttribute("hidden"),
  }));
  check(before.view === null && before.panel, `editor: Split is on before its button (${JSON.stringify(before)})`);
  await p.click('#cat-ed-split-editor [data-editor-view="split"]');
  await p.waitForFunction(
    () => document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2").length >= 4,
    { timeout: 4000 },
  ).catch(() => fail("editor: the Split view's preview never arrived from the preview route"));
  await pause(120);
  const scrollers = await p.$eval("#cat-ed-split-editor", (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const own = (e: HTMLElement) => ({
      overflow: getComputedStyle(e).overflowY,
      scrollHeight: e.scrollHeight,
      clientHeight: e.clientHeight,
    });
    return {
      box: own(box),
      ta: own(ta),
      panel: own(panel),
      pressed: el.querySelector('[data-editor-view="split"]')!.getAttribute("aria-pressed"),
    };
  });
  const userScrolls = (s: { overflow: string; scrollHeight: number; clientHeight: number }) =>
    (s.overflow === "auto" || s.overflow === "scroll") && s.scrollHeight > s.clientHeight;
  check(
    userScrolls(scrollers.box) && !userScrolls(scrollers.ta) && !userScrolls(scrollers.panel) &&
      scrollers.ta.overflow === "hidden" && scrollers.panel.overflow === "hidden" &&
      scrollers.ta.scrollHeight > scrollers.ta.clientHeight && scrollers.pressed === "true",
    `editor: Split is not one scrollbar over two clipped panes (${JSON.stringify(scrollers)})`,
  );
  // Scrolling the one box moves both panes, together, from top to bottom.
  const samples = await p.$eval("#cat-ed-split-editor", async (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const out: number[][] = [];
    const max = box.scrollHeight - box.clientHeight;
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      box.scrollTop = Math.round(max * f);
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      out.push([box.scrollTop, ta.scrollTop, panel.scrollTop]);
    }
    return {
      out,
      taMax: ta.scrollHeight - ta.clientHeight,
      panelMax: panel.scrollHeight - panel.clientHeight,
    };
  });
  const rising = samples.out.every((s, i) =>
    i === 0 || (s[1] >= samples.out[i - 1][1] && s[2] >= samples.out[i - 1][2])
  );
  const last = samples.out[samples.out.length - 1];
  check(
    rising && samples.out[0][1] === 0 && samples.out[0][2] === 0 && Math.abs(last[1] - samples.taMax) <= 2 &&
      Math.abs(last[2] - samples.panelMax) <= 2 && samples.out[2][1] > 0 && samples.out[2][2] > 0,
    `editor: the Split panes do not follow the one scrollbar (${JSON.stringify(samples)})`,
  );
  // Headings line up: with the box at the preview's "Analytics" heading, the source shows its line at the top.
  const aligned = await p.$eval("#cat-ed-split-editor", async (el) => {
    const box = el.querySelector<HTMLElement>("[data-editor-split]")!;
    const ta = el.querySelector<HTMLTextAreaElement>("textarea.editor__source")!;
    const panel = el.querySelector<HTMLElement>("[data-editor-preview-panel]")!;
    const h = [...panel.querySelectorAll("h2")].find((x) => x.textContent === "Analytics")!;
    const target = h.offsetTop - parseFloat(getComputedStyle(panel).paddingTop);
    // Walk the box until the preview reaches the heading.
    let lo = 0;
    let hi = box.scrollHeight - box.clientHeight;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      box.scrollTop = mid;
      await new Promise((r) => requestAnimationFrame(r));
      if (panel.scrollTop < target) lo = mid;
      else hi = mid;
    }
    await new Promise((r) => requestAnimationFrame(r));
    // Where the heading's line is in the source: a copy of the text up to it, laid out alike.
    const cs = getComputedStyle(ta);
    const probe = document.createElement("div");
    for (
      const k of [
        "font-family",
        "font-size",
        "line-height",
        "letter-spacing",
        "padding-left",
        "padding-right",
        "tab-size",
      ]
    ) {
      probe.style.setProperty(k, cs.getPropertyValue(k));
    }
    probe.style.cssText += `;position:absolute;visibility:hidden;white-space:pre-wrap;overflow-wrap:break-word;width:${
      ta.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)
    }px;padding:0`;
    probe.textContent = ta.value.slice(0, ta.value.indexOf("## Analytics")) + "​";
    document.body.append(probe);
    const lineTop = probe.scrollHeight - parseFloat(cs.lineHeight);
    probe.remove();
    return { panel: panel.scrollTop, target, ta: ta.scrollTop, lineTop: Math.round(lineTop) };
  });
  check(
    Math.abs(aligned.panel - aligned.target) <= 3 && Math.abs(aligned.ta - aligned.lineTop) <= 4,
    `editor: Split does not line a heading up in both panes (${JSON.stringify(aligned)})`,
  );
  // Typing re-renders the preview a moment later.
  await p.$eval("#cat-ed-split", (el) => {
    const ta = el as HTMLTextAreaElement;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  });
  await p.keyboard.type("\n\n## Freshly typed");
  await p.waitForFunction(
    () =>
      [...document.querySelectorAll("#cat-ed-split-editor [data-editor-preview-panel] h2")].some((h) =>
        h.textContent === "Freshly typed"
      ),
    { timeout: 3000 },
  ).catch(() => fail("editor: typing in Split did not re-render the preview"));
  await p.click('#cat-ed-split-editor [data-editor-view="write"]');
  await pause(60);
  const written = await p.$eval("#cat-ed-split-editor", (el) => ({
    view: el.getAttribute("data-editor-view"),
    panel: el.querySelector("[data-editor-preview-panel]")!.hasAttribute("hidden"),
    overflow: getComputedStyle(el.querySelector("textarea")!).overflowY,
  }));
  check(
    written.view === null && written.panel && written.overflow === "auto",
    `editor: Write after Split did not restore the plain textarea (${JSON.stringify(written)})`,
  );

  // 2. The bubble toolbar: shows over a selection, applies bold, Alt+F10 reaches it, Escape closes it.
  await into("#cat-ed-bubble-editor");
  const select = () =>
    p.$eval("#cat-ed-bubble-editor [data-editor-surface]", (el) => {
      (el as HTMLElement).focus();
      const text = el.querySelector("p")!.firstChild!;
      const range = document.createRange();
      range.setStart(text, 0);
      range.setEnd(text, 6);
      const sel = document.getSelection()!;
      sel.removeAllRanges();
      sel.addRange(range);
    });
  await select();
  await p.waitForFunction(
    () => !document.querySelector("#cat-ed-bubble-editor [data-editor-bubble]")!.hasAttribute("hidden"),
    {
      timeout: 2000,
    },
  ).catch(() => fail("editor: the bubble toolbar did not show over a selection"));
  await pause(260);
  const placed = await p.$eval("#cat-ed-bubble-editor", (el) => {
    const bar = el.querySelector<HTMLElement>("[data-editor-bubble]")!.getBoundingClientRect();
    const sel = document.getSelection()!.getRangeAt(0).getBoundingClientRect();
    return {
      barBottom: bar.bottom,
      selTop: sel.top,
      barMid: bar.left + bar.width / 2,
      selMid: sel.left + sel.width / 2,
    };
  });
  check(
    placed.barBottom <= placed.selTop + 1 && Math.abs(placed.barMid - placed.selMid) < 60,
    `editor: the bubble toolbar is not placed above the selection (${JSON.stringify(placed)})`,
  );
  await p.click('#cat-ed-bubble-editor [data-editor-bubble] [data-editor-cmd="bold"]');
  await pause(60);
  const bolded = await p.$eval("#cat-ed-bubble", (el) => (el as HTMLTextAreaElement).value);
  check(/<(b|strong)>Select<\/(b|strong)>/.test(bolded), `editor: the bubble's Bold did not apply (${bolded})`);
  await p.keyboard.down("Alt");
  await p.keyboard.press("F10");
  await p.keyboard.up("Alt");
  const reached = await p.evaluate(() =>
    !!document.activeElement?.closest("#cat-ed-bubble-editor [data-editor-bubble]")
  );
  await p.keyboard.press("Escape");
  await pause(260);
  const closed = await p.evaluate(() => ({
    hidden: document.querySelector("#cat-ed-bubble-editor [data-editor-bubble]")!.hasAttribute("hidden"),
    back: !!document.activeElement?.matches("#cat-ed-bubble-editor [data-editor-surface]"),
  }));
  check(
    reached && closed.hidden && closed.back,
    `editor: Alt+F10 / Escape on the bubble (${JSON.stringify({ reached, ...closed })})`,
  );

  // 3. An image dropped into the html surface: a placeholder with a bar, then the image.
  await into("#cat-ed-drop-editor");
  const uploads = await record(p, () => {
    const el = document.querySelector("#cat-ed-drop-editor")!;
    const holder = el.querySelector("[data-editor-surface] .editor__upload");
    const bar = holder?.querySelector("progress");
    return {
      holder: !!holder,
      bar: !!bar,
      thumb: holder?.querySelector("img")?.getAttribute("src")?.startsWith("blob:") ?? false,
      submitted: (el.querySelector("textarea") as HTMLTextAreaElement).value.includes("editor__upload"),
      value: bar?.value ?? null,
      line: bar?.parentElement?.textContent ?? "",
    };
  });
  await p.$eval("#cat-ed-drop-editor [data-editor-surface]", async (el) => {
    (el as HTMLElement).focus();
    const text = el.querySelector("p")!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 5);
    range.collapse(true);
    document.getSelection()!.removeAllRanges();
    document.getSelection()!.addRange(range);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 40;
    const blob: Blob = await new Promise((r) => canvas.toBlob((b) => r(b!), "image/png"));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "poster.png", { type: "image/png" }));
    el.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
  const pending = await uploads.until((s) => s.holder && s.bar && s.thumb);
  check(
    pending.holder && pending.bar && pending.thumb && !pending.submitted,
    `editor: a dropped image has no placeholder with a bar in place (${JSON.stringify(pending)})`,
  );
  const partly = (s: { value: number | null; line: string }) =>
    s.value !== null && s.value > 0 && s.value < 100 && /%/.test(s.line);
  const midway = await uploads.until(partly);
  check(
    partly(midway),
    `editor: the upload bar did not fill from the upload's progress (${JSON.stringify(midway)})`,
  );
  await p.waitForFunction(
    () => !!document.querySelector('#cat-ed-drop-editor [data-editor-surface] img[src="../uploads/placeholder.svg"]'),
    { timeout: 4000 },
  ).catch(() => fail("editor: the placeholder never became the uploaded image"));
  const landed = await p.$eval("#cat-ed-drop-editor", (el) => ({
    holders: el.querySelectorAll("[data-editor-surface] .editor__upload").length,
    value: (el.querySelector("textarea") as HTMLTextAreaElement).value,
  }));
  check(
    landed.holders === 0 &&
      /<p>Drop <img src="\.\.\/uploads\/placeholder\.svg" alt="poster\.png">an image/.test(landed.value),
    `editor: the image did not land where the caret was (${JSON.stringify(landed)})`,
  );

  // 4. Autosave: Unsaved → Saving… → Saved, announced; a refused save says so and offers Retry.
  await into("#cat-ed-live-editor");
  const saveState = (id: string) =>
    p.$eval(`#${id}-editor [data-editor-save]`, (el) => ({
      state: el.getAttribute("data-state"),
      text: el.querySelector("[data-editor-save-text]")!.textContent,
      live: document.querySelector('[data-ui-announcer="polite"]')?.textContent ?? "",
      retry: !el.querySelector<HTMLElement>("[data-editor-save-retry]")!.hidden,
    }));
  await p.click("#cat-ed-live-editor [data-editor-surface]");
  await p.keyboard.press("End");
  await p.keyboard.type(" Draft");
  await pause(60);
  const typed = await saveState("cat-ed-live");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-live-editor [data-editor-save]")!.getAttribute("data-state") === "saving",
    { timeout: 3000 },
  ).catch(() => {});
  const saving = await saveState("cat-ed-live");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-live-editor [data-editor-save]")!.getAttribute("data-state") === "saved",
    { timeout: 3000 },
  ).catch(() => {});
  await pause(120);
  const saved = await saveState("cat-ed-live");
  check(
    typed.state === "pending" && typed.live === "" && saving.state === "saving" && saving.text === "Saving…" &&
      saved.state === "saved" && saved.text === "Saved" && saved.live === "Saved" && !saved.retry,
    `editor: autosave did not go Unsaved → Saving… → Saved (${JSON.stringify({ typed, saving, saved })})`,
  );
  await into("#cat-ed-offline-editor");
  await p.click("#cat-ed-offline");
  await p.keyboard.type("!");
  await p.waitForFunction(
    () => document.querySelector("#cat-ed-offline-editor [data-editor-save]")!.getAttribute("data-state") === "error",
    { timeout: 4000 },
  ).catch(() => {});
  await pause(120);
  const refused = await saveState("cat-ed-offline");
  await p.click("#cat-ed-offline-editor [data-editor-save-retry]");
  await pause(60);
  const retried = await saveState("cat-ed-offline");
  check(
    refused.state === "error" && refused.text === "Not saved" && refused.live === "Not saved" && refused.retry &&
      retried.state === "saving",
    `editor: a refused autosave does not say so or retry (${JSON.stringify({ refused, retried })})`,
  );

  // 5. Pushed cursors: at their text offset, named, a selection tinted, gone on request.
  await into("#cat-ed-live-editor");
  await p.click("#cat-ed-live-maya");
  await p.click("#cat-ed-live-jon");
  await pause(300);
  const peers = await p.$eval("#cat-ed-live-editor", (el) => {
    const surface = el.querySelector("[data-editor-surface]")!;
    const at = (offset: number) => {
      const walker = document.createTreeWalker(surface, NodeFilter.SHOW_TEXT);
      let left = offset;
      while (walker.nextNode()) {
        const n = walker.currentNode as Text;
        if (left <= n.length) {
          const r = document.createRange();
          r.setStart(n, left);
          r.collapse(true);
          return r.getClientRects()[0];
        }
        left -= n.length;
      }
      return null;
    };
    const maya = el.querySelector<HTMLElement>('[data-editor-peer="maya"]');
    const jon = el.querySelector<HTMLElement>('[data-editor-peer="jon"]');
    const caret = maya?.querySelector(".editor__cursor-caret")?.getBoundingClientRect();
    const want = at(10);
    const sel = jon?.querySelector<HTMLElement>(".editor__cursor-sel");
    return {
      name: maya?.querySelector(".editor__cursor-name")?.textContent,
      dx: caret && want ? Math.round(caret.left - want.left) : null,
      dy: caret && want ? Math.round(caret.top - want.top) : null,
      jonTone: jon?.classList.contains("editor__cursor--2"),
      selWidth: sel && !sel.hidden ? sel.getBoundingClientRect().width : 0,
      hidden: getComputedStyle(el.querySelector("[data-editor-cursors-layer]")!).display === "none",
    };
  });
  check(
    peers.name === "Maya" && peers.dx !== null && Math.abs(peers.dx) <= 2 && Math.abs(peers.dy!) <= 2 &&
      peers.jonTone === true && peers.selWidth > 4 && !peers.hidden,
    `editor: a pushed cursor is not at its offset with its name (${JSON.stringify(peers)})`,
  );
  await p.click("#cat-ed-live-leave");
  await pause(60);
  const gone = await p.$$eval('#cat-ed-live-editor [data-editor-peer="maya"]', (els) => els.length);
  check(gone === 0, "editor: a cursor pushed as gone stayed");
  await p.close();
}

/* ---------------------------------------------------------------------------
 * decidedEditor: the editor, chat and forms: what the owner decided.
 * Decisions round (2026-12-25). Owned by one builder. Nothing outside this function changes with it.
 * ------------------------------------------------------------------------- */
export async function decidedEditor(group: string): Promise<void> {
  const { html, render } = await import("@tundralibs/rapid/ui");
  const { Button } = await import("../../../components/button/button.ts");
  const { Editor } = await import("../../../components/editor/editor.ts");
  const { Form } = await import("../../../components/form/form.ts");
  const { FormField } = await import("../../../components/form-field/form-field.ts");
  const { Input } = await import("../../../components/input/input.ts");
  const { Modal } = await import("../../../components/modal/modal.ts");
  const json = (v: unknown) => JSON.stringify(v);
  /** The markup first on the page; submits are counted and stay here. */
  const put = async (p: Page, markup: Parameters<typeof render>[0]) => {
    await p.evaluate((text) => {
      const w = window as unknown as { d4Submits?: number };
      if (w.d4Submits === undefined) {
        document.addEventListener("submit", (event) => {
          w.d4Submits!++;
          event.preventDefault();
        });
      }
      w.d4Submits = 0;
      document.querySelector("#d4-box")?.remove();
      const box = document.createElement("div");
      box.id = "d4-box";
      box.className = "cat-case";
      box.innerHTML = text;
      document.querySelector("[data-catalogue]")!.prepend(box);
      document.documentElement.style.scrollBehavior = "auto";
      box.scrollIntoView({ block: "start", behavior: "instant" });
    }, render(markup));
    await pause(120);
  };
  const submits = (p: Page) => p.evaluate(() => (window as unknown as { d4Submits: number }).d4Submits);
  const value = (p: Page, selector: string) => p.$eval(selector, (el) => (el as HTMLTextAreaElement).value);
  const focused = (p: Page) => p.evaluate(() => document.activeElement?.id ?? "");
  const shiftTab = async (p: Page) => {
    await p.keyboard.down("Shift");
    await p.keyboard.press("Tab");
    await p.keyboard.up("Shift");
  };

  /* 7: Enter in the chat composer goes by what last pressed in it. */
  const FORM = "#cat-chat-support-composer";
  const FIELD = `${FORM}-input`;
  const composer = (p: Page) =>
    p.evaluate(
      (form, field) => {
        const input = document.querySelector<HTMLTextAreaElement>(field)!;
        const hint = getComputedStyle(document.querySelector(`${form} .chat__hint`)!);
        return {
          value: input.value,
          key: input.getAttribute("enterkeyhint"),
          hint: hint.display !== "none" && hint.visibility === "visible",
          sent: document.querySelectorAll('#cat-chat-support-log > [data-chat-message="out"]').length,
        };
      },
      FORM,
      FIELD,
    );
  await r3At(group, "chat", { touch: true, width: 390 }, async (p) => {
    // No smooth scroll still running under a tap.
    await p.evaluate(() => document.documentElement.style.scrollBehavior = "auto");
    const start = await composer(p);
    check(!start.hint, "chat: the Shift+Enter reminder shows on a touch screen");
    // Keys alone, no finger yet: a tablet with a keyboard sends.
    await p.focus(FIELD);
    await p.keyboard.type("by key");
    await p.keyboard.press("Enter");
    await pause(120);
    const keyed = await composer(p);
    check(keyed.sent === start.sent + 1 && keyed.value === "", `chat: Enter before any touch (${json(keyed)})`);
    await p.tap(FIELD);
    await p.keyboard.type("one");
    await p.keyboard.press("Enter");
    await p.keyboard.type("two");
    const broken = await composer(p);
    check(
      broken.value === "one\ntwo" && broken.sent === keyed.sent && broken.key === "enter",
      `chat: Enter after a tap does not break the line (${json(broken)})`,
    );
    await p.tap(`${FORM} [data-chat-send]`);
    await pause(150);
    const sent = await composer(p);
    check(sent.sent === broken.sent + 1 && sent.value === "", `chat: Send does not send on touch (${json(sent)})`);
  });
  await r3At(group, "chat", { touch: true, width: 390 }, async (p) => {
    // A tap outside the composer that puts focus in it (a Reply button) counts too.
    await p.evaluate((field) => {
      const reply = document.createElement("button");
      reply.id = "d4-reply";
      reply.textContent = "Reply";
      reply.addEventListener("click", () => document.querySelector<HTMLElement>(field)!.focus());
      document.querySelector("[data-catalogue]")!.prepend(reply);
    }, FIELD);
    await p.tap("#d4-reply");
    await p.keyboard.type("a");
    await p.keyboard.press("Enter");
    const s = await composer(p);
    check(s.value === "a\n", `chat: Enter after a tap that focused the field from outside (${json(s)})`);
  });
  await r3At(group, "chat", {}, async (p) => {
    const start = await composer(p);
    check(start.hint, "chat: the keys reminder is gone on a desktop");
    await p.click(FIELD);
    await p.keyboard.type("hi");
    await p.keyboard.press("Enter");
    await pause(120);
    const s = await composer(p);
    check(s.sent === start.sent + 1 && s.key === "send", `chat: Enter after a mouse press does not send (${json(s)})`);
  });

  /* 8: an autosave clears the form's unsaved mark when the text is the one change. */
  await r3At(group, "editor", { still: true }, async (p) => {
    await p.evaluate(() => {
      const w = window as unknown as { d4Status: number; d4Saves: string[] };
      w.d4Status = 200;
      w.d4Saves = [];
      const real = globalThis.fetch;
      globalThis.fetch = ((url: string, init: RequestInit) => {
        if (url !== "/d4-draft") return real(url, init);
        w.d4Saves.push(String(init.body));
        return Promise.resolve(new Response("", { status: w.d4Status }));
      }) as typeof fetch;
    });
    const status = (code: number) =>
      p.evaluate((n) => {
        (window as unknown as { d4Status: number }).d4Status = n;
      }, code);
    const state = () =>
      p.evaluate(() => {
        const form = document.querySelector<HTMLElement>("#d4-form")!;
        return {
          dirty: form.hasAttribute("data-dirty"),
          asks: !dispatchEvent(new Event("beforeunload", { cancelable: true })),
          bar: getComputedStyle(form.querySelector(".form-savebar")!).visibility,
          said: document.querySelector("#d4-box [data-editor-save]")?.getAttribute("data-state"),
        };
      });
    const page = (mode: "markdown" | "html") =>
      put(
        p,
        Form({
          id: "d4-form",
          saveBar: true,
          content: html`${Input({ id: "d4-title", name: "title" })}${
            Editor({ id: "d4-e", name: "e", mode, autosave: { action: "/d4-draft", delay: 200 } })
          }`,
        }),
      );
    for (const mode of ["markdown", "html"] as const) {
      const text = mode === "html" ? "#d4-e-surface" : "#d4-e";
      await page(mode);
      await p.click(text);
      await p.keyboard.type("draft");
      const typed = await state();
      await pause(450);
      const saved = await state();
      check(
        typed.dirty && typed.asks && !saved.dirty && !saved.asks && saved.bar === "hidden" && saved.said === "saved",
        `editor (${mode}): the form stays unsaved after an autosave (${json({ typed, saved })})`,
      );
      // Leaving the field fires its `change`: nothing new was edited.
      await p.focus("#d4-title");
      check(!(await state()).dirty, `editor (${mode}): leaving the saved text marks the form unsaved again`);
      // Another field changed: that edit is still unsaved, whichever came first.
      await p.keyboard.type("T");
      await p.click(text);
      await p.keyboard.type("more");
      await pause(450);
      const both = await state();
      check(
        both.dirty && both.asks && both.said === "saved",
        `editor (${mode}): an autosave hides another field's unsaved change (${json(both)})`,
      );
    }
    // A failed save keeps the mark; the retry that works clears it.
    await page("markdown");
    await status(500);
    await p.click("#d4-e");
    await p.keyboard.type("x");
    await pause(450);
    const failed = await state();
    await status(200);
    await p.click("#d4-box [data-editor-save-retry]");
    await pause(150);
    const retried = await state();
    check(failed.dirty && !retried.dirty, `editor: a failed autosave and its retry (${json({ failed, retried })})`);
    // Typed and taken back before the pause: nothing to store, nothing unsaved.
    await p.click("#d4-e");
    await p.keyboard.press("End");
    await p.keyboard.type("y");
    await p.keyboard.press("Backspace");
    await pause(400);
    check(!(await state()).dirty, "editor: an edit taken back leaves the form unsaved beside the word Saved");
    // A mark something else set (a Repeater row, the app) is not the autosave's to clear.
    await p.keyboard.type("z");
    await p.$eval("#d4-form", (el) => el.setAttribute("data-dirty", ""));
    await pause(450);
    check((await state()).dirty, "editor: an autosave clears a mark something else set");
    // The bar does not go from under a focused button.
    await page("markdown");
    await p.click("#d4-e");
    // The edit and the move to the button in one task: the save comes 200ms after the edit.
    await p.evaluate(() => {
      document.execCommand("insertText", false, "k");
      document.querySelector<HTMLElement>("#d4-form [data-form-savebar-save]")!.focus();
    });
    await pause(450);
    const held = await state();
    await p.focus("#d4-title");
    await pause(60);
    check(held.dirty && !(await state()).dirty, `form: the save bar and focus in it (${json(held)})`);
    // After a reset the first edit is still a change to store.
    await p.click("#d4-e");
    await p.keyboard.type("k");
    await p.$eval("#d4-form", (el) => (el as HTMLFormElement).reset());
    await pause(80);
    await p.evaluate(() => (window as unknown as { d4Saves: string[] }).d4Saves = []);
    await p.click("#d4-e");
    await p.keyboard.type("n");
    await pause(450);
    const saves = await p.evaluate(() => (window as unknown as { d4Saves: string[] }).d4Saves);
    check(json(saves) === '["e=n"]', `editor: the first edit after a reset is not stored (${json(saves)})`);
  });

  /* 19: the HTML view keeps the field's rules. */
  await r3At(group, "editor", { still: true }, async (p) => {
    const field = (validate: boolean, text = "<p>short</p>") =>
      put(
        p,
        Form({
          id: "d4-form",
          validate,
          content: html`${
            FormField({
              id: "d4-h",
              label: "Body",
              control: (a) =>
                Editor({
                  ...a,
                  id: "d4-h",
                  name: "h",
                  mode: "html",
                  value: text,
                  sourceView: true,
                  required: true,
                  requiredMessage: "Write something.",
                  maxLength: 10,
                }),
            })
          }${Button({ type: "submit", label: "Save", attrs: { id: "d4-save" } })}`,
        }),
      );
    const view = (name: string) => p.click(`#d4-h-editor [data-editor-view="${name}"]`);
    const fill = async (text: string) => {
      await p.$eval("#d4-h", (el) => {
        (el as HTMLTextAreaElement).focus();
        (el as HTMLTextAreaElement).select();
      });
      await p.keyboard.press("Backspace");
      if (text) await p.keyboard.type(text);
    };
    const read = () =>
      p.evaluate(() => {
        const on = (id: string) => {
          const el = document.getElementById(id)!;
          return {
            invalid: el.getAttribute("aria-invalid") === "true",
            told: (el.getAttribute("aria-describedby") ?? "").split(" ").includes("d4-h-surface-error"),
          };
        };
        return {
          errors: [...document.querySelectorAll("#d4-box .form-field__error:not([data-editor-url-error])")]
            .map((el) => el.textContent),
          source: on("d4-h"),
          surface: on("d4-h-surface"),
          count: document.querySelector("#d4-h-editor [data-editor-count]")!.textContent,
          focus: document.activeElement?.id,
        };
      });
    await field(true);
    await view("source");
    const same = await read();
    check(same.count === "1 word · 5 / 10 characters", `editor: the HTML view's count (${same.count})`);
    for (
      const [text, error] of [["", "Write something."], ["<p><br></p>", "Write something."], [
        "<p>far too long</p>",
        "Use 10 characters or fewer.",
      ]]
    ) {
      await fill(text);
      await p.click("#d4-save");
      await pause(60);
      const s = await read();
      check(
        await submits(p) === 0 && json(s.errors) === json([error]) && s.source.invalid && s.source.told &&
          s.focus === "d4-h",
        `editor: "${text}" in the HTML view (${json(s)})`,
      );
    }
    const long = await read();
    check(long.count === "3 words · 12 / 10 characters", `editor: the count over the limit (${long.count})`);
    // The error goes along to the other view and back, one message all the way.
    await view("visual");
    await pause(100);
    const visual = await read();
    await view("source");
    await pause(100);
    const back = await read();
    check(
      json(visual.errors) === json(long.errors) && visual.surface.invalid && json(back.errors) === json(long.errors) &&
        back.source.invalid,
      `editor: an error across the two views (${json({ visual, back })})`,
    );
    await fill("<p>fine</p>");
    await p.click("#d4-save");
    await pause(60);
    const fine = await read();
    check(
      await submits(p) === 1 && fine.errors.length === 0 && !fine.source.invalid && !fine.surface.invalid,
      `editor: valid source is refused or keeps its error (${json(fine)})`,
    );
    // A plain form: the browser reports on the textarea that shows.
    await field(false);
    await view("source");
    await fill("");
    await p.click("#d4-save");
    await pause(60);
    check(
      await submits(p) === 0 && await focused(p) === "d4-h",
      `editor: a plain form and an empty HTML view (focus on ${await focused(p)})`,
    );
  });

  /* 20b: Tab in a table, and the way out. */
  await r3At(group, "editor", { still: true }, async (p) => {
    const rows =
      "<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>c</td><td>d</td></tr></tbody></table>";
    const surface = "#d4-t-surface";
    const table = () => put(p, Editor({ id: "d4-t", name: "t", mode: "html", value: `<p>x</p>${rows}` }));
    await table();
    await p.click(`${surface} th`);
    await p.keyboard.press("Tab");
    await p.keyboard.type("1");
    await p.keyboard.press("Tab");
    await p.keyboard.type("2");
    await shiftTab(p);
    await p.keyboard.type("3");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Tab");
    await p.keyboard.press("Tab"); // the last cell: a new row
    await p.keyboard.type("4");
    const html1 = await value(p, "#d4-t");
    const cells = html1.replace(/<br>/g, "").match(/<t[hd]>.*?<\/t[hd]>/g)?.map((c) => c.replace(/<[^>]+>/g, ""));
    check(
      json(cells) === json(["A", "B13", "c2", "d", "4", ""]) && await focused(p) === "d4-t-surface",
      `editor: Tab through a table on the surface (${html1})`,
    );
    const inText = () => p.evaluate((sel) => !!document.activeElement?.closest(sel), surface);
    await p.keyboard.press("Escape");
    await p.keyboard.press("Tab");
    const left = await inText();
    await p.click(`${surface} th`);
    await shiftTab(p);
    const leftBack = await inText();
    check(!left && !leftBack, `editor: Tab cannot leave a table (${json({ left, leftBack })})`);
    const help = await p.$eval(surface, (el) => {
      const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
      return ids.map((id) => document.getElementById(id)?.textContent ?? "").join(" ");
    });
    check(help.includes("Press Escape, then Tab"), `editor: the surface does not say how to leave a table (${help})`);

    // Markdown: the same keys; prose with a pipe is not a table.
    const md = (text: string) => put(p, Editor({ id: "d4-m", name: "m", value: text }));
    const caret = (at: number) =>
      p.$eval("#d4-m", (el, n) => {
        (el as HTMLTextAreaElement).focus();
        (el as HTMLTextAreaElement).setSelectionRange(n, n);
      }, at);
    await md("| A | B |\n| --- | --- |\n| c | d |\n\nafter | all");
    await caret(2);
    for (const key of ["1", "2", "3"]) {
      await p.keyboard.press("Tab");
      await p.keyboard.type(key);
    }
    await p.keyboard.press("Tab");
    await p.keyboard.type("4");
    await shiftTab(p);
    await p.keyboard.type("5");
    const text = await value(p, "#d4-m");
    check(
      text === "| A | 1B |\n| --- | --- |\n| 2c | 53d |\n| 4 |  |\n\nafter | all",
      `editor: Tab through a Markdown table (${json(text)})`,
    );
    await p.keyboard.press("Escape");
    await p.keyboard.press("Tab");
    const out = await focused(p);
    await caret(text.length);
    await p.keyboard.press("Tab");
    check(
      out !== "d4-m" && await focused(p) !== "d4-m" && await value(p, "#d4-m") === text,
      "editor: Tab does not leave the Markdown text after Escape, or takes prose with a pipe for a table",
    );

    // In a dialog the first Escape frees Tab, the second closes.
    await put(
      p,
      Modal({
        id: "d4-modal",
        title: "Edit",
        open: true,
        body: Editor({ id: "d4-t", name: "t", mode: "html", value: rows }),
      }),
    );
    await pause(300);
    const open = () => p.$eval("#d4-modal", (el) => (el as HTMLDialogElement).open);
    await p.click(`${surface} td`);
    await p.keyboard.press("Escape");
    await pause(300);
    const first = await open();
    await p.keyboard.press("Tab");
    const freed = await inText();
    await p.keyboard.press("Escape");
    await pause(500);
    check(
      first && !freed && !(await open()),
      `editor: Escape in a table in a dialog (${json({ first, freed, open: await open() })})`,
    );
  });
}
