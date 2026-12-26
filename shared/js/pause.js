/*
 * The pause control of content that moves by itself (`[data-pause]`, a
 * button: the LogoCloud's marquee, the Carousel's autoplay). A click flips
 * its `aria-pressed`: "true" is paused. What moves reads that attribute, the
 * marquee in its stylesheet, carousel.js on the same click.
 */
(() => {
  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-pause]");
    if (!button) return;
    button.setAttribute("aria-pressed", String(button.getAttribute("aria-pressed") !== "true"));
  });
})();
