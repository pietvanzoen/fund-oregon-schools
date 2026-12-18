// pattern: functional core
// The list filters' logic with no DOM (#487): list-filter.js (Sources) and quotes.js call these. Tested in test/list-core.test.js.

export const matches = (text, query) => text.toLowerCase().includes(query.trim().toLowerCase());

// filtered: whether a filter is on; with none, every item shows and there's nothing to say
export const countText = (n, total, filtered) => (filtered ? `${n} of ${total} shown` : "");
