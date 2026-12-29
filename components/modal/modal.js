/*
 * Modal: [data-modal-open="#id"] opens a native <dialog> with
 * showModal() (focus trap + ::backdrop for free) and [data-modal-close]
 * closes it. The backdrop, Escape, the exit animation and focus going
 * back to the opener are shared/js/dialog.js (uiDialog).
 *
 * dialog[data-modal-autoopen] (Modal({ open })) opens on load and when a
 * swap brings it in. Resetting on close (Modal({ resetOnClose })), the
 * guard, `data-dialog-dismiss` and the `modal:open` / `modal:close` events
 * are uiDialog's.
 *
 * [data-confirm="<question>"] on a link, a button or a submit button asks
 * first, in the page's dialog[data-confirm-dialog] (ConfirmModal) — or
 * the browser's confirm() without one, which cannot ask for a typed word or
 * a hold: a trigger that wants either is refused there. The OK button's text is the
 * trigger's `data-confirm-label`, else the trigger's own words, else the
 * dialog's `data-label-confirm` (ConfirmModal's `labels.confirm`); focus
 * starts on OK, or on Cancel for a danger confirm; the heading is the trigger's
 * `data-confirm-title`, else the dialog's own title. The click is stopped in the
 * capture phase (before the rAPId runtime, busy.js or a form's own
 * script see it) and replayed on Confirm, so the same submitter and the
 * same swap go ahead. A submit in a form[data-validate] that is not
 * valid yet is let through unasked: form.js reports it first.
 */
(() => {
  const dialogs = globalThis.uiDialog;
  dialogs.manage("dialog.modal", { name: "modal" });
  const closeModal = dialogs.close;

  document.addEventListener("click", (event) => {
    const opener = event.target.closest?.("[data-modal-open]");
    if (opener) {
      const dialog = globalThis.uiFind(opener.getAttribute("data-modal-open"));
      if (dialog instanceof HTMLDialogElement && !dialogs.follows(event, opener) && !dialog.open) {
        dialogs.open(dialog, opener);
      }
      return;
    }
    const closer = event.target.closest?.("[data-modal-close]");
    if (closer) closeModal(closer.closest("dialog"));
  });

  /* ------------------------------------------------------ auto-open */
  globalThis.uiInit("dialog[data-modal-autoopen]", (dialog) => {
    if (dialog.open || dialog.hasAttribute("data-modal-autoopened")) return;
    dialog.setAttribute("data-modal-autoopened", "");
    dialogs.open(dialog);
  });

  /* -------------------------------------------------------- confirm */
  const passing = new WeakSet();

  /**
   * The trigger's own words, when it has a few, for the OK button: its
   * visible text, else (an icon button) its name.
   */
  function ownText(trigger) {
    const tidy = (text) => text.replace(/\s+/g, " ").trim().replace(/(\u2026|\.\.\.)$/, "").trim();
    const clone = trigger.cloneNode(true);
    clone.querySelectorAll(".sr-only, [aria-hidden='true'], svg, .btn__hold").forEach((n) => n.remove());
    let text = tidy(clone.textContent);
    if (!text) text = tidy(trigger.getAttribute("aria-label") || trigger.querySelector(".sr-only")?.textContent || "");
    return text.length > 0 && text.length <= 40 ? text : "";
  }

  // Type-to-confirm: OK follows the field.
  document.addEventListener("input", (event) => {
    const input = event.target.closest?.("[data-confirm-type-input]");
    if (!input) return;
    const dialog = input.closest("dialog[data-confirm-dialog]");
    const trigger = dialog && asking.get(dialog);
    const ok = dialog?.querySelector("[data-confirm-ok]");
    if (ok && trigger) ok.disabled = input.value.trim() !== (trigger.getAttribute("data-confirm-type") || "");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || !event.target.matches?.("[data-confirm-type-input]")) return;
    const ok = event.target.closest("dialog")?.querySelector("[data-confirm-ok]");
    event.preventDefault();
    if (event.repeat) return;
    if (ok && !ok.disabled && !ok.hasAttribute("data-hold-confirm")) ok.click();
  });
  const asking = new WeakMap();

  function ask(trigger, opener = trigger) {
    const question = trigger.getAttribute("data-confirm") || "";
    const dialog = document.querySelector("dialog[data-confirm-dialog]");
    if (!(dialog instanceof HTMLDialogElement)) {
      // The browser's question has no field and no hold: refuse, rather than
      // let one Enter through what asked for more.
      if (trigger.getAttribute("data-confirm-type") || trigger.getAttribute("data-confirm-hold")) {
        console.warn(
          "@tundralibs/ui: data-confirm-type and data-confirm-hold need a ConfirmModal on the page",
          trigger,
        );
        return Promise.resolve(false);
      }
      return Promise.resolve(globalThis.confirm(question));
    }
    const text = dialog.querySelector("[data-confirm-text]");
    const ok = dialog.querySelector("[data-confirm-ok]");
    const title = dialog.querySelector(".modal__title");
    if (text) {
      text.textContent = question;
      text.hidden = !question; // a heading alone (data-confirm="")
    }
    if (title) {
      // The dialog's own heading is the default: kept the first time, and
      // put back for a trigger that names none (one dialog serves the page).
      if (!dialog.hasAttribute("data-confirm-title-default")) {
        dialog.setAttribute("data-confirm-title-default", title.textContent);
      }
      title.textContent = trigger.getAttribute("data-confirm-title") ||
        dialog.getAttribute("data-confirm-title-default");
    }
    // Type-to-confirm: OK stays off until the word is typed.
    const word = trigger.getAttribute("data-confirm-type") || "";
    const typeField = dialog.querySelector("[data-confirm-type-field]");
    const typeInput = dialog.querySelector("[data-confirm-type-input]");
    if (typeField && typeInput) {
      typeField.hidden = !word;
      typeInput.value = "";
      const label = dialog.querySelector("[data-label-type]");
      if (label) {
        label.textContent = globalThis.uiFormat.fill(
          label.getAttribute("data-label-type") || "Type {value} to confirm.",
          { value: word },
        );
      }
    }
    if (ok) {
      const danger = trigger.matches(".btn--danger, .btn--tone-danger") ||
        trigger.getAttribute("data-confirm-tone") === "danger";
      ok.classList.toggle("btn--danger", danger);
      const label = trigger.getAttribute("data-confirm-label") || ownText(trigger) ||
        dialog.getAttribute("data-label-confirm") || "Confirm";
      const slot = ok.querySelector("[data-confirm-ok-text]");
      if (slot) slot.textContent = label;
      else ok.textContent = label;
      // Hold to confirm: the OK button becomes a Button({ hold }).
      const hold = trigger.getAttribute("data-confirm-hold");
      const fill = ok.querySelector("[data-confirm-ok-fill]");
      if (fill) fill.textContent = label;
      ok.classList.toggle("btn--hold", !!hold && !!fill);
      if (hold && fill) ok.setAttribute("data-hold-confirm", String(Number(hold) || 1200));
      else ok.removeAttribute("data-hold-confirm");
      const hint = ok.querySelector("[data-confirm-hold-hint]");
      if (hint) hint.hidden = !hold;
      ok.disabled = !!word;
    }
    return new Promise((resolve) => {
      let answer = false;
      const onOk = () => {
        answer = true;
        closeModal(dialog);
      };
      const onClose = () => {
        ok?.removeEventListener("click", onOk);
        resolve(answer);
      };
      ok?.addEventListener("click", onOk);
      dialog.addEventListener("close", onClose, { once: true });
      // Asked again while the last answer is still animating out, open()
      // keeps the dialog (showModal() on an open dialog throws).
      asking.set(dialog, trigger);
      dialogs.open(dialog, opener);
      if (typeField && !typeField.hidden) typeInput.focus();
      else if (ok?.classList.contains("btn--danger")) {
        dialog.querySelector("[data-modal-close]:not(.modal__close)")?.focus();
      } else ok?.focus();
    });
  }

  /**
   * Ask from a script: `uiConfirmModal.ask({ question, title?, label?, tone?,
   * opener? })` resolves true on Confirm. The words go on a stand-in
   * trigger, so they read exactly as `data-confirm-*` would; focus goes
   * back to `opener` afterwards (uiDialog's guarded close uses this).
   */
  function askWith(options = {}) {
    const stand = document.createElement("button");
    stand.setAttribute("data-confirm", options.question ?? "");
    if (options.title) stand.setAttribute("data-confirm-title", options.title);
    if (options.label) stand.setAttribute("data-confirm-label", options.label);
    if (options.tone === "danger") stand.setAttribute("data-confirm-tone", "danger");
    return ask(stand, options.opener ?? document.activeElement);
  }
  // `replaying(el)`: this click is the one the person already confirmed
  // (a Button({ hold }) must not ask for the hold again).
  // `pass(el)` clicks it as confirmed: a script that held a confirmed click
  // back (sheet.js) and now lets it through.
  function pass(el) {
    passing.add(el);
    try {
      el.click();
    } finally {
      passing.delete(el);
    }
  }
  globalThis.uiConfirmModal = { ask: askWith, replaying: (el) => passing.has(el), pass };

  // A key still down from the press that asked never answers: Enter held on
  // a trigger would click OK before the question was read.
  document.addEventListener("keydown", (event) => {
    if (!event.repeat || (event.key !== "Enter" && event.key !== " ")) return;
    if (event.target.closest?.("dialog[data-confirm-dialog]") && !event.target.matches("input")) event.preventDefault();
  });

  // Capture: before the runtime's delegated click, busy.js and the
  // browser's own default (navigation, form submission).
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-confirm]");
    if (!trigger || trigger.closest("dialog[data-confirm-dialog]")) return;
    if (passing.has(trigger)) return;
    if (trigger.disabled || trigger.getAttribute("aria-disabled") === "true") return;
    const form = trigger.form ?? null;
    if (form?.matches("form[data-validate]") && trigger.type === "submit" && !form.checkValidity()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ask(trigger).then((yes) => {
      if (yes) pass(trigger);
    });
  }, true);
})();
