// pattern: imperative shell
import { countByKind, filterDocs, formatStatus, renderResult, toKnownKind } from "./search-core.js";

// Search results from Pagefind's index, in the site's own markup. Every result loads at once (the index is
// small), so the filter counts and switching filters need no new search.
{
  // biome-ignore lint/style/useNamingConvention: $ is the usual shorthand for a DOM lookup
  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const query = (params.get("q") || "").trim();
  const links = [...$("search-filters").querySelectorAll("a")];
  const kinds = links.map((a) => a.dataset.kind);
  let kind = toKnownKind(params.get("kind"), kinds);
  // The hosted preview serves files, not folders, so its links end in index.html (see eleventy.config.js)
  const preview = location.pathname.endsWith("/index.html");
  const root = new URL("../", location.href);
  const href = (url) => new URL(url.replace(/^\//, "") + (preview && url.endsWith("/") ? "index.html" : ""), root).href;

  $("q-page").value = query;
  if (query) {
    document.querySelector("h1").textContent = `Search results for "${query}"`;
    document.title = `Search results for "${query}" · Oregon Ed Trail`;
    loadResults().catch((e) => {
      console.error(e);
      $("search-status").textContent = "Search isn't working right now. Try again later.";
    });
  }

  async function loadResults() {
    $("search-status").textContent = "Searching…";
    const pagefind = await import(new URL("../pagefind/pagefind.js", location.href).href);
    await pagefind.init();
    const found = await pagefind.search(query);
    const all = await Promise.all(found.results.map((r) => r.data()));
    const counts = countByKind(all, kinds);
    for (const a of links) {
      const k = a.dataset.kind;
      a.querySelector(".count").textContent = counts[k];
      const p = new URLSearchParams({ q: query });
      if (k) p.set("kind", k);
      a.href = `${location.pathname}?${p}`;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        kind = k;
        history.replaceState(null, "", a.href);
        show(all);
      });
    }
    $("search-filters").hidden = false;
    show(all);
  }

  function show(all) {
    for (const a of links)
      a.dataset.kind === kind ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
    const list = filterDocs(all, kind);
    const label = kind ? links.find((a) => a.dataset.kind === kind).firstChild.textContent.trim() : "";
    $("search-status").textContent = formatStatus(list.length, query, label);
    $("search-none").hidden = list.length > 0;
    $("search-results").innerHTML = list.map((d) => renderResult(d, href(d.url))).join("");
  }
}
