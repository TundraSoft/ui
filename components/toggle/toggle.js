/*
 * Toggle: a click flips aria-pressed; a toggle with a name + value keeps
 * its hidden input enabled only while pressed, so a form submits the
 * state (a disabled toggle submits nothing). Dispatches `toggle:change`
 * ({ pressed, value }) on the button. A form reset puts back the state it
 * was rendered with, without the event.
 *
 * A group is one Tab stop: the arrow keys (mirrored right to left) and
 * Home / End move focus within it, and Tab comes back to the toggle that
 * had it last. The script sets that up, so without it every toggle is
 * still reachable.
 *
 * @event toggle:change { pressed, value }: on the button when it is pressed or
 *   released
 */
(() => {
  /** Each toggle's pressed state as rendered, for a form reset. */
  const rendered = new WeakMap();
  const isPressed = (button) => button.getAttribute("aria-pressed") === "true";

  function setPressed(button, on) {
    button.setAttribute("aria-pressed", on ? "true" : "false");
    const mirror = button.querySelector("[data-toggle-mirror]");
    if (mirror) mirror.disabled = !on || button.disabled;
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-toggle-button]");
    if (!button || button.disabled) return;
    const pressed = !isPressed(button);
    setPressed(button, pressed);
    button.dispatchEvent(
      new CustomEvent("toggle:change", {
        bubbles: true,
        detail: { pressed, value: button.getAttribute("data-toggle-value") },
      }),
    );
  });

  globalThis.uiInit("[data-toggle-button]", (button) => rendered.set(button, isPressed(button)));
  globalThis.uiReset("[data-toggle-button]", (button) => {
    if (rendered.has(button)) setPressed(button, rendered.get(button));
  });

  /* ------------------------------------------------------------ group */
  const GROUP = "[data-toggle-group]";
  const togglesOf = (group) => [...group.querySelectorAll(":scope > [data-toggle-button]")];

  /** One Tab stop: `at`, else the one it was on, else the first that can take focus. */
  function rove(group, at) {
    const all = togglesOf(group);
    const open = all.filter((button) => !button.disabled);
    const stop = at ?? open.find((button) => button.getAttribute("tabindex") === "0") ?? open[0];
    all.forEach((button) => (button.tabIndex = button === stop ? 0 : -1));
  }

  // The toggle holding the Tab stop may be disabled or taken away later.
  const observer = new MutationObserver((records) => {
    for (const group of new Set(records.map((record) => record.target.closest(GROUP)))) if (group) rove(group);
  });
  globalThis.uiInit(GROUP, (group) => {
    rove(group);
    observer.observe(group, { attributes: true, attributeFilter: ["disabled"], childList: true, subtree: true });
  });

  document.addEventListener("focusin", (event) => {
    const button = event.target.closest?.(`${GROUP} > [data-toggle-button]`);
    if (button) rove(button.parentElement, button);
  });

  document.addEventListener("keydown", (event) => {
    const button = event.target.closest?.(`${GROUP} > [data-toggle-button]`);
    if (!button) return;
    const group = button.parentElement;
    const open = togglesOf(group).filter((el) => !el.disabled);
    const next = globalThis.uiKeys.move(event, open, { axis: "both", within: group });
    if (!next) return;
    event.preventDefault();
    next.focus();
  });
})();
