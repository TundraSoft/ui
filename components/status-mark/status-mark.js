/*
 * StatusMark ([data-status-mark]): draws a mark when it comes into view —
 * on load, or when a swap brings one in. Until then it is `.is-waiting`
 * (strokes undrawn); in view it becomes `.is-drawing` and status-mark.css
 * plays the ring, the glyph and the settle. `uiMarks.draw(el)` replays one.
 * Under reduced motion nothing is hidden or drawn: the mark is just there.
 */
(() => {
  const reduced = () => globalThis.uiMotion?.reduced() ?? false;

  function draw(el) {
    if (!el?.isConnected || reduced()) return;
    el.classList.remove("is-waiting", "is-drawing");
    void el.offsetWidth; // restart the animation
    el.classList.add("is-drawing");
  }

  const seen = typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seen.unobserve(entry.target);
        draw(entry.target);
      }
    }, { threshold: 0.6 })
    : null;

  globalThis.uiInit("[data-status-mark]", (el) => {
    if (reduced() || !seen) return;
    el.classList.add("is-waiting");
    seen.observe(el);
  });

  globalThis.uiMarks = { draw };
})();
