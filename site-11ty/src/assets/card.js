// pattern: mixed (needs refactoring): show(), place(), the print block
// One preview card for every [data-card] element: hover or focus shows it with a mouse,
// the first tap shows it on touch screens (the card's Open link or a second tap follows the link).
{
  const data = JSON.parse(document.getElementById("cards").textContent);
  const card = document.getElementById("card");
  const $ = (id) => document.getElementById(id);
  // Go by the input actually used, so touch laptops and phones in desktop mode behave too
  const touch = { matches: matchMedia("(hover: none)").matches };
  document.addEventListener(
    "pointerdown",
    (e) => {
      touch.matches = e.pointerType !== "mouse";
    },
    true,
  );
  let owner = null;
  const newTab = () =>
    Object.assign(document.createElement("span"), { className: "vh", textContent: " (opens in a new tab)" });
  let timer = null;

  function show(el) {
    const c = data[el.dataset.card];
    if (!c) return;
    clearTimeout(timer);
    owner = el;
    $("card-kind").textContent = c.kind;
    $("card-icon").setAttribute("href", `#i-${c.icon || "doc"}`);
    $("card-title").textContent = c.title;
    $("card-title").hidden = !c.title;
    const el_ = (tag, props, ...kids) => {
      const e = Object.assign(document.createElement(tag), props);
      e.append(...kids);
      return e;
    };
    const ext = (href, ...kids) => el_("a", { href, target: "_blank", rel: "noopener" }, ...kids, newTab());
    // Several pages of one document: one link per page
    const pageLinks = (pages) =>
      el_(
        "p",
        { className: "card-pages" },
        ...pages.flatMap((p, i) => [i ? ", " : "Open ", ext(p.url, `page ${p.page}`)]),
      );
    // A chip for several sources: each one listed, with its own link
    const items = (c.items || []).map((it) =>
      el_(
        "div",
        { className: "card-item" },
        el_("p", { className: "card-item-title" }, it.url ? ext(it.url, it.title) : it.title),
        ...it.lines.filter(Boolean).map((l) => el_("p", { textContent: l })),
        ...(it.pages ? [pageLinks(it.pages)] : []),
      ),
    );
    $("card-lines").replaceChildren(
      ...c.lines.map((l) => el_("p", { textContent: l })),
      ...(c.pages ? [pageLinks(c.pages)] : []),
      ...items,
    );
    const open = $("card-open");
    open.hidden = !c.url;
    if (c.url) {
      open.href = !c.external && el.tagName === "A" ? el.href : c.url; // the link's own href, already right for this page
      open.replaceChildren(c.external ? "Open document" : "Open page", ...(c.external ? [newTab()] : []));
      open.target = c.external ? "_blank" : "";
      open.rel = c.external ? "noopener" : "";
    }
    const also = $("card-also");
    also.hidden = !c.also;
    if (c.also) {
      also.href = c.also.url;
      also.replaceChildren(c.also.label, newTab());
      also.target = "_blank";
      also.rel = "noopener";
    }
    $("card-close").hidden = !touch.matches;
    card.hidden = false;
    el.setAttribute("aria-describedby", "card");
    place(el);
  }

  function place(el) {
    if (touch.matches || innerWidth < 600) {
      card.classList.add("sheet");
      card.style.left = card.style.top = "";
      return;
    }
    card.classList.remove("sheet");
    const r = el.getBoundingClientRect();
    const w = card.offsetWidth,
      h = card.offsetHeight;
    const left = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    const below = r.bottom + 8 + h < innerHeight;
    card.style.left = `${left + scrollX}px`;
    card.style.top = `${(below ? r.bottom + 8 : r.top - h - 8) + scrollY}px`;
  }

  function hide(now) {
    clearTimeout(timer);
    const go = () => {
      card.hidden = true;
      owner?.removeAttribute("aria-describedby");
      owner = null;
    };
    if (now) go();
    else timer = setTimeout(go, 250);
  }

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-card]");
    if (el?.tagName === "BUTTON" && e.detail === 0) {
      // Enter or Space on a chip for several sources: move into its card, where the links are
      show(el);
      card.querySelector("#card-lines a")?.focus();
      return;
    }
    if (el && (touch.matches || el.tagName === "BUTTON") && owner !== el) {
      e.preventDefault();
      show(el);
      return;
    }
    if (!el && !card.contains(e.target)) hide(true);
  });
  document.addEventListener("mouseover", (e) => {
    if (touch.matches) return;
    const el = e.target.closest("[data-card]");
    if (el) {
      clearTimeout(timer);
      timer = setTimeout(() => show(el), 300);
    } else if (card.contains(e.target)) clearTimeout(timer);
  });
  document.addEventListener("mouseout", (e) => {
    if (!touch.matches && (e.target.closest("[data-card]") || card.contains(e.target))) hide();
  });
  document.addEventListener("focusin", (e) => {
    const el = e.target.closest("[data-card]");
    if (el && !touch.matches)
      show(el); // a tap focuses before its click; the click decides
    else if (!el && !card.contains(e.target)) hide(true);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") touch.matches = false;
    // Tabbing off either end of the card goes back to its chip, not to the end of the page
    if (e.key === "Tab" && card.contains(document.activeElement)) {
      const stops = [...card.querySelectorAll("a, button")].filter((x) => x.offsetParent);
      if (document.activeElement === stops[e.shiftKey ? 0 : stops.length - 1]) {
        e.preventDefault();
        const o = owner;
        hide(true);
        o?.focus();
      }
    }
    if (e.key === "Escape" && !card.hidden) {
      const o = owner;
      hide(true);
      o?.focus();
    }
  });
  $("card-close").addEventListener("click", () => hide(true));
}

// Print: number the citation chips and list their sources at the end, since chips are icons a reader can't open on paper
{
  const data = JSON.parse(document.getElementById("cards").textContent);
  const nums = new Map();
  const list = [];
  for (const el of document.querySelectorAll("main .cite")) {
    const c = data[el.dataset.card];
    if (!c) continue;
    if (!nums.has(c)) nums.set(c, list.push(c));
    el.append(Object.assign(document.createElement("span"), { className: "cite-num", textContent: nums.get(c) }));
  }
  const entry = (li, c) => {
    li.append(Object.assign(document.createElement("strong"), { textContent: c.title || c.kind }));
    const line = c.lines?.find(Boolean);
    if (line) li.append(` · ${line}`);
    const url = c.url || c.pages?.[0]?.url;
    if (url)
      li.append(
        Object.assign(document.createElement("span"), {
          className: "u",
          textContent: new URL(url, location.href).href,
        }),
      );
  };
  if (list.length) {
    const ol = document.createElement("ol");
    for (const c of list) {
      const li = document.createElement("li");
      if (c.items) {
        const ul = document.createElement("ul");
        for (const it of c.items) entry(ul.appendChild(document.createElement("li")), it);
        li.append("Several sources:", ul);
      } else entry(li, c);
      ol.append(li);
    }
    const notes = Object.assign(document.createElement("section"), { className: "print-notes" });
    notes.append(Object.assign(document.createElement("h2"), { textContent: "Sources cited on this page" }), ol);
    (document.querySelector("main article") || document.querySelector("main")).append(notes);
  }
  const src = Object.assign(document.createElement("p"), {
    className: "print-src",
    textContent: `Printed from ${location.href}`,
  });
  document.querySelector(".foot .wrap")?.prepend(src);
  // Chart notes (and a worked example's reference table) print open; the reader's own open or closed state comes back after
  let closed = [];
  addEventListener("beforeprint", () => {
    closed = [...document.querySelectorAll("details.viz-fns:not([open])")];
    for (const d of closed) d.open = true;
  });
  addEventListener("afterprint", () => {
    for (const d of closed) d.open = false;
  });
}
