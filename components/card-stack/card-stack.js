/*
 * CardStack ([data-card-stack]).
 *
 * Setup: the deck becomes one Tab stop (tabindex 0, named by the label and
 * the place, described by the key hint); every card below the top one is
 * `inert`, so focus and a screen reader reach only the card to decide.
 * Each live card gets its depth as --card-stack-depth (CSSOM): 0 on top,
 * then 1 and 2 fanned below; deeper ones are `is-buried` (hidden).
 *
 * The drag (top card only; buttons and fields inside never start one,
 * links may): a pointer that moves 5px becomes a drag when it moves more
 * sideways than down — otherwise it is left to the page, which keeps
 * scrolling (the deck is touch-action: pan-y). The card follows the
 * pointer (a little of the vertical movement too), turns with the
 * distance — at most 15° — and the KEEP (towards the line's end: right
 * on an LTR page, left on an RTL one) or SKIP stamp
 * fades in until a third of the card's width. Let go past that third, or
 * on a flick (faster than uiSwipe.FLICK over the last 100ms, towards the
 * side it is on), and the card flies off that side; short of it, it
 * springs back. A second pointer is ignored; the click a drag ends with
 * is swallowed (a link in the card stays put).
 *
 * The choice — a drag, a Skip/Keep button, or ←/→ on the focused deck —
 * first fires a cancelable `cardstack:choose` on the root
 * (`detail: { card, choice, element }`, card = the card's id); cancelled,
 * the card stays. Otherwise the card leaves and, when it holds a form
 * (CardStack({ action })), the matching submit button is clicked, so the
 * post — rAPId's `form[data-action]` swap, or a plain POST without the
 * runtime — is the same one a press of that button makes. The next card
 * rises; "Kept …. Card 2 of 5: …" is announced, and the place updates.
 * After the last card "All done" shows, with the stack's reset slot; a
 * `[data-card-stack-reset]` button in it brings every card back in the
 * browser.
 *
 * Motion: a drag's fly-off continues off the deck on the exit curve; a
 * button pressed with a pointer flies off from rest; a choice made from
 * the keyboard is not animated (the next card is simply there). Under
 * reduced motion a card does not turn, and a decided card fades where it
 * is instead of flying.
 */
(() => {
  /** +1 when the line runs left to right, -1 on an RTL page: the side a keep leaves by. */
  const fwd = (root) => (getComputedStyle(root).direction === "rtl" ? -1 : 1);
  const LOCK = 5;
  const MAX_TURN = 15;
  const SKIP = "button, input, select, textarea, label, [contenteditable], [role=button]";

  const reduced = () => globalThis.uiMotion?.reduced?.() ?? false;
  const word = (root, attr, fallback) => root.getAttribute(attr) ?? fallback;
  const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => (key in values ? values[key] : all));

  const cardsOf = (root) => [...root.querySelectorAll(".card-stack__card")];
  const live = (root) => cardsOf(root).filter((c) => !c.hidden && !c.classList.contains("is-gone"));
  const topOf = (root) => live(root)[0] || null;
  const deckOf = (root) => root.querySelector("[data-card-stack-deck]");

  function labelOf(card) {
    const own = card.getAttribute("data-card-stack-label");
    if (own) return own;
    const heading = card.querySelector(".card-stack__body :is(h1, h2, h3, h4, h5, h6, strong)");
    if (heading?.textContent.trim()) return heading.textContent.trim();
    const root = card.closest("[data-card-stack]");
    const all = cardsOf(root);
    return fill(word(root, "data-label-position", "Card {n} of {total}"), {
      n: String(all.indexOf(card) + 1),
      total: String(all.length),
    });
  }

  function positionText(root) {
    const all = cardsOf(root);
    const rest = live(root);
    if (!rest.length) return word(root, "data-label-done", "All done");
    return fill(word(root, "data-label-position", "Card {n} of {total}"), {
      n: String(all.length - rest.length + 1),
      total: String(all.length),
    });
  }

  function announce(root, text) {
    const status = root.querySelector("[data-card-stack-status]");
    if (!status) return;
    status.textContent = "";
    requestAnimationFrame(() => (status.textContent = text));
  }

  /** Depths, inertness, the place and the end state. */
  function layout(root) {
    const rest = live(root);
    rest.forEach((card, i) => {
      card.classList.add("is-placed");
      card.style.setProperty("--card-stack-depth", String(Math.min(i, 3)));
      card.classList.toggle("is-buried", i >= 3);
      card.inert = i > 0;
    });
    const done = root.querySelector("[data-card-stack-done]");
    if (done) done.hidden = rest.length > 0;
    root.classList.toggle("card-stack--done", !rest.length);
    const position = root.querySelector(".card-stack__position");
    if (position) position.textContent = positionText(root);
  }

  /** Back to rest from a drag. */
  function springBack(card) {
    card.classList.remove("is-dragging");
    for (
      const name of [
        "--card-stack-x",
        "--card-stack-y",
        "--card-stack-rotate",
        "--card-stack-keep",
        "--card-stack-skip",
      ]
    ) {
      card.style.removeProperty(name);
    }
  }

  /** The card leaves: flies off (`how` = "drag" | "pointer"), fades, or just goes ("key"). */
  function leave(root, card, dir, how) {
    const deck = deckOf(root);
    card.classList.remove("is-dragging");
    card.classList.add("is-gone");
    card.inert = true;
    const gone = () => {
      card.hidden = true;
      card.classList.remove("is-leaving", "is-fading");
    };
    if (how === "key") {
      deck?.classList.add("is-instant");
      gone();
      layout(root);
      requestAnimationFrame(() => requestAnimationFrame(() => deck?.classList.remove("is-instant")));
      return;
    }
    if (reduced()) {
      card.classList.add("is-fading");
      layout(root);
      card.addEventListener("animationend", gone, { once: true });
      setTimeout(gone, 400);
      return;
    }
    const width = card.offsetWidth || deck?.offsetWidth || 320;
    card.classList.add("is-leaving");
    card.style.setProperty("--card-stack-x", `${dir * width * 1.4}px`);
    card.style.setProperty("--card-stack-y", `${parseFloat(card.style.getPropertyValue("--card-stack-y")) || 0}px`);
    card.style.setProperty("--card-stack-rotate", `${dir * 20}deg`);
    card.style.setProperty(dir === fwd(root) ? "--card-stack-keep" : "--card-stack-skip", "1");
    layout(root);
    setTimeout(gone, 320);
  }

  /** The one way a card is decided. Returns false when the page cancelled it. */
  function choose(root, card, choice, how, pressed) {
    const event = new CustomEvent("cardstack:choose", {
      bubbles: true,
      cancelable: true,
      detail: { card: card.getAttribute("data-card-stack-card"), choice, element: card },
    });
    root.dispatchEvent(event);
    if (event.defaultPrevented) {
      springBack(card);
      return false;
    }
    const hadFocus = card.contains(document.activeElement);
    const name = labelOf(card);
    const button = card.querySelector(`[data-card-stack-choice="${choice}"]`);
    // The same post a press of the button makes — clicked while the card
    // is still live (an inert or hidden button would not submit).
    if (!pressed && button?.type === "submit" && button.form) {
      programmatic.add(button);
      button.click();
      programmatic.delete(button);
    }
    const go = () => {
      leave(root, card, choice === "keep" ? fwd(root) : -fwd(root), how);
      const next = topOf(root);
      const said = fill(
        word(
          root,
          choice === "keep" ? "data-label-kept" : "data-label-skipped",
          choice === "keep" ? "Kept {label}" : "Skipped {label}",
        ),
        { label: name },
      );
      announce(root, next ? `${said}. ${positionText(root)}: ${labelOf(next)}` : `${said}. ${positionText(root)}`);
      if (hadFocus) deckOf(root)?.focus({ preventScroll: true });
    };
    // A button the person pressed submits by itself once its click is
    // over; the card leaves right after, so nothing makes it inert first.
    if (pressed) setTimeout(go, 0);
    else go();
    return true;
  }

  const programmatic = new WeakSet();

  function setup(root) {
    const deck = deckOf(root);
    if (!deck) return;
    const id = root.id;
    deck.tabIndex = 0;
    deck.setAttribute("role", "group");
    if (id) {
      deck.setAttribute("aria-labelledby", `${id}-label ${id}-position`);
      deck.setAttribute("aria-describedby", `${id}-hint`);
    }
    layout(root);

    let drag = null;
    let swallow = false;

    deck.addEventListener("pointerdown", (event) => {
      if (drag || (event.pointerType === "mouse" && event.button !== 0)) return;
      const card = topOf(root);
      if (!card || !card.contains(event.target) || event.target.closest(SKIP)) return;
      drag = { card, id: event.pointerId, x0: event.clientX, y0: event.clientY, live: false, samples: [] };
      globalThis.uiSwipe?.track(drag.samples, event.clientX);
    });

    deck.addEventListener("pointermove", (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const dx = event.clientX - drag.x0;
      const dy = event.clientY - drag.y0;
      if (!drag.live) {
        if (Math.abs(dx) < LOCK && Math.abs(dy) < LOCK) return;
        if (Math.abs(dy) >= Math.abs(dx)) {
          drag = null;
          return;
        }
        drag.live = true;
        drag.card.classList.add("is-dragging");
        getSelection()?.removeAllRanges();
        try {
          deck.setPointerCapture(event.pointerId);
        } catch { /* the pointer is gone */ }
      }
      globalThis.uiSwipe?.track(drag.samples, event.clientX);
      const card = drag.card;
      const third = (card.offsetWidth || deck.offsetWidth) / 3;
      const progress = Math.min(1, Math.abs(dx) / third);
      card.style.setProperty("--card-stack-x", `${dx}px`);
      card.style.setProperty("--card-stack-y", `${dy * 0.15}px`);
      card.style.setProperty(
        "--card-stack-rotate",
        `${reduced() ? 0 : Math.max(-MAX_TURN, Math.min(MAX_TURN, dx * 0.06))}deg`,
      );
      const toward = dx * fwd(root);
      card.style.setProperty("--card-stack-keep", String(toward > 0 ? progress : 0));
      card.style.setProperty("--card-stack-skip", String(toward < 0 ? progress : 0));
      event.preventDefault();
    });

    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const d = drag;
      drag = null;
      if (!d.live) return;
      swallow = true;
      setTimeout(() => (swallow = false), 0);
      if (event.type === "pointercancel") return springBack(d.card);
      const dx = event.clientX - d.x0;
      const third = (d.card.offsetWidth || deck.offsetWidth) / 3;
      const swipe = globalThis.uiSwipe;
      const v = swipe ? swipe.speed(d.samples) : 0;
      const flick = swipe && Math.abs(v) > swipe.FLICK && Math.sign(v) === Math.sign(dx);
      if (Math.abs(dx) > third || flick) choose(root, d.card, dx * fwd(root) > 0 ? "keep" : "skip", "drag");
      else springBack(d.card);
    };
    deck.addEventListener("pointerup", release);
    deck.addEventListener("pointercancel", release);
    deck.addEventListener("click", (event) => {
      // The click a drag ends with — not the one it makes on the chosen button.
      if (!swallow || programmatic.has(event.target)) return;
      swallow = false;
      event.preventDefault();
      event.stopPropagation();
    }, true);
    deck.addEventListener("dragstart", (event) => {
      if (drag) event.preventDefault();
    });

    deck.addEventListener("keydown", (event) => {
      if (event.target !== deck || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const card = topOf(root);
      if (!card) return;
      event.preventDefault();
      // The arrow towards the line's end keeps (→ on an LTR page, ← on RTL).
      choose(root, card, (event.key === "ArrowRight") === (fwd(root) > 0) ? "keep" : "skip", "key");
    });

    root.addEventListener("click", (event) => {
      const button = event.target.closest?.("[data-card-stack-choice]");
      if (button && !programmatic.has(button)) {
        const card = button.closest(".card-stack__card");
        if (!card || card !== topOf(root)) return;
        // A click from the keyboard (or assistive technology) has no pointer behind it.
        const how = event.detail === 0 ? "key" : "pointer";
        if (!choose(root, card, button.getAttribute("data-card-stack-choice"), how, true)) event.preventDefault();
        return;
      }
      const reset = event.target.closest?.("[data-card-stack-reset]");
      if (!reset || reset.closest("[data-card-stack]") !== root) return;
      event.preventDefault();
      for (const card of cardsOf(root)) {
        card.hidden = false;
        card.classList.remove("is-gone", "is-leaving", "is-fading");
        springBack(card);
      }
      deck.classList.add("is-instant");
      layout(root);
      requestAnimationFrame(() => requestAnimationFrame(() => deck.classList.remove("is-instant")));
      announce(root, `${positionText(root)}: ${labelOf(topOf(root))}`);
      deck.focus({ preventScroll: true });
    });
  }

  globalThis.uiInit("[data-card-stack]", setup);
})();
