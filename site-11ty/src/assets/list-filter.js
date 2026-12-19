// pattern: imperative shell
// Sources: filter the list by its text. Without JavaScript the box stays hidden and every item shows
import { countText, isMatch } from "./list-core.js";

(() => {
  const box = document.querySelector(".list-filter");
  if (!box) return;
  const input = box.querySelector("input");
  const count = box.querySelector(".list-filter-n");
  const sections = [...document.querySelectorAll("main section.box")];
  const items = sections.flatMap((s) => [...s.querySelectorAll("li")]);
  box.hidden = false;
  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer); // the count is announced once typing pauses, not on every key
    timer = setTimeout(() => {
      const q = input.value;
      for (const li of items) li.hidden = !isMatch(li.textContent, q);
      // a section with no matches goes, and so does one with no list (the Portland archive note)
      for (const s of sections) {
        s.hidden = q.trim() !== "" && !s.querySelector("li:not([hidden])");
        // its "On this page" link goes with it
        const link = document.querySelector(`.side-top a[href="#${s.getAttribute("aria-labelledby")}"]`);
        if (link) link.parentElement.hidden = s.hidden;
      }
      count.textContent = countText(items.filter((li) => !li.hidden).length, items.length, q.trim() !== "");
    }, 250);
  });
})();
