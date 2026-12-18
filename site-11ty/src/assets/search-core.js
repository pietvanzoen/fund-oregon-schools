// pattern: functional core
// The search page's logic with no DOM (#486); search.js reads the page and calls these. Tested in test/search-core.test.js.

// A ?kind= with no filter pill searches every kind
export const knownKind = (kind, kinds) => (kinds.includes(kind) ? kind : "");

// label: the filter pill's text ("Topics"), or "" for all kinds
export const statusText = (n, query, label) =>
  `${n} ${n === 1 ? "result" : "results"} for "${query}"${label ? ` in ${label.toLowerCase()}` : ""}`;
