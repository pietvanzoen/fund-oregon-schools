// pattern: imperative shell
import { buildCardView, buildNumberedCards, buildPrintEntry, computeCardPosition } from "./card-core.js";

// One preview card for every [data-card] element: hover or focus shows it with a mouse,
// the first tap shows it on touch screens (the card's Open link or a second tap follows the link).
{
  const data = JSON.parse(document.getElementById("cards").textContent);
  const card = document.getElementById("card");
  // biome-ignore lint/style/useNamingConvention: $ is the usual shorthand for a DOM lookup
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

  const buildElement = (tag, props, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const ext = (href, ...kids) => buildElement("a", { href, target: "_blank", rel: "noopener" }, ...kids, newTab());
  const parts = (ps) => ps.map((p) => (p.url ? ext(p.url, p.text) : p.text));

  function show(el) {
    const c = data[el.dataset.card];
    if (!c) return;
    clearTimeout(timer);
    owner = el;
    const v = buildCardView(c, el);
    $("card-kind").textContent = v.kind;
    $("card-icon").setAttribute("href", `#i-${v.icon}`);
    $("card-title").textContent = v.title;
    $("card-title").hidden = !v.title;
    $("card-lines").replaceChildren(
      ...v.blocks.map((b) =>
        b.item
          ? buildElement(
              "div",
              { className: "card-item" },
              buildElement(
                "p",
                { className: "card-item-title" },
                b.item.url ? ext(b.item.url, b.item.title) : b.item.title,
              ),
              ...b.item.lines.map((line) => buildElement("p", { textContent: line })),
              ...(b.item.pages ? [buildElement("p", { className: "card-pages" }, ...parts(b.item.pages))] : []),
            )
          : b.pages
            ? buildElement("p", { className: "card-pages" }, ...parts(b.pages))
            : buildElement("p", { textContent: b.text }),
      ),
    );
    const open = $("card-open");
    open.hidden = !v.open;
    if (v.open) {
      open.href = v.open.href;
      open.replaceChildren(v.open.label, ...(v.open.external ? [newTab()] : []));
      open.target = v.open.external ? "_blank" : "";
      open.rel = v.open.external ? "noopener" : "";
    }
    const also = $("card-also");
    also.hidden = !v.also;
    if (v.also) {
      also.href = v.also.url;
      also.replaceChildren(v.also.label, newTab());
      also.target = "_blank";
      also.rel = "noopener";
    }
    $("card-close").hidden = !touch.matches;
    card.hidden = false;
    el.setAttribute("aria-describedby", "card");
    setCardPlacement(el);
  }

  function setCardPlacement(el) {
    card.classList.remove("sheet"); // measured at its floating size
    const at = computeCardPosition(
      el.getBoundingClientRect(),
      { width: card.offsetWidth, height: card.offsetHeight },
      { width: innerWidth, height: innerHeight, scrollX, scrollY },
      touch.matches,
    );
    card.classList.toggle("sheet", !at);
    card.style.left = at ? `${at.left}px` : "";
    card.style.top = at ? `${at.top}px` : "";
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
  const chips = [...document.querySelectorAll("main .cite")];
  const { nums, list } = buildNumberedCards(
    chips.map((el) => el.dataset.card),
    data,
  );
  chips.forEach((el, i) => {
    if (nums[i])
      el.append(Object.assign(document.createElement("span"), { className: "cite-num", textContent: nums[i] }));
  });
  const entry = (li, c) => {
    const e = buildPrintEntry(c, location.href);
    li.append(Object.assign(document.createElement("strong"), { textContent: e.title }));
    if (e.line) li.append(` · ${e.line}`);
    if (e.url) li.append(Object.assign(document.createElement("span"), { className: "u", textContent: e.url }));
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
