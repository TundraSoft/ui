/*
 * Input behaviours, all delegated on document and keyed off data-*:
 *
 * Password (Input({ type: "password" })): the Show/Hide toggle flips the
 * input's type; the strength bar scores the value on every keystroke —
 * length, character classes, repeated characters, keyboard/number
 * sequences and the most common passwords — into levels 1–4 written to
 * `data-strength-level` on the root (0 while empty; CSS colours the
 * segments). With `data-strength-min` on the input, a value below that
 * level is reported through setCustomValidity so form.js shows the
 * message inline like any other rule. Input is handled in the capture
 * phase so the validity is already updated when form.js (a bubbling
 * listener) reads it for the same keystroke. A new level is announced
 * (uiLive, politely) once the typing pauses. A Caps Lock notice
 * ([data-password-caps]) shows while the key is on and the field focused.
 *
 * Whole values in a split field ([data-email-local], Input({ domains });
 * [data-tel-national], Input({ countries })): a pasted "me@acme.com" or
 * "+44 20 7946 0958" is split, the Select set and the rest left in the
 * field; a typed one is split when the field is left. A domain or a code
 * that is not offered stays as typed (or as rendered), with a custom validity
 * (data-label-email-domain-refused, `{list}` the domains;
 * data-label-country-code-refused).
 *
 * Masks ([data-mask], Input({ mask })): phone, time, currency, card,
 * postcode and custom patterns are formatted as typed, with the caret
 * kept after the same characters; `data-mask-raw` submits the raw value
 * through a hidden input the script adds. See the "masks" section.
 *
 * Asking the server while someone types ([data-input-action] +
 * [data-input-target], Input({ action, target })): `rapid.swap()` of the
 * action with the value under the field's name (`q` without one) into the
 * target, once `data-input-delay` ms (300) pass without another edit. An
 * emptied field asks too. Not for a value it asked about last, not while an
 * input method composes, never for a password, and not at all without
 * rAPId's runtime. A submit of the form calls off a request that still
 * waits; a reset asks about the value it puts back, at once, so the answer
 * on the page is about the value in the field.
 *
 * Counter ([data-counter] + [data-counter-for=id]): "n / max", warning
 * from 90%. Clear ([data-input-clear-button]): empties the control and
 * fires `input` so filters follow. Autosize ([data-autosize]): where
 * `field-sizing: content` is unsupported, the height follows scrollHeight
 * through the CSSOM.
 *
 * Wording comes from the markup (Input({ labels, passwordLabels })); the
 * English here is for hand-written markup that left it out: the toggle's
 * data-label-show / data-label-hide, the strength levels' data-label-level-1 … -4,
 * data-label-too-weak on a password input with a floor (a field's own
 * data-msg-strength wins), data-label-mask on a time mask (a
 * field's own data-msg-mask wins) and data-label-counter on the counter
 * ("{n} / {max}").
 */
(() => {
  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiPointer, uiInit, uiCard, uiListbox } = globalThis;

  /* ----------------------------------------------------- password */
  // The most common passwords: one of them is "too weak" whatever else it has.
  const COMMON = new Set(
    (
      "password password1 passw0rd 123456 1234567 12345678 123456789 1234567890 qwerty qwerty123 abc123 " +
      "111111 123123 000000 letmein welcome admin iloveyou monkey dragon login princess football master " +
      "sunshine shadow superman michael baseball trustno1"
    ).split(" "),
  );
  const SEQUENCE = /(?:0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|defg|qwer|wert|asdf|sdfg|zxcv|xcvb)/i;

  function score(value, min) {
    if (!value) return 0;
    const lower = value.toLowerCase();
    if (COMMON.has(lower) || /^(.)\1+$/.test(value)) return 1;
    const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(value)).length;
    let level = 0;
    if (value.length >= min) level++;
    if (value.length >= 12) level++;
    if (classes >= 3) level++;
    if (classes === 4 || value.length >= 16) level++;
    if (SEQUENCE.test(lower) || /(.)\1{2,}/.test(value)) level--;
    return Math.max(1, Math.min(4, level));
  }

  function updateStrength(input) {
    const root = input.closest("[data-password]");
    if (!root) return;
    const strength = root.querySelector("[data-password-strength]");
    const min = Number(input.getAttribute("minlength")) || 8;
    const level = score(input.value, min);
    root.dataset.strengthLevel = String(level);
    if (strength) {
      strength.hidden = level === 0;
      const label = strength.querySelector("[data-password-label]");
      if (label) {
        const levels = [
          label.getAttribute("data-label-level-1") ?? "Too weak",
          label.getAttribute("data-label-level-2") ?? "Weak",
          label.getAttribute("data-label-level-3") ?? "Good",
          label.getAttribute("data-label-level-4") ?? "Strong",
        ];
        label.textContent = level ? levels[level - 1] : "";
      }
    }
    const floor = Number(input.getAttribute("data-strength-min"));
    if (floor) {
      const weak = level > 0 && level < floor;
      input.setCustomValidity(
        weak
          ? input.getAttribute("data-msg-strength") || input.getAttribute("data-label-too-weak") ||
            "Choose a stronger password."
          : "",
      );
    }
  }

  // The level is said when it changed and the typing has paused, never per
  // keystroke; an emptied field says nothing.
  const STRENGTH_PAUSE = 800;
  const spokenLevel = new WeakMap(); // input → { timer, level }
  function speakStrength(input) {
    const root = input.closest("[data-password]");
    const line = root?.querySelector("[data-password-label]")?.parentElement;
    if (!line) return;
    const state = spokenLevel.get(input) ?? { timer: 0, level: "0" };
    spokenLevel.set(input, state);
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      const level = root.dataset.strengthLevel;
      if (!input.isConnected || level === state.level) return;
      state.level = level;
      if (level !== "0") globalThis.uiLive.announce(line.textContent);
    }, STRENGTH_PAUSE);
  }

  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!input?.matches?.("[data-password] .password__input")) return;
    updateStrength(input);
    speakStrength(input);
  }, true);

  // The toggle says what it will do ("Show password" / "Hide password"):
  // one state, its name. A pressed state as well would read "Hide
  // password, toggle button, pressed" — two answers to one question.
  function reveal(toggle, input, show) {
    input.type = show ? "text" : "password";
    toggle.toggleAttribute("data-revealed", show);
    const label = toggle.querySelector("[data-password-reveal-label]");
    if (label) {
      label.textContent = show
        ? toggle.getAttribute("data-label-hide") || "Hide password"
        : toggle.getAttribute("data-label-show") || "Show password";
    }
    const iconShow = toggle.querySelector("[data-icon-show]");
    const iconHide = toggle.querySelector("[data-icon-hide]");
    if (iconShow) iconShow.hidden = show;
    if (iconHide) iconHide.hidden = !show;
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-password-reveal]");
    if (!toggle) return;
    const input = document.getElementById(toggle.getAttribute("aria-controls"));
    if (!input) return;
    reveal(toggle, input, input.type === "password");
    input.focus();
  });

  // A form that really submits hides its passwords again: a password
  // manager looks for a password field, and the page a back navigation
  // restores should not show one in the clear. (Bubbling: a submit the
  // validator stopped never gets here, and the field stays as it was.)
  document.addEventListener("submit", (event) => {
    event.target.querySelectorAll?.("[data-password-reveal][data-revealed]").forEach((toggle) => {
      const input = document.getElementById(toggle.getAttribute("aria-controls"));
      if (input) reveal(toggle, input, false);
    });
  });

  const capsNotice = (input, on) => {
    const notice = input.closest("[data-password]")?.querySelector("[data-password-caps]");
    if (notice) notice.hidden = !on;
  };
  for (const type of ["keydown", "keyup"]) {
    document.addEventListener(type, (event) => {
      const input = event.target;
      if (!input?.matches?.("[data-password] .password__input") || typeof event.getModifierState !== "function") return;
      capsNotice(input, event.getModifierState("CapsLock"));
    });
  }
  document.addEventListener("focusout", (event) => {
    if (event.target?.matches?.("[data-password] .password__input")) capsNotice(event.target, false);
  });

  /* ----------------------------------- a whole value in a split field */
  const SPLIT = "[data-email-local], [data-tel-national]";
  const refused = new WeakSet(); // fields whose custom validity is ours

  /** The control that posts the other part: the native select, or a single domain's hidden input. */
  function otherPart(input) {
    const group = input.closest("[data-email-domains], [data-tel-countries]");
    return group?.querySelector(".select__native") ?? group?.querySelector("input[type=hidden]");
  }
  const offeredBy = (part) =>
    part.matches("select") ? [...part.options].filter((o) => !o.disabled && o.value).map((o) => o.value) : [part.value];

  /** `{ pick, rest }` for a whole value, `{ pick: undefined }` when its domain or code is not offered, null for a part. */
  function splitWhole(input, offered) {
    const text = input.value.trim();
    if (input.hasAttribute("data-email-local")) {
      const at = text.indexOf("@");
      const domain = text.slice(at + 1).trim().toLowerCase();
      if (at < 1 || !domain) return null;
      return { pick: offered.find((d) => d.toLowerCase() === domain), rest: text.slice(0, at).trim() };
    }
    const digits = text.replace(/\D/g, "");
    if (!text.startsWith("+") || !digits) return null;
    const plain = (code) => code.replace(/\D/g, "");
    // "+1242" before "+1": the longest code that fits.
    const pick = offered.filter((c) => plain(c) && digits.startsWith(plain(c)))
      .sort((a, b) => plain(b).length - plain(a).length)[0];
    if (pick === undefined) return { pick };
    // The code may be written with separators of its own ("+1 (242) …").
    let left = plain(pick).length;
    let i = 0;
    while (left > 0) if (/\d/.test(text[i++])) left--;
    const rest = text.slice(i).replace(/^[^\d(]+/, "");
    return /\d/.test(rest) ? { pick, rest } : null;
  }

  /** Check a split field for a whole value; `apply` splits it. True when it was split. */
  function takeWhole(input, apply) {
    const part = otherPart(input);
    if (!part || input.disabled || input.readOnly) return false;
    const offered = offeredBy(part);
    const whole = splitWhole(input, offered);
    if (whole && whole.pick === undefined) {
      const text = input.hasAttribute("data-email-local")
        ? input.getAttribute("data-label-email-domain-refused") || "Use an address at one of these domains: {list}."
        : input.getAttribute("data-label-country-code-refused") ||
          "This country code is not in the list. Enter the number without it.";
      input.setCustomValidity(globalThis.uiFormat.fill(text, { list: offered.join(", ") }));
      refused.add(input);
      return false;
    }
    if (refused.delete(input)) input.setCustomValidity("");
    if (!whole || !apply) return false;
    input.value = whole.rest;
    if (part.value !== whole.pick) {
      part.value = whole.pick;
      part.dispatchEvent(new CustomEvent("select:refresh", { bubbles: true }));
      part.dispatchEvent(new Event("change", { bubbles: true }));
    }
    return true;
  }

  // Capture: split, or refused, before form.js and the counter read the
  // field. A keystroke only checks: "me@acme.co" may still become
  // "me@acme.com", so typed text is split once the field is left (or Enter
  // submits), which `change` comes ahead of.
  const KEYED = /^(?:insertText|insertCompositionText|delete|history)/;
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (event.isComposing || !input?.matches?.(SPLIT)) return;
    const pasted = !KEYED.test(event.inputType ?? "");
    takeWhole(input, pasted);
    // A refused paste is complete as it is: say so now, not on leaving.
    if (pasted && refused.has(input)) input.dispatchEvent(new Event("validate:check", { bubbles: true }));
  }, true);
  document.addEventListener("change", (event) => {
    const input = event.target;
    if (input?.matches?.(SPLIT) && takeWhole(input, true)) {
      input.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, true);

  /* ------------------------------------------------------ counter */
  function updateCounter(control) {
    const id = control.id;
    const counter = id && document.querySelector(`[data-counter-for="${CSS.escape(id)}"]`);
    if (!counter) return;
    const max = Number(control.getAttribute("maxlength")) || 0;
    const length = control.value.length;
    const values = { n: length, max };
    counter.textContent = globalThis.uiFormat.fill(counter.getAttribute("data-label-counter") || "{n} / {max}", values);
    const near = max > 0 && length >= max * 0.9;
    counter.classList.toggle("input__counter--near", near);
    // Polite only near the limit: "250 / 280" matters, "3 / 280" does not.
    counter.setAttribute("aria-live", near ? "polite" : "off");
  }
  document.addEventListener("input", (event) => {
    if (event.target?.matches?.("[data-counter]")) updateCounter(event.target);
  });

  /* -------------------------------------------------------- clear */
  function updateClear(control) {
    const button = control.closest("[data-input-clear]")?.querySelector("[data-input-clear-button]");
    if (button) button.hidden = !control.value;
  }
  document.addEventListener("input", (event) => {
    if (event.target?.closest?.("[data-input-clear]")) updateClear(event.target);
  });
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-input-clear-button]");
    if (!button) return;
    const control = document.getElementById(button.getAttribute("aria-controls")) ??
      button.closest("[data-input-clear]")?.querySelector("input");
    if (!control) return;
    control.value = "";
    control.dispatchEvent(new Event("input", { bubbles: true }));
    control.focus();
  });

  /* ------------------------------------------------ expanding search */
  // [data-input-expand]: the toggle opens the field and focuses it; the
  // field folds back when focus leaves it empty, or on Escape (focus then
  // returns to the toggle). Focus arriving in the field by any route (a
  // shortcut, a label) opens it too. `data-input-expand-key="/"` is a page
  // shortcut: that key, pressed outside any field, opens and focuses it.
  // `is-filled` (a value is in it) hides the key hint.
  const expandField = (root) => root.querySelector(".input-expand__field input");
  function setExpanded(root, open) {
    root.classList.toggle("is-open", open);
    root.classList.toggle("is-filled", !!expandField(root)?.value);
    root.querySelector("[data-input-expand-toggle]")?.setAttribute("aria-expanded", String(open));
  }
  document.addEventListener("input", (event) => {
    const root = event.target.closest?.("[data-input-expand]");
    if (root && event.target === expandField(root)) root.classList.toggle("is-filled", !!event.target.value);
  });

  const TYPING =
    "input, textarea, select, [contenteditable]:not([contenteditable=false]), [role=textbox], [role=combobox], [role=searchbox]";
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    if (event.key?.length !== 1) return;
    const at = event.target;
    if (at instanceof Element && at.closest(TYPING)) return;
    // A modal dialog owns the keyboard: only a search inside it answers.
    const modal = document.querySelector("dialog:modal");
    for (const root of document.querySelectorAll("[data-input-expand-key]")) {
      if (root.getAttribute("data-input-expand-key") !== event.key) continue;
      if (modal && !modal.contains(root)) continue;
      const field = expandField(root);
      if (!field || field.disabled || !shown(root)) continue;
      event.preventDefault();
      setExpanded(root, true);
      field.focus();
      return;
    }
  });
  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-input-expand-toggle]");
    if (!toggle) return;
    const root = toggle.closest("[data-input-expand]");
    setExpanded(root, true);
    expandField(root)?.focus();
  });
  document.addEventListener("focusin", (event) => {
    const root = event.target.closest?.("[data-input-expand]");
    if (root && event.target === expandField(root)) setExpanded(root, true);
  });
  document.addEventListener("focusout", (event) => {
    const root = event.target.closest?.("[data-input-expand]");
    if (!root || root.contains(event.relatedTarget)) return;
    // A press on the toggle or the clear button keeps it open.
    if (uiPointer.pressedIn(root)) return;
    if (!expandField(root)?.value) setExpanded(root, false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const root = event.target.closest?.("[data-input-expand]");
    const field = root && expandField(root);
    if (!field || event.target !== field || !root.classList.contains("is-open")) return;
    if (field.value) return; // the first Escape is the browser's: it clears the search
    event.preventDefault();
    setExpanded(root, false);
    root.querySelector("[data-input-expand-toggle]")?.focus();
  });
  uiInit("[data-input-expand]", (root) => {
    if (root.hasAttribute("data-input-expand-open") || expandField(root)?.value) setExpanded(root, true);
  });

  /* ----------------------------------------- asking while typing */
  // `data-input-action`, not the runtime's `data-action`: a click on the
  // field would swap then.
  const ASKS = "[data-input-action][data-input-target]";
  const asked = new WeakMap(); // field → the value it asked about last
  const warned = new WeakSet();

  /** The field itself, or the hidden one a mask keeps the raw value and the name in. */
  function askedAs(input) {
    const raw = input.nextElementSibling;
    return raw?.matches("[data-mask-value]") ? raw : input;
  }
  function ask(input, delay = Number(input.getAttribute("data-input-delay") ?? 300)) {
    if (input.type === "password" || input.closest("[data-password]")) return;
    const field = askedAs(input);
    const text = field.value.trim();
    if (text === asked.get(input)) {
      uiListbox.cancel(input);
      return;
    }
    const target = input.getAttribute("data-input-target");
    const sent = uiListbox.search(input, {
      action: input.getAttribute("data-input-action"),
      target,
      text,
      name: field.name || "q",
      delay,
      asked: () => asked.set(input, text),
    }, (ok) => {
      // Refused or lost, not overtaken: the same value may be asked about again.
      if (ok === false && asked.get(input) === text) asked.set(input, null);
    });
    if (sent && !warned.has(input) && globalThis.uiFind(target)?.contains(input)) {
      warned.add(input);
      console.warn(
        `@tundralibs/ui: data-input-target="${target}" holds the field that asks; the reply will replace it while someone types.`,
        input,
      );
    }
  }
  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!input?.matches?.(ASKS)) return;
    // Half a word: the request for what stood before it is out of date too.
    if (event.isComposing) uiListbox.cancel(input);
    else ask(input);
  });
  document.addEventListener("compositionstart", (event) => {
    if (event.target?.matches?.(ASKS)) uiListbox.cancel(event.target);
  });
  document.addEventListener("compositionend", (event) => {
    if (event.target?.matches?.(ASKS)) ask(event.target);
  });
  // Capture, after form.js: a submit it refused never gets here, and the
  // request still goes.
  document.addEventListener("submit", (event) => {
    for (const control of event.target.elements ?? []) if (control.matches(ASKS)) uiListbox.cancel(control);
  }, true);

  /* ----------------------------------------------------- autosize */
  // `field-sizing: content` covers the no-JS case; with JS the height is
  // set from scrollHeight regardless (a `rows` attribute otherwise wins in
  // some engines), shrinking as well as growing.
  // A box that is not rendered (a closed tab, a closed dialog) measures 0
  // and would be set to 0px, its text clipped at the minimum height until
  // the first keystroke: it is skipped, and sized when it first shows or
  // its width changes (the observer ignores the height this writes). The
  // write waits a frame: resizing the observed box inside its own callback
  // is the "ResizeObserver loop" error WebKit reports as a page error.
  const widths = new WeakMap();
  const due = new Set();
  const sizer = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const w = target.offsetWidth;
      if (w && w !== widths.get(target)) due.add(target);
    }
    if (due.size) {
      requestAnimationFrame(() => {
        due.forEach((control) => autosize(control));
        due.clear();
      });
    }
  });
  // `data-autosize-max` (Textarea({ maxRows })) caps the height at that
  // many lines, and a CSS max-height (--textarea-autosize-max) caps it too;
  // past the cap the box scrolls (`data-autosize-capped`), so the rest of
  // the text is still reachable by wheel and by touch.
  function autosize(control) {
    if (!control.getClientRects().length) return;
    widths.set(control, control.offsetWidth);
    control.style.height = "auto";
    const cs = getComputedStyle(control);
    const borders = control.offsetHeight - control.clientHeight;
    const rows = Number(control.dataset.autosizeMax);
    let cap = parseFloat(cs.maxHeight);
    if (!Number.isFinite(cap)) cap = Infinity;
    if (rows > 0) {
      const line = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
      cap = Math.min(cap, line * rows + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + borders);
    }
    const full = control.scrollHeight + borders;
    control.style.height = `${Math.ceil(Math.min(full, cap))}px`;
    control.toggleAttribute("data-autosize-capped", full > cap + 1);
  }
  function watchSize(control) {
    sizer.observe(control);
    autosize(control);
  }
  document.addEventListener("input", (event) => {
    if (event.target?.matches?.("[data-autosize]")) autosize(event.target);
  });

  /* -------------------------------------------------------- masks */
  // Input({ mask }): the field is formatted from its significant
  // characters on every input — a paste, a drop or a keystroke all land
  // the same way — and the caret is put back after the same number of
  // significant characters it followed before. Backspace over a literal
  // the mask inserted skips it and deletes the character before it.
  // An impossible time, and a fixed shape left half typed, become
  // a custom validity, set in the capture phase so form.js reads it fresh
  // on the same keystroke.
  const DIGIT = /[0-9]/;
  // A pattern's slots and what each takes; any other character is a literal.
  const SLOTS = { "#": DIGIT, A: /\p{L}/u, "*": /[0-9\p{L}]/u };

  /** Fill a pattern with the significant characters of `text`. */
  function byPattern(text, pattern) {
    const chars = text.split("").filter((ch) => SLOTS["*"].test(ch));
    let out = "";
    const sig = [];
    let i = 0;
    for (const slot of pattern) {
      const take = SLOTS[slot]; // one character: never an Object.prototype key
      if (!take) {
        if (i >= chars.length) break;
        out += slot;
        sig.push(false);
        continue;
      }
      while (i < chars.length && !take.test(chars[i])) i++;
      if (i >= chars.length) break;
      out += slot === "A" ? chars[i].toUpperCase() : chars[i];
      sig.push(true);
      i++;
    }
    return { text: out, sig };
  }

  function groupDigits(digits, groups, max) {
    const d = digits.slice(0, max);
    const parts = [];
    let at = 0;
    for (const n of groups) {
      if (at >= d.length) break;
      parts.push(d.slice(at, at + n));
      at += n;
    }
    while (at < d.length) {
      parts.push(d.slice(at, at + 4));
      at += 4;
    }
    return parts.join(" ");
  }

  const sigOf = (text, keep) => text.split("").map((ch) => keep.test(ch));

  /** The field's locale's group and decimal separators. */
  function separators(input) {
    try {
      const parts = new Intl.NumberFormat(input.getAttribute("data-mask-locale") || "en-US").formatToParts(12345.6);
      return {
        group: parts.find((p) => p.type === "group")?.value ?? ",",
        decimal: parts.find((p) => p.type === "decimal")?.value ?? ".",
      };
    } catch {
      return { group: ",", decimal: "." };
    }
  }

  /** The decimals the field's currency has (`data-mask-decimals`; two without it). */
  const decimalsOf = (input) => Number(input.getAttribute("data-mask-decimals") ?? 2);

  /** The formatted text and, per character, whether it is one the person typed. */
  function format(input, text) {
    const kind = input.getAttribute("data-mask");
    const pattern = input.getAttribute("data-mask-pattern");
    if (kind === "custom" || kind === "time") return byPattern(text, pattern || "");
    if (kind === "card") {
      // The grouping CardFields uses too (shared/js/card-number.js).
      const out = uiCard.group(text);
      return { text: out, sig: sigOf(out, DIGIT) };
    }
    if (kind === "phone") {
      const plus = text.trim().startsWith("+");
      const d = text.replace(/\D/g, "");
      let out;
      if (plus) {
        const cc = d.slice(0, d.length > 10 ? Math.min(3, d.length - 10) : 1);
        const rest = d.slice(cc.length);
        out = `+${cc}${rest ? " " + groupDigits(rest, [3, 3, 4], 12) : ""}`;
      } else out = groupDigits(d, [3, 3, 4], 15);
      return { text: out, sig: sigOf(out, /[0-9+]/) };
    }
    if (kind === "postcode") {
      const out = text.toUpperCase().replace(/[^A-Z0-9 ]/g, "").replace(/\s+/g, " ").replace(/^ /, "").slice(0, 10);
      return { text: out, sig: sigOf(out, /[A-Z0-9]/) };
    }
    if (kind === "currency") {
      const { group, decimal } = separators(input);
      // The locale's group separator is never a decimal point here, so
      // "1.234,5" (de-DE) and "1,234.5" (en-US) both read as 1234.5.
      const ungrouped = group === decimal ? text : text.split(group).join("");
      const cleaned = ungrouped.replace(new RegExp(`[^0-9${decimal.replace(/[.\\]/g, "\\$&")}]`, "g"), "");
      const places = decimalsOf(input);
      const dot = cleaned.indexOf(decimal);
      const int = (dot < 0 ? cleaned : cleaned.slice(0, dot)).replace(/\D/g, "").replace(/^0+(?=\d)/, "");
      const frac = dot < 0 || !places ? null : cleaned.slice(dot + 1).replace(/\D/g, "").slice(0, places);
      let out = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
      if (frac !== null) out += decimal + frac;
      return { text: out, sig: sigOf(out, DIGIT) };
    }
    return { text, sig: text.split("").map(() => true) };
  }

  /** The value a server wants: digits (and a point) for currency, the significant characters otherwise. */
  function rawOf(input, formatted) {
    const kind = input.getAttribute("data-mask");
    if (kind === "currency") {
      const { decimal } = separators(input);
      const i = formatted.indexOf(decimal);
      const int = (i < 0 ? formatted : formatted.slice(0, i)).replace(/\D/g, "");
      const frac = i < 0 ? "" : formatted.slice(i + 1).replace(/\D/g, "");
      return int ? (frac ? `${int}.${frac}` : int) : "";
    }
    const { sig } = format(input, formatted);
    return formatted.split("").filter((_, i) => sig[i]).join("");
  }

  function checkMask(input, text) {
    const kind = input.getAttribute("data-mask");
    const length = (input.getAttribute("data-mask-pattern") || "").length;
    if (!length) return;
    let bad = ""; // the English for a refused value
    let rule = "mask";
    if (text && text.length < length) {
      bad = "Complete this field.";
      rule = "incomplete";
    } else if (kind === "time" && text) {
      const [h, mi] = text.split(":").map(Number);
      if (h > 23 || mi > 59) bad = "Enter a time between 00:00 and 23:59.";
    }
    const msg = input.getAttribute(`data-msg-${rule}`) ||
      input.getAttribute(rule === "mask" ? "data-label-mask" : "data-label-mask-incomplete");
    input.setCustomValidity(bad && (msg || bad));
  }

  function applyMask(input, { caret = true } = {}) {
    const before = input.value;
    const at = input.selectionStart ?? before.length;
    const beforeSig = format(input, before);
    // Significant characters ahead of the caret, in the text as typed —
    // every character the person typed counts, formatting characters do not.
    const typedSig = sigOf(before, input.getAttribute("data-mask") === "currency" ? DIGIT : /[\p{L}0-9+]/u);
    const n = typedSig.slice(0, at).filter(Boolean).length;
    const { text, sig } = beforeSig;
    if (text !== before) input.value = text;
    if (caret && document.activeElement === input) {
      let pos = 0;
      let seen = 0;
      while (pos < text.length && seen < n) {
        if (sig[pos]) seen++;
        pos++;
      }
      // A separator the person typed themselves (a space, a slash, the
      // decimal point) that the mask kept: the caret goes past it.
      const typed = before[at - 1];
      if (at > 0 && !typedSig[at - 1] && text[pos] === typed) pos++;
      input.setSelectionRange(pos, pos);
    }
    checkMask(input, text);
    const raw = input.nextElementSibling;
    if (input.hasAttribute("data-mask-raw") && raw?.matches("[data-mask-value]")) {
      raw.value = rawOf(input, text);
      raw.disabled = input.disabled;
    }
  }

  // With `data-mask-raw` the name moves to a hidden input the script
  // keeps filled; without the script the visible field submits as typed.
  function prepareMask(input) {
    if (input.hasAttribute("data-mask-ready")) return;
    input.setAttribute("data-mask-ready", "");
    if (input.hasAttribute("data-mask-raw") && input.name) {
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      hidden.name = input.name;
      hidden.setAttribute("data-mask-value", "");
      hidden.disabled = input.disabled; // a disabled field posts nothing
      input.removeAttribute("name");
      input.after(hidden);
    }
    if (input.value) applyMask(input, { caret: false });
  }

  // Not while an input method is still composing (an Android keyboard
  // composes a whole word, a CJK IME a syllable): rewriting the value then
  // breaks the composition. The mask applies once it ends.
  document.addEventListener("input", (event) => {
    if (event.isComposing || !event.target?.matches?.("[data-mask]")) return;
    applyMask(event.target);
  }, true);
  document.addEventListener("compositionend", (event) => {
    if (event.target?.matches?.("[data-mask]")) applyMask(event.target);
  }, true);

  document.addEventListener("keydown", (event) => {
    const input = event.target;
    if (
      event.isComposing || event.key !== "Backspace" || !input?.matches?.("[data-mask]") ||
      input.selectionStart !== input.selectionEnd
    ) {
      return;
    }
    const { sig } = format(input, input.value);
    let pos = input.selectionStart;
    if (pos > 0 && sig[pos - 1] === false) {
      while (pos > 0 && sig[pos - 1] === false) pos--;
      input.setSelectionRange(pos, pos);
    }
  });

  // Currency: pad to its decimals once the field is left.
  document.addEventListener("focusout", (event) => {
    const input = event.target;
    if (!input?.matches?.("[data-mask='currency']") || !input.value) return;
    const { decimal } = separators(input);
    const places = decimalsOf(input);
    const i = input.value.indexOf(decimal);
    const frac = i < 0 ? "" : input.value.slice(i + 1);
    if (frac.length < places) {
      input.value = (i < 0 ? input.value : input.value.slice(0, i)) + decimal + frac.padEnd(places, "0");
      applyMask(input, { caret: false });
    }
  });

  // A form reset changes values without an `input` event: the mask (its
  // hidden raw value and its verdict, for an emptied field too), the
  // counter, the clear button, the strength bar and an autosized box
  // follow it.
  uiReset("input, textarea", (control) => {
    if (control.hasAttribute("data-mask")) applyMask(control, { caret: false });
    if (control.matches(SPLIT)) takeWhole(control, false);
    if (control.hasAttribute("data-counter")) updateCounter(control);
    if (control.closest("[data-input-clear]")) updateClear(control);
    if (control.matches("[data-password] .password__input")) updateStrength(control);
    if (control.hasAttribute("data-autosize")) autosize(control);
  });

  uiReset(ASKS, (input) => ask(input, 0));

  uiInit("[data-mask]", prepareMask);
  uiInit(SPLIT, (input) => takeWhole(input, false));
  // The page was rendered for the value the field starts with.
  uiInit(ASKS, (input) => asked.set(input, askedAs(input).value.trim()));
  uiInit("[data-password] .password__input", (input) => {
    if (input.value) updateStrength(input);
  });
  uiInit("[data-counter]", updateCounter);
  uiInit("[data-input-clear] input", updateClear);
  uiInit("[data-autosize]", watchSize);
})();
