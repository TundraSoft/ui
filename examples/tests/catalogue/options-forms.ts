/// <reference lib="dom" />
/**
 * Options on form controls, buttons and the theme: a group's `min`, `data-show-unless`, the lock screen's reasons, the
 * theme choice, a quiet danger button, an icon's tone and a pricing plan's `attrs`, each by what a person sees or does.
 */
import { html } from "@tundralibs/rapid/ui";
import type { Page } from "puppeteer-core";
import { Button, type ButtonQuietVariant } from "../../../components/button/button.ts";
import { ChoiceCardGroup } from "../../../components/choice-card/choice-card.ts";
import { Checkbox, ChoiceGroup } from "../../../components/choice/choice.ts";
import { Dropdown } from "../../../components/dropdown/dropdown.ts";
import { effectAttrs } from "../../../components/effects/effects.ts";
import { Form } from "../../../components/form/form.ts";
import { FormField } from "../../../components/form-field/form-field.ts";
import { Input } from "../../../components/input/input.ts";
import { LockScreen } from "../../../components/lock-screen/lock-screen.ts";
import { PricingTable } from "../../../components/pricing/pricing.ts";
import { Section } from "../../../components/section/section.ts";
import { ThemeChoice, ThemeToggle } from "../../../components/theme-toggle/theme-toggle.ts";
import { Icon } from "../../../shared/icons.ts";
import type { Tone } from "../../../shared/vocabulary.ts";
import { bare, check, pause } from "./harness.ts";

const seen = (p: Page, selector: string) =>
  p.$eval(selector, (el) => el.checkVisibility() && el.getBoundingClientRect().height > 0);

/** Every message a person can read, with the id of the group each stands in and whether it is under the boxes. */
const messages = (p: Page) =>
  p.$$eval(
    ".form-field__error",
    (els) =>
      els.filter((el) => el.checkVisibility() && el.textContent!.trim()).map((el) => {
        const field = el.closest(".form-field, fieldset, [data-choice-min]")!;
        const boxes = [...field.querySelectorAll("input[type=checkbox]")];
        const low = Math.max(...boxes.map((b) => b.getBoundingClientRect().bottom));
        return { text: el.textContent!.trim(), under: el.getBoundingClientRect().top >= low };
      }),
  );

/** WCAG contrast of an element's text on the nearest ground painted under it. */
const contrast = (p: Page, selector: string) =>
  p.$eval(selector, (el) => {
    const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const paint = (layers: string[]) => {
      ctx.clearRect(0, 0, 1, 1);
      for (const c of layers) {
        ctx.fillStyle = c;
        ctx.fillRect(0, 0, 1, 1);
      }
      return [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3);
    };
    const grounds: string[] = [];
    for (let at: Element | null = el; at; at = at.parentElement) grounds.unshift(getComputedStyle(at).backgroundColor);
    const lum = (rgb: number[]) => {
      const [r, g, b] = rgb.map((v) => v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const text = paint([...grounds, getComputedStyle(el).color]);
    const [hi, lo] = [lum(text), lum(paint(grounds))].sort((a, b) => b - a);
    return { ratio: (hi + 0.05) / (lo + 0.05), red: text[0] > text[1] + 30 && text[0] > text[2] + 30 };
  });

export async function optionsForms(group: string): Promise<void> {
  if (group === "forms") {
    await showUnless();
    await leastTicked();
  }
  if (group === "feedback") await lockReasons();
  if (group === "navigation") await themeChoice();
  if (group === "actions") await quietDanger();
  if (group === "marketing") await planBeam();
}

async function leastTicked() {
  const boxes = (name: string, off: string[] = []) =>
    ["a", "b", "c"].map((value) =>
      Checkbox({ id: `${name}-${value}`, name, value, label: `Box ${value}`, disabled: off.includes(value) })
    );
  const submit = Button({ id: "go", label: "Save", type: "submit" });
  const reset = Button({ id: "undo", label: "Reset", type: "reset" });
  const p = await bare(Form({
    id: "f",
    action: "#sent",
    method: "get",
    validate: true,
    content: html`${
      FormField({
        id: "days",
        label: "Days",
        control: ({ id, labelledBy }) => ChoiceGroup({ id, labelledBy, min: 2, items: boxes("day") }),
      })
    }${
      ChoiceCardGroup({
        id: "cards",
        type: "checkbox",
        name: "card",
        label: "Channels",
        min: 1,
        items: [{ value: "x", label: "X" }, { value: "y", label: "Y" }],
      })
    }${ChoiceGroup({ id: "shut", ariaLabel: "Shut", min: 1, items: boxes("shut", ["a", "b", "c"]) })}${submit}${reset}`,
  }));
  // Moving between the boxes of a group is not leaving it; leaving it is.
  await p.focus("#day-a");
  await p.keyboard.press("Tab");
  await pause();
  let said = await messages(p);
  check(said.length === 0, `min: moving from one box to the next already complained (${JSON.stringify(said)})`);
  await p.click("#go");
  await pause();
  said = await messages(p);
  check(
    said.length === 2 && said[0].text === "Pick at least 2." && said[1].text === "Pick at least one." &&
      said.every((m) => m.under),
    `min: a submit shows one message under each short group, none for a disabled one (${JSON.stringify(said)})`,
  );
  const focused = await p.evaluate(() => document.activeElement?.id);
  check(focused === "day-a", `min: a refused submit focuses the group's first box (${focused})`);
  await p.click("#day-c");
  await pause();
  said = await messages(p);
  check(said.length === 2, `min: one of two boxes ticked already cleared the message (${JSON.stringify(said)})`);
  await p.click("#day-b");
  await pause();
  said = await messages(p);
  check(
    said.length === 1 && said[0].text === "Pick at least one.",
    `min: ticking enough clears the group's message (${JSON.stringify(said)})`,
  );
  await p.click("#undo");
  await pause();
  said = await messages(p);
  check(said.length === 0, `min: a reset leaves a message behind (${JSON.stringify(said)})`);
  await p.click("#go");
  await pause();
  check((await messages(p)).length === 2, "min: after a reset the emptied group is checked again");
  // Boxes that arrive ticked (a swap) count, and the first box may be another one now.
  await p.evaluate(() => {
    const [a, b] = document.querySelectorAll<HTMLInputElement>("#days input");
    a.disabled = true;
    b.setAttribute("checked", "");
    b.closest("label, .choice")!.outerHTML += "";
  });
  await p.click("#day-c");
  await p.click("#cards input");
  await pause();
  said = await messages(p);
  const valid = await p.$eval("#f", (f) => (f as HTMLFormElement).checkValidity());
  check(valid && said.length === 0, `min: swapped and disabled boxes are followed (${valid}, ${JSON.stringify(said)})`);
  await p.close();

  // A plain form: the browser stops the submit and says why on the first box.
  const plain = await bare(
    html`<form id="f" action="#sent">${
      ChoiceGroup({ ariaLabel: "Plain", min: 2, minMessage: "Two or more.", items: boxes("p") })
    }${submit}</form>`,
  );
  const native = await plain.evaluate(() => {
    let sent = 0;
    const form = document.querySelector<HTMLFormElement>("#f")!;
    form.addEventListener("submit", (e) => (e.preventDefault(), sent++));
    const go = document.querySelector<HTMLButtonElement>("#go")!;
    go.click();
    const [a, b, c] = form.querySelectorAll("input");
    const stopped = sent === 0;
    const text = [a, b, c].map((el) => el.validationMessage);
    b.click();
    c.click();
    go.click();
    return { stopped, text, sent };
  });
  check(
    native.stopped && native.text.join("|") === "Two or more.||" && native.sent === 1,
    `min: a plain form is held until enough are ticked, one box saying why (${JSON.stringify(native)})`,
  );
  await plain.close();
}

async function showUnless() {
  const p = await bare(Form({
    id: "f",
    action: "#",
    method: "get",
    content: html`
      ${Checkbox({ id: "same", name: "same", label: "Same", checked: true })}
      <div id="bill" data-show-unless="#same">${Input({ id: "bill-in", name: "bill" })}</div>
      ${Input({ id: "plan", name: "plan", value: "free" })}
      <div id="card" data-show-unless="#plan" data-show-value="free trial">${Input({
        id: "card-in",
        name: "card",
      })}</div>
      <div id="both" data-show-when="#plan" data-show-value="team" data-show-unless="#same">Both</div>
      ${Button({ id: "undo", label: "Reset", type: "reset" })}
    `,
  }));
  const state = async () => {
    const shown = await Promise.all(["#bill", "#card", "#both"].map((s) => seen(p, s)));
    const posts = await p.$eval("#f", (f) => [...new FormData(f as HTMLFormElement).keys()].join(","));
    return `${shown.map(Number).join("")} ${posts}`;
  };
  const type = async (value: string) => {
    await p.$eval("#plan", (el) => (el as HTMLInputElement).select());
    await p.keyboard.type(value);
  };
  const steps = [["at rest", await state(), "000 same,plan"]];
  await p.click("#same");
  steps.push(["the box unticked", await state(), "100 bill,plan"]);
  await p.focus("#plan");
  await type("team");
  steps.push(["the plan changed", await state(), "111 bill,plan,card"]);
  await type("trial");
  steps.push(["the second listed value", await state(), "100 bill,plan"]);
  await type("team");
  await p.click("#same");
  steps.push(["only one of two attributes agrees", await state(), "010 same,plan,card"]);
  await p.click("#undo");
  await pause(50);
  steps.push(["after a reset", await state(), "000 same,plan"]);
  for (const [when, got, want] of steps) check(got === want, `data-show-unless, ${when}: "${got}", not "${want}"`);
  await p.close();
}

async function lockReasons() {
  const screen = (locked: boolean) =>
    LockScreen({
      id: "lock",
      user: { name: "Ada" },
      locked,
      sync: true,
      labels: { text: "Unlock to go on." },
      reasonText: { demand: "You locked <this>.", server: "Your session was locked." },
      content: Form({ action: "#", content: Input({ id: "pw", name: "pw", ariaLabel: "Password" }) }),
    });
  const p = await bare(html`${Button({ id: "now", label: "Lock", attrs: { "data-lock-now": "" } })}${screen(false)}`);
  const line = () => p.$eval(".lock-screen__text", (el) => el.checkVisibility() ? el.textContent : "(not shown)");
  await p.click("#now");
  await pause();
  const demand = await line();
  check(demand === "You locked <this>.", `reasonText: a lock on demand reads "${demand}"`);
  // Another tab has no text of its own: the line goes back to the label, not to the last reason's.
  const other = await p.evaluate(async () => {
    const tab = new BroadcastChannel("ui-lock-screen");
    const dialog = document.querySelector<HTMLDialogElement>("#lock")!;
    const until = async (open: boolean) => {
      for (let i = 0; i < 60 && dialog.open !== open; i++) await new Promise((r) => setTimeout(r, 50));
    };
    tab.postMessage({ type: "unlock" });
    await until(false);
    tab.postMessage({ type: "lock" });
    await until(true);
    return dialog.open ? dialog.querySelector(".lock-screen__text")!.textContent : "(not locked)";
  });
  check(other === "Unlock to go on.", `reasonText: a reason without its own text reads "${other}"`);
  await p.close();
  const s = await bare(screen(true));
  const server = await s.$eval(".lock-screen__text", (el) => el.checkVisibility() ? el.textContent : "(not shown)");
  check(server === "Your session was locked.", `reasonText: a server's lock reads "${server}"`);
  await s.close();
}

async function themeChoice() {
  const body = html`<form id="f">${ThemeChoice({ id: "choice" })}</form>
    ${
    ["system", "light", "dark"].map((c) =>
      html`<button type="button" id="set-${c}" data-theme-set="${c}">${c}</button>`
    )
  }${ThemeToggle({ id: "flip" })}${
    Dropdown({
      id: "menu",
      trigger: "Theme",
      items: ["system", "light", "dark"].map((label) => ({
        type: "radio" as const,
        name: "theme",
        label,
        checked: label === "system",
        attrs: { "data-theme-set": label },
      })),
    })
  }`;
  const look = (p: Page) =>
    p.evaluate(() => {
      const [r] = getComputedStyle(document.body).backgroundColor.match(/\d+/g)!.map(Number);
      const at = (s: string) => document.querySelector(s)!;
      const label = at("#choice input:checked + label, #choice label:has(input:checked)").getBoundingClientRect();
      const group = getComputedStyle(at("#choice"));
      const start = at("#choice").getBoundingClientRect().left + at("#choice").clientLeft +
        parseFloat(group.paddingLeft);
      const thumb = parseFloat(group.getPropertyValue("--segmented-x"));
      return {
        shown: r > 128 ? "light" : "dark",
        radio: at("#choice input:checked").getAttribute("value"),
        thumbOff: !(Math.abs(label.left - start - thumb) < 2),
        pressed: [...document.querySelectorAll('button[data-theme-set][aria-pressed="true"]')].map((b) => b.id).join(),
        menu: [...document.querySelectorAll(
          '[role^="menuitem"][data-theme-set][aria-checked="true"], ' +
            '.menu__link[data-theme-set][aria-checked="true"]',
        )].map((b) => b.getAttribute("data-theme-set")).join(),
      };
    });
  const is = async (p: Page, when: string, shown: string, choice: string) => {
    await pause(400);
    const now = await look(p);
    check(
      now.shown === shown && now.radio === choice && now.pressed === `set-${choice}` && now.menu === choice &&
        !now.thumbOff,
      `theme choice, ${when}: ${JSON.stringify(now)}, not ${shown} with ${choice} on every control`,
    );
  };
  // A dark-first site on a light system.
  const site = { root: 'data-theme-default="dark"' };
  const p = await bare(body, site);
  await p.evaluate(() => {
    const w = globalThis as unknown as { said: unknown[] };
    w.said = [];
    document.documentElement.addEventListener("theme:change", (e) => w.said.push((e as CustomEvent).detail));
  });
  await is(p, "the site's default", "dark", "dark");
  const pick = (value: string) =>
    p.$eval(`#choice input[value=${value}]`, (el) => (el as HTMLInputElement).labels![0].click());
  await pick("system");
  await is(p, "System on a dark-first site", "light", "system");
  await p.click("#set-dark");
  await is(p, "a data-theme-set button", "dark", "dark");
  await p.click("#flip");
  await is(p, "the toggle", "light", "light");
  await pick("system");
  await p.emulateMediaFeatures([{ name: "prefers-color-scheme", value: "dark" }]);
  await is(p, "System, once the device turns dark", "dark", "system");
  const said = await p.evaluate(() => JSON.stringify((globalThis as unknown as { said: unknown }).said));
  check(
    said === JSON.stringify([
      { theme: "light", choice: "system" },
      { theme: "dark", choice: "dark" },
      { theme: "light", choice: "light" },
      { theme: "light", choice: "system" },
    ]),
    `theme:change says the mode shown and the choice (${said})`,
  );
  const posted = await p.$eval("#f", (f) => [...new FormData(f as HTMLFormElement).keys()].join());
  check(posted === "", `ThemeChoice: its radios post with the form around them (${posted})`);
  // The next page, in the same browser: the stored System beats the site's default, a server's data-theme beats both.
  const next = await bare(body, { ...site, page: p });
  await is(next, "a later load of the dark-first site", "light", "system");
  const server = await bare(body, { root: 'data-theme="dark"', page: p });
  await is(server, "a data-theme from the server", "dark", "dark");
  const kept = await server.evaluate(() => localStorage.getItem("ui-theme"));
  check(kept === "dark", `a data-theme from the server is stored (${kept})`);
  await p.close();
}

async function quietDanger() {
  const quiet: ButtonQuietVariant[] = ["ghost", "outline", "subtle"];
  const set = (at: string) =>
    quiet.map((v) => Button({ id: `${at}-${v}`, label: `Remove ${v}`, variant: v, tone: "danger" }));
  const tones: Tone[] = ["neutral", "accent", "success", "warning", "danger", "info"];
  const p = await bare(
    html`<div id="page">${set("page")}${Button({ id: "plain", label: "Edit", variant: "ghost" })}${
      tones.map((tone) => Icon("info", { tone }))
    }${Icon("info")}</div>
  ${Section({ ground: "inverse", content: html`${set("band")}` })}`,
  );
  for (const mode of ["light", "dark"]) {
    await p.evaluate((m) => document.documentElement.dataset.theme = m, mode);
    await p.mouse.move(0, 0);
    await pause(300);
    const colours = await p.$$eval("#page > svg", (els) => els.map((el) => getComputedStyle(el).color));
    // The page's own text colour is the untoned icon's; every tone is a colour of its own.
    check(new Set(colours).size === tones.length + 1, `Icon tone, ${mode}: ${colours.join(" / ")}`);
    for (const at of ["page", "band"]) {
      for (const v of quiet) {
        const id = `#${at}-${v}`;
        await p.mouse.move(0, 0);
        await pause(250);
        const rest = await contrast(p, id);
        const ground = await p.$eval(id, (el) => getComputedStyle(el).backgroundColor);
        await p.hover(id);
        await pause(250);
        const over = await contrast(p, id);
        const changed = ground !== await p.$eval(id, (el) => getComputedStyle(el).backgroundColor);
        check(
          rest.red && over.red && rest.ratio >= 4.5 && over.ratio >= 4.5 && changed,
          `Button tone danger, ${mode}, ${at}, ${v}: rest ${rest.ratio.toFixed(2)} (red ${rest.red}), hover ${
            over.ratio.toFixed(2)
          } (red ${over.red}), a new ground ${changed}`,
        );
      }
    }
    check(!(await contrast(p, "#plain")).red, `Button without a tone, ${mode}: turned red`);
  }
  await p.close();
}

async function planBeam() {
  const plan = (name: string) => ({ name, price: "$1", features: ["One"], action: Button({ label: "Go" }) });
  const p = await bare(PricingTable({
    plans: [plan("A"), {
      ...plan("B"),
      recommended: true,
      attrs: { id: "b", class: "mine", ...effectAttrs({ beam: true }) },
    }],
  }));
  await pause(300);
  const seenAt = await p.evaluate(() => {
    const el = document.querySelector("#b")!;
    const light = el.querySelector(".effect-beam");
    document.body.style.paddingBlock = "4rem";
    const box = el.getBoundingClientRect();
    const ring = light?.getBoundingClientRect();
    const badge = el.querySelector(".pricing__badge")!.getBoundingClientRect();
    const top = document.elementsFromPoint(badge.x + badge.width / 2, badge.y + badge.height / 2)[0];
    const accent = getComputedStyle(light ?? el).getPropertyValue("--color-accent").trim();
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = accent;
    return {
      kept: el.classList.contains("pricing__plan--recommended") && el.classList.contains("mine"),
      round: !!ring && Math.abs(ring.x - box.x) < 1.5 && Math.abs(ring.right - box.right) < 1.5 &&
        Math.abs(ring.y - box.y) < 1.5 && Math.abs(ring.bottom - box.bottom) < 1.5,
      quiet: getComputedStyle(el).borderTopColor !== getComputedStyle(probe).color,
      badge: top?.className,
    };
  });
  check(
    seenAt.kept && seenAt.round && seenAt.quiet && seenAt.badge === "pricing__badge",
    `a plan's attrs: a beam round the recommended plan, its badge above it (${JSON.stringify(seenAt)})`,
  );
  await p.close();
}
