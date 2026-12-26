/*
 * LiquidGauge ([data-liquid-gauge]): uiLiquidGauge.set(el, value, valueText?), a
 * change of `data-value`, a `rapid:push` on `data-live-channel`
 * ({ value, detail?, valueText? }),
 * or a swap that brings in a gauge with the same id — the liquid pours or
 * drains to the new level (uiLiquid), the percentage rolls
 * (RollingNumber), and the meter's aria-valuenow / aria-valuetext follow:
 * the spoken text is the `valueText` that came with the value, else the
 * percentage. The server's own words stay until the value changes, because
 * they describe the value they were rendered with.
 */
(() => {
  const last = new Map(); // id → value shown when it left

  function paint(gauge, value, valueText) {
    const max = Number(gauge.dataset.max) || 100;
    const v = Math.max(0, Math.min(max, Number(value) || 0));
    const fraction = max > 0 ? v / max : 0;
    gauge.dataset.shown = String(v);
    if (gauge.dataset.value !== String(v)) {
      gauge.dataset.syncing = "";
      gauge.dataset.value = String(v);
      delete gauge.dataset.syncing;
    }
    const moved = gauge.getAttribute("aria-valuenow") !== String(v);
    gauge.setAttribute("aria-valuenow", String(v));
    if (typeof valueText === "string") gauge.setAttribute("aria-valuetext", valueText);
    else if (moved) gauge.setAttribute("aria-valuetext", `${Math.round(fraction * 100)}%`);
    const svg = gauge.querySelector("[data-liquid]");
    globalThis.uiLiquid.level(svg, fraction);
    const number = gauge.querySelector("[data-rolling-number]");
    if (number) globalThis.uiRollingNumber?.set(number, fraction);
    if (gauge.id) last.set(gauge.id, v);
  }

  function set(gauge, value, valueText) {
    if (gauge) paint(gauge, value, valueText);
  }

  globalThis.uiInit("[data-liquid-gauge]", (gauge) => {
    const svg = gauge.querySelector("[data-liquid]");
    const max = Number(gauge.dataset.max) || 100;
    const value = Number(gauge.dataset.value) || 0;
    const from = gauge.id ? last.get(gauge.id) : undefined;
    const swapped = from !== undefined && from !== value;
    // Swapped in with a new value: start at the old level, then pour.
    globalThis.uiLiquid.level(svg, max > 0 ? (swapped ? from : value) / max : 0);
    if (swapped) requestAnimationFrame(() => set(gauge, value));
    else {
      gauge.dataset.shown = String(value);
      if (gauge.id) last.set(gauge.id, value);
    }
    new MutationObserver(() => {
      if (gauge.dataset.syncing === undefined && Number(gauge.dataset.value) !== Number(gauge.dataset.shown)) {
        set(gauge, gauge.dataset.value);
      }
    }).observe(gauge, { attributes: true, attributeFilter: ["data-value"] });
    if (gauge.dataset.liveChannel) globalThis.uiLive.connect(gauge.dataset.liveChannel);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel || !data || typeof data.value !== "number") return;
    document.querySelectorAll("[data-liquid-gauge][data-live-channel]").forEach((gauge) => {
      if (gauge.dataset.liveChannel !== channel) return;
      set(gauge, data.value, data.valueText);
      const detail = gauge.querySelector("[data-gauge-detail]");
      if (detail && typeof data.detail === "string") detail.textContent = data.detail;
    });
  });

  globalThis.uiLiquidGauge = { set };
})();
