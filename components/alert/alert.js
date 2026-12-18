/*
 * Alert: a dismissible alert with `data-alert-key` (Alert({ storageKey }))
 * stays dismissed in this browser. Dismissing it (its [data-dismiss]
 * button; shared/js/dismiss.js removes it) records the key in
 * localStorage (`ui-alert:<key>`, an in-memory set when storage is
 * unavailable) and as a cookie `ui-alert-<key>=1` for a server to read
 * (alertDismissed()); an alert whose key is recorded is removed when it
 * arrives. It renders visible, so a page without the script still shows it.
 */
(() => {
  const PREFIX = "ui-alert:";
  const memory = new Set();

  const dismissed = (key) => {
    try {
      return localStorage.getItem(PREFIX + key) === "1" || memory.has(key);
    } catch {
      return memory.has(key);
    }
  };
  const remember = (key) => {
    memory.add(key);
    try {
      localStorage.setItem(PREFIX + key, "1");
    } catch {
      // Nothing to persist to — the in-memory set holds for this page.
    }
    document.cookie = `${encodeURIComponent(`ui-alert-${key}`)}=1; path=/; max-age=31536000; SameSite=Lax`;
  };

  globalThis.uiInit("[data-alert-key]", (alert) => {
    const key = alert.getAttribute("data-alert-key");
    if (key && dismissed(key)) alert.remove();
  });

  // Before dismiss.js removes it (capture keeps this independent of file order).
  document.addEventListener("click", (event) => {
    const alert = event.target.closest?.("[data-dismiss]")?.closest("[data-alert-key]");
    const key = alert?.getAttribute("data-alert-key");
    if (key) remember(key);
  }, true);
})();
