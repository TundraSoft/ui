/*
 * Client-side validation for form[data-validate] (Form({ validate })).
 * Native first: the rules are the browser's own constraint attributes
 * (required, type, minlength, maxlength, pattern, min, max, step) plus
 * two the browser has no attribute for — data-match="#other" (a confirm
 * field) and a password strength floor (input.js sets a custom
 * validity). The browser's bubble is replaced (novalidate) by the same
 * message rendered inline in the field's error slot — the markup
 * FormField renders for a server error, so both look alike.
 *
 * Timing: a field is checked when it loses focus for the first time,
 * then on every keystroke while it shows an error; on submit every field
 * is checked, the submit is stopped before the rAPId runtime sees it
 * (capture phase — the runtime's own listener is registered first), and
 * the first invalid field gets focus (every closed `<details>` around it,
 * a Collapsible's or an Accordion's row included, opens first, and the tab
 * whose panel holds it is selected; so for a link of the error summary:
 * shared/js/details.js). Messages:
 * data-msg-<rule> on the control (Input({ messages })), else data-msg, else
 * the browser's localized text. A server-rendered error is left alone until the user
 * edits that field. A press outside the field blurs it first: a message
 * that came or went at once would move the button being pressed from under
 * the pointer and lose the click, so while a pointer is down the check
 * waits for the press to end. Without JS: native validation, unchanged. The one
 * message with no browser text, a confirm field that differs, is the
 * control's data-msg-match, else the form's data-label-mismatch
 * (Form({ labels })), else English for hand-written markup.
 *
 * Composite controls: data-validate-skip keeps a part out of the checks
 * (the TimePicker's minutes part, a Select's or Dropdown's search
 * box), and focus moving inside a [data-validate-group] is not a blur.
 * A control whose script knows when it was left fires `validate:check` on
 * itself: that is its blur, with no edit announced.
 * With `detail.message` it shows that text instead (a save that failed):
 * the field stays valid, and its next check clears the message.
 * One error slot has one owner (`data-for`, the id the error is reported
 * on): the parts of a composite field (an email local part and its
 * domain Select) never clear each other's message, and the help text
 * comes back only once no error is left in the field. Outside a
 * FormField (or a [data-validate-field] root such as an Otp) the slot is
 * placed after the control's outermost kit wrapper, never inside its
 * frame. A slot written on submit is an alert; one written on blur or
 * while typing is polite, and its text is rewritten only when it changes.
 *
 * Proxies: a hidden control with data-validate-proxy="#visible" (a
 * Select's native <select>, behind its button) is checked like any other
 * but reported on that visible element — aria-invalid, describedby, focus
 * — with the error slot beside the control's own field; its blur is focus
 * leaving its [data-validate-group]. While the stand-in is hidden and the
 * control itself shows (the html Editor's HTML view), the control reports on
 * itself, in the same error slot. In a plain form (no data-validate)
 * the browser would find the hidden control invalid, fail to focus it and
 * block the submit with no message at all, so its `invalid` event is
 * taken over here and reported the same way.
 *
 * Async checks: a control with data-validate-action is, on blur and once
 * the native rules pass, POSTed (`name=value`, urlencoded, CSRF header
 * from the same <body data-*> the runtime reads) to that route; a
 * non-empty text reply is shown as the field's error and pinned with
 * setCustomValidity until the value changes. `aria-busy` marks the
 * pending state (input.css draws a bar along the field's edge); a newer
 * check aborts an older one. An empty reply is a pass: with
 * `data-msg-valid` ("Available") that word shows as `.form-field__valid`
 * until the value changes.
 *
 * Error summary: a `[data-form-errors]` banner (FormErrorAlert) names each
 * field by the label it carries; an item whose label the server did not
 * know (`data-field`, the field name) takes the label of that control in
 * the form, and its link points at the control (or the stand-in it
 * reports on). A click on a link focuses that control. A banner that
 * arrives after the page loaded (a swapped reply) takes focus.
 *
 * Guard: form[data-guard] (Form({ guard })) asks before the page is left
 * once any field changed, until the form submits (validly) or resets; a
 * swapped submit that fails (`rapid:error`) marks it unsaved again. An
 * Editor's autosave (`editor:saved`) clears the mark when that editor's text
 * is the only thing changed since the form was last clean; a change in any
 * other field, or a mark something else set, stays.
 *
 * Save bar: form.form--savebar (Form({ saveBar })) shows its bar while
 * `data-dirty` (CSS), announces it once, and keeps it up with Save loading
 * while a swapped submit's request runs (`data-saving`). Its Cancel link
 * (`[data-form-savebar-cancel]`) clears the unsaved mark before it is
 * followed, so leaving through it does not ask.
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

  // Shared scripts load before every component script (scripts/build-js.ts),
  // so these helpers are always there.
  const { uiFind, uiMotion, uiPicker, uiInit, uiNet, uiRequests, uiLive, uiFocus, uiUnsaved, uiDetails } = globalThis;
  const formOf = (el) => el.closest?.("form[data-validate]");
  /** The element a control names as its stand-in, shown or not. */
  const standIn = (control) => uiFind(control.getAttribute?.("data-validate-proxy"));
  /** The visible element a hidden control reports on, if it has one. */
  const proxyOf = (control) => {
    const el = standIn(control);
    return el && (shown(el) || !shown(control)) ? el : null;
  };
  /** The first control of the form the browser would refuse. */
  const firstInvalid = (control) =>
    Array.from(control.form?.elements ?? []).find((el) => el.willValidate && !el.validity.valid);
  // A field in a closed <details> or a tab not selected counts as shown: it
  // has no box there, and would go out unchecked.
  const shown = (el) =>
    el.type === "checkbox" || el.type === "radio" || el.offsetParent !== null || uiDetails.waits(el);
  const visible = (control) => shown(proxyOf(control) ?? control);
  /**
   * An open combobox list or calendar: a press on an option (or a day)
   * blurs the field before the pick lands — where buttons take no focus on
   * a click, focus goes to nothing first.
   */
  const picking = (el, to) =>
    !to &&
    !!(el.closest?.(".combobox.is-open") || el.closest?.("[data-validate-group]")?.querySelector(".combobox.is-open") ||
      el.closest?.("[data-datepicker]")?.querySelector(".datepicker__panel:not([hidden])"));

  /** Take the person to a field, out of any closed `<details>` around it. */
  function goTo(el) {
    uiDetails.reveal(el);
    el.scrollIntoView({ block: "center" });
    el.focus();
  }

  /** Apply the rules the browser cannot express, then read the outcome. */
  function message(control) {
    const match = control.getAttribute("data-match");
    if (match) {
      const other = uiFind(match);
      const differs = other && control.value !== "" && control.value !== other.value;
      control.setCustomValidity(
        differs
          ? control.getAttribute("data-msg-match") || control.form?.getAttribute("data-label-mismatch") ||
            "Does not match."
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

  /**
   * The key an error slot is owned by: the id of the element the error is
   * reported on (a proxied control's stand-in), else the control's own id
   * or name. FormField's server-rendered error is `<id>-error`.
   */
  // A radio set is one answer: its radios share one slot, keyed by the name
  // (each checks itself on submit; the pick that answers clears them all).
  // A group of checkboxes that counts them (min, max) is one answer too,
  // the group's: the box that speaks for it (choice.js) reports as the group.
  const groupOf = (control) =>
    control.hasAttribute("data-choice-reports") ? control.closest("[data-choice-min], [data-choice-max]") : null;
  const keyOf = (control) =>
    (control.type === "radio" && control.name) || groupOf(control)?.id || (standIn(control) ?? control).id ||
    control.id || control.name || "";
  const errorId = (control) => (keyOf(control) ? `${keyOf(control)}-error` : "");

  // The kit's wrappers around a control: outside a FormField the error goes
  // after the outermost one, never inside its frame (a flex row, a
  // positioned password field).
  const OUTER =
    ".input-group, .password, .input-clear, .input-expand, .number-input, .select, .combobox, .editor, .dropzone, .file-input, .datepicker, .monthpicker, .timepicker, .datetimepicker, .color-picker, .slider, .otp";
  function outerOf(control) {
    let outer = control;
    for (let el = control.parentElement?.closest(OUTER); el; el = el.parentElement?.closest(OUTER)) outer = el;
    return outer;
  }

  /** The field a control reports into: its FormField, a self-contained field root, else none. */
  // A Choice outside a FormField is its own field: the message goes under its label.
  const fieldOf = (control) =>
    control.closest(".form-field, [data-validate-field]") ?? control.closest("[data-combobox]:not(.select__ui)") ??
      groupOf(control) ?? control.closest(".choice");

  /** The control a field's server-rendered error (no data-for) speaks about: its first reporting control. */
  const primary = (field) =>
    Array.from(field.querySelectorAll(CONTROLS)).find((c) => !c.hasAttribute("data-validate-skip"));

  /**
   * One error slot has one owner, so the parts of a composite field (an
   * email local part and its domain Select, a number and its country code)
   * never clear each other's message: a slot the validator wrote carries
   * `data-for`; a server-rendered one belongs to the control its id names,
   * else to the field's first control.
   */
  function owns(slot, control, field) {
    const key = keyOf(control);
    if (slot.dataset.for !== undefined) return slot.dataset.for === key;
    if (key && slot.id === `${key}-error`) return true;
    if (control.id && slot.id === `${control.id}-error`) return true;
    // `<id>-error` naming an element: the control it is, or the component
    // root that holds it (a date picker's).
    const named = slot.id.endsWith("-error") ? document.getElementById(slot.id.slice(0, -6)) : null;
    if (named) return named.contains(control);
    return !!field && primary(field) === control;
  }

  /** The invalid classes a template puts on a wrapper of the control that reports. */
  const FRAMES = ["select--invalid", "datepicker__field--invalid", "timepicker--invalid", "datetimepicker--invalid"];

  /** Where a control's error slots live: the field, else the parent of its outermost wrapper. */
  const hostOf = (control) => {
    const field = fieldOf(control);
    return { field, box: field ?? outerOf(control).parentElement };
  };
  const slotsIn = (box, cls) => Array.from(box?.querySelectorAll(`:scope > .${cls}`) ?? []);

  /** Help text shows only while no error does. */
  function syncHelp(box) {
    const help = box?.querySelector(":scope > .form-field__help");
    if (help) help.hidden = slotsIn(box, "form-field__error").length > 0;
  }

  /** A new message slot goes before the field's help, else at the end of
   * the field, else (no field) right after the control's outer wrapper. */
  function place(slot, control) {
    const field = fieldOf(control);
    const help = field?.querySelector(":scope > .form-field__help");
    if (!field) {
      outerOf(control).insertAdjacentElement("afterend", slot);
      return;
    }
    (help ?? field).insertAdjacentElement(help ? "beforebegin" : "beforeend", slot);
    // A lone Choice puts its label and message in one column only when it is
    // laid out as one with a hint.
    if (field.matches(".choice")) field.classList.add("choice--described");
  }

  function describe(target, add, remove) {
    const ids = (target.getAttribute("aria-describedby") || "").split(/\s+/).filter((id) => id && !remove.includes(id));
    for (const id of add) if (id && !ids.includes(id)) ids.push(id);
    if (ids.length) target.setAttribute("aria-describedby", ids.join(" "));
    else target.removeAttribute("aria-describedby");
  }

  /**
   * Show or clear a control's message. `urgent` (the submit pass) makes a
   * new slot an alert; a message that appears while typing or on blur is
   * polite, and the text is written only when it changes, so a screen
   * reader does not hear the same sentence on every keystroke.
   */
  function render(control, text, urgent = false) {
    // A proxied control's error sits in its own field; the state goes on the stand-in.
    const target = proxyOf(control) ?? control;
    const { field, box } = hostOf(control);
    if (!box) return;
    const base = target.classList[0] || "input";
    const mine = slotsIn(box, "form-field__error").filter((slot) => owns(slot, control, field));
    clearValid(control, box);
    if (text) {
      let error = mine[0];
      if (!error) {
        error = document.createElement("p");
        error.className = "form-field__error";
        error.dataset.for = keyOf(control);
        if (urgent) error.setAttribute("role", "alert");
        else error.setAttribute("aria-live", "polite");
        if (errorId(control) && !document.getElementById(errorId(control))) error.id = errorId(control);
        place(error, control);
      }
      if (error.textContent !== text) error.textContent = text;
      target.setAttribute("aria-invalid", "true");
      describe(target, [error.id], []);
    } else {
      const gone = mine.map((slot) => slot.id).filter(Boolean);
      mine.forEach((slot) => slot.remove());
      control.removeAttribute("aria-invalid");
      // A server-rendered error, now edited: the frames drawn around the control go with it.
      for (const frame of FRAMES) target.closest(`.${frame}`)?.classList.remove(frame);
      // The stand-in too, shown or not: the mark may date from the other view.
      for (const el of new Set([target, standIn(control) ?? target])) {
        el.removeAttribute("aria-invalid");
        el.classList.remove(`${base}--invalid`);
        describe(el, [], [...gone, errorId(control)]);
      }
    }
    target.classList.toggle(`${base}--invalid`, !!text);
    target.closest("[data-combobox]")?.classList.toggle("combobox--invalid", !!text);
    control.dataset.validated = text ? "invalid" : "valid";
    syncHelp(box);
  }

  /* A validateAction check that passed, with a word for it (data-msg-valid). */
  function clearValid(control, box) {
    const key = keyOf(control);
    slotsIn(box, "form-field__valid").filter((slot) => slot.dataset.for === key).forEach((slot) => {
      describe(proxyOf(control) ?? control, [], [slot.id]);
      slot.remove();
    });
  }
  function renderValid(control, text) {
    const { box } = hostOf(control);
    if (!box || !text) return;
    const slot = document.createElement("p");
    slot.className = "form-field__valid";
    slot.dataset.for = keyOf(control);
    slot.setAttribute("role", "status");
    if (keyOf(control)) slot.id = `${keyOf(control)}-valid`;
    slot.textContent = text;
    place(slot, control);
    describe(proxyOf(control) ?? control, [slot.id], []);
  }

  const check = (control, urgent = false) => {
    if (!visible(control) || control.hasAttribute("data-validate-skip")) return true;
    // Switched off, it asks for nothing: a message it still shows goes.
    const off = control.matches(":disabled");
    if (off && control.dataset.validated !== "invalid") return true;
    const text = off ? "" : message(control);
    render(control, text, urgent);
    return !text;
  };

  // Focus moving between a control's parts, or (Safari, which focuses no
  // clicked button) to nowhere because one of its own buttons was pressed.
  const staying = (group, event) => !uiPicker.left(group, event);

  // A press that takes focus out of a field ends on whatever it began on
  // only if nothing moves meanwhile: a check a press sets off runs once its
  // click is out (at once from the keyboard). A finger's focus change comes
  // after its pointerup, just before the click, hence the wait there.
  let pressing = 0; // the press now under way, 0 for none
  let presses = 0;
  const held = [];
  const settled = (run) => (pressing ? held.push(run) : run());
  const release = (wait) => {
    const press = pressing;
    if (press) {
      setTimeout(() => {
        if (press !== pressing) return;
        pressing = 0;
        held.splice(0).forEach((run) => run());
      }, wait);
    }
  };
  // Only the primary button: a right-click's pointerup goes to the menu it opens.
  document.addEventListener("pointerdown", (event) => {
    if (event.button === 0) pressing = ++presses;
  }, true);
  document.addEventListener("pointerup", (event) => release(event.pointerType === "touch" ? 350 : 0), true);
  document.addEventListener("pointercancel", () => release(0), true);
  document.addEventListener("click", () => release(0), true);
  // A press whose end this page never hears: a long press's menu, a switch to another window.
  document.addEventListener("contextmenu", () => release(0), true);
  addEventListener("blur", () => release(0));

  // Left because its dialog is closing (a press on × or Cancel), a field was
  // not filled in wrongly: no message to find there the next time it opens.
  const leave = (control) => {
    const first = control.dataset.touched === undefined;
    control.dataset.touched = "";
    settled(() => {
      const dialog = control.closest("dialog");
      if (!dialog || (dialog.open && !dialog.matches(".is-closing"))) return check(control);
      if (first) delete control.dataset.touched;
    });
  };

  // First blur marks the field; from then on it is live.
  document.addEventListener("focusout", (event) => {
    const control = event.target;
    if (!control?.matches?.(CONTROLS) || !formOf(control)) return;
    // Moving between the parts of one control (a time picker's parts
    // and slot list) is not leaving it; the control reports its own blur.
    const group = control.closest("[data-validate-group]");
    if (group && staying(group, event)) return;
    if (picking(control, event.relatedTarget)) return;
    leave(control);
  });

  // A proxied control blurs when focus leaves its group (a Select: the
  // button, its search box, its list), and so does the box that speaks for
  // a group of checkboxes, whichever of them had focus.
  document.addEventListener("focusout", (event) => {
    const group = event.target.closest?.("[data-validate-group]");
    if (!group || staying(group, event) || !formOf(group)) return;
    if (picking(event.target, event.relatedTarget)) return;
    group.querySelectorAll("[data-validate-proxy], [data-choice-reports]").forEach((control) => {
      leave(control);
    });
  });

  // A control that knows better when it was left (a TimePicker, whose parts
  // share one validity) asks for its check. Not a `change`: nothing was
  // edited, so a guarded form stays clean.
  document.addEventListener("validate:check", (event) => {
    const control = event.target;
    if (!control?.matches?.(CONTROLS)) return;
    // In a plain form only a stand-in's report, once made, is kept current.
    if (!formOf(control) && !(proxyOf(control) && control.dataset.validated)) return;
    control.dataset.touched = "";
    const text = event.detail?.message;
    // Reset or put back meanwhile: the message is about a value that is gone.
    settled(() => (text ? control.dataset.touched !== undefined && render(control, text) : check(control)));
  });

  // A plain form: the browser's own check reaches a hidden control it cannot
  // focus or point at. Take that report over (the submit stays blocked).
  document.addEventListener("invalid", (event) => {
    const control = event.target;
    const proxy = proxyOf(control);
    if (formOf(control)) return;
    // A plain form (the browser reports): its first refused field shakes.
    if (!proxy) {
      if (firstInvalid(control) === control) uiMotion.shake(control);
      return;
    }
    event.preventDefault();
    control.dataset.touched = "";
    render(control, message(control), true);
    // Focus it when it is the form's first problem; a later native field
    // that is also invalid is left to the browser (it focuses the first
    // report it was not stopped from making).
    if (firstInvalid(control) === control) {
      goTo(proxy);
      uiMotion.shake(proxy);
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
    if (formOf(control) || (proxyOf(control) && control.dataset.validated)) settled(() => check(control));
  });

  /* -------------------------------------------- async validation */
  const inflight = new WeakMap();
  async function remoteCheck(control) {
    const url = control.getAttribute("data-validate-action");
    if (!url || !control.value || !control.validity.valid) return;
    inflight.get(control)?.abort();
    const controller = new AbortController();
    inflight.set(control, controller);
    control.setAttribute("aria-busy", "true");
    const value = control.value;
    try {
      // uiNet sends the swap header: rAPId answers with the fragment alone, not the page.
      const res = await uiNet.post(url, new URLSearchParams({ [control.name || "value"]: value }).toString(), {
        signal: controller.signal,
      });
      // The reply is an HTML fragment (a template's output): take its text.
      const raw = res.ok ? await res.text() : "";
      const text = new DOMParser().parseFromString(raw, "text/html").body.textContent.trim();
      if (control.value !== value) return; // stale
      control.setCustomValidity(text);
      control.dataset.remoteValue = value;
      settled(() => {
        if (control.dataset.remoteValue !== value) return; // edited or reset meanwhile
        render(control, text);
        // An empty reply is a pass; `data-msg-valid` says so ("Available").
        if (!text && res.ok) renderValid(control, control.getAttribute("data-msg-valid"));
      });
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
    if (control?.matches?.("[data-validate-action]") && formOf(control)) settled(() => remoteCheck(control));
  });
  document.addEventListener("input", (event) => {
    const control = event.target;
    if (
      control?.matches?.("[data-validate-action]") && control.dataset.remoteValue !== undefined &&
      control.value !== control.dataset.remoteValue
    ) {
      delete control.dataset.remoteValue;
      control.setCustomValidity("");
      const { box } = hostOf(control);
      if (box) clearValid(control, box);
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
  // The fields changed since the form was last clean. A dirty form without
  // an entry was marked by something else too (the server, a Repeater, a
  // failed submit): only a submit or a reset cleans that one.
  const changed = new WeakMap();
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
      const field = event.target;
      if (!form || field.form === null) return;
      if (uiUnsaved.counts(event) && byPerson(event, form)) markDirty(form, field);
    });
  }
  // The save bar's Cancel link (saveBar: { cancelHref }) leaves the edits
  // behind on purpose: no "leave the page?" prompt on the way out.
  // (Capture: before anything that might stop the click on its way up.)
  document.addEventListener("click", (event) => {
    const form = event.target?.closest?.("[data-form-savebar-cancel]")?.closest("form[data-guard]");
    if (form) markClean(form);
  }, true);
  document.addEventListener("reset", (event) => {
    if (!event.target?.matches?.("form[data-guard]")) return;
    resetAt.set(event.target, performance.now());
    markClean(event.target);
  });

  // An autosave stored an editor's text: with nothing else changed the form
  // is saved. Not while its save bar holds focus: the button about to be
  // pressed would go; it is cleaned once focus leaves the bar.
  function stored(form) {
    if (!form.hasAttribute("data-dirty") || changed.get(form)?.size !== 0) return;
    if (form.querySelector(":scope > [data-form-savebar]")?.contains(document.activeElement)) return;
    markClean(form);
  }
  document.addEventListener("editor:saved", (event) => {
    const form = event.target.closest?.("form[data-guard]");
    if (form && uiUnsaved.stored(event, changed.get(form))) settled(() => stored(form));
  });
  document.addEventListener("focusout", (event) => {
    const form = event.target.closest?.("[data-form-savebar]")?.closest("form[data-guard]");
    if (form) setTimeout(() => settled(() => stored(form)), 0); // focus has landed by then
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
  /** `field` is what was edited; without one the form stays unsaved until it submits or resets. */
  function markDirty(form, field) {
    if (!form.hasAttribute("data-dirty")) {
      changed.set(form, new Set());
      form.dataset.dirty = "";
    }
    if (field) changed.get(form)?.add(field);
    else changed.delete(form);
    if (!unloadArmed) syncUnload();
  }
  function markClean(form) {
    changed.delete(form);
    delete form.dataset.dirty;
    syncUnload();
  }
  // A form the server rendered unsaved (Form({ guard, error })).
  uiInit("form[data-guard][data-dirty]", syncUnload);
  // A form something else marked unsaved — a Repeater adding, removing or
  // moving a row, an app's own script — arms the prompt as well. Written on
  // a form that was dirty already, the mark is not only the fields' any more.
  new MutationObserver((records) => {
    for (const { target, oldValue } of records) if (oldValue !== null) changed.delete(target);
    syncUnload();
  }).observe(document.documentElement, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["data-dirty"],
  });

  // Capture phase: runs before the rAPId runtime's (bubbling) submit
  // listener, so an invalid form never leaves the page.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form[data-validate]")) {
      // A guarded form that submits natively (no data-validate) is not unsaved either.
      if (form?.matches?.("form[data-guard]")) saving(form);
      return;
    }
    // A submit button that opts out (`formnovalidate`: Cancel, Save draft,
    // a Dropzone row's Remove) is not validated, as in a native form.
    if (event.submitter?.formNoValidate) {
      saving(form);
      return;
    }
    let first = null;
    for (const control of form.querySelectorAll(CONTROLS)) {
      control.dataset.touched = "";
      if (!check(control, true) && !first) first = control;
    }
    if (!first) {
      saving(form); // a valid submit leaves nothing unsaved — unless it fails
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    uiDetails.reveal(first); // before the stand-in is asked for: a closed row hides both
    const focusable = proxyOf(first) ?? first;
    goTo(focusable);
    // The refused field shakes once, so the "no" is felt where the eye is.
    uiMotion.shake(focusable);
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
    markClean(form);
    if (!had || !form.matches("[data-action]")) return;
    const sel = form.getAttribute("data-target");
    const target = sel ? uiFind(sel) : form;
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
  // The script announces it once when it appears, and keeps it up, Save
  // loading, while a swapped submit's request runs.
  const announced = new WeakMap();
  function announce(form) {
    const dirty = form.hasAttribute("data-dirty");
    if (dirty === (announced.get(form) ?? false)) return;
    announced.set(form, dirty);
    const text = dirty && form.querySelector(":scope > [data-form-savebar] .form-savebar__text")?.textContent;
    if (text) uiLive.announce(text);
  }
  new MutationObserver((records) => {
    for (const record of records) {
      if (record.target.matches?.("form.form--savebar")) announce(record.target);
    }
  }).observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ["data-dirty"] });
  uiInit("form.form--savebar[data-dirty]", announce);

  // Capture phase, after the validation listener above (a refused submit
  // never gets here) and before the runtime's bubbling listener starts the
  // request. uiRequests calls `start` only once that request really left,
  // so a page without the runtime (a native post) never shows a loading
  // Save.
  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (!form?.matches?.("form.form--savebar[data-action]") || event.defaultPrevented) return;
    const save = form.querySelector(":scope > [data-form-savebar] [data-form-savebar-save]");
    if (!save) return;
    const watch = uiRequests.watch(event.submitter ?? save, form);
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

  /* ------------------------------------------------ error summary */
  /** The element a field name stands for in a form, as a person reaches it. */
  function controlNamed(scope, name) {
    const found = scope?.querySelector?.(`[name="${CSS.escape(name)}"]`) ??
      document.getElementById(name);
    if (!found) return null;
    const surface = found.closest("[data-editor]")?.querySelector("[data-editor-surface]");
    const own = proxyOf(found) ?? surface;
    if (own && (shown(own) || !shown(found))) return own; // the HTML view shows the textarea itself
    // A name on a hidden input (a single Combobox's value, a picker's
    // ISO value): the summary links to the control a person uses instead.
    if (found.type === "hidden" || !shown(found)) {
      const root = found.closest("[data-validate-group], .combobox, .datepicker, .datetimepicker, .form-field");
      const stand = uiFocus.list(root).find((el) => el !== found);
      if (stand) return stand;
    }
    return found;
  }
  /** What a person sees as the field's name. */
  function labelOf(control) {
    const field = control.closest(".form-field, fieldset");
    const own = control.labels?.[0] ?? (control.id && document.querySelector(`label[for="${CSS.escape(control.id)}"]`));
    const label = own ?? field?.querySelector(":scope > .form-field__label, :scope > legend");
    let text = control.getAttribute("aria-label") ?? "";
    if (label) {
      // The label's words, without its required or optional marker.
      const copy = label.cloneNode(true);
      copy.querySelectorAll(".form-field__required, .form-field__optional, .sr-only").forEach((el) => el.remove());
      text = copy.textContent;
    }
    return text.replace(/\s+/g, " ").trim();
  }
  let loaded = document.readyState === "complete";
  addEventListener("load", () => (loaded = true), { once: true });
  uiInit("[data-form-errors]", (banner) => {
    const scope = banner.closest("form") ?? document;
    banner.querySelectorAll("[data-field]").forEach((item) => {
      const control = controlNamed(scope, item.getAttribute("data-field"));
      if (!control) return;
      const link = item.querySelector("a");
      if (link && control.id) link.setAttribute("href", `#${control.id}`);
      const name = item.querySelector(".form-errors__name");
      if (name && !name.textContent.trim()) {
        const text = labelOf(control);
        if (text) name.textContent = text;
      }
    });
    if (loaded) banner.focus({ preventScroll: false });
  });
  document.addEventListener("click", (event) => {
    const link = event.target.closest?.("[data-form-errors] a[href^='#']");
    if (!link) return;
    const banner = link.closest("[data-form-errors]");
    const item = link.closest("[data-field]");
    const scope = banner.closest("form") ?? document;
    const find = () =>
      (item && controlNamed(scope, item.getAttribute("data-field"))) ?? uiFind(link.getAttribute("href"));
    if (!find()) return;
    event.preventDefault();
    uiDetails.reveal(find());
    goTo(find()); // asked again: in a closed row a picker has no part that takes focus
  });

  uiInit("form[data-validate]", (form) => form.setAttribute("novalidate", ""));
})();
