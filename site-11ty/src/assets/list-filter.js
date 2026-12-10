// Sources: filter the list by its text. Without JavaScript the box stays hidden and every item shows
(() => {
  const box = document.querySelector(".list-filter");
  if (!box) return;
  const input = box.querySelector("input");
  const count = box.querySelector(".list-filter-n");
  const sections = [...document.querySelectorAll("main section.box")].filter((s) => s.querySelector("li"));
  const items = sections.flatMap((s) => [...s.querySelectorAll("li")]);
  box.hidden = false;
  let timer;
  input.addEventListener("input", () => {
    clearTimeout(timer); // the count is announced once typing pauses, not on every key
    timer = setTimeout(() => {
      const q = input.value.trim().toLowerCase();
      let n = 0;
      for (const li of items) {
        li.hidden = q !== "" && !li.textContent.toLowerCase().includes(q);
        if (!li.hidden) n++;
      }
      for (const s of sections) s.hidden = !s.querySelector("li:not([hidden])");
      count.textContent = q ? `${n} of ${items.length} shown` : "";
    }, 250);
  });
})();
