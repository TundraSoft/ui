/*
 * Chat: the list's scrolling and the composer's keys. It never builds a
 * message — new ones are fragments the server rendered, appended to the
 * log by rAPId (`data-swap="append"`) or by the page's own code.
 *
 * The list ([data-chat-list]) starts at its newest message. One
 * MutationObserver per list, on the list alone, sees what is appended:
 * while the reader is at the bottom (or the new message is their own,
 * [data-chat-message="out"]) the list stays pinned to the newest; when
 * they have scrolled up it is left where it is and the "New messages"
 * button ([data-chat-jump]) appears, which jumps down. Older messages
 * put in above (history) are neither. A pinned list stays pinned when it
 * is resized or a picture in it loads. A typing indicator
 * ([data-chat-typing]) kept last in the list is not a message.
 *
 * The composer (form[data-chat-composer], its field [data-chat-input]):
 * Enter sends, Shift+Enter breaks a line, and neither happens while an
 * IME composition is active. Once a finger was the last thing to press in
 * the composer (or a tap elsewhere put focus in its field), Enter breaks
 * the line and Send sends: an on-screen keyboard has no Shift+Enter. The
 * form then has `is-touch` (chat.css takes the keys reminder away) and the
 * keyboard's own key says so (`enterkeyhint`). A mouse press there turns it
 * back; Ctrl/Cmd+Enter always sends. An empty message is not sent: Send says so in
 * [data-chat-error] (`data-label-empty`; the browser's own bubble is turned
 * off with `novalidate`). While that line shows, the field is marked
 * invalid and described by it. Before a send
 * the form dispatches `chat:send` (cancelable, detail: { text, list }).
 *
 * - Sent by rAPId (the form carries data-action and the runtime is there):
 *   the field is emptied once the request is on its way; a second send
 *   waits for the first (the runtime allows one request per target); on
 *   `rapid:error` the text is put back and [data-chat-error] is shown.
 * - `data-chat-mode="event"`, or a listener that cancelled `chat:send`:
 *   the form is not submitted. A <template data-chat-echo> the server
 *   rendered is cloned into the list with the text written into its
 *   [data-chat-text] as text, and the field is emptied.
 * - Otherwise the browser posts the form.
 *
 * Where `field-sizing: content` is missing the field's height follows its
 * text through --chat-input-height (CSSOM).
 *
 * @event chat:send (can be cancelled) { text, list }: on the composer's form,
 *   before the message is sent
 */
(() => {
  const LIST = "[data-chat-list]";
  const COMPOSER = "form[data-chat-composer]";
  /* How far from the bottom still counts as "at the bottom", in px. */
  const NEAR = 48;

  const state = new WeakMap(); // list → { pinned }
  const tried = new WeakMap(); // composer → the text of the send in flight
  const queued = new WeakSet(); // composers waiting for the send in flight

  const atBottom = (list) => list.scrollHeight - list.clientHeight - list.scrollTop <= NEAR;
  const toBottom = (list) => {
    list.scrollTop = list.scrollHeight;
  };

  /* ------------------------------------------------------------ list */
  const jumpOf = (list) =>
    (list.id && document.querySelector(`[data-chat-jump][aria-controls="${CSS.escape(list.id)}"]`)) ||
    list.parentElement?.querySelector("[data-chat-jump]") || null;

  function showJump(list) {
    const button = jumpOf(list);
    if (!button) return;
    globalThis.uiMotion.cancelExit(button);
    button.hidden = false;
  }

  function hideJump(list) {
    const button = jumpOf(list);
    if (!button || button.hidden || globalThis.uiMotion.isExiting(button)) return;
    // The button is about to go: focus on it moves to the list it controls.
    if (button.contains(document.activeElement)) list.focus({ preventScroll: true });
    globalThis.uiMotion.exit(button, () => {
      button.hidden = true;
    });
  }

  /** After a scroll: is the reader at the bottom? */
  function sync(list) {
    const s = state.get(list);
    if (!s) return;
    s.pinned = atBottom(list);
    if (s.pinned) hideJump(list);
  }

  /** Nothing but a typing indicator follows `node`: it was put at the end. */
  function atEnd(node) {
    for (let n = node; n; n = n.nextSibling) {
      if (n.nodeType === 1 && !n.matches("[data-chat-typing]")) return false;
    }
    return true;
  }

  function arrived(list, records) {
    const s = state.get(list);
    if (!s) return;
    let any = false;
    let message = false;
    let own = false;
    for (const record of records) {
      if (!atEnd(record.nextSibling)) continue;
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        any = true;
        if (node.matches("[data-chat-typing]")) continue;
        message = true;
        if (node.matches('[data-chat-message="out"]')) own = true;
      }
    }
    if (!any) return;
    if (s.pinned || own) {
      toBottom(list);
      s.pinned = true;
      hideJump(list);
    } else if (message) {
      showJump(list);
    }
  }

  function setup(list) {
    if (state.has(list)) return;
    const s = { pinned: true };
    state.set(list, s);
    toBottom(list);
    new MutationObserver((records) => arrived(list, records)).observe(list, { childList: true });
    new ResizeObserver(() => {
      if (s.pinned) toBottom(list);
    }).observe(list);
  }

  // `scroll` and `load` do not bubble: caught on their way down.
  document.addEventListener("scroll", (event) => {
    if (event.target?.matches?.(LIST)) sync(event.target);
  }, { capture: true, passive: true });

  document.addEventListener("load", (event) => {
    const list = event.target?.closest?.(LIST);
    if (list && state.get(list)?.pinned) toBottom(list);
  }, true);

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-chat-jump]");
    if (!button) return;
    const list = document.getElementById(button.getAttribute("aria-controls") ?? "") ??
      button.parentElement?.querySelector(LIST);
    if (!list) return;
    toBottom(list);
    sync(list);
  });

  /* -------------------------------------------------------- composer */
  const inputOf = (form) => form.querySelector("[data-chat-input]");

  function listOf(form) {
    const selector = form.getAttribute("data-chat-target") || form.getAttribute("data-target");
    if (selector) {
      const found = globalThis.uiFind(selector);
      if (found) return found;
    }
    return form.closest("[data-chat]")?.querySelector(LIST) ?? null;
  }

  const composersOf = (target) =>
    Array.from(document.querySelectorAll(COMPOSER)).filter((form) => form === target || listOf(form) === target);

  const sizes = CSS.supports("field-sizing", "content");

  function resize(input) {
    if (sizes) return;
    input.style.removeProperty("--chat-input-height");
    const height = input.scrollHeight + (input.offsetHeight - input.clientHeight);
    input.style.setProperty("--chat-input-height", `${height}px`);
  }

  const WORDS = { error: "data-label-error", empty: "data-label-empty" };
  /** Show the line under the field in the words of `data-label-<kind>`, or hide it (null). */
  function setError(form, kind) {
    const error = form.querySelector("[data-chat-error]");
    const input = inputOf(form);
    if (!error || !input || (!kind && error.hidden)) return;
    if (kind) {
      const text = form.getAttribute(WORDS[kind]);
      if (text) error.textContent = text;
      input.setAttribute("aria-invalid", "true");
      if (error.id) input.setAttribute("aria-describedby", error.id);
    } else {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    }
    error.hidden = !kind;
  }

  /** The text is on its way: an empty field, ready for the next one. */
  function clear(form) {
    const input = inputOf(form);
    if (!input) return;
    input.value = "";
    resize(input);
    setError(form, null);
    input.focus();
  }

  function submit(form) {
    const send = form.querySelector("[data-chat-send]");
    form.requestSubmit(send?.type === "submit" ? send : undefined);
  }

  /** Did a finger last press here? Then Enter is the on-screen keyboard's line break. */
  function byTouch(form, touch) {
    form.classList.toggle("is-touch", touch);
    inputOf(form)?.setAttribute("enterkeyhint", touch ? "enter" : "send");
  }

  document.addEventListener("pointerdown", (event) => {
    const form = event.target.closest?.(COMPOSER);
    if (form) byTouch(form, globalThis.uiPointer.touch(event));
  });

  // Focus a tap brought from outside: the field's label, a Reply button.
  document.addEventListener("focusin", (event) => {
    const form = event.target.matches?.("[data-chat-input]") && event.target.form;
    if (form && form.matches(COMPOSER) && globalThis.uiPointer.touch(event)) byTouch(form, true);
  });

  /** The reader's message, cloned from the template the server rendered. */
  function echo(form, list, text) {
    const template = form.querySelector("template[data-chat-echo]");
    if (!template?.content || !list) return;
    const copy = template.content.cloneNode(true);
    const slot = copy.querySelector("[data-chat-text]");
    if (slot) slot.textContent = text;
    const typing = Array.from(list.children).find((child) => child.matches("[data-chat-typing]") && atEnd(child));
    list.insertBefore(copy, typing ?? null);
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" || event.shiftKey || event.altKey) return;
    // An IME's Enter confirms a composition; Safari reports it as keyCode
    // 229 with isComposing already false.
    if (event.isComposing || event.keyCode === 229) return;
    const input = event.target.closest?.("[data-chat-input]");
    const form = input?.form;
    if (!form?.matches(COMPOSER)) return;
    if (form.classList.contains("is-touch") && !event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    if (input.value.trim()) submit(form);
  });

  document.addEventListener("input", (event) => {
    const input = event.target;
    if (!input?.matches?.("[data-chat-input]")) return;
    resize(input);
    if (input.form) setError(input.form, null);
  });

  // Capture phase: ahead of the runtime's own submit listener (and
  // busy.js), so a send that must not go to them never reaches them.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.(COMPOSER)) return;
    const input = inputOf(form);
    if (!input) return;
    const text = input.value;
    const stop = () => {
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    if (!text.trim()) {
      stop();
      setError(form, "empty");
      input.focus();
      return;
    }
    const list = listOf(form);
    const local = form.getAttribute("data-chat-mode") === "event";
    const runtime = !local && Boolean(form.getAttribute("data-action") && globalThis.rapid);
    // The runtime drops a second request for a target still in flight:
    // hold this one (the text stays in the field) until the first lands.
    if (runtime && list?.getAttribute("aria-busy") === "true") {
      stop();
      queued.add(form);
      return;
    }
    const send = new CustomEvent("chat:send", { bubbles: true, cancelable: true, detail: { text, list } });
    if (!form.dispatchEvent(send) || local) {
      stop();
      echo(form, list, text);
      clear(form);
      return;
    }
    tried.set(form, text);
  }, true);

  // Bubble phase: the runtime's listener has run. If it took the submit
  // it has read the fields, so the field can be emptied at once.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.(COMPOSER) || !tried.has(form)) return;
    if (event.defaultPrevented && form.getAttribute("data-action") && globalThis.rapid) clear(form);
    else tried.delete(form); // the browser posts it: the page is leaving
  });

  document.addEventListener("rapid:swapped", (event) => {
    for (const form of composersOf(event.target)) {
      if (tried.has(form)) {
        // Not emptied yet (this script ran before the runtime's): do it now.
        if (inputOf(form)?.value === tried.get(form)) clear(form);
        tried.delete(form);
      }
      if (queued.has(form)) {
        queued.delete(form);
        if (inputOf(form)?.value.trim()) submit(form);
      }
    }
  });

  document.addEventListener("rapid:error", (event) => {
    for (const form of composersOf(event.target)) {
      queued.delete(form);
      if (!tried.has(form)) continue;
      const text = tried.get(form);
      tried.delete(form);
      const input = inputOf(form);
      if (!input) continue;
      // Put the text back, ahead of anything typed since.
      if (input.value !== text) input.value = input.value ? `${text}\n${input.value}` : text;
      resize(input);
      setError(form, "error");
      input.focus();
    }
  });

  /* ------------------------------------------------------------ init */
  globalThis.uiInit(LIST, setup);
  globalThis.uiInit("[data-chat-input]", resize);
  // The kit's own line answers an empty Send, not the browser's bubble.
  globalThis.uiInit(COMPOSER, (form) => {
    form.noValidate = true;
  });
})();
