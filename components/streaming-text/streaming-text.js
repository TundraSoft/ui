/*
 * StreamingText ([data-streaming-text]): uiStreamingText.append(el, text) adds a
 * run of words, each in its own span that sharpens into place (CSS);
 * uiStreamingText.done(el) stops the caret and clears aria-busy, which is when a
 * screen reader reads the reply. A `rapid:push` on `data-live-channel`
 * with `{ text }` appends, `{ replace }` sets the whole text, and
 * `{ done: true }` ends it. Text only: pushed data never becomes markup.
 *
 * @event streaming-text:done: on the root when the last words are in
 */
(() => {
  const bodyOf = (el) => el.querySelector(":scope > .streaming-text__body") ?? el;

  function append(el, text) {
    if (!el || typeof text !== "string" || !text) return;
    el.classList.add("is-streaming");
    el.setAttribute("aria-busy", "true");
    const body = bodyOf(el);
    // Words and the spaces after them stay together, so a line never
    // starts with a space and a word never splits across two spans.
    for (const part of text.match(/\S+\s*|\s+/g) ?? []) {
      const word = document.createElement("span");
      word.className = "streaming-text__word";
      word.textContent = part;
      body.append(word);
    }
  }

  function replace(el, text) {
    if (!el || typeof text !== "string") return;
    bodyOf(el).textContent = text;
  }

  function done(el) {
    if (!el) return;
    el.classList.remove("is-streaming");
    el.removeAttribute("aria-busy");
    // The spans have done their work: one text node reads (and copies) cleanly.
    const body = bodyOf(el);
    if (body.querySelector(".streaming-text__word")) {
      const text = body.textContent;
      body.textContent = text;
    }
    el.dispatchEvent(new CustomEvent("streaming-text:done", { bubbles: true }));
  }

  globalThis.uiInit("[data-streaming-text]", (el) => {
    if (el.dataset.liveChannel) globalThis.uiLive.connect(el.dataset.liveChannel);
  });

  document.addEventListener("rapid:push", (event) => {
    const { channel, data } = event.detail ?? {};
    if (!channel || !data || typeof data !== "object") return;
    document.querySelectorAll("[data-streaming-text][data-live-channel]").forEach((el) => {
      if (el.dataset.liveChannel !== channel) return;
      if (typeof data.replace === "string") replace(el, data.replace);
      if (typeof data.text === "string") append(el, data.text);
      if (data.done === true) done(el);
    });
  });

  globalThis.uiStreamingText = { append, replace, done };
})();
