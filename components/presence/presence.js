/*
 * Presence: `[data-presence]` keeps a stack of avatars current from
 * rAPId's live bridge. The bridge dispatches `rapid:push` on document with
 * `detail: { channel, data }`; a stack whose `data-presence-channel`
 * matches reads `data` as one of
 *   { presence: [{ id, name, avatar?, initials? }, …] }   the whole list
 *   { join: { id, name, avatar?, initials? } }            one arrives / is updated
 *   { leave: "<id>" }  or  { leave: { id } }              one goes
 * and ignores anything else. It asks for its channel through
 * `uiLive.connect()` (→ `window.rapid.live.connect`) and never opens a
 * socket.
 *
 * A new avatar is a clone of `template[data-presence-template]`, filled
 * with `textContent` and plain attributes: the name (title, hidden text),
 * the initials, and a picture only when `avatar` is an http(s) URL. The
 * first `data-presence-max` people show; the rest fold into
 * `[data-presence-more]` ("+N", with their names). Joins and leaves are
 * announced politely (`data-label-joined` / `data-label-left`) unless the
 * root carries `data-presence-quiet`. `presence:change`
 * (`detail: { count }`) bubbles from the root after every change.
 */
(() => {
  const ROOT = "[data-presence]";

  const stackOf = (root) => root.querySelector("[data-presence-stack]");
  const moreOf = (root) => root.querySelector("[data-presence-more]");
  const idOf = (node) => node.getAttribute("data-presence-user");
  const nameOf = (node) => node.getAttribute("title") || "";

  /** Everyone here, in order — not the "+N", not someone on the way out. */
  function members(root) {
    const stack = stackOf(root);
    if (!stack) return [];
    return [...stack.children].filter((el) =>
      el.hasAttribute("data-presence-user") && !el.hasAttribute("data-presence-leaving")
    );
  }

  // The words the template rendered on the root; the English is only for
  // hand-written markup that left them out.
  const LABELS = {
    count: ["data-label-count", "{n} people here"],
    one: ["data-label-one", "1 person here"],
    none: ["data-label-none", "Nobody else is here"],
    more: ["data-label-more", "and {n} more"],
    joined: ["data-label-joined", "{name} joined"],
    left: ["data-label-left", "{name} left"],
  };

  /** A label with `{n}` / `{name}` filled in (never as a replacement pattern). */
  function label(root, name, values) {
    let text = root.getAttribute(LABELS[name][0]) || LABELS[name][1];
    for (const key in values) text = text.replace("{" + key + "}", () => String(values[key]));
    return text;
  }

  function maxOf(root) {
    const n = Number(root.getAttribute("data-presence-max"));
    return n >= 1 ? Math.floor(n) : 5;
  }

  /** "Ada Lovelace" → "AL", as presence.ts renders it. */
  function initials(name) {
    const words = name.trim().split(/\s+/).filter(Boolean);
    if (!words.length) return "?";
    const first = [...words[0]][0] || "";
    const last = words.length > 1 ? [...words[words.length - 1]][0] || "" : "";
    return (first + last).toUpperCase();
  }

  /** A usable person from a push, or null. */
  function person(input) {
    if (!input || typeof input !== "object") return null;
    const id = typeof input.id === "string" || typeof input.id === "number" ? String(input.id) : "";
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!id || !name) return null;
    return {
      id,
      name,
      avatar: globalThis.uiLive ? globalThis.uiLive.safeUrl(input.avatar) : null,
      initials: typeof input.initials === "string" && input.initials.trim()
        ? [...input.initials.trim()].slice(0, 3).join("")
        : initials(name),
    };
  }

  function build(root, user) {
    const template = root.querySelector("template[data-presence-template]");
    const first = template && template.content ? template.content.firstElementChild : null;
    if (!first) return null;
    const node = first.cloneNode(true);
    node.setAttribute("data-presence-user", user.id);
    node.setAttribute("title", user.name);
    const img = node.querySelector("[data-presence-img]");
    const letters = node.querySelector("[data-presence-initials]");
    const name = node.querySelector("[data-presence-name]");
    if (img && user.avatar) {
      img.setAttribute("src", user.avatar);
      img.setAttribute("alt", user.name);
      img.hidden = false;
      letters?.remove();
      name?.remove();
    } else {
      img?.remove();
      if (letters) letters.textContent = user.initials;
      if (name) name.textContent = user.name;
    }
    return node;
  }

  function same(node, user) {
    const img = node.querySelector("img");
    return nameOf(node) === user.name && (img ? img.src : null) === user.avatar;
  }

  /** Apply the cap, the "+N", the summary and the empty state. */
  function layout(root) {
    const stack = stackOf(root);
    if (!stack) return;
    const max = maxOf(root);
    const list = members(root);
    const rest = list.slice(max);
    list.forEach((node, index) => {
      node.hidden = index >= max;
    });
    const more = moreOf(root);
    if (more) {
      const names = rest.map(nameOf).join(", ");
      more.hidden = rest.length === 0;
      const count = more.querySelector("[data-presence-more-count]");
      if (count) count.textContent = "+" + rest.length;
      const text = more.querySelector("[data-presence-more-label]");
      if (text) text.textContent = label(root, "more", { n: rest.length }) + (names ? ": " + names : "");
      if (names) more.setAttribute("title", names);
      else more.removeAttribute("title");
      if (more.nextElementSibling) stack.append(more);
    }
    stack.hidden = list.length === 0;
    const summary = root.querySelector("[data-presence-count]");
    if (summary) {
      summary.textContent = list.length === 0
        ? label(root, "none", {})
        : list.length === 1
        ? label(root, "one", {})
        : label(root, "count", { n: list.length });
    }
    const none = root.querySelector("[data-presence-none]");
    if (none) none.hidden = list.length > 0;
  }

  /** "added", "updated", or null when nothing changed. */
  function join(root, user) {
    const stack = stackOf(root);
    if (!stack) return null;
    const existing = members(root).find((node) => idOf(node) === user.id);
    if (existing) {
      if (same(existing, user)) return null;
      const next = build(root, user);
      if (!next) return null;
      next.hidden = existing.hidden;
      existing.replaceWith(next);
      return "updated";
    }
    const node = build(root, user);
    if (!node) return null;
    node.setAttribute("data-presence-new", "");
    const more = moreOf(root);
    stack.insertBefore(node, more && more.parentNode === stack ? more : null);
    return "added";
  }

  /** The name of whoever left, or null when that id was not here. */
  function leave(root, id) {
    const node = members(root).find((el) => idOf(el) === id);
    if (!node) return null;
    node.setAttribute("data-presence-leaving", "");
    const gone = () => node.remove();
    if (!node.hidden && globalThis.uiMotion) globalThis.uiMotion.exit(node, gone);
    else gone();
    return nameOf(node);
  }

  function apply(root, data) {
    let changed = false;
    const said = [];
    if (Array.isArray(data.presence)) {
      const keep = new Set();
      const next = data.presence.map(person).filter((user) => {
        if (!user || keep.has(user.id)) return false;
        keep.add(user.id);
        return true;
      });
      for (const node of members(root)) {
        if (!keep.has(idOf(node)) && leave(root, idOf(node)) !== null) changed = true;
      }
      for (const user of next) if (join(root, user)) changed = true;
      // The list's order, when it is not already the page's.
      const order = members(root).map(idOf);
      if (next.some((user, index) => order[index] !== user.id)) {
        const stack = stackOf(root);
        const more = moreOf(root);
        for (const user of next) {
          const node = members(root).find((el) => idOf(el) === user.id);
          if (node) stack.insertBefore(node, more && more.parentNode === stack ? more : null);
        }
        changed = true;
      }
    } else {
      const who = person(data.join);
      const result = who ? join(root, who) : null;
      if (result) changed = true;
      if (result === "added") said.push(label(root, "joined", { name: who.name }));
      const raw = data.leave !== null && typeof data.leave === "object" ? data.leave.id : data.leave;
      if (typeof raw === "string" || typeof raw === "number") {
        const name = leave(root, String(raw));
        if (name !== null) {
          changed = true;
          said.push(label(root, "left", { name }));
        }
      }
    }
    if (!changed) return;
    layout(root);
    if (said.length && !root.hasAttribute("data-presence-quiet")) globalThis.uiLive?.announce(said.join(". "));
    root.dispatchEvent(
      new CustomEvent("presence:change", { bubbles: true, detail: { count: members(root).length } }),
    );
  }

  document.addEventListener("rapid:push", (event) => {
    const detail = event.detail;
    if (!detail || typeof detail.channel !== "string") return;
    const data = detail.data;
    if (!data || typeof data !== "object") return;
    document.querySelectorAll(ROOT).forEach((root) => {
      if (root.getAttribute("data-presence-channel") === detail.channel) apply(root, data);
    });
  });

  function init(scope) {
    const roots = [...(scope.querySelectorAll?.(ROOT) ?? [])];
    if (scope.matches?.(ROOT)) roots.push(scope);
    for (const root of roots) {
      globalThis.uiLive?.connect(root.getAttribute("data-presence-channel"));
      globalThis.uiLive?.announcer();
      layout(root);
    }
  }

  document.addEventListener("rapid:swapped", (event) => init(event.target));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => init(document));
  else init(document);
})();
