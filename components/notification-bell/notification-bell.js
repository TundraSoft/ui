/*
 * NotificationBell ([data-bell]): uiNotificationBell.set(el, n), a push on
 * `data-live-channel` whose data has a numeric `count`, or a swap that
 * brings in a bell with the same id and a higher count — the count rolls
 * (RollingNumber), the badge shows or hides, the name is re-worded from
 * `data-label-name` / `data-label-unread`, and a rise rings the bell and
 * is announced through uiLive (not with `data-bell-announce="false"`).
 */
(() => {
  const last = new Map(); // id → count the bell showed when it left

  function paint(bell, count, { ring }) {
    const max = Number(bell.dataset.max) || 99;
    bell.dataset.count = String(count);
    const badge = bell.querySelector(".bell__badge");
    if (badge) badge.hidden = count <= 0;
    const more = bell.querySelector(".bell__more");
    if (more) more.hidden = count <= max;
    const number = bell.querySelector("[data-rolling-number]");
    if (number && count > 0) globalThis.uiRollingNumber?.set(number, Math.min(count, max));
    const name = bell.querySelector("[data-bell-name]");
    if (name) {
      const shown = count > max ? `${max}+` : String(count);
      name.textContent = count > 0
        ? globalThis.uiFormat.fill(bell.getAttribute("data-label-unread") ?? "Notifications, {n} unread", { n: shown })
        : bell.getAttribute("data-label-name") ?? "Notifications";
    }
    if (ring) {
      // A bell that is not drawn has nothing to play, so nothing would end.
      const icon = bell.querySelector(".bell__icon");
      if (icon?.getClientRects().length) globalThis.uiMotion.beat(bell, "is-ringing", icon);
      if (name && bell.getAttribute("data-bell-announce") !== "false") globalThis.uiLive.announce(name.textContent);
    }
    if (bell.id) last.set(bell.id, count);
  }

  function set(bell, value) {
    const count = Math.max(0, Math.trunc(Number(value)));
    if (!bell || !Number.isFinite(count)) return;
    const before = Number(bell.dataset.count) || 0;
    paint(bell, count, { ring: count > before });
  }

  globalThis.uiInit("[data-bell]", (bell) => {
    if (bell.getAttribute("data-bell-announce") !== "false") globalThis.uiLive.announcer();
    const count = Number(bell.dataset.count) || 0;
    const from = bell.id ? last.get(bell.id) : undefined;
    if (from !== undefined && count > from) requestAnimationFrame(() => paint(bell, count, { ring: true }));
    else if (bell.id) last.set(bell.id, count);
    if (bell.dataset.liveChannel) globalThis.uiLive.connect(bell.dataset.liveChannel);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel || !data || typeof data.count !== "number") return;
    document.querySelectorAll("[data-bell][data-live-channel]").forEach((bell) => {
      if (bell.dataset.liveChannel === channel) set(bell, data.count);
    });
  });

  globalThis.uiNotificationBell = { set };
})();
