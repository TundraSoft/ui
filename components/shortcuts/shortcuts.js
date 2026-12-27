/*
 * Keyboard shortcuts:
 * - `?` (no Ctrl/Meta/Alt, not while typing in a field, no modal dialog
 *   open) or a click on `[data-shortcuts-open]` (its value may name the
 *   dialog) opens the page's `dialog[data-shortcuts-dialog]`. Each time,
 *   the list is rebuilt from every `[data-shortcut]` on the page: grouped
 *   by `data-shortcut-group` (else the dialog's `data-label-other`) in the
 *   order they first appear, each row the `data-shortcut-label` and the
 *   keys, drawn from the dialog's <template>s. Opening and closing go
 *   through uiDialog (focus returns to where it was).
 * - `[data-shortcuts-filter]` narrows the rows by label, group or keys and
 *   hides an emptied group; `[data-shortcuts-empty]` shows on no match.
 * - `[data-shortcut][data-shortcut-activate]`: typing its keys presses it.
 *   A spec is alternatives (` / `) of sequences (spaces) of chords (`+`).
 *   Ctrl, Meta and Alt must be exactly what the chord names; Shift too for
 *   a letter, while a symbol (`?`) may need Shift to type. A sequence's
 *   next key must come within a second. A cancelable `shortcuts:activate`
 *   (detail.keys: the alternative typed) goes to the element first; if it
 *   is not prevented the element is clicked. Only elements that are shown
 *   and enabled count (`data-shortcut-activate="hidden"`: enabled is
 *   enough, for a menu item in a closed panel), and nothing fires while
 *   typing, while a modal dialog is open, or for a key another script
 *   already took.
 * - `mod` in a spec is the platform's command key: ⌘ on Apple's, Ctrl
 *   elsewhere. The markup says Ctrl; here `[data-shortcut-mod]` keycaps
 *   and `aria-keyshortcuts` are completed for the platform.
 *
 * @event shortcuts:activate (can be cancelled) { keys }: on the element a
 *   shortcut names, before it is clicked
 */
(() => {
  const TIMEOUT = 1000;
  const TYPING = "input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], " +
    "[type=reset], [type=color], [type=file], [type=image]), textarea, select, " +
    "[contenteditable]:not([contenteditable=false]), [role=textbox], [role=searchbox]";
  const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const MODS = {
    "⌘": "meta",
    cmd: "meta",
    command: "meta",
    meta: "meta",
    "⌃": "ctrl",
    ctrl: "ctrl",
    control: "ctrl",
    "⌥": "alt",
    alt: "alt",
    opt: "alt",
    option: "alt",
    "⇧": "shift",
    shift: "shift",
    mod: MAC ? "meta" : "ctrl",
  };
  const NAMES = {
    esc: "escape",
    space: " ",
    spacebar: " ",
    "↵": "enter",
    return: "enter",
    "↑": "arrowup",
    up: "arrowup",
    "↓": "arrowdown",
    down: "arrowdown",
    "←": "arrowleft",
    left: "arrowleft",
    "→": "arrowright",
    right: "arrowright",
    del: "delete",
    "⌫": "backspace",
    "⇥": "tab",
  };

  /* ------------------------------------------------------------ specs */
  // The same split as parseShortcut() in shortcuts.ts.
  function parse(spec) {
    const tokens = String(spec || "").trim().split(/\s+/).filter(Boolean);
    const alternatives = [[]];
    tokens.forEach((token, i) => {
      if (token === "/" && i > 0 && i < tokens.length - 1) alternatives.push([]);
      else alternatives[alternatives.length - 1].push(chord(token));
    });
    return alternatives.filter((steps) => steps.length > 0);
  }
  function chord(token) {
    if (token === "+") return ["+"];
    if (token.endsWith("++")) return [...token.slice(0, -2).split("+").filter(Boolean), "+"];
    return token.split("+").filter(Boolean);
  }
  const isMod = (key) => key.toLowerCase() === "mod";
  /** A chord as what a keydown must carry. */
  function step(keys) {
    const want = { meta: false, ctrl: false, alt: false, shift: false, key: "" };
    for (const k of keys) {
      const mod = MODS[k.toLowerCase()] ?? MODS[k];
      if (mod && keys.length > 1) want[mod] = true;
      else want.key = NAMES[k.toLowerCase()] ?? k.toLowerCase();
    }
    return want;
  }
  function matches(want, event) {
    if (event.metaKey !== want.meta || event.ctrlKey !== want.ctrl || event.altKey !== want.alt) return false;
    const letter = /^[a-z]$/.test(want.key);
    if (want.shift ? !event.shiftKey : letter && event.shiftKey) return false;
    const key = event.key.toLowerCase();
    if (key === want.key) return true;
    // Alt (Option) turns a letter into another character on a Mac: the key's place still counts.
    if (letter) return event.code === `Key${want.key.toUpperCase()}`;
    if (/^[0-9]$/.test(want.key)) return event.code === `Digit${want.key}`;
    return false;
  }

  /* ----------------------------------------------------------- dialog */
  const clone = (dialog, name) => {
    const t = dialog.querySelector(`template[data-shortcuts-${name}]`);
    return t ? t.content.firstElementChild.cloneNode(true) : null;
  };

  /** The keys of a spec into `box`, from the dialog's templates. */
  function drawKeys(dialog, box, spec) {
    parse(spec).forEach((steps, a) => {
      if (a > 0) box.append(clone(dialog, "or") ?? "");
      steps.forEach((keys, s) => {
        if (s > 0) box.append(clone(dialog, "then") ?? "");
        const spaced = keys.some(isMod);
        keys.forEach((k, i) => {
          if (i > 0) box.append(spaced ? " " : clone(dialog, "plus") ?? "");
          const cap = clone(dialog, "key");
          if (!cap) return;
          cap.textContent = isMod(k) ? (MAC ? "⌘" : "Ctrl") : k;
          box.append(cap);
        });
      });
    });
  }

  function build(dialog) {
    const groups = dialog.querySelector("[data-shortcuts-groups]");
    if (!groups) return;
    groups.replaceChildren();
    const other = dialog.getAttribute("data-label-other") || "Other";
    const byGroup = new Map();
    const seen = new Set();
    for (const el of document.querySelectorAll("[data-shortcut]")) {
      const spec = el.getAttribute("data-shortcut");
      if (!spec?.trim()) continue;
      // Another shortcut dialog's own `?` entry is not this page's to list twice.
      const owner = el.closest("dialog[data-shortcuts-dialog]");
      if (owner && owner !== dialog) continue;
      const group = el.getAttribute("data-shortcut-group")?.trim() || other;
      const key = `${group}\n${el.getAttribute("data-shortcut-label")}\n${spec}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!byGroup.has(group)) byGroup.set(group, []);
      byGroup.get(group).push(el);
    }
    for (const [name, els] of byGroup) {
      const section = clone(dialog, "group");
      if (!section) return;
      section.querySelector(".shortcuts__heading").textContent = name;
      const list = section.querySelector(".shortcuts__list");
      for (const el of els) {
        const row = clone(dialog, "row");
        const label = el.getAttribute("data-shortcut-label") || el.getAttribute("aria-label") ||
          el.textContent.trim();
        row.querySelector(".shortcuts__label").textContent = label;
        const keys = row.querySelector(".shortcut-keys");
        drawKeys(dialog, keys, el.getAttribute("data-shortcut"));
        row.setAttribute("data-shortcuts-text", `${label} ${name} ${keys.textContent}`.toLowerCase());
        list.append(row);
      }
      groups.append(section);
    }
  }

  function applyFilter(dialog) {
    const box = dialog.querySelector("[data-shortcuts-filter]");
    const query = (box?.value ?? "").trim().toLowerCase();
    let any = false;
    for (const section of dialog.querySelectorAll(".shortcuts__group")) {
      let shown = 0;
      for (const row of section.querySelectorAll(".shortcuts__row")) {
        const hit = !query || row.getAttribute("data-shortcuts-text").includes(query);
        row.hidden = !hit;
        if (hit) shown++;
      }
      section.hidden = shown === 0;
      any ||= shown > 0;
    }
    const empty = dialog.querySelector("[data-shortcuts-empty]");
    if (empty) empty.hidden = any;
  }

  function open(dialog, opener) {
    if (!(dialog instanceof HTMLDialogElement) || dialog.open) return;
    build(dialog);
    const box = dialog.querySelector("[data-shortcuts-filter]");
    if (box) box.value = "";
    applyFilter(dialog);
    globalThis.uiDialog.open(dialog, opener);
    (box ?? dialog.querySelector("[data-modal-close]"))?.focus();
  }

  // The platform's command key, where the server could only guess.
  if (MAC) {
    globalThis.uiInit("[data-shortcut-mod]", (cap) => {
      cap.textContent = "⌘";
    });
    globalThis.uiInit("[data-shortcut][aria-keyshortcuts]", (el) => {
      if (!/\bmod\+/i.test(el.getAttribute("data-shortcut"))) return;
      // "mod+K / Ctrl+J": only the keys that were spelled mod.
      const names = el.getAttribute("aria-keyshortcuts").split(" ");
      parse(el.getAttribute("data-shortcut")).forEach(([keys], i) => {
        const at = names[i]?.split("+");
        keys.forEach((key, k) => {
          if (at && isMod(key)) at[k] = "Meta";
        });
        if (at) names[i] = at.join("+");
      });
      el.setAttribute("aria-keyshortcuts", names.join(" "));
    });
  }

  const pageDialog = () => document.querySelector("dialog[data-shortcuts-dialog]");

  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-shortcuts-open]");
    if (!trigger) return;
    const named = trigger.getAttribute("data-shortcuts-open");
    const dialog = named ? globalThis.uiFind(named) : pageDialog();
    if (!dialog) return;
    event.preventDefault();
    open(dialog, trigger);
  });

  document.addEventListener("input", (event) => {
    const box = event.target.closest?.("[data-shortcuts-filter]");
    if (box) applyFilter(box.closest("dialog"));
  });

  /* ------------------------------------------------------- activation */
  let progress = [];
  let timer = 0;
  const reset = () => {
    progress = [];
    clearTimeout(timer);
  };

  // `data-shortcut-activate="hidden"` (shortcutAttrs({ whenHidden })): a
  // menu item or a command counts while its closed panel hides it.
  const usable = (el) =>
    el.isConnected &&
    (el.getAttribute("data-shortcut-activate") === "hidden" || el.getClientRects().length > 0) &&
    !el.matches(":disabled, [aria-disabled='true']") &&
    !el.closest("[inert], dialog:not([open])");

  function press(el, alternative) {
    const go = el.dispatchEvent(
      new CustomEvent("shortcuts:activate", { bubbles: true, cancelable: true, detail: { keys: alternative } }),
    );
    if (go) el.click();
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.isComposing || event.repeat) return;
    if (["Shift", "Control", "Alt", "Meta", "CapsLock"].includes(event.key)) return;
    const at = event.target;
    if (at instanceof Element && at.closest(TYPING)) return reset();
    if (document.querySelector("dialog:modal")) return reset();

    // Steps already begun come first: the second key of a sequence.
    const next = [];
    for (const p of progress) {
      if (!p.el.isConnected || !matches(step(p.steps[p.i]), event)) continue;
      if (p.i + 1 === p.steps.length) {
        event.preventDefault();
        reset();
        if (usable(p.el)) press(p.el, p.spec);
        return;
      }
      next.push({ ...p, i: p.i + 1 });
    }

    if (!next.length) {
      const dialog = event.key === "?" && !event.ctrlKey && !event.metaKey && !event.altKey && pageDialog();
      if (dialog) {
        event.preventDefault();
        reset();
        open(dialog);
        return;
      }
      for (const el of document.querySelectorAll("[data-shortcut][data-shortcut-activate]")) {
        if (!usable(el)) continue;
        for (const steps of parse(el.getAttribute("data-shortcut"))) {
          if (!matches(step(steps[0]), event)) continue;
          const spec = steps.map((keys) => keys.join("+")).join(" ");
          if (steps.length === 1) {
            event.preventDefault();
            reset();
            press(el, spec);
            return;
          }
          next.push({ el, steps, i: 1, spec });
        }
      }
    }

    clearTimeout(timer);
    progress = next;
    if (next.length) {
      event.preventDefault();
      timer = setTimeout(reset, TIMEOUT);
    }
  });
})();
