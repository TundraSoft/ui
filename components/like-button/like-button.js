/*
 * LikeButton ([data-like]): a press flips aria-pressed at once, marks the
 * button `data-like-live` (CSS plays the fill), nudges the count
 * (RollingNumber), throws confetti for `like--burst` when it turns on
 * (effects.js), and fires `like:change` ({ pressed }). A submit
 * button's value — the change it asks for — is flipped a tick later, once
 * the form has taken the value of this press.
 */
(() => {
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-like]");
    if (!button || button.disabled || button.getAttribute("aria-disabled") === "true") return;
    const pressed = button.getAttribute("aria-pressed") !== "true";
    if (!globalThis.uiMotion?.reduced()) button.setAttribute("data-like-live", "");
    button.setAttribute("aria-pressed", String(pressed));
    const number = button.querySelector("[data-rolling-number]");
    if (number) globalThis.uiRolling?.set(number, (Number(number.dataset.value) || 0) + (pressed ? 1 : -1));
    if (pressed) {
      navigator.vibrate?.(10);
      if (button.classList.contains("like--burst")) globalThis.uiEffects?.burst(button);
    }
    if (button.type === "submit") setTimeout(() => (button.value = pressed ? "0" : "1"), 0);
    button.dispatchEvent(new CustomEvent("like:change", { bubbles: true, detail: { pressed } }));
  });
})();
