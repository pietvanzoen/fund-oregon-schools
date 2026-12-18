// pattern: imperative shell
// What they've said: filter the quote cards by person. Without JavaScript the filter stays hidden and every quote shows
import { countText } from "./list-core.js";

(() => {
  const filter = document.querySelector(".quote-filter");
  if (!filter) return;
  const cards = [...document.querySelectorAll(".quote-card")];
  const count = filter.querySelector(".list-filter-n");
  filter.hidden = false;
  filter.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    for (const x of filter.querySelectorAll("button")) x.setAttribute("aria-pressed", x === b);
    const person = b.dataset.person;
    for (const c of cards) c.hidden = !!person && c.dataset.person !== person;
    count.textContent = countText(cards.filter((c) => !c.hidden).length, cards.length, !!person);
  });
})();
