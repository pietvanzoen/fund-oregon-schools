// pattern: functional core
// The search page's logic with no DOM (#486, #487); search.js reads the page and calls these, and the build takes the
// kinds from here (search.11ty.js, finish.js). Tested in test/search-core.test.js.
import { escapeHtml } from "./html.js";

// What search can find: [kind, the filter pill's label, the page id's prefix]. The icon is the kind in lower case.
export const KINDS = [
  ["Guide", "Guides", "guide"],
  ["Topic", "Topics", "topic"],
  ["Person", "People", "person"],
  ["Term", "Terms", "glossary"],
];

// A page's kind, from its id ("glossary:adm" is a Term); list pages and one-off pages ("glossary", "quotes") have none
export function getPageKind(id) {
  const [type, name] = id.split(":");
  return (name !== undefined && KINDS.find(([, , t]) => t === type)?.[0]) || "";
}

// A ?kind= with no filter pill searches every kind
export function toKnownKind(kind, kinds) {
  return kinds.includes(kind) ? kind : "";
}

export function getKind(d) {
  return d.filters.kind?.[0] || "";
}

export function filterDocs(docs, kind) {
  return docs.filter((d) => !kind || getKind(d) === kind);
}

// kinds: each pill's kind, "" for All
export function countByKind(docs, kinds) {
  return Object.fromEntries(kinds.map((k) => [k, filterDocs(docs, k).length]));
}

// label: the filter pill's text ("Topics"), or "" for all kinds
export function formatStatus(n, query, label) {
  return `${n} ${n === 1 ? "result" : "results"} for "${query}"${label ? ` in ${label.toLowerCase()}` : ""}`;
}

// Pagefind's excerpt is escaped text with <mark> around matches; keep only the marks
function toExcerpt(html) {
  return html.replace(/<(?!\/?mark>)[^>]*>/g, "");
}

// href: the result's link, already made right for this page (search.js)
export function renderResult(d, href) {
  const k = getKind(d) || "Page";
  const icon = KINDS.some(([kind]) => kind === k) ? k.toLowerCase() : "topic";
  const line = d.meta.line ? escapeHtml(d.meta.line) : toExcerpt(d.excerpt);
  return (
    `<li class="box result"><p class="result-kind"><svg class="i" aria-hidden="true" focusable="false"><use href="#i-${icon}"/></svg>${escapeHtml(k)}</p>` +
    `<h2><a href="${escapeHtml(href)}">${escapeHtml(d.meta.title)}</a></h2><p class="result-line${d.meta.line ? " muted" : ""}">${line}</p></li>`
  );
}
