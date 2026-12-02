/*
 * Firefox activates a <button> on Space's keyup even when the keydown was
 * prevented. A control that acts on Space's keydown itself (a Select picks
 * the highlighted option, a menubar button opens its menu) would then get
 * a second, unwanted click from the same press: the list it just closed
 * opens again. `uiKeys.swallowSpaceUp()` from that keydown cancels the
 * keyup of the same press, wherever focus has moved since.
 */
(() => {
  let armed = false;
  document.addEventListener("keydown", (event) => {
    if (event.key !== " ") armed = false;
  }, true);
  document.addEventListener("keyup", (event) => {
    if (event.key !== " " || !armed) return;
    armed = false;
    event.preventDefault();
  }, true);
  globalThis.uiKeys = {
    swallowSpaceUp: () => {
      armed = true;
    },
  };
})();
