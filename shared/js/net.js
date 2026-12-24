/*
 * uiNet — what a script's own request must carry, read the way rAPId's
 * runtime reads it, so a component never hard-codes a header or cookie name
 * (CLAUDE.md §2). The names come from `<body data-*>` at call time:
 * `data-csrf-cookie` (default `csrf`), `data-csrf-header` (`x-csrf-token`),
 * `data-swap-header` (`rapid-swap`).
 *
 *   uiNet.cookie(name)              → the cookie's value, URI-decoded (the
 *                                     raw value when it is not valid URI
 *                                     encoding), or undefined
 *   uiNet.headers(extra?, opts?)    → `{ <swap header>: "1", <csrf header>:
 *                                     token, ...extra }`; `{ swap: false }`
 *                                     leaves the swap header out (a request
 *                                     whose reply is not a fragment)
 *   uiNet.post(url, body, opts?)    → fetch(url) as a same-origin POST with
 *                                     those headers; a string or
 *                                     URLSearchParams body goes urlencoded,
 *                                     FormData as multipart. `opts` is
 *                                     merged into the fetch init (`signal`,
 *                                     `redirect`), `opts.headers` into the
 *                                     headers, `opts.swap` as above.
 *
 * Without a CSRF cookie, or with an empty one, the header is absent (as the
 * runtime does).
 */
(() => {
  const cookie = (name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = document.cookie.match(new RegExp("(?:^|; )" + escaped + "=([^;]*)"));
    if (!match) return undefined;
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  };

  function headers(extra = {}, { swap = true } = {}) {
    const cfg = document.body?.dataset ?? {};
    const out = {};
    if (swap) out[cfg.swapHeader || "rapid-swap"] = "1";
    const token = cookie(cfg.csrfCookie || "csrf");
    if (token) out[cfg.csrfHeader || "x-csrf-token"] = token;
    return Object.assign(out, extra);
  }

  function post(url, body, { headers: extra, swap, ...init } = {}) {
    const type = body instanceof FormData ? {} : { "content-type": "application/x-www-form-urlencoded" };
    return fetch(url, {
      method: "POST",
      credentials: "same-origin",
      ...init,
      headers: headers({ ...type, ...extra }, { swap }),
      body,
    });
  }

  globalThis.uiNet = { cookie, headers, post };
})();
