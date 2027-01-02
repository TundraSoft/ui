/// <reference lib="dom" />
/**
 * Tools of the page's own in the Editor, in both modes: a toolbar button and a `/` row write a snippet at the caret as
 * one undo step, a button without one tells the page, and a picker that is still open writes its choice back where the
 * caret was.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Editor, type EditorCustomTool, type EditorMode } from "../../../components/editor/editor.ts";
import { Sheet } from "../../../components/sheet/sheet.ts";
import { bare, check, pause } from "./harness.ts";

const json = (v: unknown) => JSON.stringify(v);
const MODES: EditorMode[] = ["markdown", "html"];

const TIP = { markdown: ":::tip\n{selection}\n:::", html: '<aside class="tip">{selection}</aside>' };
const GALLERY = { markdown: ":::gallery[spring]", html: '<figure data-gallery="spring"><img src="#" alt=""></figure>' };
const media: EditorCustomTool = { id: "media", label: "Media", icon: "image", attrs: { "data-sheet-open": "#pick" } };
const tip = (mode: EditorMode): EditorCustomTool => ({ id: "tip", label: "Tip", glyph: "!", insert: TIP[mode] });

type Log = { tools: { id: string; start: number; end: number; textarea: boolean }[] };

export async function asksEditor(group: string): Promise<void> {
  if (group !== "forms") return;
  await Promise.all(MODES.map(snippets));
  await Promise.all(MODES.map(openPicker));
  await cancelledAndDisabled();
}

const field = (mode: EditorMode) => mode === "html" ? "#e-surface" : "#e";
const value = (p: Page) => p.$eval("#e", (el) => (el as HTMLTextAreaElement).value.replaceAll("&nbsp;", " "));
const press = async (p: Page, id: string) => {
  await p.$eval(`.editor__toolbar [data-editor-tool="${id}"]`, (el) => (el as HTMLElement).click());
  await pause(40);
};
const undo = async (p: Page, mode: EditorMode) => {
  if (mode === "html") await p.evaluate(() => document.execCommand("undo"));
  else {
    await p.keyboard.down("Control");
    await p.keyboard.press("z");
    await p.keyboard.up("Control");
  }
  await pause(40);
};

/** An editor holding `text`, the caret after its first `at` characters, `select` more of them selected. */
async function editor(mode: EditorMode, text: string, at: number, select = 0): Promise<Page> {
  const markup: Html = html`${
    Editor({
      id: "e",
      name: "e",
      mode,
      value: mode === "html" && text ? `<p>${text}</p>` : text,
      tools: [tip(mode), { id: "gallery", label: "Gallery", insert: GALLERY[mode], block: true }, media],
      slash: ["h2", tip(mode), { id: "media", label: "Media" }],
    })
  }${Sheet({ id: "pick", title: "Media", body: html`<input id="q" aria-label="Search">` })}`;
  const p = await bare(markup, { width: 900 });
  await p.evaluate(
    (selector, at, select) => {
      const log: Log = { tools: [] };
      Object.assign(globalThis, { log });
      document.addEventListener("editor:tool", (ev) => {
        const { id, start, end, textarea } = (ev as CustomEvent).detail;
        log.tools.push({ id, start, end, textarea: textarea === document.querySelector("#e") });
      });
      const el = document.querySelector<HTMLElement>(selector)!;
      el.focus();
      if (el instanceof HTMLTextAreaElement) el.setSelectionRange(at, at + select);
      else if (el.textContent) {
        const text = el.querySelector("p")!.firstChild!;
        document.getSelection()!.setBaseAndExtent(text, at, text, at + select);
      }
    },
    field(mode),
    at,
    select,
  );
  await pause(40);
  return p;
}
const tools = (p: Page) => p.evaluate(() => (globalThis as unknown as { log: Log }).log.tools);

async function snippets(mode: EditorMode) {
  const md = mode === "markdown";
  const expect = async (p: Page, what: string, wanted: string) => {
    const got = await value(p);
    check(got === wanted, `editor, ${mode}: ${what} gives ${json(got)}, not ${json(wanted)}`);
  };

  let p = await editor(mode, "one two", 7);
  await press(p, "tip");
  await p.keyboard.type("X");
  await expect(
    p,
    "Tip after the text, then typing",
    md ? "one two\n\n:::tip\nX\n:::" : '<p>one two</p><aside class="tip">X</aside><p><br></p>',
  );
  await undo(p, mode);
  await undo(p, mode);
  await expect(p, "undoing the typing and the snippet", md ? "one two" : "<p>one two</p>");
  check(
    json(await tools(p)) === json([{ id: "tip", start: 7, end: 7, textarea: true }]),
    `editor, ${mode}: editor:tool says ${json(await tools(p))}`,
  );
  await p.close();

  p = await editor(mode, "one two", 4, 3);
  await press(p, "tip");
  await expect(
    p,
    "Tip around a selected word",
    md ? "one \n\n:::tip\ntwo\n:::" : '<p>one </p><aside class="tip">two</aside><p><br></p>',
  );
  await p.close();

  p = await editor(mode, "one two", 4);
  await press(p, "gallery");
  await p.keyboard.type("X");
  await expect(
    p,
    "a one-line block in the middle of a line",
    md
      ? "one \n\n:::gallery[spring]X\n\ntwo"
      : '<p>one </p><figure data-gallery="spring"><img src="#" alt=""></figure><p>Xtwo</p>',
  );
  await p.close();

  // From the `/` list: the typed token goes, in the same undo step (the browser keeps its own in html mode).
  p = await editor(mode, "", 0);
  await p.keyboard.type("/tip");
  await pause(150);
  await p.keyboard.press("Enter");
  await pause(60);
  await p.keyboard.type("X");
  const got = await value(p);
  check(
    md ? got === ":::tip\nX\n:::" : /^<aside class="tip">X<\/aside>/.test(got),
    `editor, ${mode}: /tip gives ${json(got)}`,
  );
  if (md) {
    await undo(p, mode);
    await undo(p, mode);
    await expect(p, "undoing /tip", "/tip");
  }
  await p.close();
}

/** The picker takes the focus, even the selection; its choice still lands at the caret, and so does the next key. */
async function openPicker(mode: EditorMode) {
  const md = mode === "markdown";
  for (const how of ["button", "slash"]) {
    const p = await editor(mode, "one two", 4);
    if (how === "slash") {
      await p.keyboard.type("/med");
      await pause(150);
      await p.keyboard.press("Enter");
    } else await press(p, "media");
    await pause(350);
    const open = await p.$eval("#pick", (el) => (el as HTMLDialogElement).open);
    await p.focus("#q");
    await p.keyboard.type("harbour");
    await p.evaluate((text) => {
      // Without `bubbles`, as a page may well send it.
      document.querySelector("#e-editor")!.dispatchEvent(new CustomEvent("editor:insert", { detail: { text } }));
    }, md ? "![Pic](/p.png)" : '<a href="/p">Pic</a>');
    await p.keyboard.press("Escape");
    await p.waitForFunction(() => !document.querySelector<HTMLDialogElement>("#pick")!.open);
    await pause(80);
    const got = await value(p);
    const wanted = md ? "one ![Pic](/p.png)two" : '<p>one <a href="/p">Pic</a>two</p>';
    const focused = await p.evaluate(() => document.activeElement?.id);
    check(
      open && got === wanted && `#${focused}` === field(mode),
      `editor, ${mode}, picker by ${how}: ${json({ open, got, focused })}, not ${json(wanted)}`,
    );
    check(
      json((await tools(p)).map((t) => [t.id, t.start])) === json([["media", 4]]),
      `editor, ${mode}, picker by ${how}: editor:tool says ${json(await tools(p))}`,
    );
    await p.close();
  }
}

/** A cancelled press writes nothing, the HTML view rests the buttons, and the toolbar's arrow keys reach them. */
async function cancelledAndDisabled() {
  let p = await editor("markdown", "one", 3);
  await p.evaluate(() => document.addEventListener("editor:tool", (ev) => ev.preventDefault()));
  await press(p, "tip");
  check(await value(p) === "one", `editor: a cancelled editor:tool still writes ${json(await value(p))}`);
  await p.focus(".editor__toolbar button");
  await p.keyboard.press("End");
  const end = await p.evaluate(() => document.activeElement?.hasAttribute("data-editor-fullscreen"));
  for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowLeft");
  const at = await p.evaluate(() => document.activeElement?.getAttribute("data-editor-tool"));
  check(!!end && at === "media", `editor: the arrow keys reach ${at}, not the page's own button`);
  await p.close();

  p = await bare(
    html`${Editor({ id: "s", name: "s", mode: "html", sourceView: true, tools: [tip("html")] })}${
      Editor({ id: "d", name: "d", disabled: true, tools: [tip("markdown")] })
    }`,
  );
  const off = () => p.$$eval("[data-editor-tool]", (els) => els.map((el) => (el as HTMLButtonElement).disabled));
  const before = await off();
  await p.click('[data-editor-view="source"]');
  const source = await off();
  check(
    json(before) === "[false,true]" && json(source) === "[true,true]",
    `editor: disabled own tools ${json({ before, source })}`,
  );
  await p.close();
}
