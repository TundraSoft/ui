/*
 * Show a part of a form only while another control holds a value (or does not): the
 * card fields while "Card" is the payment method, an "Other" text box
 * while "Other" is picked, the schedule fields while a switch is on.
 *
 *   <div data-show-when="[name=pay]" data-show-value="card">…</div>
 *   <div data-show-when="#remind">…</div>
 *   <div data-show-unless="#same-address">…</div>
 *
 * `data-show-when` is a selector for the control(s) the panel follows,
 * looked up in the panel's form first, then in the document: an id, or a
 * radio group's `[name=…]`. `data-show-value` lists the values (separated
 * by spaces) that show the panel. `data-show-unless` is the mirror: the
 * panel shows while that control holds none of the values, or, without
 * `data-show-value`, holds nothing (a box that is not ticked). With both
 * attributes the panel shows while both agree; `data-show-value` then
 * belongs to `data-show-when`. What counts as the control's value:
 *
 * - radios: the checked one's value;
 * - checkboxes and switches: the value of each one that is checked;
 * - a select (a kit Select's native control fires `change` on a pick):
 *   its value, or every selected value of a multiple select;
 * - any other field: its text;
 * - a Combobox, a tag field: what is picked. Name it by its field name
 *   (`[name=team]`, its hidden inputs), not by its id, the box that is
 *   typed in;
 * - a Repeater: its number of rows, `[name=<name>-count]`.
 *
 * Without `data-show-value` a `data-show-when` panel shows while the
 * control holds anything at all: a checked box or switch, a checked radio,
 * a non-empty select or field.
 *
 * A panel that does not apply is `hidden`, and every control inside it is
 * disabled for as long as it is (`data-show-disabled` marks the ones this
 * script disabled, so a control disabled by the page stays disabled): a
 * hidden field is neither validated nor submitted. Panels are applied on
 * load, in markup that arrives later (a swap), on every `input` and
 * `change`, on `combobox:change` and `repeater:change` (every panel then: the
 * control one followed may be the token or the row that just went), and after
 * a form reset. A panel may follow a control inside another panel, before or
 * after it in the page: the panels are gone over again until none changes.
 * Nothing is announced: the panel appears next to the control
 * that was just changed. Without the script every panel shows.
 */
(() => {
  const WHEN = "data-show-when";
  const UNLESS = "data-show-unless";
  const PANEL = `:is([${WHEN}], [${UNLESS}])`;
  const CONTROL = "input, select, textarea, button";
  const MARK = "data-show-disabled";

  /** The controls one of a panel's attributes names: in its own form first, else anywhere. */
  function controlsOf(panel, attribute) {
    const selector = panel.getAttribute(attribute);
    if (!selector) return [];
    try {
      const form = panel.closest("form");
      const near = form ? [...form.querySelectorAll(selector)] : [];
      return near.length ? near : [...document.querySelectorAll(selector)];
    } catch {
      return []; // not a selector
    }
  }

  /** What the controls hold now: a list of values (empty = nothing). */
  function valuesOf(controls) {
    const out = [];
    for (const c of controls) {
      if (c.disabled && c.hasAttribute(MARK)) continue; // inside a panel that is itself shut
      if (c.type === "radio" || c.type === "checkbox") {
        if (c.checked) out.push(c.value || "on");
      } else if (c.tagName === "SELECT") {
        for (const o of c.selectedOptions) if (o.value) out.push(o.value);
      } else if (typeof c.value === "string" && c.value.trim()) out.push(c.value.trim());
    }
    return out;
  }

  function applies(panel) {
    const wanted = (panel.getAttribute("data-show-value") ?? "").split(/\s+/).filter(Boolean);
    const holds = (attribute, values) => {
      const held = valuesOf(controlsOf(panel, attribute));
      return values.length ? held.some((v) => values.includes(v)) : held.length > 0;
    };
    const when = panel.hasAttribute(WHEN);
    return (!when || holds(WHEN, wanted)) &&
      (!panel.hasAttribute(UNLESS) || !holds(UNLESS, when ? [] : wanted));
  }

  /** Disable what a shut panel holds; give back what this script took. Says whether a control changed. */
  function syncControls(root) {
    let changed = false;
    root.querySelectorAll(`${PANEL} :is(${CONTROL})`).forEach((c) => {
      const shut = !!c.closest(`${PANEL}[hidden]`);
      if (shut && !c.disabled) {
        c.disabled = true;
        c.setAttribute(MARK, "");
      } else if (!shut && c.hasAttribute(MARK)) {
        c.disabled = false;
        c.removeAttribute(MARK);
      } else return;
      changed = true;
      // A kit Select repaints its button from the native control.
      if (c.matches("select.select__native")) c.dispatchEvent(new Event("select:refresh", { bubbles: true }));
    });
    return changed;
  }

  /**
   * Every panel in `root`, outer ones first (a panel inside a shut one reads
   * its control as empty), again while a pass switched a control: a panel
   * already passed may follow it. Panels that follow each other in a ring
   * never settle, so there are at most as many passes as panels, and one.
   */
  function applyAll(root = document) {
    const panels = [...root.querySelectorAll(PANEL)];
    if (root.matches?.(PANEL)) panels.unshift(root);
    for (let pass = 0, again = true; again && pass <= panels.length; pass++) {
      again = false;
      for (const panel of panels) {
        panel.hidden = !applies(panel);
        if (syncControls(panel)) again = true;
      }
    }
  }

  const follows = (panel, target) => [WHEN, UNLESS].some((name) => controlsOf(panel, name).includes(target));
  for (const type of ["input", "change"]) {
    document.addEventListener(type, (event) => {
      const target = event.target;
      if (!target?.matches?.(CONTROL)) return;
      if ([...document.querySelectorAll(PANEL)].some((p) => follows(p, target))) applyAll();
    });
  }
  // Tokens and rows come and go with their inputs, so nothing here can tell
  // whose control it was: every panel is looked at again.
  for (const type of ["combobox:change", "repeater:change"]) document.addEventListener(type, () => applyAll());
  // After a reset, once the browser has put the values back, and the scripts
  // that wait for that too (uiReset) their tokens and rows.
  document.addEventListener("reset", (event) =>
    setTimeout(() => {
      setTimeout(() => {
        if (!event.defaultPrevented) applyAll();
      }, 0);
    }, 0));

  let pending = false;
  globalThis.uiInit(PANEL, () => {
    // One pass for everything that arrived together.
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      applyAll();
    });
  });
})();
