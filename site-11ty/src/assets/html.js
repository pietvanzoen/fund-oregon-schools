// pattern: functional core
// HTML escaping and table wrappers, shared by the site build and the page scripts (search.js, calculator-view.js).

// "|" too: escaped text in a Markdown table cell (a chip's data-card id) would otherwise end the cell (#392)
export function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"'|]/g, (c) => `&#${c.charCodeAt(0)};`);
}
// Wide tables scroll inside their own region, which takes keyboard focus, never the page. Each region is named after
// the heading above it, numbered on repeats, so a screen reader's landmark list can tell them apart.
// A table after a STACK marker stacks its rows on phones: each cell gets its column name, and roles keep the table
// semantics that display:block drops.
export const STACK = "<!-- stack -->";
export function renderStackedTable(t) {
  const names = [...t.matchAll(/<th>([\s\S]*?)<\/th>/g)].map((m) => m[1].replace(/<[^>]+>/g, "").trim());
  return t
    .replace("<table>", '<table class="stack" role="table">')
    .replace(/<(thead|tbody)>/g, '<$1 role="rowgroup">')
    .replace(/<tr>/g, '<tr role="row">')
    .replace(/<th>/g, '<th role="columnheader">')
    .replace(/<tr role="row">([\s\S]*?)<\/tr>/g, (row) => {
      let i = 0;
      return row.replace(/<td>/g, () => {
        const name = names[i++];
        return `<td role="cell"${name ? ` data-label="${name.replace(/"/g, "&quot;")}"` : ""}>`;
      });
    });
}
export function renderScrollTables(html, title) {
  const seen = {};
  const text = (h) => h[2].replace(/<[^>]+>|\s*\{#[\w-]+\}/g, "").trim();
  return html.replace(/(<!-- stack -->\s*)?<table>[\s\S]*?<\/table>/g, (all, stack, at) => {
    const t = stack ? renderStackedTable(all.slice(stack.length)) : all;
    const heads = [...html.slice(0, at).matchAll(/<h([2-6])[^>]*>([\s\S]*?)<\/h\1>/g)];
    const last = heads.pop();
    const h2 = last && last[1] !== "2" ? heads.filter((h) => h[1] === "2").pop() : null;
    let name = `Table: ${last ? [h2, last].filter(Boolean).map(text).join(": ") : escapeHtml(title)}`;
    seen[name] = (seen[name] || 0) + 1;
    if (seen[name] > 1) name += ` (${seen[name]})`;
    return `<section class="scroll" tabindex="0" aria-label="${name.replace(/"/g, "&quot;")}">${t}</section>`;
  });
}
