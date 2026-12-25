/*
 * [data-copy="<text>"] (or [data-copy-target="#el"]: that element's value
 * or text) copies to the clipboard on click.
 *
 * Copied: the button carries `data-copied` for two seconds — CSS turns its
 * icon into a drawn tick and swaps its [data-copy-label] for its
 * [data-copy-done] — a screen reader hears `data-copy-announce` when the
 * button names one, and `copy:done` fires (bubbling, `detail.text`).
 *
 * Without the Clipboard API (a plain-http page), or when the browser
 * refuses, the older copy command is tried from a temporary field. When
 * that fails too, or the target does not exist, the button carries
 * `data-copy-failed` for two seconds (CSS shows its [data-copy-error] and
 * a cross), `data-label-failed` is announced at once, and `copy:error`
 * fires (bubbling, `detail.text`), so the app can offer another way.
 *
 * @event copy:done { text }: on the button once the text is on the clipboard
 * @event copy:error { text }: on the button when the browser refused the copy
 */
(() => {
  const timers = new WeakMap();

  /** The older way: select the text in a field and run the copy command. */
  function command(text) {
    const back = document.activeElement;
    const field = document.createElement("textarea");
    field.className = "sr-only";
    field.setAttribute("aria-hidden", "true");
    field.readOnly = true;
    field.value = text;
    // Behind a modal dialog nothing can be selected: inside it, then.
    (globalThis.uiDialog.top() ?? document.body).append(field);
    try {
      field.focus({ preventScroll: true });
      field.select();
      return document.execCommand("copy");
    } catch {
      return false;
    } finally {
      field.remove();
      globalThis.uiFocus.to(back);
    }
  }

  async function write(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch { // no API on this page, or refused
      return command(text);
    }
  }

  document.addEventListener("click", async (event) => {
    const button = event.target.closest?.("[data-copy], [data-copy-target]");
    if (!button) return;
    let text = button.getAttribute("data-copy");
    if (text === null) {
      const source = globalThis.uiFind(button.getAttribute("data-copy-target"));
      text = source && ("value" in source ? source.value : source.textContent);
    }
    const ok = text !== null && await write(text);
    clearTimeout(timers.get(button));
    button.toggleAttribute("data-copied", ok);
    button.toggleAttribute("data-copy-failed", !ok);
    timers.set(
      button,
      setTimeout(() => {
        button.removeAttribute("data-copied");
        button.removeAttribute("data-copy-failed");
      }, 2000),
    );
    // For whatever answers a copy — a `<template data-toast-on="copy:done">` toast.
    button.dispatchEvent(new CustomEvent(ok ? "copy:done" : "copy:error", { bubbles: true, detail: { text } }));
    const note = ok
      ? button.getAttribute("data-copy-announce")
      : button.getAttribute("data-label-failed") || "Could not copy.";
    globalThis.uiLive.announce(note, { assertive: !ok });
  });
})();
