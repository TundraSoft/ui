/*
 * Client-side validation for form[data-validate] (Form({ validate })).
 * Native first: the rules are the browser's own constraint attributes
 * (required, type, minlength, maxlength, pattern, min, max, step) plus
 * two the browser has no attribute for — data-match="#other" (a confirm
 * field) and a password strength floor (password.js sets a custom
 * validity). The browser's bubble is replaced (novalidate) by the same
 * message rendered inline in the field's error slot — the markup
 * FormField renders for a server error, so both look alike.
 *
 * Timing: a field is checked when it loses focus for the first time,
 * then on every keystroke while it shows an error; on submit every field
 * is checked, the submit is stopped before the rAPId runtime sees it
 * (capture phase — the runtime's own listener is registered first), and
 * the first invalid field gets focus. Messages: data-msg-<rule> on the
 * control (Input({ messages })), else data-msg, else the browser's
 * localized text. A server-rendered error is left alone until the user
 * edits that field. Without JS: native validation, unchanged. The one
 * message with no browser text, a confirm field that differs, is the
 * control's data-msg-match, else the form's data-label-mismatch
 * (Form({ labels })), else English for hand-written markup.
 *
 * Composite controls: data-validate-skip keeps a part out of the checks
 * (one error slot has one owner — the TimePicker's minutes segment, a
 * Select's or Dropdown's search box), and focus moving inside a
 * [data-validate-group] is not a blur.
 *
 * Proxies: a hidden control with data-validate-proxy="#visible" (a
 * Select's native <select>, behind its button) is checked like any other
 * but reported on that visible element — aria-invalid, describedby, focus
 * — with the error slot beside the control's own field; its blur is focus
 * leaving its [data-validate-group]. In a plain form (no data-validate)
 * the browser would find the hidden control invalid, fail to focus it and
 * block the submit with no message at all, so its `invalid` event is
 * taken over here and reported the same way.
 *
 * Async checks: a control with data-validate-action is, on blur and once
 * the native rules pass, POSTed (`name=value`, urlencoded, CSRF header
 * from the same <body data-*> the runtime reads) to that route; a
 * non-empty text reply is shown as the field's error and pinned with
 * setCustomValidity until the value changes. `aria-busy` marks the
 * pending state; a newer check aborts an older one.
 *
 * Guard: form[data-guard] (Form({ guard })) asks before the page is left
 * once any field changed, until the form submits (validly) or resets; a
 * swapped submit that fails (`rapid:error`) marks it unsaved again.
 *
 * Save bar: form.form--savebar (Form({ saveBar })) shows its bar while
 * `data-dirty` (CSS), announces it once, and keeps it up with Save loading
 * while a swapped submit's request runs (`data-saving`).
 *
 * Reset: a form reset (a reset button, form.reset(), a Modal with
 * resetOnClose) clears the touched marks, the messages and aria-invalid.
 */
(() => {
  const CONTROLS = "input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=reset]), textarea, select";
  // validity flag → data-msg suffix
  const RULES = [
    ["valueMissing", "required"],
    ["typeMismatch", "type"],
    ["badInput", "type"],
    ["patternMismatch", "pattern"],
    ["tooShort", "min-length"],
    ["tooLong", "max-length"],
    ["rangeUnderflow", "min"],
    ["rangeOverflow", "max"],
    ["stepMismatch", "step"],
  ];

  const formOf = (el) => el.closest?.("form[data-validate]");
  /** The visible element a hidden control reports on, if it has one. */
  const proxyOf = (control) => {
    const sel = control.getAttribute?.("data-validate-proxy");
    return globalThis.uiFind(sel);
  };
  const shown = (el) => el.type === "checkbox" || el.type === "radio" || el.offsetParent !== null;
  const visible = (control) => shown(proxyOf(control) ?? control);
  /**
   * An open combobox list or calendar: a press on an option (or a day)
   * blurs the field before the pick lands — where buttons take no focus on
   * a click, focus goes to nothing first.
   */
  const picking = (el, to) =>
    !to &&
    !!(el.closest?.(".combobox--open") || el.closest?.("[data-validate-group]")?.querySelector(".combobox--open") ||
      el.closest?.("[data-datepicker]")?.querySelector(".datepicker__panel:not([hidden])"));

  /** Apply the rules the browser cannot express, then read the outcome. */
  function message(control) {
    const match = control.getAttribute("data-match");
    if (match) {
      const other = document.querySelector(match);
      const differs = other && control.value !== "" && control.value !== other.value;
      control.setCustomValidity(
        differs
          ? control.getAttribute("data-msg-match") || control.form?.getAttribute("data-label-mismatch") ||
            "Does not match"
          : "",
      );
    }
    const v = control.validity;
    if (v.valid) return "";
    if (v.customError) return control.validationMessage;
    for (const [flag, rule] of RULES) {
      if (v[flag]) {
        return control.getAttribute(`data-msg-${rule}`) || control.getAttribute("data-msg") ||
          control.validationMessage;
      }
    }
    return control.validationMessage;
  }

  const errorId = (control) => (control.id ? `${control.id}-error` : "");

  function render(control, text) {
    // A proxied control's error sits in its own field; the state goes on the stand-in.
    const target = proxyOf(control) ?? control;
    const field = control.closest(".form-field") ?? control.closest("[data-combobox]:not(.select__ui)") ??
      control.parentElement;
    const base = target.classList[0] || "input";
    let error = field.querySelector(":scope > .form-field__error");
    const help = field.querySelector(":scope > .form-field__help");
    if (text) {
      if (!error) {
        error = document.createElement("p");
        error.className = "form-field__error";
        error.setAttribute("role", "alert");
        if (errorId(control)) error.id = errorId(control);
        (help ?? field).insertAdjacentElement(help ? "beforebegin" : "beforeend", error);
      }
      error.textContent = text;
      if (help) help.hidden = true;
      target.setAttribute("aria-invalid", "true");
      target.classList.add(`${base}--invalid`);
      target.closest("[data-combobox]")?.classList.add("combobox--invalid");
      const ids = (target.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      if (error.id && !ids.includes(error.id)) target.setAttribute("aria-describedby", [...ids, error.id].join(" "));
      control.dataset.validated = "invalid";
    } else {
      error?.remove();
      if (help) help.hidden = false;
      target.removeAttribute("aria-invalid");
      if (target !== control) control.removeAttribute("aria-invalid");
      target.classList.remove(`${base}--invalid`);
      target.closest("[data-combobox]")?.classList.remove("combobox--invalid");
      target.closest(".select--invalid")?.classList.remove("select--invalid"); // a server-rendered error, now edited
      const ids = (target.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) =>
        id && id !== errorId(control)
      );
      if (ids.length) target.setAttribute("aria-describedby", ids.join(" "));
      else target.removeAttribute("aria-describedby");
      control.dataset.validated = "valid";
    }
  }

  const check = (control) => {
    if (!visible(control) || control.disabled || control.hasAttribute("data-validate-skip")) return true;
    const text = message(control);
    render(control, text);
    return !text;
  };

  // Focus moving between a control's parts, or (Safari, which focuses no
  // clicked button) to nowhere because one of its own buttons was pressed.
  const staying = (group, event) =>
    group.contains(event.relatedTarget) || (!event.relatedTarget && !!globalThis.uiPointer?.pressedIn(group));

  // First blur marks the field; from then on it is live.
  document.addEventListener("focusout", (event) => {
    const control = event.target;
    if (!control?.matches?.(CONTROLS) || !formOf(control)) return;
    // Moving between the parts of one control (a time picker's segments
    // and slot list) is not leaving it; the control reports its own blur.
    const group = control.closest("[data-validate-group]");
    if (group && staying(group, event)) return;
    if (picking(control, event.relatedTarget)) return;
    control.dataset.touched = "";
    check(control);
  });

  // A proxied control blurs when focus leaves its group (a Select: the
  // button, its search box, its list).
  document.addEventListener("focusout", (event) => {
    const group = event.target.closest?.("[data-validate-group]");
    if (!group || staying(group, event) || !formOf(group)) return;
    if (picking(event.target, event.relatedTarget)) return;
    group.querySelectorAll("[data-validate-proxy]").forEach((control) => {
      control.dataset.touched = "";
      check(control);
    });
  });

  // A plain form: the browser's own check reaches a hidden control it cannot
  // focus or point at. Take that report over (the submit stays blocked).
  document.addEventListener("invalid", (event) => {
    const control = event.target;
    const proxy = proxyOf(control);
    // A plain form (the browser reports): its first refused field shakes.
    if (!proxy && !formOf(control)) {
      const first = Array.from(control.form?.elements ?? []).find((el) => el.willValidate && !el.validity.valid);
      if (first === control) globalThis.uiMotion?.shake(control);
      return;
    }
    if (!proxy || formOf(control)) return;
    event.preventDefault();
    control.dataset.touched = "";
    render(control, message(control));
    // Focus it when it is the form's first problem; a later native field
    // that is also invalid is left to the browser (it focuses the first
    // report it was not stopped from making).
    const first = Array.from(control.form?.elements ?? []).find((el) => el.willValidate && !el.validity.valid);
    if (first === control) {
      proxy.scrollIntoView({ block: "center" });
      proxy.focus();
      globalThis.uiMotion?.shake(proxy);
    }
  }, true);

  document.addEventListener("input", (event) => {
    const control = event.target;
    if (!control?.matches?.(CONTROLS)) return;
    const form = formOf(control);
    if (!form) return;
    // A server-rendered error is left until the user edits the field —
    // which is now.
    if (
      control.dataset.touched !== undefined || control.dataset.validated ||
      control.getAttribute("aria-invalid") === "true"
    ) {
      control.dataset.touched = "";
      check(control);
    }
    // A confirm field re-checks when the field it matches changes.
    if (control.id) {
      form.querySelectorAll(`[data-match="#${CSS.escape(control.id)}"]`).forEach((other) => {
        if (other.dataset.touched !== undefined) check(other);
      });
    }
  });
  document.addEventListener("change", (event) => {
    const control = event.target;
    if (!control?.matches?.(CONTROLS) || control.dataset.touched === undefined) return;
    // A proxied control reported in a plain form clears the same way.
    if (formOf(control) || (proxyOf(control) && control.dataset.validated)) check(control);
  });

  /* -------------------------------------------- async validation */
  const inflight = new WeakMap();
  const cookie = (name) => {
    const m = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : undefined;
  };
  async function remoteCheck(control) {
    const url = control.getAttribute("data-validate-action");
    if (!url || !control.value || !control.validity.valid) return;
    inflight.get(control)?.abort();
    const controller = new AbortController();
    inflight.set(control, controller);
    control.setAttribute("aria-busy", "true");
    const cfg = document.body?.dataset ?? {};
    // The swap header makes rAPId answer with the fragment alone, not the page.
    const headers = { "content-type": "application/x-www-form-urlencoded", [cfg.swapHeader || "rapid-swap"]: "1" };
    const token = cookie(cfg.csrfCookie || "csrf");
    if (token) headers[cfg.csrfHeader || "x-csrf-token"] = token;
    const value = control.value;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers,
        body: new URLSearchParams({ [control.name || "value"]: value }).toString(),
        signal: controller.signal,
        credentials: "same-origin",
      });
      // The reply is an HTML fragment (a template's output): take its text.
      const raw = res.ok ? await res.text() : "";
      const text = new DOMParser().parseFromString(raw, "text/html").body.textContent.trim();
      if (control.value !== value) return; // stale
      control.setCustomValidity(text);
      control.dataset.remoteValue = value;
      render(control, text);
    } catch {
      // network / aborted: say nothing, the server decides on submit
    } finally {
      if (inflight.get(control) === controller) {
        inflight.delete(control);
        control.removeAttribute("aria-busy");
      }
    }
  }
  document.addEventListener("focusout", (event) => {
    const control = event.target;
    if (control?.matches?.("[data-validate-action]") && formOf(control)) remoteCheck(control);
  });
  document.addEventListener("input", (event) => {
    const control = event.target;
    if (
      control?.matches?.("[data-validate-action]") && control.dataset.remoteValue !== undefined &&
      control.value !== control.dataset.remoteValue
    ) {
      delete control.dataset.remoteValue;
      control.setCustomValidity("");
      if (control.dataset.touched !== undefined) check(control);
    }
  });

  /* ------------------------------------------------------- reset */
  // A reset takes the validator's state with it: touched marks, messages
  // and aria-invalid (the validator's, or a server-rendered one — the
  // values it spoke about are gone), and an answer a validateAction
  // pinned. A control's own custom validity (a time picker's "required",
  // a password's strength) is its script's to recompute, not cleared here.
  document.addEventListener("reset", (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    // Once the browser has put the fields back.
    setTimeout(() => {
      if (event.defaultPrevented) return;
      // Both the form's own controls (some join it by their `form`
      // attribute) and every control inside it (a Select's search box
      // belongs to no form, yet a submit marks it too).
      for (const control of new Set([...form.elements, ...form.querySelectorAll(CONTROLS)])) {
        if (!control.matches?.(CONTROLS)) continue;
        inflight.get(control)?.abort();
        if (control.dataset.remoteValue !== undefined) {
          delete control.dataset.remoteValue;
          control.setCustomValidity("");
        }
        const marked = control.dataset.touched !== undefined || control.dataset.validated ||
          (proxyOf(control) ?? control).getAttribute("aria-invalid") === "true";
        delete control.dataset.touched;
        if (marked) render(control, "");
        delete control.dataset.validated;
      }
    }, 0);
  });

  /* ------------------------------------------------------- guard */
  const dirtyForms = () => document.querySelectorAll("form[data-guard][data-dirty]");
  // An edit the person made: a trusted event, or one a script fired while
  // the page holds the person's activation (a Select pick, a stepper or a
  // picker re-fires `input` / `change` on the native field). Setup code
  // announcing a value on load does not count, and neither do the events
  // a form's own reset sets off in the scripts that follow it. A browser
  // without navigator.userActivation counts every event, as before.
  const resetAt = new WeakMap();
  const byPerson = (event, form) => {
    if (event.isTrusted) return true;
    if (performance.now() - (resetAt.get(form) ?? -Infinity) < 250) return false;
    const activation = navigator.userActivation;
    return activation ? activation.isActive : true;
  };
  for (const type of ["input", "change"]) {
    document.addEventListener(type, (event) => {
      const form = event.target?.closest?.("form[data-guard]");
      // A box that belongs to no form (a Select's or Dropdown's search,
      // `form="<id>-search-scope"`) is looking, not editing.
      if (!form || event.target.form === null) return;
      if (byPerson(event, form)) markDirty(form);
    });
  }
  document.addEventListener("reset", (event) => {
    if (!event.target?.matches?.("form[data-guard]")) return;
    resetAt.set(event.target, performance.now());
    delete event.target.dataset.dirty;
    syncUnload();
  });

  // The beforeunload listener is there only while something is unsaved:
  // a page that has one is kept out of the back/forward cache (Firefox,
  // Safari), so a page that merely could guard a form must not.
  const onUnload = (event) => {
    if (!dirtyForms().length) return;
    event.preventDefault();
    event.returnValue = "";
  };
  let unloadArmed = false;
  function syncUnload() {
    const need = dirtyForms().length > 0;
    if (need === unloadArmed) return;
    unloadArmed = need;
    if (need) addEventListener("beforeunload", onUnload);
    else removeEventListener("beforeunload", onUnload);
  }
  function markDirty(form) {
    form.dataset.dirty = "";
    if (!unloadArmed) syncUnload();
  }
  // A form the server rendered unsaved (Form({ guard, error })).
  globalThis.uiInit("form[data-guard][data-dirty]", syncUnload);
  // A form something else marked unsaved — a Repeater adding, removing or
  // moving a row, an app's own script — arms the prompt as well.
  new MutationObserver(syncUnload).observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeFilter: ["data-dirty"],
  });

  // Capture phase: runs before the rAPId runtime's (bubbling) submit
  // listener, so an invalid form never leaves the page.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-validate]")) return;
    // A submit button that opts out (`formnovalidate`: Cancel, Save draft,
    // a Dropzone row's Remove) is not validated, as in a native form.
    if (event.submitter?.formNoValidate) return;
    let first = null;
    for (const control of form.querySelectorAll(CONTROLS)) {
      control.dataset.touched = "";
      if (!check(control) && !first) first = control;
    }
    if (!first) {
      saving(form); // a valid submit leaves nothing unsaved — unless it fails
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const focusable = proxyOf(first) ?? first;
    focusable.scrollIntoView({ block: "center" });
    focusable.focus();
    // The refused field shakes once, so the "no" is felt where the eye is.
    globalThis.uiMotion?.shake(focusable);
  }, true);
  // A guarded form that submits natively (no data-validate) is not unsaved either.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form?.matches?.("form[data-guard]:not([data-validate])")) saving(form);
  }, true);

  // A submit clears the mark at once, so a reply that redirects (rAPId's
  // redirect header, a native post) leaves without asking. A swapped
  // submit that fails leaves the form on the page with its edits unsaved:
  // `rapid:error` on the region it targets puts the mark back. (A refusal
  // the server renders comes back as a form with `data-dirty` on it.)
  const inFlight = new Map();
  function saving(form) {
    if (!form.matches("form[data-guard]")) return;
    const had = form.hasAttribute("data-dirty");
    delete form.dataset.dirty;
    syncUnload();
    if (!had || !form.matches("[data-action]")) return;
    const sel = form.getAttribute("data-target");
    const target = sel ? globalThis.uiFind(sel) : form;
    if (!target) return;
    inFlight.set(form, target);
    // The runtime starts its request in this same task (`rapid:request` on
    // the target), or sends nothing: a submit the app cancelled, or one it
    // drops because a POST to the same target is still in flight. Then the
    // edits were never sent and are still unsaved. (No runtime: the submit
    // is a real navigation, and the mark must stay off.)
    if (!globalThis.rapid) return;
    let started = false;
    const seen = (event) => {
      if (event.target === target) started = true;
    };
    document.addEventListener("rapid:request", seen, true);
    setTimeout(() => {
      document.removeEventListener("rapid:request", seen, true);
      if (started) return;
      inFlight.delete(form);
      if (form.isConnected) markDirty(form);
    }, 0);
  }
  document.addEventListener("rapid:error", (event) => {
    for (const [form, target] of inFlight) {
      if (target !== event.target) continue;
      inFlight.delete(form);
      if (form.isConnected) markDirty(form);
    }
  });
  document.addEventListener("rapid:swapped", () => {
    if (unloadArmed) syncUnload(); // an unsaved form the swap took away
    for (const [form, target] of inFlight) {
      if (!form.isConnected || !target.isConnected || target.getAttribute("aria-busy") !== "true") {
        inFlight.delete(form);
      }
    }
  });

  /* ----------------------------------------------------- save bar */
  // Form({ saveBar }): CSS shows the bar off `data-dirty` / `data-saving`.
  // The script announces it once when it appears (a polite live region,
  // emptied again so a reading cursor does not meet the words twice), and
  // keeps it up, Save loading, while a swapped submit's request runs.
  const announced = new WeakMap();
  function announce(form) {
    const live = form.querySelector(":scope > [data-form-savebar] [data-form-savebar-live]");
    if (!live) return;
    const dirty = form.hasAttribute("data-dirty");
    if (dirty === (announced.get(form) ?? false)) return;
    announced.set(form, dirty);
    if (!dirty) return;
    live.textContent = form.querySelector(":scope > [data-form-savebar] .form-savebar__text")?.textContent ?? "";
    setTimeout(() => (live.textContent = ""), 1500);
  }
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.target.matches?.("form.form--savebar")) announce(record.target);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["data-dirty"] });
  globalThis.uiInit("form.form--savebar[data-dirty]", announce);

  // Capture phase, after the validation listener above (a refused submit
  // never gets here) and before the runtime's bubbling listener starts the
  // request. uiRequests calls `start` only once that request really left,
  // so a page without the runtime (a native post) never shows a loading
  // Save.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form.form--savebar[data-action]") || event.defaultPrevented) return;
    const save = form.querySelector(":scope > [data-form-savebar] [data-form-savebar-save]");
    const watch = globalThis.uiRequests?.watch(event.submitter ?? save ?? form, form);
    if (!watch || !save) return;
    watch.start = () => {
      form.dataset.saving = "";
      save.classList.add("btn--loading");
      save.setAttribute("aria-busy", "true");
    };
    watch.done = () => {
      delete form.dataset.saving;
      save.classList.remove("btn--loading");
      save.removeAttribute("aria-busy");
    };
  }, true);

  globalThis.uiInit("form[data-validate]", (form) => form.setAttribute("novalidate", ""));
})();
