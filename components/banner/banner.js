/*
 * Banner: a strip with `data-banner-key` (Banner({ storageKey })) stays
 * dismissed in this browser. It renders visible — a page without the
 * script shows it, and a visitor who never dismissed it sees no jump when
 * the script runs. Dismissing it (the [data-dismiss] button —
 * shared/js/dismiss.js removes the strip) records the key in localStorage
 * (`ui-banner:<key>`; an in-memory set when storage is unavailable) and as
 * a cookie `ui-banner-<key>=1`, which a server reads (bannerDismissed())
 * to leave the strip out of later pages altogether; without that, a strip
 * whose key is recorded is removed when it arrives. Re-checked after a
 * rAPId swap brings a new strip in.
 */
(() => {
  const PREFIX = "ui-banner:";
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
    document.cookie = `${encodeURIComponent(`ui-banner-${key}`)}=1; path=/; max-age=31536000; SameSite=Lax`;
  };

  globalThis.uiInit("[data-banner][data-banner-key]", (banner) => {
    const key = banner.getAttribute("data-banner-key");
    if (!key) return;
    if (dismissed(key)) banner.remove();
    else banner.hidden = false; // older markup rendered it hidden
  });

  // Before dismiss.js removes the strip (it registers later in the bundle
  // only by file order — capture keeps this independent of that).
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-dismiss]");
    const banner = trigger?.closest("[data-banner][data-banner-key]");
    const key = banner?.getAttribute("data-banner-key");
    if (key) remember(key);
  }, true);
})();
