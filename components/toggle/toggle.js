/*
 * Toggle: a click flips aria-pressed; Left/Right (Up/Down) move focus
 * within a group; a toggle with a name + value keeps its
 * hidden input enabled only while pressed, so a form submits the state.
 * Dispatches `toggle:change` ({ pressed, value }) on the button.
 */
(() => {
  function setPressed(button, on) {
    button.setAttribute("aria-pressed", on ? "true" : "false");
    const mirror = button.querySelector("[data-toggle-mirror]");
    if (mirror) mirror.disabled = !on;
    button.dispatchEvent(
      new CustomEvent("toggle:change", {
        bubbles: true,
        detail: { pressed: on, value: button.getAttribute("data-toggle-value") },
      }),
    );
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-toggle-button]");
    if (!button || button.disabled) return;
    setPressed(button, button.getAttribute("aria-pressed") !== "true");
  });

  const STEPS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1, Home: "home", End: "end" };

  document.addEventListener("keydown", (event) => {
    const step = STEPS[event.key];
    if (step === undefined) return;
    const button = event.target.closest?.("[data-toggle-group] > [data-toggle-button]");
    if (!button) return;
    const all = [...button.parentElement.querySelectorAll(":scope > [data-toggle-button]:not(:disabled)")];
    const i = all.indexOf(button);
    if (i < 0) return;
    const n = all.length;
    // Home and End go to the ends; the arrows wrap around.
    const next = step === "home" ? 0 : step === "end" ? n - 1 : (i + step + n) % n;
    event.preventDefault();
    all[next].focus();
  });
})();
