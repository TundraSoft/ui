/*
 * LiveStatus: `[data-live-status]` follows the page's connection.
 *
 * Two signals, either of which means "down": rAPId's live bridge
 * dispatches `rapid:live` on document with `detail.connected` (false on
 * every close, so again on each failed retry; true once a socket opens),
 * and the browser fires `offline` / `online` on window. This script only
 * listens: it never opens a socket.
 *
 * Down for longer than `data-live-status-delay` ms: the body is shown with
 * `data-label-offline` (the browser has no network) or `data-label-lost`
 * and the root carries `data-state`. Up again: `data-label-restored` for
 * `data-live-status-linger` ms, then the body leaves through
 * uiMotion.exit. A connection that comes back inside the delay shows
 * nothing at all. Each message is said through uiLive.announce (lost and
 * offline assertively, "back" politely). `live-status:change` (`detail: { state }`) bubbles from
 * the root on every change; `idle` is the hidden state. The English
 * below is only for hand-written markup that left a label out.
 */
(() => {
  const ROOT = "[data-live-status]";
  const states = new WeakMap();
  let liveDown = false;
  let netDown = typeof navigator !== "undefined" && navigator.onLine === false;

  // The words the template rendered on the root, and what stands in for them.
  const LABELS = {
    lost: ["data-label-lost", "Connection lost. Reconnecting…"],
    offline: ["data-label-offline", "You are offline."],
    restored: ["data-label-restored", "Back online"],
  };

  const down = () => liveDown || netDown;
  const reason = () => (netDown ? "offline" : "lost");

  function stateOf(root) {
    let st = states.get(root);
    if (!st) {
      st = { shown: null, grace: 0, linger: 0 };
      states.set(root, st);
    }
    return st;
  }

  const ms = (root, name, fallback) => {
    const raw = root.getAttribute(name);
    const n = raw === null || raw === "" ? NaN : Number(raw);
    return n >= 0 ? n : fallback;
  };

  function emit(root, state) {
    root.dispatchEvent(new CustomEvent("live-status:change", { bubbles: true, detail: { state } }));
  }

  function show(root, state) {
    const st = stateOf(root);
    const body = root.querySelector("[data-live-status-body]");
    const text = root.querySelector("[data-live-status-text]");
    if (!body || !text) return;
    clearTimeout(st.linger);
    st.linger = 0;
    globalThis.uiMotion?.cancelExit(body);
    st.shown = state;
    text.textContent = root.getAttribute(LABELS[state][0]) || LABELS[state][1];
    root.setAttribute("data-state", state);
    body.hidden = false;
    globalThis.uiLive?.announce(text.textContent, { assertive: state !== "restored" });
    emit(root, state);
  }

  function hide(root) {
    const st = stateOf(root);
    const body = root.querySelector("[data-live-status-body]");
    if (!body || st.shown === null) return;
    st.shown = null;
    const done = () => {
      // Shown again while it was leaving: leave it be.
      if (st.shown !== null) return;
      body.hidden = true;
      root.removeAttribute("data-state");
      const text = root.querySelector("[data-live-status-text]");
      if (text) text.textContent = "";
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(body, done);
    else done();
    emit(root, "idle");
  }

  function sync(root) {
    const st = stateOf(root);
    if (down()) {
      const why = reason();
      // Already on screen (as lost, offline, or the "back" message): say so at once.
      if (st.shown !== null) {
        if (st.shown !== why) show(root, why);
        return;
      }
      if (st.grace) return;
      st.grace = setTimeout(() => {
        st.grace = 0;
        if (down() && root.isConnected) show(root, reason());
      }, ms(root, "data-live-status-delay", 1500));
      return;
    }
    clearTimeout(st.grace);
    st.grace = 0;
    if (st.shown === "lost" || st.shown === "offline") {
      show(root, "restored");
      st.linger = setTimeout(() => {
        st.linger = 0;
        hide(root);
      }, ms(root, "data-live-status-linger", 2500));
    }
  }

  const syncAll = () => document.querySelectorAll(ROOT).forEach(sync);

  document.addEventListener("rapid:live", (event) => {
    const connected = event.detail && event.detail.connected;
    if (typeof connected !== "boolean") return;
    // `rapid.live.connect(channels, { pauseHidden })` closes a hidden tab's
    // socket on purpose (`{ connected: false, paused: true }`) and reopens
    // it when the tab is shown: not an outage, so nothing to say either way.
    if (event.detail.paused === true) return;
    liveDown = !connected;
    syncAll();
  });
  addEventListener("offline", () => {
    netDown = true;
    syncAll();
  });
  addEventListener("online", () => {
    netDown = false;
    syncAll();
  });

  // A status that arrives while the connection is down starts its own delay.
  globalThis.uiInit(ROOT, (root) => {
    globalThis.uiLive?.announcer();
    sync(root);
  });
})();
