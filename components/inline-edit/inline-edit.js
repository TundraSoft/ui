/*
 * Inline edit: `[data-inline-edit]` is a small form (or, with no form of
 * its own, a wrapper inside the caller's form) holding the value's field
 * `[data-inline-edit-input]`, a Save submit button and — script-only — the
 * text button `[data-inline-edit-open]` and Cancel. The root's
 * `data-editing` says which half is drawn (inline-edit.css); this script
 * only moves between the two:
 *
 * - the text button opens the editor, focus in the field, its text selected;
 * - Enter saves (a native submit; Ctrl/Cmd+Enter in a textarea), Escape or
 *   Cancel restores the value and closes, focus back on the text;
 * - `data-inline-edit-blur="save|cancel|keep"` decides what focus leaving
 *   the editor does.
 *
 * Saving is the form's own submit: nothing is fetched here. When the rAPId
 * runtime takes the submit (`rapid:request` on the form's target) the root
 * carries `data-saving` + `aria-busy` until `rapid:swapped` (the reply
 * usually replaces the component; focus goes to the new text, or to the
 * new field when it came back open with an error) or `rapid:error` (the
 * editor stays open and shows `data-label-failed`, or its English
 * default where hand-written markup left the label out).
 *
 * Validation is form.js's: the constraints are native attributes on the
 * field and the form carries `data-validate`. While the editor is shut the
 * field is not drawn, so it reports through the text button
 * (`data-validate-proxy`, set and removed here) — a form around a
 * form-less inline edit then points at the text instead of at nothing.
 *
 * Events on the root: `inline-edit:open`, `inline-edit:cancel`,
 * `inline-edit:save` (`detail: { name, value, previous }`, a valid submit).
 *
 * @event inline-edit:open { name, value }: on the root when the field opens
 * @event inline-edit:cancel { name, value }: on the root when it closes without
 *   a change kept
 * @event inline-edit:save { name, value, previous }: on the root when a value
 *   is kept
 * @event validate:check { message }: on the field when a save failed; form.js
 *   shows the message
 */
(() => {
  const ROOT = "[data-inline-edit]";
  const TIMEOUT = 15000;

  /** root → the value Cancel goes back to. */
  const stored = new WeakMap();
  /** root → { target, timer }: saves the runtime has on the wire. */
  const saving = new Map();
  /** A submit that has not reached the runtime yet. */
  let submitting = null;
  /** The root a pointer is down in (Safari does not focus a pressed button). */
  let pressed = null;

  const rootOf = (el) => el?.closest?.(ROOT) ?? null;
  const part = (root, name) => root.querySelector(`[data-inline-edit-${name}]`);
  const editing = (root) => root.hasAttribute("data-editing");
  const emit = (root, name, detail) =>
    root.dispatchEvent(new CustomEvent(`inline-edit:${name}`, { bubbles: true, detail }));

  /** The text shows what the field holds (or the placeholder). */
  function paint(root) {
    const input = part(root, "input");
    const out = part(root, "value");
    if (!input || !out) return;
    out.textContent = input.value || out.getAttribute("data-placeholder") || "";
    out.toggleAttribute("data-empty", !input.value);
  }

  /** While the editor is shut, form.js reports the field on the text button. */
  function proxy(root, on) {
    const input = part(root, "input");
    const text = part(root, "open");
    if (!input) return;
    if (on && text?.id) input.setAttribute("data-validate-proxy", `#${CSS.escape(text.id)}`);
    else input.removeAttribute("data-validate-proxy");
  }

  /** Takes a reported error off the field: its slot, its state, form.js's memory of it. */
  function clearError(root) {
    const input = part(root, "input");
    const text = part(root, "open");
    if (!input) return;
    const field = input.closest(".form-field") ?? input.parentElement;
    const slot = field?.querySelector(":scope > .form-field__error");
    for (const el of [input, text]) {
      if (!el) continue;
      el.removeAttribute("aria-invalid");
      el.classList.remove("input--invalid", "inline-edit__text--invalid");
      const ids = (el.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && id !== slot?.id);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" "));
      else el.removeAttribute("aria-describedby");
    }
    slot?.remove();
    input.setCustomValidity("");
    delete input.dataset.touched;
    delete input.dataset.validated;
  }

  function open(root) {
    const input = part(root, "input");
    const text = part(root, "open");
    if (!input || editing(root) || input.disabled) return;
    stored.set(root, root.getAttribute("data-inline-edit-saved") ?? input.value);
    // An error reported on the text button moves to the field with the editor.
    if (text?.getAttribute("aria-invalid") === "true") {
      text.removeAttribute("aria-invalid");
      text.classList.remove("inline-edit__text--invalid");
      input.setAttribute("aria-invalid", "true");
      input.classList.add("input--invalid");
      const described = text.getAttribute("aria-describedby");
      if (described) input.setAttribute("aria-describedby", described);
      text.removeAttribute("aria-describedby");
    }
    proxy(root, false);
    root.setAttribute("data-editing", "");
    input.focus();
    if (input.tagName === "TEXTAREA") input.setSelectionRange(input.value.length, input.value.length);
    else input.select();
    emit(root, "open", { name: input.name, value: input.value });
  }

  /** Shuts the editor. `restore` puts the stored value back (a cancel); `focus` returns it to the text. */
  function close(root, restore, focus) {
    const input = part(root, "input");
    if (!input || !editing(root)) return;
    if (restore) {
      input.value = stored.get(root) ?? input.defaultValue;
      clearError(root);
    }
    root.removeAttribute("data-editing");
    root.removeAttribute("data-inline-edit-saved");
    proxy(root, true);
    paint(root);
    if (focus) part(root, "open")?.focus();
    if (restore) emit(root, "cancel", { name: input.name, value: input.value });
  }

  function unlock(root) {
    const entry = saving.get(root);
    if (entry) clearTimeout(entry.timer);
    saving.delete(root);
    root.removeAttribute("data-saving");
    root.removeAttribute("aria-busy");
    part(root, "save")?.classList.remove("btn--loading");
    const input = part(root, "input");
    if (input) input.readOnly = false;
  }

  function init(root) {
    const input = part(root, "input");
    if (!input) return;
    if (editing(root)) {
      if (!stored.has(root)) stored.set(root, root.getAttribute("data-inline-edit-saved") ?? input.defaultValue);
    } else {
      proxy(root, true);
      paint(root);
    }
  }

  const focusLost = () => !document.activeElement || document.activeElement === document.body;

  document.addEventListener("click", (event) => {
    const root = rootOf(event.target);
    if (!root) return;
    if (event.target.closest("[data-inline-edit-open]")) return open(root);
    if (event.target.closest("[data-inline-edit-cancel]")) return close(root, true, true);
    // The visible label points at a field that is not drawn while shut.
    const label = event.target.closest("label[for]");
    if (label && !editing(root) && label.htmlFor === part(root, "input")?.id) {
      event.preventDefault();
      open(root);
    }
  });

  document.addEventListener("keydown", (event) => {
    const root = rootOf(event.target);
    if (!root || !editing(root) || event.isComposing) return;
    if (event.key === "Escape") {
      if (saving.has(root)) return;
      // Claimed: this Escape shut an editor, a dialog around it stays open.
      event.preventDefault();
      event.stopPropagation();
      close(root, true, true);
    } else if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && event.target.tagName === "TEXTAREA") {
      event.preventDefault();
      part(root, "save")?.click();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    pressed = rootOf(event.target);
  }, true);
  for (const type of ["pointerup", "pointercancel"]) {
    document.addEventListener(type, () => setTimeout(() => (pressed = null), 0), true);
  }

  document.addEventListener("focusout", (event) => {
    const root = rootOf(event.target);
    if (!root || !editing(root) || saving.has(root)) return;
    const mode = root.getAttribute("data-inline-edit-blur") || "keep";
    if (mode === "keep" || root.contains(event.relatedTarget)) return;
    // After the dispatch: where focus really went, and never for a window that merely lost focus.
    setTimeout(() => {
      if (!editing(root) || saving.has(root) || root.contains(document.activeElement)) return;
      if (pressed === root || !document.hasFocus()) return;
      const input = part(root, "input");
      if (mode === "cancel" || input.value === stored.get(root)) close(root, true, false);
      else part(root, "save")?.click();
    }, 0);
  });

  /* ---------------------------------------------------------- saving */
  // Capture: before the runtime's listener, which emits rapid:request
  // while it handles this same submit.
  document.addEventListener("submit", (event) => {
    const root = event.target?.matches?.(`form${ROOT}`) ? event.target : null;
    if (!root) return;
    const selector = root.getAttribute("data-target");
    const target = (selector && globalThis.uiFind(selector)) || root;
    submitting = { root, target };
    setTimeout(() => (submitting = null), 0);
  }, true);

  // Bubbling: a submit form.js refused never gets here.
  document.addEventListener("submit", (event) => {
    const root = event.target?.matches?.(`form${ROOT}`) ? event.target : null;
    const input = root && part(root, "input");
    if (input) emit(root, "save", { name: input.name, value: input.value, previous: stored.get(root) });
  });

  document.addEventListener("rapid:request", (event) => {
    if (!submitting || event.target !== submitting.target) return;
    const { root, target } = submitting;
    submitting = null;
    root.setAttribute("data-saving", "");
    root.setAttribute("aria-busy", "true");
    part(root, "save")?.classList.add("btn--loading");
    const input = part(root, "input");
    if (input) input.readOnly = true;
    // Never left locked when no answer comes.
    saving.set(root, { target, timer: setTimeout(() => unlock(root), TIMEOUT) });
  });

  /** The saves this event settles: its target is theirs, or their markup is gone. */
  function settled(event) {
    return Array.from(saving).filter(([root, { target }]) =>
      !root.isConnected || !target.isConnected || event.target === target || event.target === root
    ).map(([root]) => root);
  }

  document.addEventListener("rapid:swapped", (event) => {
    for (const root of settled(event)) {
      const inside = root.contains(document.activeElement);
      unlock(root);
      if (root.isConnected) {
        // The reply went elsewhere: the value is saved, the editor shuts.
        stored.set(root, part(root, "input")?.value ?? "");
        close(root, false, inside || focusLost());
        continue;
      }
      // Replaced by the reply: focus its text, or its field when it came back open.
      const next = root.id ? document.getElementById(root.id) : null;
      if (!next?.matches(ROOT) || !focusLost()) continue;
      (editing(next) ? part(next, "input") : part(next, "open"))?.focus();
    }
  });

  document.addEventListener("rapid:error", (event) => {
    for (const root of settled(event)) {
      unlock(root);
      const input = part(root, "input");
      // The English is only for hand-written markup that left the label out.
      const text = root.getAttribute("data-label-failed") || "Could not save. Try again.";
      if (!root.isConnected || !input) continue;
      // form.js shows it as the field's error, with no validity set: a retry
      // is not blocked, and the next edit takes the message away.
      input.dispatchEvent(new CustomEvent("validate:check", { bubbles: true, detail: { message: text } }));
      input.focus();
    }
  });

  globalThis.uiInit(ROOT, init);
})();
