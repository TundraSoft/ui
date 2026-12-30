/*
 * CompareTable groups that fold (`collapsible`). [data-compare-group-toggle]
 * in a group's title shows and hides the rows of its <tbody>:
 * `data-collapsed` on the <tbody>, which CSS reads, and `aria-expanded` on
 * the button. Which plan a phone shows is not touched, and nothing is
 * stored. A table without the option has no use for this script.
 *
 * @event compare-table:group { group, collapsed }: on a group's <tbody> when
 *   it folds or unfolds; `group` counts the table's groups from 0
 */
(() => {
  document.addEventListener("click", (event) => {
    const toggle = event.target.closest?.("[data-compare-group-toggle]");
    const body = toggle?.closest(".compare-table__body");
    if (!body) return;
    // A press does not focus a button in Safari: focus in a row that goes
    // away moves to the title.
    if (body.contains(document.activeElement)) toggle.focus({ preventScroll: true });
    const collapsed = body.toggleAttribute("data-collapsed");
    toggle.setAttribute("aria-expanded", String(!collapsed));
    const group = [...body.parentElement.tBodies].indexOf(body);
    body.dispatchEvent(new CustomEvent("compare-table:group", { bubbles: true, detail: { group, collapsed } }));
  });
})();
