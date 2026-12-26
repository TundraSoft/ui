/*
 * StatusIsland ([data-status-island]). uiStatusIsland.show(el, { state, text,
 * detail, progress }) — or a `rapid:push` with that data on the island's
 * `data-live-channel` — morphs it: the width eases from the old content's
 * to the new one's (measured, written as --island-w), the line arrives
 * with a short blur-in, the state icon cross-fades (CSS, off data-state),
 * and `idle` folds it away with its exit. `detail` is plain text lines
 * (each a line of textContent: pushed data is never markup); progress is a
 * 0–1 fraction drawn along the bottom (a `progressbar` named by the line,
 * its value readable but not announced on each push). The toggle opens the
 * detail; it, Escape and a press outside close it.
 * Each new line or state is said through uiLive.announce (an error
 * assertively), which also reaches a screen reader inside an open dialog.
 * A whole-island swap from the server needs none of this.
 */
(() => {
  const { uiFocus, uiLayer } = globalThis;

  function morph(island, change) {
    const before = island.hidden ? 0 : island.getBoundingClientRect().width;
    change();
    if (island.hidden) return;
    island.style.removeProperty("--island-w");
    const after = island.getBoundingClientRect().width;
    if (!before || globalThis.uiMotion.reduced() || Math.abs(after - before) < 1) return;
    island.style.setProperty("--island-w", `${before}px`);
    void island.offsetWidth;
    island.style.setProperty("--island-w", `${after}px`);
    const settle = (event) => {
      if (event.target !== island || event.propertyName !== "width") return;
      island.style.removeProperty("--island-w");
      island.removeEventListener("transitionend", settle);
    };
    island.addEventListener("transitionend", settle);
  }

  function setOpen(island, open) {
    const toggle = island.querySelector("[data-island-toggle]");
    const detail = island.querySelector("[data-island-detail]");
    if (!toggle || !detail || detail.hidden === !open) return;
    if (open) uiLayer.open(detail, { close: () => setOpen(island, false), trigger: toggle, inside: [island] });
    else uiLayer.closed(detail);
    morph(island, () => {
      detail.hidden = !open;
      island.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.setAttribute(
        "aria-label",
        island.getAttribute(open ? "data-label-collapse" : "data-label-expand") ??
          (open ? "Hide details" : "Show details"),
      );
    });
  }

  /** Say the island's line: politely, an error at once. */
  function speak(island) {
    const line = island.querySelector("[data-island-text]")?.textContent.replace(/\s+/g, " ").trim();
    if (line) globalThis.uiLive.announce(line, { assertive: island.dataset.state === "error" });
  }

  function show(island, { state, text, detail, progress } = {}) {
    if (!island) return;
    if (state === "idle") {
      setOpen(island, false);
      const hide = () => {
        uiFocus.leave(island);
        island.hidden = true;
        island.dataset.state = "idle";
      };
      if (island.hidden) hide();
      else globalThis.uiMotion.exit(island, hide);
      return;
    }
    globalThis.uiMotion.cancelExit(island);
    let said = false;
    const lines = detail === undefined
      ? null
      : (Array.isArray(detail) ? detail : [detail]).filter((x) => typeof x === "string");
    if (lines && !lines.length) {
      setOpen(island, false);
      uiFocus.leave(island.querySelector("[data-island-toggle]"));
    }
    morph(island, () => {
      const wasHidden = island.hidden;
      const before = island.dataset.state;
      island.hidden = false;
      if (state) island.dataset.state = state;
      const line = island.querySelector("[data-island-text]");
      if (line && typeof text === "string" && line.textContent !== text) {
        line.textContent = text;
        globalThis.uiMotion.beat(line, "is-changing");
        said = true;
      }
      if (wasHidden || before !== island.dataset.state) said = true;
      const box = island.querySelector("[data-island-detail]");
      const toggle = island.querySelector("[data-island-toggle]");
      if (box && lines) {
        box.replaceChildren(
          ...lines.map((x) => {
            const p = document.createElement("div");
            p.textContent = x;
            return p;
          }),
        );
        if (toggle) toggle.hidden = !box.childNodes.length;
      }
      island.classList.toggle("has-progress", typeof progress === "number");
      const bar = island.querySelector(".status-island__progress");
      if (bar) bar.hidden = typeof progress !== "number";
      if (typeof progress === "number") {
        const done = globalThis.uiFormat.clamp(progress, 0, 1);
        island.style.setProperty("--island-progress", String(done));
        bar?.setAttribute("aria-valuenow", String(Math.round(done * 100)));
      }
    });
    if (said) speak(island);
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-island-toggle]");
    const island = toggle?.closest("[data-status-island]");
    if (island) setOpen(island, toggle.getAttribute("aria-expanded") !== "true");
  });

  // An island the server swapped in (not the one the page loaded with)
  // says its line, as a show() would.
  let loaded = false;
  globalThis.uiInit.ready(() => setTimeout(() => (loaded = true), 0));
  globalThis.uiInit("[data-status-island]", (island) => {
    globalThis.uiLive.announcer();
    if (island.dataset.liveChannel) globalThis.uiLive.connect(island.dataset.liveChannel);
    if (loaded && !island.hidden && island.dataset.state !== "idle") speak(island);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel || !data || typeof data !== "object") return;
    document.querySelectorAll("[data-status-island][data-live-channel]").forEach((island) => {
      if (island.dataset.liveChannel === channel) show(island, data);
    });
  });

  globalThis.uiStatusIsland = { show };
})();
