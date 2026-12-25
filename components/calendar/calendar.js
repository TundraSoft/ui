/*
 * Calendar: "+N more" unfolds the day's hidden event chips and "Show less"
 * folds them again (`is-unfolded` on the day's list; the words travel as
 * `data-label-more|less`). The chips are server-rendered
 * `.calendar__event--folded`, so a page without JS shows the first few and
 * the button is inert (a phone's agenda lists them all); the month links
 * are plain links (or rAPId swaps) and need nothing here.
 */
(() => {
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-calendar-more]");
    if (!button) return;
    const open = button.getAttribute("aria-expanded") !== "true";
    button.parentElement.classList.toggle("is-unfolded", open);
    button.setAttribute("aria-expanded", String(open));
    const text = button.getAttribute(open ? "data-label-less" : "data-label-more");
    if (text) button.textContent = text;
  });
})();
