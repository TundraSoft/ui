/// <reference lib="dom" />
/**
 * The command palette's count after a server's reply, a Select's headings, an Alert whose × posts and the link in its
 * message, a ColorPicker measured against another colour, and an Inbox without its "mark as read" buttons.
 */
import { type Html, html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Alert, type AlertTone } from "../../../components/alert/alert.ts";
import { Button } from "../../../components/button/button.ts";
import { ColorPicker } from "../../../components/color-picker/color-picker.ts";
import { Command, CommandList } from "../../../components/command/command.ts";
import { Form } from "../../../components/form/form.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Inbox, type InboxEntry } from "../../../components/inbox/inbox.ts";
import { Section } from "../../../components/section/section.ts";
import { Select } from "../../../components/select/select.ts";
import { addAxe, bare, check, pause } from "./harness.ts";

export async function asksControls(group: string): Promise<void> {
  if (group === "navigation") await paletteCount();
  if (group === "forms") {
    await selectGroups();
    await colourAgainst();
    await swatchEdges();
  }
  if (group === "feedback") {
    await alertPosts();
    await alertLinks();
    await inboxWithoutButtons();
  }
}

/** Serious axe findings inside `selector`, as "rule: target". */
async function axeIn(p: Page, selector: string): Promise<string[]> {
  await addAxe(p);
  return await p.evaluate(async (selector) => {
    // deno-lint-ignore no-explicit-any
    const result = await (globalThis as any).axe.run(document.querySelector(selector), {
      preload: false,
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    // deno-lint-ignore no-explicit-any
    return result.violations.map((v: any) => `${v.id}: ${v.nodes[0].target}`);
  }, selector);
}

/** The count, the note and the active result follow a server's list as they follow the filter in the page. */
async function paletteCount() {
  const items = [
    { id: "a", label: "Export CSV", group: "Data" },
    { id: "b", label: "Export PDF", group: "Data" },
    { id: "c", label: "Invite a person", group: "Team" },
  ];
  const palette = (action?: string) =>
    Command({
      id: "pal",
      inline: true,
      action,
      items,
      labels: { resultsOne: "{n} hit", resultsOther: "{n} hits" },
    });
  const read = (p: Page) =>
    p.$eval("#pal", (root) => ({
      count: root.querySelector(".command__count")!.textContent,
      none: root.querySelector(".command__empty")?.checkVisibility() ?? false,
      active: root.querySelector("[data-active]")?.textContent?.trim().replace(/\s+/g, " ") ?? null,
    }));

  const local = await bare(palette());
  const served = await bare(
    html`${palette("/commands")}${
      ["", "export", "invite", "zzz"].map((q) =>
        html`<template data-q="${q}">${
          CommandList({
            id: "pal",
            items: items.filter((i) => i.label.toLowerCase().includes(q)),
          })
        }</template>`
      )
    }`,
  );
  await served.evaluate(() => {
    const w = globalThis as unknown as { rapid: unknown; __asked: string[] };
    w.__asked = [];
    w.rapid = {
      swap: async (url: string, target: string) => {
        const q = new URL(url, "https://acme.test").searchParams.get("q") ?? "";
        w.__asked.push(q);
        await new Promise((r) => setTimeout(r, 30));
        // A request that failed, or was overtaken: false, and the list stays.
        if (q === "fail") return false;
        const tpl = document.querySelector<HTMLTemplateElement>(`template[data-q="${q}"]`)!;
        document.querySelector(target)!.replaceChildren(tpl.content.cloneNode(true));
        return true;
      },
    };
  });
  const type = async (p: Page, text: string) => {
    await p.click("#pal .command__input", { count: 3 });
    await p.keyboard.press("Backspace");
    if (text) await p.keyboard.type(text);
    await pause(350);
    return await read(p);
  };
  for (const text of ["export", "invite", "zzz", ""]) {
    const [a, b] = [await type(local, text), await type(served, text)];
    const n = { export: "2 hits", invite: "1 hit", zzz: "0 hits", "": "3 hits" }[text];
    check(
      a.count === n && JSON.stringify(a) === JSON.stringify(b) && a.none === (text === "zzz"),
      `command: "${text}" from the server is not counted like the filter in the page (${JSON.stringify({ a, b })})`,
    );
  }
  // What a screen reader hears is the count's own change: once per answer, nothing for a request that failed.
  await served.evaluate(() => {
    const w = globalThis as unknown as { __said: string[] };
    w.__said = [];
    const count = document.querySelector("#pal .command__count")!;
    new MutationObserver(() => w.__said.push(count.textContent!)).observe(count, { childList: true });
  });
  await type(served, "invite");
  await type(served, "fail");
  const said = await served.evaluate(() => (globalThis as unknown as { __said: string[] }).__said);
  const after = await read(served);
  check(
    said.at(-1) === "1 hit" && after.count === "1 hit" && after.active === null,
    `command: a failed search changed the count (${JSON.stringify({ said, after })})`,
  );
  await local.close();
  await served.close();
}

/** Options under headings: in the native control, in the list, and through the search, the keys and a refresh. */
async function selectGroups() {
  const options = [
    { value: "auto", label: "Nearest" },
    { value: "fra", label: "Frankfurt", group: "Europe" },
    { value: "waw", label: "Warsaw", group: "Europe", disabled: true },
    { value: "lhr", label: "London", group: "Europe" },
    { value: "bom", label: "Mumbai", group: "Asia" },
  ];
  const p = await bare(
    html`<div class="stack" id="all">${
      Select({ id: "reg", name: "reg", placeholder: "Pick", options, attrs: { "aria-label": "Region" } })
    }${
      Select({
        id: "short",
        name: "short",
        searchable: 7,
        options: [...options, { value: "sin", label: "Singapore", group: "Asia" }],
        attrs: { "aria-label": "Short" },
      })
    }</div>`,
  );
  const list = () =>
    p.$eval(
      "#reg-list",
      (el) =>
        [...el.querySelectorAll<HTMLElement>(".combobox__group, [role=option]")].filter((o) => o.checkVisibility()).map(
          (
            o,
          ) => (o.classList.contains("combobox__group") ? `# ${o.textContent!.trim()}` : o.textContent!.trim()),
        ),
    );
  const active = () => p.$eval("#reg-list", (el) => el.querySelector("[data-active]")?.textContent?.trim() ?? null);

  const native = await p.$eval(
    "#reg-native",
    (el) =>
      [...el.children].map((n) =>
        n.tagName === "OPTGROUP"
          ? [(n as HTMLOptGroupElement).label, n.children.length]
          : (n as HTMLOptionElement).label
      ),
  );
  check(
    JSON.stringify(native) === JSON.stringify(["Pick", "Nearest", ["Europe", 3], ["Asia", 1]]),
    `select group: the native control has no optgroups (${JSON.stringify(native)})`,
  );
  await p.click("#reg");
  await pause(250);
  check(
    JSON.stringify(await list()) ===
      JSON.stringify(["Nearest", "# Europe", "Frankfurt", "Warsaw", "London", "# Asia", "Mumbai"]),
    `select group: the list has no headings (${JSON.stringify(await list())})`,
  );
  const bad = await axeIn(p, "#all");
  check(bad.length === 0, `select group: axe, with the list open (${bad.join(" | ")})`);
  await p.keyboard.type("mum");
  await pause(200);
  check(
    JSON.stringify(await list()) === JSON.stringify(["# Asia", "Mumbai"]) && (await active()) === "Mumbai",
    `select group: a heading with nothing under it stays through the search (${JSON.stringify(await list())})`,
  );
  await p.keyboard.press("Enter");
  await pause(300);
  const picked = await p.evaluate(() => ({
    value: (document.querySelector("#reg-native") as HTMLSelectElement).value,
    text: document.querySelector("#reg [data-select-text]")!.textContent!.trim(),
    ticks: [...document.querySelectorAll("#reg-list [aria-selected=true]")].map((o) => o.textContent!.trim()),
  }));
  check(
    picked.value === "bom" && picked.text === "Mumbai" && picked.ticks.join() === "Mumbai",
    `select group: the pick (${JSON.stringify(picked)})`,
  );
  // Up from the last option: over the heading, then over the one that cannot be picked or onto it, never onto a heading.
  await p.keyboard.press("ArrowDown");
  await pause(250);
  const walked: (string | null)[] = [];
  for (let i = 0; i < 3; i++) {
    await p.keyboard.press("ArrowUp");
    walked.push(await active());
  }
  check(
    walked[0] === "London" && walked.every((w) => w && !["Europe", "Asia"].includes(w)),
    `select group: the arrow keys stop on a heading (${JSON.stringify(walked)})`,
  );
  await p.keyboard.press("Escape");

  // Refilled by a script; and refreshed with nothing changed, where the list must be left as it is.
  const refilled = await p.evaluate(() => {
    const native = document.querySelector("#reg-native") as HTMLSelectElement;
    const first = document.querySelector("#reg-list [role=option]");
    native.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
    const kept = first === document.querySelector("#reg-list [role=option]") && !!first;
    native.querySelector("optgroup")!.label = "EU";
    native.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
    return { kept, heads: [...document.querySelectorAll("#reg-list .combobox__group")].map((g) => g.textContent) };
  });
  check(
    refilled.kept && refilled.heads.join() === "EU,Asia",
    `select group: the list and the native control disagree about the groups (${JSON.stringify(refilled)})`,
  );
  check(
    await p.$eval("#short-list", (el) => !el.querySelector("[data-combobox-search]")),
    "select group: searchable: 7 counts the headings of six options",
  );
  await p.close();
}

/** A ColorPicker measured against a colour, against another picker and against a plain field, and refused under a ratio. */
async function colourAgainst() {
  const pickers = (validate: boolean): Html => {
    const fields = html`
      ${FormField({
        id: "ink",
        label: "Text",
        control: (a) => ColorPicker({ ...a, name: "ink", value: "#777777", contrastWith: "#paper", minContrast: 4.5 }),
      })}${FormField({
        id: "paper",
        label: "Ground",
        control: (a) => ColorPicker({ ...a, name: "paper", value: "#ffffff", contrastWith: "#ink" }),
      })}<input id="plain" class="input" value="#ffffff"
        aria-label="Plain">${ColorPicker({
          id: "by-field",
          name: "by-field",
          value: "#000000",
          contrastWith: "#plain",
        })}${ColorPicker({ id: "print", name: "print", value: "#ffff00", contrastWith: "#ffffff" })}${ColorPicker({
          id: "clear",
          name: "clear",
          value: "#00000080",
          alpha: true,
          contrastWith: "#ffffff",
        })}${ColorPicker({ id: "own", name: "own", value: "#ffff00" })}${Button({
          id: "go",
          label: "Save",
          type: "submit",
        })}
    `;
    return validate
      ? Form({ id: "f", validate: true, content: fields })
      : html`<form id="f" action="#sent">${fields}</form>`;
  };
  const figure = (p: Page, id: string) =>
    p.$eval(`#${id}-panel [data-color-picker-contrast]`, (el) => ({
      text: el.textContent!.trim(),
      pass: el.getAttribute("data-pass"),
      title: (el as HTMLElement).title,
    }));
  const field = (p: Page) =>
    p.$eval("#ink", (el) => ({
      text: el.closest(".form-field")!.querySelector(".form-field__error")?.textContent?.trim() ?? "",
      invalid: el.getAttribute("aria-invalid"),
    }));
  const set = (p: Page, id: string, value: string) =>
    p.evaluate(
      (id, value) => {
        const native = document.querySelector<HTMLInputElement>(`#${id}-native, #${id}`)!;
        native.value = value;
        native.dispatchEvent(new Event("input", { bubbles: true }));
        native.dispatchEvent(new Event("change", { bubbles: true }));
      },
      id,
      value,
    );

  for (const validate of [true, false]) {
    const where = validate ? "Form({ validate })" : "a plain form";
    const p = await bare(pickers(validate));
    await p.evaluate(() => {
      const w = globalThis as unknown as { __sent: number };
      w.__sent = 0;
      document.addEventListener("submit", (e) => {
        e.preventDefault();
        w.__sent++;
      });
    });
    const sent = () => p.evaluate(() => (globalThis as unknown as { __sent: number }).__sent);

    const first = await figure(p, "ink");
    check(
      first.text === "4.47:1" && first.pass === "fail" && first.title === "Contrast against #ffffff",
      `color-picker contrastWith a picker (${JSON.stringify(first)})`,
    );
    const alpha = await figure(p, "clear");
    check(alpha.text === "4.00:1" || alpha.text === "3.95:1", `color-picker: alpha over white (${alpha.text})`);
    // On paper it is measured on white whatever the theme; the default follows the theme.
    const day = [await figure(p, "print"), await figure(p, "own")];
    await p.evaluate(() => (document.documentElement.dataset.theme = "dark"));
    await pause(300);
    const night = [await figure(p, "print"), await figure(p, "own")];
    check(
      day[0].text === "1.07:1" && night[0].text === "1.07:1" && day[1].text !== night[1].text &&
        !day[1].title.includes("#"),
      `color-picker contrastWith: "#ffffff" follows the theme (${JSON.stringify({ day, night })})`,
    );
    await p.evaluate(() => (document.documentElement.dataset.theme = "light"));

    // A plain field, typed into; half a colour is no colour, so no figure.
    await p.click("#plain", { count: 3 });
    await p.keyboard.type("#00");
    const half = await figure(p, "by-field");
    await p.keyboard.type("0000");
    const whole = await figure(p, "by-field");
    check(
      half.text === "" && half.pass === null && whole.text === "1.00:1",
      `color-picker contrastWith: a plain field is not followed (${JSON.stringify({ half, whole })})`,
    );

    // Refused, in words; the other field's change takes the refusal away, and brings it back.
    await p.click("#go");
    await pause(150);
    const refused = await field(p);
    check(
      refused.text === "Contrast is 4.47:1. It needs at least 4.5:1." && refused.invalid === "true" &&
        (await sent()) === 0,
      `color-picker minContrast in ${where}: not refused (${JSON.stringify(refused)}, sent ${await sent()})`,
    );
    await set(p, "paper", "#000000");
    await pause(150);
    const good = {
      ...(await field(p)),
      ...(await figure(p, "ink")),
      native: await p.$eval("#ink-native", (n) => (n as HTMLInputElement).validity.valid),
    };
    check(
      good.native && good.pass === "aa" && !good.invalid,
      `color-picker minContrast in ${where}: the other field's change is not followed (${JSON.stringify(good)})`,
    );
    await set(p, "paper", "#808080");
    await pause(150);
    const again = await field(p);
    check(
      again.text.startsWith("Contrast is 1.1") && again.invalid === "true",
      `color-picker minContrast in ${where}: the refusal does not come back (${JSON.stringify(again)})`,
    );
    await set(p, "ink", "#000000");
    await pause(150);
    await p.click("#go");
    await pause(150);
    check(
      (await sent()) === 1 && (await figure(p, "paper")).text === (await figure(p, "ink")).text,
      `color-picker minContrast in ${where}: a colour that passes is not posted, or the pair disagree`,
    );
    if (validate) {
      const bad = await axeIn(p, "#f");
      check(bad.length === 0, `color-picker contrastWith: axe (${bad.join(" | ")})`);
    }
    await p.close();
  }

  // Following another field is not an edit: a guarded form that nobody touched stays clean.
  const guarded = await bare(html`<input id="ground" value="#ffffff" aria-label="Ground">${
    Form({
      id: "g",
      validate: true,
      guard: true,
      content: ColorPicker({ id: "ink", name: "ink", value: "#000000", contrastWith: "#ground", minContrast: 4.5 }),
    })
  }`);
  await guarded.click("#ground", { count: 3 });
  await guarded.keyboard.type("#111111");
  await pause(100);
  const state = await guarded.evaluate(() => ({
    dirty: document.querySelector("#g")!.hasAttribute("data-dirty"),
    said: document.querySelector("#g .form-field__error")?.textContent ?? "",
    valid: (document.querySelector("#ink-native") as HTMLInputElement).validity.valid,
  }));
  check(
    !state.dirty && !state.said && !state.valid,
    `color-picker: following another field marks the form edited, or reports before it was used (${
      JSON.stringify(state)
    })`,
  );
  await guarded.close();
}

/** A swatch in the colour of the page it is on still has an edge, painted over the colour. */
async function swatchEdges() {
  for (const [theme, value] of [["light", "#ffffff"], ["dark", "#000000"]]) {
    const p = await bare(
      ColorPicker({ id: "c", name: "c", ariaLabel: "Ink", value, presets: [value, "#3366cc"] }),
    );
    await p.evaluate((theme) => {
      document.documentElement.dataset.theme = theme;
    }, theme);
    await p.click(".color-picker__trigger");
    await pause(500);
    for (const selector of [".color-picker__swatch", ".color-picker__preset"]) {
      const shot = await (await p.waitForSelector(selector))!.screenshot({ encoding: "base64" });
      const ratio = await p.evaluate(async (shot) => {
        const img = new Image();
        img.src = `data:image/png;base64,${shot}`;
        await img.decode();
        const canvas = Object.assign(document.createElement("canvas"), { width: img.width, height: img.height });
        const context = canvas.getContext("2d")!;
        context.drawImage(img, 0, 0);
        const light = (x: number) => {
          const [r, g, b] = [...context.getImageData(x, img.height >> 1, 1, 1).data].map((c) =>
            c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4
          );
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const middle = light(img.width >> 1);
        return Math.max(
          ...[0, 1, 2].map(light).map((l) => (Math.max(l, middle) + 0.05) / (Math.min(l, middle) + 0.05)),
        );
      }, shot);
      check(
        ratio >= 3,
        `color-picker: ${selector} ${value}, ${theme}: its edge is ${ratio.toFixed(2)}:1 on the colour`,
      );
    }
    await p.close();
  }
}

/** The × that posts: gone as the request leaves, back when it fails, and nothing left behind in either case. */
async function alertPosts() {
  const p = await bare(html`
    <div data-demo-runtime>${["one", "two"].map((id) =>
      Alert({
        id,
        tone: "info",
        body: `Notice ${id}`,
        dismissAction: `/dismiss/${id}`,
        storageKey: `asks-${id}`,
        csrfToken: "t0ken",
      })
    )}${Alert({ id: "three", body: "In this browser", dismissible: true })}</div><button id="after">After</button>
  `);
  await p.evaluate(() => {
    const w = globalThis as unknown as { __posts: { url: string; body: string }[]; __ok: boolean };
    w.__posts = [];
    w.__ok = true;
    // What rAPId's runtime does with a submit: the request event, then the swap or the error, on the target.
    document.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.target as HTMLFormElement;
      const url = form.dataset.action!;
      const target = document.querySelector(form.dataset.target!)!;
      const emit = (name: string, detail: unknown, at: EventTarget = target) =>
        at.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
      w.__posts.push({ url, body: String(new URLSearchParams(new FormData(form) as unknown as URLSearchParams)) });
      emit("rapid:request", { url, method: "post" });
      setTimeout(() => {
        if (!w.__ok) return emit("rapid:error", { status: 500, body: "" });
        const parent = target.parentElement!;
        target.remove();
        emit("rapid:swapped", { url, status: 200 }, parent);
      }, 300);
    });
  });
  const state = (id: string) =>
    p.evaluate((id) => ({
      here: !!document.getElementById(id),
      seen: document.getElementById(id)?.checkVisibility() ?? false,
      stored: localStorage.getItem(`ui-alert:asks-${id}`) !== null,
    }), id);
  await p.click("#one .alert__close");
  await pause(80);
  const leaving = await state("one");
  await pause(400);
  const gone = await state("one");
  const posts = await p.evaluate(() => (globalThis as unknown as { __posts: { url: string; body: string }[] }).__posts);
  check(
    leaving.here && !leaving.seen && !gone.here && gone.stored && JSON.stringify(posts) ===
        JSON.stringify([{ url: "/dismiss/one", body: "_csrf=t0ken" }]),
    `alert dismissAction: does not leave at once and post (${JSON.stringify({ leaving, gone, posts })})`,
  );
  // From the keyboard, with the server saying no: focus goes on, and the notice is back.
  await p.evaluate(() => ((globalThis as unknown as { __ok: boolean }).__ok = false));
  await p.focus("#two .alert__close");
  await p.keyboard.press("Enter");
  await pause(80);
  const held = { ...(await state("two")), on: await p.evaluate(() => document.activeElement?.closest("[id]")?.id) };
  await pause(400);
  const back = await state("two");
  check(
    !held.seen && held.on === "three" && back.seen && !back.stored,
    `alert dismissAction: a failed request does not bring it back (${JSON.stringify({ held, back })})`,
  );
  await p.click("#three .alert__close");
  await pause(80);
  check(!(await state("three")).here, "alert dismissible: the × without an action no longer removes it");
  await p.close();
}

/** A link in the message: the message's colour, underlined, 4.5:1 on every tone and ground, with a ring; nothing else. */
async function alertLinks() {
  const tones: AlertTone[] = ["neutral", "accent", "info", "success", "warning", "danger"];
  const set = (at: string) =>
    tones.map((tone) =>
      Alert({
        id: `${at}-${tone}`,
        tone,
        role: "none",
        title: html`Two domains <a href="#a">need a record</a>`,
        body: html`Add it before Friday. <a href="#b">Open the guide</a>`,
        actions: html`<a class="btn btn--sm btn--primary" href="#c">Go</a>`,
      })
    );
  const p = await bare(
    html`${set("page")}${Section({ ground: "inverse", content: html`${set("inv")}` })}${
      Button({ id: "ref", label: "Go", size: "sm", href: "#c" })
    }`,
  );
  for (const theme of ["light", "dark"]) {
    await p.evaluate((theme) => (document.documentElement.dataset.theme = theme), theme);
    await pause(400);
    const bad = await p.evaluate(() => {
      const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
      const paint = (layers: string[]) => {
        ctx.clearRect(0, 0, 1, 1);
        for (const c of layers) {
          ctx.fillStyle = c;
          ctx.fillRect(0, 0, 1, 1);
        }
        return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
      };
      const lum = (rgb: number[]) => {
        const [r, g, b] = rgb.map((v) => v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const out: string[] = [];
      const ref = getComputedStyle(document.querySelector("#ref")!);
      document.querySelectorAll(".alert").forEach((alert) => {
        alert.querySelectorAll("a:not(.btn)").forEach((a) => {
          const s = getComputedStyle(a);
          const grounds: string[] = [];
          for (let at: Element | null = a; at; at = at.parentElement) {
            grounds.unshift(getComputedStyle(at).backgroundColor);
          }
          const [hi, lo] = [lum(paint([...grounds, s.color])), lum(paint(grounds))].sort((x, y) => y - x);
          const ratio = (hi + 0.05) / (lo + 0.05);
          if (
            s.color !== getComputedStyle(a.parentElement!).color || s.textDecorationLine !== "underline" || ratio < 4.5
          ) {
            out.push(`${alert.id}: ${s.color} ${s.textDecorationLine} ${ratio.toFixed(2)}`);
          }
        });
        const btn = getComputedStyle(alert.querySelector(".btn")!);
        if (alert.id.startsWith("page") && (btn.color !== ref.color || btn.textDecorationLine !== "none")) {
          out.push(`${alert.id}: its button changed`);
        }
      });
      return out;
    });
    check(bad.length === 0, `alert: a link in the message, ${theme} (${bad.join("; ")})`);
  }
  await p.keyboard.press("Tab");
  const ring = await p.evaluate(() => {
    const s = getComputedStyle(document.activeElement!);
    return { on: document.activeElement!.getAttribute("href"), style: s.outlineStyle, width: s.outlineWidth };
  });
  check(
    ring.on === "#a" && ring.style === "solid" && parseFloat(ring.width) >= 2,
    `alert: a link in the message has no focus ring (${JSON.stringify(ring)})`,
  );
  await p.close();
}

/** Without "Mark all as read", and rows without their own: no gap in the head, the count and the links as before. */
async function inboxWithoutButtons() {
  const items = (markRead?: boolean): InboxEntry[] =>
    ["a", "b"].map((id) => ({ id, href: `#${id}`, text: `Item ${id}`, time: "now", unread: true, markRead }));
  const p = await bare(
    html`<div class="stack">${Inbox({ id: "full", panel: "inline", items: items() })}${
      Inbox({
        id: "less",
        panel: "inline",
        items: items(false),
        markAll: false,
        markAllAction: "/all",
        action: "/read",
      })
    }${Inbox({ id: "bare", panel: "inline", items: items(false), markAll: false, tabs: false })}</div>`,
  );
  const read = (id: string) =>
    p.$eval(`#${id}`, (root) => {
      const head = root.querySelector(".inbox__head")!;
      return {
        children: head.children.length,
        height: head.getBoundingClientRect().height,
        buttons: root.querySelectorAll("button, form").length,
        count: root.querySelector("[data-inbox-count]")?.getAttribute("aria-label") ??
          root.getAttribute("data-unread"),
        unread: root.querySelectorAll(".is-unread .inbox__dot").length,
      };
    });
  const [full, less, plain] = [await read("full"), await read("less"), await read("bare")];
  check(
    less.children === 1 && less.buttons === 0 && less.unread === 2 && less.count === full.count &&
      less.height <= full.height && less.height > 0 && plain.children === 1 && plain.height <= full.height,
    `inbox markAll: false (${JSON.stringify({ full, less, plain })})`,
  );
  await p.focus("#less [data-inbox-tab=all]");
  await p.keyboard.press("Tab");
  const next = await p.evaluate(() => document.activeElement?.getAttribute("href"));
  await p.click("#less [data-inbox-tab=all]");
  check(
    next === "#a" && await p.$eval("#less", (el) => el.getAttribute("data-view")) === "all",
    `inbox markAll: false: Tab from the tabs goes to ${next}, or the tabs no longer filter`,
  );
  await p.close();
}
