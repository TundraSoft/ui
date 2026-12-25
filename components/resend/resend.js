/*
 * Resend wait: `[data-resend-wait="<seconds>"]` (Resend()) rests that long
 * after it appears (unless `data-resend-start="false"`) and after every
 * press. While it rests it is `aria-disabled="true"` and `.is-waiting`,
 * a press does nothing (stopped in the capture phase, before the rAPId
 * runtime), and its label — `[data-resend-label]`, else its own text —
 * reads `data-label-wait` with `{s}` the seconds left. Then the label comes
 * back. The time is kept against the clock, so a tab in the background
 * shows the right count when it comes back.
 */
(() => {
  const timers = new WeakMap();
  const seconds = (el) => Math.max(1, parseInt(el.getAttribute("data-resend-wait") ?? "30", 10) || 30);
  const labelOf = (el) => el.querySelector("[data-resend-label]") ?? el;

  function finish(el) {
    clearTimeout(timers.get(el));
    timers.delete(el);
    labelOf(el).textContent = el.dataset.resendText ?? labelOf(el).textContent;
    el.removeAttribute("aria-disabled");
    el.classList.remove("is-waiting");
  }

  function start(el) {
    clearTimeout(timers.get(el));
    const label = labelOf(el);
    if (el.dataset.resendText === undefined) el.dataset.resendText = label.textContent.trim();
    const wait = el.getAttribute("data-label-wait") || "Send again in {s}s";
    const until = Date.now() + seconds(el) * 1000;
    el.setAttribute("aria-disabled", "true");
    el.classList.add("is-waiting");
    const tick = () => {
      if (!el.isConnected) return timers.delete(el);
      const left = until - Date.now();
      if (left <= 0) return finish(el);
      label.textContent = globalThis.uiFormat.fill(wait, { s: Math.ceil(left / 1000) });
      timers.set(el, setTimeout(tick, left % 1000 || 1000));
    };
    tick();
  }

  globalThis.uiInit("[data-resend-wait]", (el) => {
    if (el.getAttribute("data-resend-start") !== "false") start(el);
  });

  document.addEventListener("click", (event) => {
    const el = event.target.closest?.("[data-resend-wait]");
    if (!el) return;
    if (el.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
    // Let this press go out, then rest again (a reply that swaps it in
    // anew starts its own wait).
    setTimeout(() => el.isConnected && start(el), 0);
  }, true);

  globalThis.uiResend = { start, finish };
})();
