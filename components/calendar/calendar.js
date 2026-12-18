/*
 * Calendar: "+N more" unfolds the day's hidden event chips. The chips are
 * server-rendered `.calendar__event--folded`, so a page without JS shows
 * the first few and the button is inert (a phone's agenda lists them all); the month links are plain links (or rAPId
 * swaps) and need nothing here.
 */
(() => {
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-calendar-more]");
    if (!button) return;
    const day = button.closest(".calendar__day");
    if (!day) return;
    const folded = [...day.querySelectorAll(".calendar__event--folded")];
    folded.forEach((chip) => chip.classList.remove("calendar__event--folded"));
    button.setAttribute("aria-expanded", "true");
    // The button hides itself (CSS); keep the keyboard on the first chip it unfolded.
    folded[0]?.focus?.();
  });
})();
