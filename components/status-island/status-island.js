/*
 * StatusIsland ([data-status-island]). uiIsland.show(el, { state, text,
 * detail, progress }) — or a `rapid:push` with that data on the island's
 * `data-live-channel` — morphs it: the width eases from the old content's
 * to the new one's (measured, written as --island-w), the line arrives
 * with a short blur-in, the state icon cross-fades (CSS, off data-state),
 * and `idle` folds it away with its exit. `detail` is plain text lines
 * (each a line of textContent: pushed data is never markup); progress is a
 * 0–1 fraction drawn along the bottom. The toggle opens the detail.
 * A whole-island swap from the server needs none of this.
 */
(() => {
  function morph(island, change) {
    const before = island.hidden ? 0 : island.getBoundingClientRect().width;
    change();
    if (island.hidden) return;
    island.style.removeProperty("--island-w");
    const after = island.getBoundingClientRect().width;
    if (!before || globalThis.uiMotion?.reduced() || Math.abs(after - before) < 1) return;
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
    if (!toggle || !detail) return;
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

  function show(island, { state, text, detail, progress } = {}) {
    if (!island) return;
    if (state === "idle") {
      setOpen(island, false);
      const hide = () => {
        island.hidden = true;
        island.dataset.state = "idle";
      };
      if (globalThis.uiMotion && !island.hidden) globalThis.uiMotion.exit(island, hide);
      else hide();
      return;
    }
    globalThis.uiMotion?.cancelExit(island);
    morph(island, () => {
      island.hidden = false;
      if (state) island.dataset.state = state;
      const line = island.querySelector("[data-island-text]");
      if (line && typeof text === "string" && line.textContent !== text) {
        line.textContent = text;
        globalThis.uiMotion?.beat(line, "is-changing");
      }
      const box = island.querySelector("[data-island-detail]");
      const toggle = island.querySelector("[data-island-toggle]");
      if (box && detail !== undefined) {
        const lines = Array.isArray(detail) ? detail : [detail];
        box.replaceChildren(
          ...lines.filter((x) => typeof x === "string").map((x) => {
            const p = document.createElement("div");
            p.textContent = x;
            return p;
          }),
        );
        if (toggle) toggle.hidden = !box.childNodes.length;
      }
      island.classList.toggle("has-progress", typeof progress === "number");
      if (typeof progress === "number") {
        island.style.setProperty("--island-progress", String(Math.max(0, Math.min(1, progress))));
      }
    });
  }

  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-island-toggle]");
    const island = toggle?.closest("[data-status-island]");
    if (island) setOpen(island, toggle.getAttribute("aria-expanded") !== "true");
  });

  globalThis.uiInit("[data-status-island]", (island) => {
    if (island.dataset.liveChannel) globalThis.uiLive?.connect(island.dataset.liveChannel);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel || !data || typeof data !== "object") return;
    document.querySelectorAll("[data-status-island][data-live-channel]").forEach((island) => {
      if (island.dataset.liveChannel === channel) show(island, data);
    });
  });

  globalThis.uiIsland = { show };
})();
