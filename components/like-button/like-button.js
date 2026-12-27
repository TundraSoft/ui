/*
 * LikeButton ([data-like]): a press flips aria-pressed at once, marks the
 * button `data-like-live` (CSS plays the fill), nudges the count
 * (RollingNumber), throws confetti for `like--burst` when it turns on
 * (effects.js), and fires `like-button:change` ({ pressed }). A submit
 * button's value — the change it asks for — is flipped a tick later, once
 * the form has taken the value of this press. When the request it starts
 * fails (uiRequests), the state, the value and the count go back to what
 * they were before the press, and `like-button:change` says so again.
 *
 * @event like-button:change { pressed }: on the button at each press, and again
 *   if its request fails and the press is undone
 */
(() => {
  const latest = new WeakMap(); // button → { sent }: the press being followed

  function paint(button, pressed, count) {
    button.setAttribute("aria-pressed", String(pressed));
    const number = button.querySelector("[data-rolling-number]");
    if (number && count !== null) globalThis.uiRollingNumber?.set(number, count);
    button.dispatchEvent(new CustomEvent("like-button:change", { bubbles: true, detail: { pressed } }));
  }

  /** The request this press starts, if the runtime sends one: undo the press when it fails. */
  function follow(button, state) {
    const form = button.type === "submit" ? button.form : null;
    // One request at a time: a press while one is on its way sends nothing.
    if (latest.get(button)?.sent || !(form ?? button).hasAttribute("data-action")) return;
    const press = { sent: false };
    latest.set(button, press);
    const watch = globalThis.uiRequests.watch(button, form ?? undefined);
    watch.start = () => (press.sent = true);
    watch.done = (ok) => {
      if (latest.get(button) !== press) return;
      latest.delete(button);
      if (ok || !button.isConnected) return;
      button.value = state.value;
      paint(button, state.pressed, state.count);
    };
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-like]");
    if (!button || button.disabled || button.getAttribute("aria-disabled") === "true") return;
    const pressed = button.getAttribute("aria-pressed") !== "true";
    if (!globalThis.uiMotion.reduced()) button.setAttribute("data-like-live", "");
    const number = button.querySelector("[data-rolling-number]");
    const count = number ? Number(number.dataset.value) || 0 : null;
    follow(button, { pressed: !pressed, count, value: button.value });
    if (pressed) {
      navigator.vibrate?.(10);
      if (button.classList.contains("like--burst")) globalThis.uiEffects?.burst(button);
    }
    if (button.type === "submit") setTimeout(() => (button.value = pressed ? "0" : "1"), 0);
    paint(button, pressed, count === null ? null : count + (pressed ? 1 : -1));
  });
})();
