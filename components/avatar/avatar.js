/*
 * Avatar fanout (`[data-avatar-fanout]`, AvatarGroup({ fanout })): a
 * pointer that hovers or a keyboard that focuses the group spreads it in
 * CSS alone; a tap has no hover, so a touch press toggles `.is-open`
 * instead. A tap anywhere else, or Escape, closes an open group.
 */
(() => {
  const close = (except) =>
    document.querySelectorAll("[data-avatar-fanout].is-open").forEach((group) => {
      if (group !== except) group.classList.remove("is-open");
    });

  document.addEventListener("click", (event) => {
    const group = event.target.closest?.("[data-avatar-fanout]") ?? null;
    close(group);
    // A link or button inside (an avatar that opens a profile) keeps its click.
    if (!group || event.target.closest("a[href], button") || !globalThis.uiPointer?.touch(event)) return;
    group.classList.toggle("is-open");
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close(null);
  });
})();
