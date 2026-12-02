/*
 * LiveFeed: `[data-live-feed]` takes new items from rAPId's live bridge.
 *
 * The bridge dispatches `rapid:push` on document with
 * `detail: { channel, data }` for every channel it was asked for; each
 * feed whose `data-live-feed-channel` matches takes the push. The feed
 * asks for its channel through `uiLive.connect()` (shared/js/live.js →
 * `window.rapid.live.connect`), and never opens a socket itself.
 *
 * A push becomes an item in one of two ways, and neither writes push data
 * into the page as markup:
 *  - `data-live-feed-action`: `window.rapid.swap(url, list, { swap })`
 *    fetches a fragment the server renders. `{key}` in the URL is that key
 *    of the data, URL-encoded; a push that lacks one is skipped. The
 *    runtime keeps one request per target and a newer GET aborts the one
 *    in flight, so pushes are fetched one after another, never at once.
 *  - `template[data-live-feed-template]`: its first element is cloned and
 *    filled by `uiLive.fill()` (textContent, plus datetime / alt / http(s)
 *    href and src). Used when there is no action, or no runtime.
 *
 * `data-live-feed-mode="manual"`, or the reader being scrolled away from
 * the edge items arrive at, collects pushes behind `[data-live-feed-show]`
 * ("Show N new") instead; once something waits, later pushes queue behind
 * it so the order holds. The button reveals them, scrolls the first into
 * view and moves focus to it. A feed that appends inside its own scroll
 * box follows its end while the reader is there. `data-live-feed-max`
 * drops the oldest items.
 * `live-feed:push` (cancelable) and `live-feed:add` bubble from the root.
 */
(() => {
  const ROOT = "[data-live-feed]";
  // How far past the arrival edge the reader may be and still count as "there".
  const EDGE = 48;
  const states = new WeakMap();

  function stateOf(root) {
    let st = states.get(root);
    if (!st) {
      st = { pending: [], chain: Promise.resolve() };
      states.set(root, st);
    }
    return st;
  }

  const listOf = (root) => root.querySelector("[data-live-feed-list]");
  const prepends = (root) => root.getAttribute("data-live-feed-insert") !== "append";
  // The words the template rendered on the root; the English is only for
  // hand-written markup that left them out.
  const LABELS = {
    show: ["data-label-show", "Show {n} new"],
    pending: ["data-label-pending", "New items waiting: {n}"],
  };
  const label = (root, name, n) =>
    (root.getAttribute(LABELS[name][0]) || LABELS[name][1]).replace("{n}", () => String(n));

  function maxOf(root) {
    const n = Number(root.getAttribute("data-live-feed-max"));
    return n > 0 ? Math.floor(n) : 0;
  }

  /** The nearest box that scrolls the list vertically, or null for the page. */
  function scroller(list) {
    for (let el = list; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
      const overflow = getComputedStyle(el).overflowY;
      if ((overflow === "auto" || overflow === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
    }
    return null;
  }

  /** Has the reader scrolled past the edge new items arrive at? */
  function away(root) {
    const list = listOf(root);
    if (!list) return false;
    const box = scroller(list);
    // The list scrolls inside itself: its own offset says where the reader is.
    if (box === list) {
      return prepends(root) ? list.scrollTop > EDGE : list.scrollHeight - list.clientHeight - list.scrollTop > EDGE;
    }
    // The page's own view starts under a sticky header (html's
    // scroll-padding-top, from the --scroll-padding-top token).
    const view = box
      ? box.getBoundingClientRect()
      : { top: parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0, bottom: innerHeight };
    const rect = list.getBoundingClientRect();
    return prepends(root) ? rect.top < view.top - EDGE : rect.bottom > view.bottom + EDGE;
  }

  function focusItem(item) {
    if (!item) return;
    if (!item.hasAttribute("tabindex")) item.setAttribute("tabindex", "-1");
    item.focus({ preventScroll: true });
  }

  function syncEmpty(root) {
    const list = listOf(root);
    const empty = root.querySelector("[data-live-feed-empty]");
    if (list && empty) empty.hidden = list.children.length > 0;
  }

  function trim(root) {
    const list = listOf(root);
    const max = maxOf(root);
    if (!list || !max) return;
    while (list.children.length > max) {
      const old = prepends(root) ? list.lastElementChild : list.firstElementChild;
      // Focus never falls to <body> with the item it was in.
      if (old.contains(document.activeElement)) {
        focusItem(prepends(root) ? old.previousElementSibling : old.nextElementSibling);
      }
      old.remove();
    }
  }

  function build(root, data) {
    const template = root.querySelector("template[data-live-feed-template]");
    const first = template && template.content ? template.content.firstElementChild : null;
    if (!first) return null;
    const node = first.cloneNode(true);
    globalThis.uiLive?.fill(node, data);
    node.setAttribute("data-live-feed-new", "");
    return node;
  }

  /** The action URL with each `{key}` filled from the push, or null when one is missing. */
  function expand(action, data) {
    let complete = true;
    const url = action.replace(/\{([A-Za-z0-9_-]+)\}/g, (_, key) => {
      const value = globalThis.uiLive ? globalThis.uiLive.value(data, key) : null;
      if (value === null) {
        complete = false;
        return "";
      }
      return encodeURIComponent(value);
    });
    return complete ? url : null;
  }

  function landed(root, added, reveal) {
    if (!root.isConnected) return;
    const list = listOf(root);
    trim(root);
    syncEmpty(root);
    const here = added.filter((node) => node.isConnected);
    if (!here.length) return;
    if (reveal) {
      // The first new item in reading order: the top one of a prepended batch.
      const first = prepends(root) ? list.firstElementChild : here[0];
      focusItem(first);
      first.scrollIntoView({ block: "nearest", behavior: globalThis.uiMotion?.reduced() ? "auto" : "smooth" });
    } else if (!prepends(root)) {
      // A log read at its end stays at its end, inside its own scroll box
      // (the page itself is never scrolled for the reader).
      const box = scroller(list);
      if (box === list) list.scrollTop = list.scrollHeight;
      else if (box) {
        const below = list.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
        if (below > 0) box.scrollTop += below;
      }
    }
    root.dispatchEvent(new CustomEvent("live-feed:add", { bubbles: true, detail: { count: here.length } }));
  }

  function insert(root, batch, reveal) {
    const list = listOf(root);
    if (!list || !batch.length) return;
    const st = stateOf(root);
    const action = root.getAttribute("data-live-feed-action");
    const mode = prepends(root) ? "prepend" : "append";
    if (action && globalThis.rapid && typeof globalThis.rapid.swap === "function") {
      st.chain = st.chain.then(async () => {
        const added = [];
        for (const data of batch) {
          const url = expand(action, data);
          if (!url || !list.isConnected) continue;
          const before = new Set(list.children);
          let swapped = false;
          try {
            swapped = await globalThis.rapid.swap(url, list, { swap: mode });
          } catch {
            swapped = false;
          }
          if (!swapped) continue;
          for (const child of list.children) {
            if (before.has(child)) continue;
            child.setAttribute("data-live-feed-new", "");
            added.push(child);
          }
        }
        landed(root, added, reveal);
      });
      return;
    }
    const added = [];
    for (const data of batch) {
      const node = build(root, data);
      if (!node) continue;
      if (mode === "prepend") list.prepend(node);
      else list.append(node);
      added.push(node);
    }
    landed(root, added, reveal);
  }

  function showPending(root) {
    const button = root.querySelector("[data-live-feed-show]");
    if (!button) return;
    const n = stateOf(root).pending.length;
    const count = button.querySelector("[data-live-feed-count]") || button;
    count.textContent = label(root, "show", n);
    globalThis.uiMotion?.cancelExit(button);
    button.hidden = false;
    globalThis.uiLive?.announce(label(root, "pending", n));
  }

  function receive(root, channel, data) {
    const taken = root.dispatchEvent(
      new CustomEvent("live-feed:push", { bubbles: true, cancelable: true, detail: { channel, data } }),
    );
    if (!taken) return;
    const st = stateOf(root);
    if (root.getAttribute("data-live-feed-mode") === "manual" || st.pending.length || away(root)) {
      st.pending.push(data);
      const max = maxOf(root);
      if (max && st.pending.length > max) st.pending.splice(0, st.pending.length - max);
      showPending(root);
      return;
    }
    insert(root, [data], false);
  }

  document.addEventListener("rapid:push", (event) => {
    const detail = event.detail;
    if (!detail || typeof detail.channel !== "string") return;
    document.querySelectorAll(ROOT).forEach((root) => {
      if (root.getAttribute("data-live-feed-channel") === detail.channel) receive(root, detail.channel, detail.data);
    });
  });

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-live-feed-show]");
    const root = button && button.closest(ROOT);
    if (!root) return;
    insert(root, stateOf(root).pending.splice(0), true);
    // Fetched items land later: until then focus waits on the list, not on
    // a button that is about to be hidden.
    if (document.activeElement === button) focusItem(listOf(root));
    const hide = () => {
      button.hidden = true;
    };
    if (globalThis.uiMotion) globalThis.uiMotion.exit(button, hide);
    else hide();
  });

  function init(scope) {
    const roots = [...(scope.querySelectorAll?.(ROOT) ?? [])];
    if (scope.matches?.(ROOT)) roots.push(scope);
    for (const root of roots) {
      globalThis.uiLive?.connect(root.getAttribute("data-live-feed-channel"));
      globalThis.uiLive?.announcer();
      syncEmpty(root);
    }
  }

  document.addEventListener("rapid:swapped", (event) => init(event.target));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init(document));
  else init(document);
})();
