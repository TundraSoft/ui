/*
 * Avatar: a picture that does not load gives way to the initials rendered
 * beside it (`[data-avatar-fallback]`, hidden until then).
 *
 * Avatar fanout (`[data-avatar-fanout]`, AvatarGroup({ fanout })): a
 * pointer that hovers or a keyboard that focuses the group spreads it in
 * CSS alone; a tap has no hover, so a touch press toggles `.is-open`
 * instead. A tap anywhere else, or Escape, closes an open group (Escape
 * before the dialog or panel around it: `uiLayer.transient`).
 */
(() => {
  function fallBack(img) {
    const fallback = img.parentElement?.querySelector("[data-avatar-fallback]");
    if (!fallback) return;
    img.hidden = true;
    fallback.hidden = false;
  }
  // `error` does not bubble; a picture that failed before this ran is asked again.
  document.addEventListener("error", (event) => {
    if (event.target.matches?.(".avatar > img")) fallBack(event.target);
  }, true);
  globalThis.uiInit(".avatar > img", (img) => {
    if (img.complete && !img.naturalWidth && img.getAttribute("src")) img.decode().catch(() => fallBack(img));
  });

  const shut = (group) => {
    group.classList.remove("is-open");
    globalThis.uiLayer.closed(group);
  };

  document.addEventListener("click", (event) => {
    const group = event.target.closest?.("[data-avatar-fanout]") ?? null;
    document.querySelectorAll("[data-avatar-fanout].is-open").forEach((open) => open !== group && shut(open));
    // A link or button inside (an avatar that opens a profile) keeps its click.
    if (!group || event.target.closest("a[href], button") || !globalThis.uiPointer.touch(event)) return;
    if (group.classList.contains("is-open")) return shut(group);
    group.classList.add("is-open");
    globalThis.uiLayer.transient(group, () => shut(group));
  });
})();
