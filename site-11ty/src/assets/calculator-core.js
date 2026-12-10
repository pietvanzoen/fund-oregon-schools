// The formula calculator's functional core (#358): turns inputs and ssf-formula.js results into what the page shows.
// No DOM here; calculator.js reads the page, calls these and writes the results. Tested in test/calculator-core.test.js.

const MARK = ' <a class="calc-fn" href="#calc-zero" aria-label="Why $0">*</a>';

export const usd = (v) => `$${Math.round(Math.abs(v)).toLocaleString("en-US")}`;
export const signed = (v) => (Math.round(v) === 0 ? "$0" : `${v > 0 ? "+" : "−"}${usd(v)}`);
// colour repeats the sign, never replaces it: blue for a gain, orange for a loss
export const tone = (v) => (v >= 1 ? ' class="calc-up"' : v <= -1 ? ' class="calc-down"' : "");
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// values: each box's number (NaN when empty); a box outside 0 to 3 keeps current law's weight and is named
export function readWeights(values, law) {
  const invalid = Object.keys(law).filter((k) => !(Number.isFinite(values[k]) && values[k] >= 0 && values[k] <= 3));
  const weights = Object.fromEntries(Object.keys(law).map((k) => [k, invalid.includes(k) ? law[k] : values[k]]));
  return { weights, invalid };
}

// result: calculate()'s output; the counts take changes of $1 or more, the dollar totals every change
export function summarize({ rows, holdHarmless, ratio }) {
  return {
    gain: rows.reduce((t, x) => t + Math.max(0, x.change), 0),
    loss: holdHarmless,
    up: rows.filter((x) => x.change >= 1).length,
    down: rows.filter((x) => x.change <= -1).length,
    ratio,
  };
}

export const countText = (k, word) => `${k || "No"} district${k > 1 ? "s get" : " gets"} ${word}`;

export const spoken = (s) =>
  `Increased funding ${usd(s.gain)}, ${countText(s.up, "more")}. Reduced funding ${usd(s.loss)}, ${countText(s.down, "less")}. Funding ratio ${s.ratio.toFixed(4)}.`;

// the table's rows after the filter and sort
export function shown(rows, { query, key, dir }) {
  const q = query.trim().toLowerCase();
  return rows
    .filter((x) => !q || `${x.name} ${x.county}`.toLowerCase().includes(q))
    .sort((a, b) => dir * (typeof a[key] === "string" ? a[key].localeCompare(b[key]) : a[key] - b[key]));
}

// numbers sort largest first on the first click; a second click on the same column flips it
export function nextSort({ key, dir }, clicked) {
  if (clicked === key) return { key, dir: -dir };
  return { key: clicked, dir: clicked === "name" || clicked === "county" ? 1 : -1 };
}

export const rowHtml = (x) =>
  `<tr><th scope="row">${esc(x.name)}${x.ode <= 0 ? MARK : ""}</th><td>${esc(x.county)}</td><td>${usd(x.ode)}</td><td>${usd(x.grant)}</td><td${tone(x.change)}>${signed(x.change)}</td><td${tone(x.change)}>${signed(x.perWeighted)}</td></tr>`;
